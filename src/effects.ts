import * as T from 'three';
import type { Match } from './match';
import { BODY_HEIGHT } from './rules';

const colors = { jab: 0xffdd85, heavy: 0xff834f, block: 0x97e6ff, parry: 0x56ffcf, break: 0xff5750,
  dodge: 0xb5ddd9, jump: 0xcbd6bd, ko: 0xff824e, fall: 0xff824e, swing: 0xffffff };

export function createEffects(scene: T.Scene) {
  const size = 96;
  const geometry = new T.OctahedronGeometry(.10, 0);
  const shards = new T.InstancedMesh(geometry, new T.MeshBasicMaterial(), size);
  shards.frustumCulled = false;
  scene.add(shards);
  const dummy = new T.Object3D();
  const color = new T.Color();
  const particles = Array.from({ length: size }, () => ({
    p: new T.Vector3(), v: new T.Vector3(), life: 0, duration: 1, scale: 1,
  }));
  const ringGeometry = new T.RingGeometry(.72, .85, 32);
  const rings = Array.from({ length: 5 }, () => {
    const mesh = new T.Mesh(ringGeometry, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }));
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, life: 0 };
  });
  let next = 0, nextRing = 0;

  return {
    add({ kind, point }: Match['events'][number]) {
      if (kind === 'swing' || kind === 'fall') return;
      const dust = kind === 'jump' || kind === 'dodge';
      const strong = kind === 'heavy' || kind === 'parry' || kind === 'break' || kind === 'ko';
      const count = strong ? 18 : dust ? 8 : 10;
      color.setHex(colors[kind]);
      for (let i = 0; i < count; i++) {
        const index = next++ % size;
        const p = particles[index];
        const angle = i * 2.399 + Math.random() * .28;
        const speed = (strong ? 5 : 3.2) * (.55 + Math.random() * .55);
        p.p.set(point.x, point.y + (dust ? -BODY_HEIGHT + .06 : .15), point.z);
        p.v.set(Math.cos(angle) * speed, (dust ? .6 : 1.4) + Math.random() * 2.25, Math.sin(angle) * speed);
        p.life = p.duration = (strong ? .37 : .25) + Math.random() * .11;
        p.scale = .65 + Math.random() * .60;
        shards.setColorAt(index, color);
      }
      shards.instanceColor!.needsUpdate = true;
      if (strong || dust) {
        const ring = rings[nextRing++ % rings.length];
        ring.life = .28;
        ring.mesh.visible = true;
        ring.mesh.position.set(point.x, point.y + (dust ? -BODY_HEIGHT + .03 : .22), point.z);
        ring.mesh.rotation.set(dust ? -Math.PI / 2 : -.38, strong ? .12 : 0, 0);
        ring.mesh.material.color.copy(color);
      }
    },
    update(dt: number) {
      particles.forEach((p, index) => {
        p.life = Math.max(0, p.life - dt);
        if (p.life) {
          p.p.addScaledVector(p.v, dt);
          p.v.y -= 9 * dt;
        }
        dummy.position.copy(p.p);
        const scale = p.life / p.duration * p.scale;
        dummy.scale.set(scale, scale * 1.75, scale);
        dummy.rotation.set(p.life * 11, index * 3, p.life * 8);
        dummy.updateMatrix();
        shards.setMatrixAt(index, dummy.matrix);
      });
      shards.instanceMatrix.needsUpdate = true;
      for (const ring of rings) {
        if (!ring.mesh.visible) continue;
        ring.life -= dt;
        ring.mesh.visible = ring.life > 0;
        ring.mesh.material.opacity = Math.max(0, ring.life / .28);
        ring.mesh.scale.setScalar(.52 + (.28 - ring.life) * 5);
      }
    },
  };
}
