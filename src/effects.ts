import * as T from 'three';
import type { Match } from './match';
import { BODY_HEIGHT, RADIUS } from './rules';

type Event = Match['events'][number];
type Shape = 'flare' | 'slice' | 'shield' | 'dust';
const palettes: Record<Event['kind'], number> = {
  jab: 0xffc475, heavy: 0xff8244, block: 0xffd69a, parry: 0xbaf5ff, break: 0xff5750,
  dodge: 0xdca281, jump: 0xe7ac82, ko: 0xffa45b, fall: 0xff986a, swing: 0xffbd83,
};

function texture(shape: Shape) {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const center = size / 2;
  if (shape === 'dust' || shape === 'flare') {
    const soft = ctx.createRadialGradient(center, center, 0, center, center, center);
    soft.addColorStop(0, 'rgba(255,255,255,.95)');
    soft.addColorStop(.24, 'rgba(255,255,255,.65)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = soft;
    ctx.fillRect(0, 0, size, size);
  }
  ctx.fillStyle = '#fff';
  if (shape === 'flare') {
    ctx.translate(center, center);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-14, -5); ctx.lineTo(-8, -18); ctx.lineTo(86 - (i % 3) * 13, 0);
      ctx.lineTo(-4, 8); ctx.fill();
    }
  } else if (shape === 'slice') {
    ctx.beginPath();
    ctx.moveTo(12, 153);
    ctx.bezierCurveTo(54, 57, 134, 31, 179, 61);
    ctx.bezierCurveTo(124, 56, 63, 96, 12, 153);
    ctx.fill();
    ctx.strokeStyle = '#ffffff6e';
    ctx.lineWidth = 2.7;
    ctx.beginPath(); ctx.moveTo(33, 143); ctx.quadraticCurveTo(95, 78, 162, 73); ctx.stroke();
  } else if (shape === 'shield') {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 6;
    for (const [radius, opacity] of [[74, 1], [57, .41]]) {
      ctx.globalAlpha = opacity;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const angle = i * Math.PI / 3 + Math.PI / 6;
        ctx.lineTo(center + Math.cos(angle) * radius, center + Math.sin(angle) * radius);
      }
      ctx.stroke();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function createEffects(scene: T.Scene, reduced: boolean) {
  const size = reduced ? 92 : 176;
  const streaks = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ toneMapped: false }), size);
  streaks.frustumCulled = false;
  streaks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(streaks);
  const dummy = new T.Object3D(), up = new T.Vector3(0, 1, 0), direction = new T.Vector3();
  const color = new T.Color(), highlight = new T.Color(0xfff0cc);
  const particles = Array.from({ length: size }, () => ({
    p: new T.Vector3(), v: new T.Vector3(), life: 0, duration: 1, thick: 0, length: 0,
  }));
  const pools = Object.fromEntries((['flare', 'slice', 'shield', 'dust'] as const).map(shape => {
    const map = texture(shape);
    return [shape, Array.from({ length: shape === 'dust' ? 12 : 5 }, () => {
      const sprite = new T.Sprite(new T.SpriteMaterial({
        map, transparent: true, depthWrite: false, toneMapped: false,
        blending: shape === 'dust' ? T.NormalBlending : T.AdditiveBlending,
      }));
      sprite.visible = false;
      scene.add(sprite);
      return { sprite, life: 0, duration: 1, size: 1, v: new T.Vector3(), shape };
    })];
  })) as Record<Shape, { sprite: T.Sprite; life: number; duration: number; size: number; v: T.Vector3; shape: Shape }[]>;
  const cursors = { flare: 0, slice: 0, shield: 0, dust: 0 };
  const sprites = Object.values(pools).flat();
  let next = 0;
  let emberClock = 0;

  function stamp(shape: Shape, point: Event['point'], hue: number, size: number, duration: number, rotation = 0) {
    const list = pools[shape];
    const entry = list[cursors[shape]++ % list.length];
    const sprite = entry.sprite;
    entry.life = entry.duration = duration;
    entry.size = size;
    entry.v.set(0, shape === 'dust' ? .66 : .03, 0);
    sprite.position.set(point.x, point.y, point.z);
    sprite.material.color.setHex(hue);
    sprite.material.rotation = rotation;
    sprite.material.opacity = 0;
    sprite.scale.setScalar(size);
    sprite.visible = true;
  }

  return {
    add({ kind, point, angle, attack }: Event) {
      const hue = palettes[kind];
      const x = Math.sin(angle), z = Math.cos(angle);
      if (kind === 'swing') {
        if (attack) stamp('slice', { x: point.x + x * .87, y: point.y + .28, z: point.z + z * .87 },
          hue, attack === 'heavy' ? 2.3 : 1.53, .16, Math.sin(angle) * -.85);
        return;
      }
      if (kind === 'fall') return;
      const dust = kind === 'jump' || kind === 'dodge';
      const guarded = kind === 'block' || kind === 'parry';
      const strong = kind === 'heavy' || kind === 'parry' || kind === 'break' || kind === 'ko';
      if (dust) {
        for (let i = 0; i < 4; i++) {
          const orbit = i * 2.399;
          stamp('dust', { x: point.x + Math.cos(orbit) * .32, y: point.y - BODY_HEIGHT + .13,
            z: point.z + Math.sin(orbit) * .32 }, hue, .62 + i * .12, .46 + i * .07, orbit);
        }
        return;
      }
      const contact = { x: point.x - x * .41, y: point.y + .22, z: point.z - z * .41 };
      if (guarded) stamp('shield', contact, hue, strong ? 2.45 : 1.58, .34, angle * .17);
      else stamp('flare', contact, hue, strong ? 2.35 : 1.37, strong ? .21 : .17, angle + .2);
      color.setHex(hue);
      const count = reduced ? 8 : strong ? 28 : 13;
      for (let i = 0; i < count; i++) {
        const index = next++ % size;
        const p = particles[index];
        const orbit = i * 2.399 + Math.random() * .30;
        const speed = (strong ? 6.2 : 4.1) * (.36 + Math.random() * .92);
        p.p.set(contact.x, contact.y, contact.z);
        p.v.set((Math.cos(orbit) + x * .68) * speed, 1.1 + Math.random() * speed * .74, (Math.sin(orbit) + z * .68) * speed);
        p.life = p.duration = (strong ? .33 : .20) + Math.random() * .21;
        p.thick = .015 + Math.random() * .023;
        p.length = .09 + Math.random() * (strong ? .27 : .16);
        streaks.setColorAt(index, i % 4 === 0 ? highlight : color);
      }
      streaks.instanceColor!.needsUpdate = true;
    },
    update(dt: number) {
      if (!reduced && (emberClock += dt) > .21) {
        emberClock = 0;
        const index = next++ % size;
        const p = particles[index], orbit = Math.random() * 2 * Math.PI;
        const distance = RADIUS * (.63 + Math.random() * .67);
        p.p.set(Math.sin(orbit) * distance, -1.5 + Math.random() * 1.1, Math.cos(orbit) * distance);
        p.v.set(.43, .95 + Math.random() * .56, .12);
        p.life = p.duration = 1.18;
        p.thick = .012;
        p.length = .083;
        streaks.setColorAt(index, color.setHex(0xfaa365));
        streaks.instanceColor!.needsUpdate = true;
      }
      particles.forEach((p, index) => {
        p.life = Math.max(0, p.life - dt);
        if (p.life) {
          p.p.addScaledVector(p.v, dt);
          p.v.y -= (p.duration > 1 ? -.42 : 10) * dt;
          dummy.quaternion.setFromUnitVectors(up, direction.copy(p.v).normalize());
        }
        dummy.position.copy(p.p);
        const scale = p.life / p.duration;
        dummy.scale.set(p.thick * scale, p.length * scale, p.thick * scale);
        dummy.updateMatrix();
        streaks.setMatrixAt(index, dummy.matrix);
      });
      streaks.instanceMatrix.needsUpdate = true;
      for (const entry of sprites) {
        const { sprite, duration, size, shape, v } = entry;
        if (!sprite.visible) continue;
        entry.life -= dt;
        sprite.visible = entry.life > 0;
        const alpha = Math.max(0, entry.life / duration);
        sprite.material.opacity = alpha * (shape === 'dust' ? .25 : shape === 'slice' ? .57 : .89);
        sprite.scale.setScalar(size * (.64 + (1 - alpha) * .68));
        sprite.position.addScaledVector(v, dt);
      }
    },
  };
}
