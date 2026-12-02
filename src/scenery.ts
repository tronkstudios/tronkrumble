import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type ArenaScenery = {
  root: T.Group;
  update(dt: number): void;
  ready?: Promise<void>;
};

export function disposeScenery(root: T.Object3D) {
  root.removeFromParent();
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  root.traverse(object => {
    if (!(object instanceof T.Mesh) && !(object instanceof T.Points)) return;
    object.geometry.dispose();
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof T.Texture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
}

export function loadArenaArt(root: T.Group, file: string) {
  return new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'arenas/' + file + '.glb').then(asset => {
    if (!root.parent) {
      disposeScenery(asset.scene);
      return;
    }
    asset.scene.traverse(object => {
      if (!(object instanceof T.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      if (object.material instanceof T.MeshStandardMaterial) object.material.side = T.DoubleSide;
    });
    root.add(asset.scene);
  });
}
