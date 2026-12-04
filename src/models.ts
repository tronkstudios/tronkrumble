import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { BODY_HEIGHT, STEP, type FighterId } from './rules';
import { isFighterSkin, skinAsset, type SkinId } from './skins';
import type { Fighter } from './match';

const loader = new GLTFLoader();
const base = import.meta.env.BASE_URL + 'models/animated/';
const cache = new Map<FighterId, ReturnType<GLTFLoader['loadAsync']>>();
const skinLoader = new T.TextureLoader();
const skinTextures = new Map<SkinId, Promise<T.Texture>>();
let orientations: Promise<Record<FighterId, number>> | undefined;

function loadSkin(id: SkinId) {
  if (!skinTextures.has(id)) {
    skinTextures.set(id, skinLoader.loadAsync(skinAsset(id, 'color')).catch(error => {
      skinTextures.delete(id);
      throw error;
    }));
  }
  return skinTextures.get(id)!;
}

export async function loadFighter(id: FighterId, skin?: SkinId) {
  if (!cache.has(id)) {
    cache.set(id, loader.loadAsync(base + id + '.glb').catch(error => {
      cache.delete(id);
      throw error;
    }));
  }
  orientations ??= fetch(base + 'orientation.json').then(response => {
    if (!response.ok) throw new Error('Orientación de modelos no disponible');
    return response.json();
  }).catch(error => {
    orientations = undefined;
    throw error;
  });
  const skinTexture = isFighterSkin(id, skin) ? loadSkin(skin).catch(error => {
    console.warn('Skin no disponible:', skin, error);
    return undefined;
  }) : undefined;
  const [gltf, angles, alternateColor] = await Promise.all([cache.get(id)!, orientations, skinTexture]);
  const model = clone(gltf.scene);
  const pivot = new T.Group();
  const root = new T.Group();
  root.add(pivot);
  pivot.add(model);
  model.rotation.y = -angles[id];
  model.updateWorldMatrix(true, true);
  const bounds = new T.Box3().setFromObject(model, true);
  const height = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(height) || height <= 0) throw new Error('Modelo sin volumen: ' + id);
  const scale = 2.15 / height;
  const center = bounds.getCenter(new T.Vector3());
  pivot.scale.setScalar(scale);
  pivot.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);

  let bones = 0;
  let skinned = 0;
  let rightHand: T.Bone | undefined;
  const skinMaterials = new Map<T.Material, T.MeshStandardMaterial>();
  function applySkin(material: T.Material) {
    if (!alternateColor || !(material instanceof T.MeshStandardMaterial) || !material.map) return material;
    const existing = skinMaterials.get(material);
    if (existing) return existing;
    const replacement = material.clone();
    const color = material.map.clone();
    color.source = alternateColor.source;
    color.name = skin!;
    color.needsUpdate = true;
    replacement.map = color;
    skinMaterials.set(material, replacement);
    return replacement;
  }
  model.traverse(object => {
    if (object instanceof T.Bone) {
      bones++;
      if (/(rightHand|R_Hand)$/i.test(object.name)) rightHand = object;
    }
    if (object instanceof T.SkinnedMesh) {
      object.castShadow = true;
      object.frustumCulled = false;
      if (alternateColor) object.material = Array.isArray(object.material)
        ? object.material.map(applySkin) : applySkin(object.material);
      skinned++;
    }
  });
  if (!skinned) throw new Error('Modelo sin skin: ' + id);
  const mixer = new T.AnimationMixer(model);
  const clips = new Map(gltf.animations.map(clip => [clip.name, clip]));
  const skeleton = new T.SkeletonHelper(model);
  skeleton.visible = false;
  skeleton.renderOrder = 20;
  const skeletonMaterial = skeleton.material as T.LineBasicMaterial;
  skeletonMaterial.depthTest = false;
  skeletonMaterial.transparent = true;
  skeletonMaterial.opacity = .8;
  let action: T.AnimationAction | undefined;
  let signature = '';
  let previousOffset = -1;
  let airborne = false;
  let landing = 0;
  let footPhase = -1;

  function animate(name: string, dt: number, duration?: number, offset = 0, key = name, speed = 1) {
    const clip = clips.get(name);
    if (!clip) throw new Error('Clip ausente: ' + id + '/' + name);
    if (signature !== key || offset < previousOffset) {
      const next = mixer.clipAction(clip);
      if (action !== next) action?.fadeOut(.085);
      next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
      next.setLoop(duration === undefined ? T.LoopRepeat : T.LoopOnce, duration === undefined ? Infinity : 1);
      next.clampWhenFinished = true;
      if (action && action !== next) next.fadeIn(.085);
      next.play();
      action = next;
      signature = key;
    }
    if (duration !== undefined && action) {
      action.time = Math.min(clip.duration, offset / duration * clip.duration);
      action.paused = true;
    }
    if (duration === undefined) action?.setEffectiveTimeScale(speed);
    previousOffset = offset;
    mixer.update(dt);
  }

  return {
    root, skeleton, bones, skinned, clips: [...clips.keys()],
    skin: skinMaterials.size ? skin : undefined,
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      model.traverse(object => {
        if (object instanceof T.SkinnedMesh) object.skeleton.dispose();
      });
      skeleton.dispose();
      for (const material of skinMaterials.values()) {
        material.map?.dispose();
        material.dispose();
      }
    },
    get activeClip() { return action?.getClip().name; },
    preview(dt: number, name = 'idle') { animate(name, dt); },
    stage(dt: number, phase: number) { animate('intro', dt, 1, phase); },
    handPosition(target: T.Vector3) { return rightHand?.getWorldPosition(target); },
    reset() { airborne = false; landing = 0; footPhase = -1; },
    update(f: Fighter, tick: number, dt: number, p = f.body.translation()) {
      root.position.set(p.x, p.y - BODY_HEIGHT, p.z);
      root.rotation.y += Math.atan2(Math.sin(f.angle - root.rotation.y), Math.cos(f.angle - root.rotation.y)) * (1 - Math.exp(-dt * 22));
      const v = f.body.linvel();
      const speed = Math.hypot(v.x, v.z);
      const landed = airborne && f.grounded && !f.move;
      if (landed) landing = speed < 2.8 ? .22 : .12;
      const traveling = !f.move && f.grounded && !f.guard && landing === 0 && speed > .7;
      airborne = !f.grounded;
      landing = Math.max(0, landing - dt);
      if (f.move) {
        const { kind, since, ends } = f.move;
        const offset = Math.max(0, (tick - since) * STEP);
        animate(kind, dt, (ends - since) * STEP, offset, kind + since);
      } else if (airborne) {
        const arc = Math.max(0, Math.min(.95, (8.1 - v.y) / 16.2));
        animate('jump', dt, 1, arc);
      } else if (landing > 0) animate('land', dt, .22, .22 - landing);
      else if (f.guard) animate('block', dt);
      else if (speed > .7) {
        const gait = f.sprinting ? 'run' : 'walk';
        const pace = Math.min(1.65, Math.max(.5, speed / (f.sprinting ? 6.4 : 2.85)));
        animate(gait, dt, undefined, 0, gait, pace);
      } else animate('idle', dt);
      const phase = traveling && action ? Math.floor(action.time / action.getClip().duration * 2) : -1;
      const step = phase !== -1 && footPhase !== -1 && phase !== footPhase;
      footPhase = phase;
      return landed ? 'land' : step ? 'step' : undefined;
    },
  };
}

export type FighterModel = Awaited<ReturnType<typeof loadFighter>>;
