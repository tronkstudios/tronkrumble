import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dock, dockFloors } from './arenas';

export function createDock(scene: T.Scene) {
  const root = new T.Group();
  scene.add(root);
  scene.background = new T.Color(0x191b31);
  scene.fog = new T.FogExp2(0x272136, .026);

  const batches = new Map<T.Material, T.BufferGeometry[]>();
  const standard = (color: number, emissive = 0, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness: .8, metalness, emissive, emissiveIntensity: .7 });
  const timber = [0x755545, 0x80604d, 0x87634d, 0x6e5144].map(color => standard(color));
  const beam = standard(0x342d37), iron = standard(0x302a3c, 0, .23);
  const brass = standard(0xbd8254, 0x381a07, .25);
  const posts = standard(0x5e4145), stone = standard(0x373043);
  const light = standard(0xffaf50, 0xff8a30);
  const trim = standard(0xe9aa62, 0x50200b);

  function batch(geometry: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, angle = 0) {
    geometry.rotateY(angle).translate(x, y, z);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(geometry);
  }
  function box(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    batch(new T.BoxGeometry(w, h, d), mat, x, y, z, angle);
  }
  function lantern(x: number, y: number, z: number, scale = 1) {
    box(iron, x, y - .38 * scale, z, .46 * scale, .11 * scale, .46 * scale);
    box(light, x, y - .13 * scale, z, .31 * scale, .47 * scale, .31 * scale);
    for (const dx of [-.20, .20]) for (const dz of [-.20, .20]) {
      box(iron, x + dx * scale, y - .1 * scale, z + dz * scale, .048 * scale, .60 * scale, .048 * scale);
    }
    batch(new T.ConeGeometry(.38 * scale, .23 * scale, 4), brass, x, y + .30 * scale, z, Math.PI / 4);
  }

  for (const [section, floor] of dockFloors.entries()) {
    const { x, width, depth } = floor;
    const frameHeight = dock.thickness - .064;
    box(beam, x, -dock.thickness + frameHeight / 2, 0, width, frameHeight, depth);
    const count = Math.ceil(width / .45);
    const plank = width / count;
    for (let i = 0; i < count; i++) {
      box(timber[(i * 3 + section + (i % 5)) % timber.length], x + (i + .5) * plank - width / 2,
        -.028, 0, plank - .035, .056, depth - .096);
    }
    for (const side of [-1, 1]) {
      box(brass, x, -.16, side * (depth / 2 - .05), width, .13, .11);
      box(iron, x, -.54, side * (depth / 2 - .06), width, .2, .14);
      for (let dx = -.5 * width + .28; dx < .5 * width; dx += .69) {
        box(trim, x + dx, .006, side * (depth / 2 - .24), .18, .012, .085, -.29);
      }
    }
    if (section < 2) {
      for (const dx of [-2.3, 2.3]) for (const z of [-4.6, 4.6]) {
        box(posts, x + dx, -4.5, z, .72, 7.7, .72);
        box(brass, x + dx, -.96, z, .8, .16, .8);
      }
      box(brass, x, .005, 0, 3.3, .01, .034);
      box(brass, x, .005, 0, .034, .01, 3.3);
      for (const dx of [-1, 1]) {
        box(trim, x + dx * 1.12, .005, 0, .29, .012, .29, Math.PI / 4);
      }
    }
  }

  for (const x of [-4.05, 4.05]) for (const z of [-2.47, 2.47]) lantern(x, -.1, z, .66);
  for (const side of [-1, 1]) {
    const x = side * 11.7;
    // The massive winches sit over the water. Their silhouettes frame the two ends of the deck.
    for (const dx of [-1.4, 1.4]) {
      for (const z of [-7, -10.5]) box(iron, x + dx, -.2, z, .74, 11.9, .74);
      box(posts, x + dx, 5.13, -8.7, .69, .86, 5.4);
      box(brass, x + dx, 5.64, -8.7, .59, .13, 5.4);
    }
    box(iron, x - side * .75, 4.82, -6.2, 6.3, .67, .64);
    box(posts, x - side * 1.08, 4.30, -6.2, 4.65, .21, .29);
    const hook = x - side * 3.35;
    box(iron, hook, 3.45, -6.19, .071, 2.6, .071);
    lantern(hook, 2.1, -6.19, 1.42);
    box(iron, x, 1, -9.1, 3.65, .38, 4.9);
    for (const dx of [-1, 1]) lantern(x + dx, 2.2, -9.6, .9);
  }
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * 4.8, z = -23 - (i % 4) * 3.3;
    const h = 2.5 + (i * 7 % 13) * .34;
    box(stone, x, h / 2 - 7, z, 2.2 + i % 3, h, 2.8);
    batch(new T.ConeGeometry(2.6, 1.8, 4), beam, x, h - 6.1, z, Math.PI / 4);
    if (i % 3 !== 2) box(light, x + .32, h - 7.4, z + 1.43, .22, .47, .08);
  }
  for (const [material, pieces] of batches) {
    const mesh = new T.Mesh(mergeGeometries(pieces)!, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    pieces.forEach(piece => piece.dispose());
  }

  const moon = new T.Mesh(new T.SphereGeometry(3.2, 24, 16),
    new T.MeshBasicMaterial({ color: 0xf6d0a6, fog: false, toneMapped: false }));
  moon.position.set(13, 12.5, -46);
  root.add(moon);
  const starPositions = [];
  for (let i = 0; i < 100; i++) {
    const u = (i * .618034) % 1;
    const v = (i * .381967 + (i % 9) * .173) % 1;
    starPositions.push(-65 + 130 * u, 3 + 30 * v, -52 - 6 * (i % 7));
  }
  const stars = new T.BufferGeometry();
  stars.setAttribute('position', new T.Float32BufferAttribute(starPositions, 3));
  root.add(new T.Points(stars, new T.PointsMaterial({ size: .13, color: 0xe9c9b9, fog: false })));

  const water = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec3 world;
      void main() {
        vec2 p = world.xz;
        float ripples = sin(p.y * 1.65 + sin(p.x * .27) * 1.4 + time * .8);
        float fine = sin(p.y * 3.2 - p.x * .18 - time * .63);
        float crest = smoothstep(.60,1.58,ripples + .6 * fine);
        vec3 midnight = vec3(.022, .026, .054);
        vec3 reflection = vec3(.090, .073, .127);
        float light = exp(-abs(p.x - 6. + sin(p.y * .38) * 1.5) * .38)
          * smoothstep(.25, .95, ripples) * exp(-abs(p.y + 6.) * .043);
        vec3 color = mix(midnight, reflection, crest * .6) + light * vec3(.21, .10, .032);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const surface = new T.Mesh(new T.PlaneGeometry(180, 160), water);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, -7.9, -17);
  root.add(surface);
  return { root, update: (dt: number) => { water.uniforms.time.value += dt; } };
}
