import * as T from 'three';
import type { PolygonArena } from './arenas';
import { loadArenaArt, type ArenaScenery } from './scenery';

const worlds = {
  caldera: { sky: 0x401b27, horizon: 0xcd5f3b, deep: 0x4f1223, light: 0xff7a26, fog: .015, style: 0 },
  market: { sky: 0x5c638d, horizon: 0xf6a374, deep: 0x8c4c56, light: 0xffdb9c, fog: .017, style: 1 },
  observatory: { sky: 0x171b43, horizon: 0x644670, deep: 0x211c49, light: 0xb48cdb, fog: .014, style: 2 },
} satisfies Record<PolygonArena, { sky: number; horizon: number; deep: number; light: number; fog: number; style: number }>;

export function createArenaWorld(scene: T.Scene, arena: PolygonArena): ArenaScenery {
  const world = worlds[arena];
  const root = new T.Group();
  scene.add(root);
  scene.background = new T.Color(world.horizon);
  scene.fog = new T.FogExp2(new T.Color(world.horizon).lerp(new T.Color(world.sky), .48), world.fog);
  const sky = new T.Mesh(new T.SphereGeometry(102, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { sky: { value: new T.Color(world.sky) }, horizon: { value: new T.Color(world.horizon) },
      halo: { value: new T.Color(world.light) }, night: { value: arena === 'observatory' ? 1 : 0 } },
    vertexShader: `
      varying vec3 ray;
      void main() { ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }
    `,
    fragmentShader: `
      uniform vec3 sky, horizon, halo;
      uniform float night;
      varying vec3 ray;
      void main() {
        vec3 direction = normalize(ray);
        vec3 color = mix(horizon, sky, smoothstep(-.20,.7,direction.y));
        float dotSun = max(0.,dot(direction,normalize(vec3(.33,.16,-1.))));
        color += halo * (.28*pow(dotSun,12.) + .42*smoothstep(.994,.997,dotSun));
        vec2 cell = floor(direction.xy * 270.);
        float star = step(.993,fract(sin(dot(cell, vec2(127.1,311.7)))*43758.5453));
        color += night * star * smoothstep(-.08,.29,direction.y) * .5;
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder = -10;
  root.add(sky);

  const basin = new T.ShaderMaterial({
    toneMapped: false,
    uniforms: { time: { value: 0 }, deep: { value: new T.Color(world.deep) }, light: { value: new T.Color(world.light) },
      horizon: { value: new T.Color(world.horizon) }, style: { value: world.style } },
    vertexShader: `
      varying vec3 point;
      void main() {
        point = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
      }
    `,
    fragmentShader: `
      uniform vec3 deep, light, horizon;
      uniform float time, style;
      varying vec3 point;
      void main() {
        vec2 p = point.xz;
        float w = sin(p.x*.42 + sin(p.y*.54)+time*.35) + .47*sin(p.y*.64-p.x*.28-time*.21);
        float fine = .33*sin(p.y*1.6+p.x*.72+time*.61);
        float heat = 1.-smoothstep(.05,.4,abs(w+fine-.20));
        float cloud = smoothstep(-.75,1.3,w + fine*.45);
        float fade = smoothstep(25.,77.,length(cameraPosition-point));
        vec3 color = deep + light * (style < .5 ? heat*.68 + cloud*.14 : cloud*.14);
        if (style > 1.5) {
          float radius = length(p);
          float pulse = exp(-radius*.17) * pow(.5+.5*sin(radius*3.1-time*1.7),3.);
          color += light * pulse * .32;
        }
        gl_FragColor=vec4(mix(color,horizon,fade*.83),1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const atmosphere = new T.Mesh(new T.PlaneGeometry(178, 160), basin);
  atmosphere.rotation.x = -Math.PI / 2;
  atmosphere.position.set(0, -7.5, -12);
  root.add(atmosphere);
  const ready = loadArenaArt(root, arena);
  return { root, ready, update: dt => { basin.uniforms.time.value += dt; } };
}
