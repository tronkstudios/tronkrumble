import * as T from 'three';
import { loadFighter } from '../src/models';
import type { FighterId } from '../src/rules';

const width = 384;
const height = 416;
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height, false);
renderer.setClearColor(0, 0);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const camera = new T.PerspectiveCamera(30, width / height, .1, 25);
const scene = new T.Scene();
scene.add(new T.HemisphereLight(0xffe9d4, 0x6a3842, 1.85));
const key = new T.DirectionalLight(0xffd9b2, 3.5);
key.position.set(-4, 5, 6);
const rim = new T.DirectionalLight(0xffa663, 4.1);
rim.position.set(4, 3, -5);
scene.add(key, rim);

const framing: Record<FighterId, { focus: number; distance: number; yaw: number; clip: 'idle' | 'block'; beat: number }> = {
  bronko:  { focus: 1.53, distance: 3.32, yaw: -.30, clip: 'block', beat: .12 },
  pico:    { focus: 1.34, distance: 3.42, yaw:  .21, clip: 'idle',  beat: .16 },
  rusty:   { focus: 1.44, distance: 3.24, yaw: -.28, clip: 'block', beat: .10 },
  bur:     { focus: 1.48, distance: 3.10, yaw:  .19, clip: 'idle',  beat: .17 },
  rexx:    { focus: 1.45, distance: 3.27, yaw: -.21, clip: 'idle',  beat: .11 },
  krakx:   { focus: 1.22, distance: 3.59, yaw:  .20, clip: 'idle',  beat: .13 },
  wartis:  { focus: 1.51, distance: 3.58, yaw: -.13, clip: 'idle',  beat: .14 },
  burgor:  { focus: 1.38, distance: 3.51, yaw: -.30, clip: 'idle',  beat: .11 },
  lornton: { focus: 1.40, distance: 3.38, yaw: -.20, clip: 'idle',  beat: .15 },
};

function layer() {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d')!;
}
const mask = layer();
const output = layer();
let previous: Awaited<ReturnType<typeof loadFighter>> | undefined;

export async function portrait(id: FighterId) {
  const subject = await loadFighter(id);
  if (previous) {
    previous.root.removeFromParent();
    previous.skeleton.dispose();
  }
  previous = subject;
  scene.add(subject.root);
  const { focus, distance, yaw, clip, beat } = framing[id];
  subject.root.rotation.y = yaw;
  subject.preview(beat, clip);
  camera.position.set(0, focus + .18, distance);
  camera.lookAt(0, focus, 0);
  renderer.render(scene, camera);

  mask.clearRect(0, 0, width, height);
  mask.drawImage(renderer.domElement, 0, 0);
  mask.globalCompositeOperation = 'source-in';
  mask.fillStyle = '#2c171d';
  mask.fillRect(0, 0, width, height);
  mask.globalCompositeOperation = 'source-over';
  output.clearRect(0, 0, width, height);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    output.drawImage(mask.canvas, 4 * Math.cos(angle), 4 * Math.sin(angle));
  }
  output.drawImage(renderer.domElement, 0, 0);
  return output.canvas.toDataURL('image/webp', .91);
}
