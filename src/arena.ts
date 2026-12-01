import * as T from 'three';
import { RADIUS } from './rules';

const cyan = 0x6aedea;
const iron = 0x193b4a;
const dark = 0x132732;
const copper = 0xdc8050;
const brass = 0xfcc46b;

export function createArena(scene: T.Scene) {
  const group = new T.Group();
  scene.add(group);
  scene.background = new T.Color(0x899f9c);
  scene.fog = new T.FogExp2(0x849f9c, .022);
  const materials = new Map<number, T.MeshStandardMaterial>();
  function make(g: T.BufferGeometry, color: number, x: number, y: number, z: number, node: T.Object3D = group, shadows = true) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({
      color, roughness: .82, emissive: color === cyan ? color : 0, emissiveIntensity: .28,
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

  disk(RADIUS, RADIUS, .26, 0x435758, -.13);
  for (let i = 0; i < 12; i++) {
    const start = i * Math.PI / 6 + .009;
    const plate = make(new T.RingGeometry(4.10, 7.72, 10, 1, start, Math.PI / 6 - .018),
      i % 2 ? 0x536762 : 0x4c6260, 0, .003, 0);
    plate.rotation.x = -Math.PI / 2;
    const angle = -start;
    for (const radius of [4.23, 7.59]) {
      const pin = disk(.085, .085, .024, 0xcaa978, .014, Math.cos(angle) * radius, Math.sin(angle) * radius, 6);
      pin.castShadow = false;
    }
  }
  disk(RADIUS, 7.85, .58, copper, -.48);
  disk(7.85, 6.9, .92, iron, -1.20);
  disk(6.88, 4.65, 1.6, dark, -2.35, 0, 0, 16);
  disk(3.1, 2.1, 1.2, copper, -3.58, 0, 0, 16);
  stripe(8.27, 8.44, 0x242b2a, .011);
  stripe(7.78, 7.82, brass, .012);
  stripe(3.95, 4.00, 0x819591, .010);
  stripe(2.06, 2.13, 0x9caf9b, .013);
  stripe(.72, .79, copper, .014);

  for (let i = 0; i < 48; i++) {
    const angle = i * Math.PI / 24;
    const c = Math.cos(angle), s = Math.sin(angle);
    const warning = box(.095, .012, .35, i % 4 === 0 ? cyan : brass, c * 8.20, .012, s * 8.20);
    warning.rotation.y = -angle + Math.PI / 3;
    if (i % 3 === 0) {
      const plate = box(1.05, .40, .16, i % 6 === 0 ? 0x7d503b : iron, c * 8.21, -.33, s * 8.21);
      plate.rotation.y = -angle + Math.PI / 2;
      const light = box(.44, .072, .165, cyan, c * 8.30, -.31, s * 8.30);
      light.rotation.y = plate.rotation.y;
    }
  }

  for (let i = 0; i < 4; i++) {
    const arrow = new T.Group();
    group.add(arrow);
    arrow.rotation.y = i * Math.PI / 2;
    for (const side of [-1, 1]) {
      const stroke = box(.34, .01, .085, 0xa2b9a2, side * .11, .012, 6.85, arrow);
      stroke.rotation.y = side * -.64;
      stroke.castShadow = false;
    }
  }

  const floorLogo = document.createElement('canvas');
  floorLogo.width = floorLogo.height = 512;
  const context = floorLogo.getContext('2d')!;
  context.strokeStyle = '#b7c8ad';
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
    box(.30, 2.15, .12, cyan, 0, 2.15, .56, tower);
    make(new T.TorusGeometry(1.80, .20, 7, 32), copper, 0, 4.5, .25, tower);
    make(new T.TorusGeometry(1.51, .044, 5, 32), cyan, 0, 4.5, .36, tower);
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
    disk(1.4 + i % 3, .62, h, i % 3 ? 0x536b6c : 0x728a83, -5 - (i % 5), x, z, 5);
  }
  for (let i = 0; i < 11; i++) {
    const cloud = new T.Group();
    cloud.position.set(-40 + i * 8, -8 - i % 3, -23 - 5 * (i % 4));
    for (let j = 0; j < 5; j++) {
      const fluff = make(new T.SphereGeometry(1, 12, 8), 0xc3d3c4, j * 2.3, Math.sin(j) * .8, 0, cloud, false);
      fluff.scale.set(3.6, 1.6 + j % 3 * .4, 3);
    }
    group.add(cloud);
  }

  return (dt: number) => {
    turbines.forEach((fan, index) => { fan.rotation.z += dt * (.55 + .22 * index); });
  };
}
