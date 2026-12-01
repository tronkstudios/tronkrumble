import type { Match } from './match';
type Cue = Match['events'][number]['kind'];
let context: AudioContext | undefined;
let master: GainNode;
let noise: AudioBuffer;
let muted = false;

export function unlock() {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : .48;
    master.connect(context.createDynamicsCompressor()).connect(context.destination);
    noise = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
    const wave = noise.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
  }
  void context.resume().catch(() => undefined);
}

export function toggleMute() {
  muted = !muted;
  if (context) master.gain.setTargetAtTime(muted ? 0 : .48, context.currentTime, .02);
  return muted;
}

const cues: Record<Cue, [number, number, number, number]> = {
  jab: [150, 61, .14, 900], heavy: [103, 37, .25, 490], block: [720, 306, .16, 1700],
  parry: [960, 1460, .30, 3000], break: [260, 74, .29, 1300], dodge: [190, 310, .16, 540],
  jump: [186, 420, .18, 430], ko: [125, 45, .34, 560], fall: [510, 93, .38, 310], swing: [160, 240, .09, 770],
};

export function sound(kind: Cue, x: number) {
  if (!context || context.state !== 'running' || muted) return;
  const [from, to, length, cutoff] = cues[kind];
  const t = context.currentTime;
  const pan = context.createStereoPanner();
  pan.pan.value = Math.max(-.7, Math.min(.7, x / 10));
  pan.connect(master);
  const oscillator = context.createOscillator();
  oscillator.type = kind === 'parry' || kind === 'block' ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(from, t);
  oscillator.frequency.exponentialRampToValueAtTime(to, t + length);
  const tone = context.createGain();
  tone.gain.setValueAtTime(.001, t);
  tone.gain.exponentialRampToValueAtTime(kind === 'swing' ? .06 : .34, t + .009);
  tone.gain.exponentialRampToValueAtTime(.001, t + length);
  oscillator.connect(tone).connect(pan);
  oscillator.start(t);
  oscillator.stop(t + length);

  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(cutoff, t);
  filter.frequency.exponentialRampToValueAtTime(cutoff * .55, t + length);
  envelope.gain.setValueAtTime(.25, t);
  envelope.gain.exponentialRampToValueAtTime(.001, t + length);
  source.buffer = noise;
  source.connect(filter).connect(envelope).connect(pan);
  source.start(t);
  source.stop(t + length);
  source.onended = () => pan.disconnect();
}
