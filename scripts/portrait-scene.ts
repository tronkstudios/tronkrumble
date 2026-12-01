import * as T from 'three';
import { loadFighter } from '../src/models';
import type { FighterId } from '../src/rules';

const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(300, 330, false);
renderer.setClearColor(0, 0);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
const camera = new T.PerspectiveCamera(29, 300 / 330, .1, 25);
const scene = new T.Scene();
scene.add(new T.HemisphereLight(0xffe7d4, 0x733e35, 2.45));
const key = new T.DirectionalLight(0xffdbc0, 3.2);
key.position.set(-4, 6, 6);
const rim = new T.DirectionalLight(0xffae6c, 3);
rim.position.set(6, 2, -4);
scene.add(key, rim);
let previous: Awaited<ReturnType<typeof loadFighter>> | undefined;

export async function portrait(id: FighterId) {
  const subject = await loadFighter(id);
  if (previous) {
    previous.root.removeFromParent();
    previous.skeleton.dispose();
  }
  previous = subject;
  scene.add(subject.root);
  subject.root.rotation.y = -.20;
  subject.preview(.12);
  const framing: Partial<Record<FighterId, number>> = { krakx: 1.08, pico: 1.25, wartis: 1.43 };
  const target = framing[id] ?? 1.45;
  camera.position.set(-.04, target + .24, id === 'krakx' || id === 'burgor' ? 3.93 : 3.42);
  camera.lookAt(0, target, 0);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/webp', .90);
}
