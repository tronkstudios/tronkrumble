import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARENA_SCALE, TURBINE_RADIUS } from './rules';

const filament = 0xffb360;
const iron = 0x452a29;
const dark = 0x35222a;
const copper = 0xaa5140;
const brass = 0xffbf73;

export function createArena(scene: T.Scene) {
  const group = new T.Group();
  group.scale.set(ARENA_SCALE, 1, ARENA_SCALE);
  scene.add(group);
  scene.background = new T.Color(0x6b3b37);
  scene.fog = new T.FogExp2(0x9c5e4d, .024);
  const sky = new T.Mesh(new T.SphereGeometry(102, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, toneMapped: false,
    uniforms: {
      low: { value: new T.Color(0xb8755b) }, high: { value: new T.Color(0x4e2b37) },
      sun: { value: new T.Color(0xffba70) },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 low;
      uniform vec3 high;
      uniform vec3 sun;
      void main() {
        vec3 ray = normalize(direction);
        float sky = smoothstep(-.18, .64, ray.y);
        float angle = max(0., dot(ray, normalize(vec3(.29, .14, -1.))));
        float glow = pow(angle, 12.) * .62 + pow(angle, 180.) * .25;
        gl_FragColor = vec4(mix(mix(low, high, sky), sun, glow), 1.);
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder = -10;
  sky.scale.set(1 / ARENA_SCALE, 1, 1 / ARENA_SCALE);
  group.add(sky);
  const materials = new Map<number, T.MeshStandardMaterial>();
  function make(g: T.BufferGeometry, color: number, x: number, y: number, z: number, node: T.Object3D = group, shadows = true) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({
      color, roughness: .82, emissive: color === filament ? color : 0, emissiveIntensity: .28,
    }));
    const object = new T.Mesh(g, materials.get(color));
    object.position.set(x, y, z);
    object.castShadow = shadows;
    object.receiveShadow = shadows;
    node.add(object);
    return object;
  }
  const box = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, p?: T.Object3D) =>
    make(new T.BoxGeometry(w, h, d), color, x, y, z, p);
  const disk = (top: number, bottom: number, h: number, color: number, y: number, x = 0, z = 0, sides = 80) =>
    make(new T.CylinderGeometry(top, bottom, h, sides), color, x, y, z);
  const stripe = (low: number, high: number, color: number, y: number) => {
    const ring = make(new T.RingGeometry(low, high, 100), color, 0, y, 0);
    ring.rotation.x = -Math.PI / 2;
  };

  disk(TURBINE_RADIUS, TURBINE_RADIUS, .26, 0x52403d, -.13);
  for (let i = 0; i < 12; i++) {
    const start = i * Math.PI / 6 + .009;
    const plate = make(new T.RingGeometry(4.10, 7.72, 10, 1, start, Math.PI / 6 - .018),
      i % 2 ? 0x664a41 : 0x59463e, 0, .003, 0);
    plate.rotation.x = -Math.PI / 2;
    const angle = -start;
    for (const radius of [4.23, 7.59]) {
      const pin = disk(.085, .085, .024, 0xcaa978, .014, Math.cos(angle) * radius, Math.sin(angle) * radius, 6);
      pin.castShadow = false;
    }
  }
  disk(TURBINE_RADIUS, 7.85, .58, copper, -.48);
  disk(7.85, 6.9, .92, iron, -1.20);
  disk(6.88, 4.65, 1.6, dark, -2.35, 0, 0, 16);
  disk(3.1, 2.1, 1.2, copper, -3.58, 0, 0, 16);
  stripe(8.27, 8.44, 0x332427, .011);
  stripe(7.78, 7.82, brass, .012);
  stripe(3.95, 4.00, 0x997163, .010);
  stripe(2.06, 2.13, 0xc59372, .013);
  stripe(.72, .79, copper, .014);

  for (let i = 0; i < 48; i++) {
    const angle = i * Math.PI / 24;
    const c = Math.cos(angle), s = Math.sin(angle);
    const warning = box(.095, .012, .35, i % 4 === 0 ? filament : brass, c * 8.20, .012, s * 8.20);
    warning.rotation.y = -angle + Math.PI / 3;
    if (i % 3 === 0) {
      const plate = box(1.05, .40, .16, i % 6 === 0 ? 0x7d503b : iron, c * 8.21, -.33, s * 8.21);
      plate.rotation.y = -angle + Math.PI / 2;
      const light = box(.44, .072, .165, filament, c * 8.30, -.31, s * 8.30);
      light.rotation.y = plate.rotation.y;
    }
  }

  for (let i = 0; i < 4; i++) {
    const arrow = new T.Group();
    group.add(arrow);
    arrow.rotation.y = i * Math.PI / 2;
    for (const side of [-1, 1]) {
      const stroke = box(.34, .01, .085, 0xe3aa7a, side * .11, .012, 6.85, arrow);
      stroke.rotation.y = side * -.64;
      stroke.castShadow = false;
    }
  }

  const floorLogo = document.createElement('canvas');
  floorLogo.width = floorLogo.height = 512;
  const context = floorLogo.getContext('2d')!;
  context.strokeStyle = '#eab681';
  context.lineWidth = 12;
  context.beginPath();
  context.moveTo(238, 92); context.lineTo(137, 281); context.lineTo(240, 260); context.lineTo(222, 419);
  context.lineTo(374, 219); context.lineTo(268, 244); context.lineTo(300, 89); context.closePath();
  context.stroke();
  const mark = new T.Mesh(new T.PlaneGeometry(3.1, 3.1), new T.MeshStandardMaterial({
    map: new T.CanvasTexture(floorLogo), transparent: true, opacity: .8, depthWrite: false,
  }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = .017;
  group.add(mark);

  const turbines: T.Group[] = [];
  for (const [x, z, y, size] of [[-11, -7, .15, 1], [10, -9, 1.5, 1.2], [15, -16, -2, .8], [-15, -19, -.3, .7]]) {
    const tower = new T.Group();
    tower.position.set(x, y, z);
    tower.scale.setScalar(size);
    group.add(tower);
    make(new T.CylinderGeometry(.82, 1.55, 10, 7), iron, 0, -4.7, 0, tower);
    box(2.7, .50, 2.5, copper, 0, .35, 0, tower);
    box(1.2, 4.7, 1.05, dark, 0, 2.6, 0, tower);
    box(.30, 2.15, .12, filament, 0, 2.15, .56, tower);
    make(new T.TorusGeometry(1.80, .20, 7, 32), copper, 0, 4.5, .25, tower);
    make(new T.TorusGeometry(1.51, .044, 5, 32), filament, 0, 4.5, .36, tower);
    const fan = new T.Group();
    fan.position.set(0, 4.5, .25);
    for (let i = 0; i < 5; i++) {
      const holder = new T.Group();
      holder.rotation.z = i * Math.PI * .4;
      const blade = box(.36, 1.20, .18, iron, .14, .82, 0, holder);
      blade.rotation.z = -.31;
      fan.add(holder);
    }
    make(new T.SphereGeometry(.38, 12, 8), brass, 0, 0, .17, fan);
    tower.add(fan);
    turbines.push(fan);
  }

  for (let i = 0; i < 35; i++) {
    const angle = i * 2.399;
    const radius = 19 + (i % 8) * 3.2;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    const h = 2 + i % 6;
    disk(1.4 + i % 3, .62, h, i % 3 ? 0x824740 : 0x9d5a50, -5 - (i % 5), x, z, 5);
  }
  for (let i = 0; i < 11; i++) {
    const cloud = new T.Group();
    cloud.position.set(-40 + i * 8, -8 - i % 3, -23 - 5 * (i % 4));
    for (let j = 0; j < 5; j++) {
      const fluff = make(new T.SphereGeometry(1, 12, 8), 0xba7158, j * 2.3, Math.sin(j) * .8, 0, cloud, false);
      fluff.scale.set(3.6, 1.6 + j % 3 * .4, 3);
    }
    group.add(cloud);
  }

  group.updateMatrixWorld(true);
  const localFromWorld = group.matrixWorld.clone().invert();
  const rotating = new Set<T.Object3D>();
  turbines.forEach(fan => fan.traverse(object => rotating.add(object)));
  const batches = new Map<string, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]>();
  group.traverse(object => {
    if (!(object instanceof T.Mesh) || !(object.material instanceof T.MeshStandardMaterial)
      || object.material.transparent || rotating.has(object)) return;
    const key = [object.material.id, object.castShadow, object.receiveShadow, Boolean(object.geometry.index)].join(':');
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key)!.push(object);
  });
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const transforms = meshes.map(mesh => mesh.geometry.clone().applyMatrix4(localFromWorld.clone().multiply(mesh.matrixWorld)));
    const geometry = mergeGeometries(transforms);
    transforms.forEach(part => part.dispose());
    if (!geometry) continue;
    const [sample] = meshes;
    const merged = new T.Mesh(geometry, sample.material);
    merged.castShadow = sample.castShadow;
    merged.receiveShadow = sample.receiveShadow;
    group.add(merged);
    for (const mesh of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
  }

  return { root: group, update: (dt: number) => {
    turbines.forEach((fan, index) => { fan.rotation.z += dt * (.55 + .22 * index); });
  } };
}
