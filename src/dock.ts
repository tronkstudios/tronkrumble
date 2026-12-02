import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ARENA_SCALE } from './rules';

const sceneFile = import.meta.env.BASE_URL + 'arenas/darsena-ambar.glb';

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

export function createDock(scene: T.Scene): ArenaScenery {
  const root = new T.Group();
  scene.add(root);
  scene.background = new T.Color(0x171b35);
  scene.fog = new T.FogExp2(0x24203b, .018);

  const halo = new T.Mesh(new T.SphereGeometry(100, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec3 look;
      void main() {
        look = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 look;
      void main() {
        vec3 ray = normalize(look);
        float air = smoothstep(-.25, .48, ray.y);
        float glimmer = pow(max(0., dot(ray,normalize(vec3(.30,.23,-1.)))), 15.);
        vec3 sky = mix(vec3(.145,.101,.164), vec3(.022,.035,.086), air);
        gl_FragColor = vec4(sky + vec3(.079,.029,.010)*glimmer, 1.);
        #include <colorspace_fragment>
      }
    `,
  }));
  halo.renderOrder = -10;
  root.add(halo);
  const moon = new T.Mesh(new T.SphereGeometry(3, 32, 20),
    new T.MeshBasicMaterial({ color: 0xf6d0a6, fog: false, toneMapped: false }));
  moon.position.set(13, 11.6, -45);
  root.add(moon);
  const stars = new T.BufferGeometry();
  const skyPoints: number[] = [];
  for (let i = 0; i < 122; i++) {
    const u = (i * .618034) % 1;
    const v = (i * .381967 + (i % 9) * .173) % 1;
    skyPoints.push(-65 + 130 * u, 3 + 30 * v, -52 - 6 * (i % 7));
  }
  stars.setAttribute('position', new T.Float32BufferAttribute(skyPoints, 3));
  root.add(new T.Points(stars, new T.PointsMaterial({ size: .13, color: 0xf1dfd4, fog: false })));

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
        float waves = sin(p.y*1.35 + sin(p.x*.62+time*.13)*1.5 + time*.78)
          + .65*sin(p.y*2.7 + p.x*.38 - time*.55)
          + .27*sin(p.y*5.4 - p.x*.62 + time*.95);
        float foam = smoothstep(1.0,1.77,waves);
        float cloud = .56 + .44*sin(p.x*.21+sin(p.y*.19));
        float distanceFog = smoothstep(15.,69.,length(cameraPosition-world));
        float reflection = exp(-abs(p.x - 9. - sin(p.y*.42 + time*.2)*1.3)*.26)
          * smoothstep(.34,1.75,waves) * exp(-abs(p.y+14.)*.026);
        vec3 base = vec3(.027,.039,.079) + foam*cloud*vec3(.041,.045,.080);
        vec3 color = mix(base,vec3(.091,.072,.126),distanceFog*.74) + reflection*vec3(.21,.105,.049);
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const surface = new T.Mesh(new T.PlaneGeometry(185, 165), water);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, -7.9, -17);
  root.add(surface);
  for (const sign of [-1, 1]) {
    const lamp = new T.PointLight(0xffa15c, 28, 12, 2);
    lamp.position.set(sign * 4.05 * ARENA_SCALE, 1.15, -2.47 * ARENA_SCALE);
    root.add(lamp);
  }

  const ready = new GLTFLoader().loadAsync(sceneFile).then(asset => {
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
  return { root, update: (dt: number) => { water.uniforms.time.value += dt; }, ready };
}
