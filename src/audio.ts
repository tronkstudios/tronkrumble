import type { Match } from './match';

type Cue = Match['events'][number]['kind'] | 'step' | 'land';
type Voice = {
  body: [from: number, to: number, duration: number, gain: number];
  noise: [frequency: number, duration: number, gain: number, q: number];
};

const cues: Record<Cue, Voice> = {
  jab: { body: [124, 54, .086, .40], noise: [1000, .060, .49, .85] },
  heavy: { body: [113, 37, .168, .66], noise: [670, .116, .71, .72] },
  block: { body: [460, 315, .093, .25], noise: [1930, .086, .37, 2.8] },
  parry: { body: [930, 671, .139, .25], noise: [3400, .140, .34, 3.5] },
  break: { body: [182, 47, .174, .54], noise: [1600, .122, .66, 1.6] },
  dodge: { body: [152, 81, .087, .055], noise: [645, .123, .34, .68] },
  jump: { body: [142, 82, .091, .12], noise: [850, .086, .20, .92] },
  ko: { body: [92, 33, .244, .62], noise: [510, .153, .44, .75] },
  fall: { body: [226, 73, .275, .15], noise: [450, .255, .16, 1.1] },
  swing: { body: [138, 82, .055, .025], noise: [880, .078, .22, .61] },
  step: { body: [96, 58, .048, .090], noise: [680, .053, .11, .77] },
  land: { body: [118, 45, .083, .26], noise: [760, .069, .24, .81] },
};
let context: AudioContext | undefined;
let master: GainNode;
let noise: AudioBuffer;
let muted = false;
let volume = 75;
const volumeGain = () => muted ? 0 : .49 * volume / 75;

export async function unlock() {
  if (!('AudioContext' in window)) return false;
  try {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = volumeGain();
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -15;
      compressor.ratio.value = 6;
      master.connect(compressor).connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    await context.resume();
    return context.state === 'running';
  } catch {
    return false;
  }
}

export function configureAudio(level: number, silent: boolean) {
  volume = level;
  muted = silent;
  if (context) master.gain.setTargetAtTime(volumeGain(), context.currentTime, .02);
}

function tone(c: AudioContext, output: AudioNode, at: number, [from, to, duration, volume]: Voice['body']) {
  const pulse = c.createOscillator(), amp = c.createGain();
  pulse.frequency.setValueAtTime(from, at);
  pulse.frequency.exponentialRampToValueAtTime(to, at + duration);
  amp.gain.setValueAtTime(.001, at);
  amp.gain.linearRampToValueAtTime(volume, at + .004);
  amp.gain.exponentialRampToValueAtTime(.001, at + duration);
  pulse.connect(amp).connect(output);
  pulse.start(at);
  pulse.stop(at + duration);
  return pulse;
}

function grain(c: AudioContext, output: AudioNode, at: number, [frequency, duration, volume, q]: Voice['noise']) {
  const burst = c.createBufferSource(), filter = c.createBiquadFilter(), amp = c.createGain();
  burst.buffer = noise;
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(frequency, at);
  filter.frequency.exponentialRampToValueAtTime(frequency * .55, at + duration);
  amp.gain.setValueAtTime(.001, at);
  amp.gain.linearRampToValueAtTime(volume, at + .005);
  amp.gain.exponentialRampToValueAtTime(.001, at + duration);
  burst.connect(filter).connect(amp).connect(output);
  burst.start(at, Math.random() * .15, duration);
  return burst;
}

function pan(c: AudioContext, amount: number) {
  const panner = c.createStereoPanner();
  panner.pan.value = amount;
  panner.connect(master);
  return panner;
}

export function sound(kind: Cue, x: number) {
  if (!context || context.state !== 'running' || muted) return;
  const { body, noise } = cues[kind];
  const panner = pan(context, Math.max(-.7, Math.min(.7, x / 10)));
  const at = context.currentTime;
  const pulse = tone(context, panner, at, body);
  const texture = grain(context, panner, at, noise);
  if (kind === 'parry') {
    const overtone = tone(context, panner, at + .006, [1450, 1150, .171, .115]);
    overtone.onended = () => panner.disconnect();
  } else (body[2] > noise[1] ? pulse : texture).onended = () => panner.disconnect();
}

export function punchScreen() {
  if (!context || context.state !== 'running' || muted) return;
  const t = context.currentTime;
  tone(context, master, t, [118, 39, .18, .82]);
  const marks: [number, Voice['noise']][] = [
    [0, [630, .105, .68, .65]], [.005, [1760, .058, .26, .65]], [.022, [4900, .094, .42, 2.1]],
    [.055, [6700, .11, .26, 2.1]], [.092, [3650, .14, .16, 2.1]], [.152, [5400, .13, .10, 2.1]],
  ];
  for (const [delay, voice] of marks) {
    const spread = pan(context, delay ? Math.sin(delay * 94) * .55 : 0);
    grain(context, spread, t + delay, voice).onended = () => spread.disconnect();
  }
}

export function drillSound(cue: 'ready' | 'window' | 'success' | 'miss') {
  if (!context || context.state !== 'running' || muted) return;
  const notes: Record<typeof cue, Voice['body']> = {
    ready: [345, 570, .11, .13], window: [740, 985, .10, .17],
    success: [736, 1320, .20, .18], miss: [304, 210, .16, .11],
  };
  tone(context, master, context.currentTime, notes[cue]);
}

export function roundSound(cue: 'goal' | 'win' | 'loss' | 'draw') {
  if (!context || context.state !== 'running' || muted) return;
  const notes = {
    goal: [392, 523.25, 783.99],
    win: [392, 493.88, 587.33, 783.99],
    loss: [392, 349.23, 293.66],
    draw: [349.23, 392, 349.23],
  }[cue];
  const start = context.currentTime;
  notes.forEach((frequency, index) => {
    const duration = index === notes.length - 1 ? .32 : .13;
    tone(context!, master, start + index * .12, [frequency, frequency, duration, .15]);
  });
}

export function countdownSound(go: boolean) {
  if (!context || context.state !== 'running' || muted) return;
  const at = context.currentTime;
  tone(context, master, at, go ? [525, 716, .14, .18] : [260, 186, .09, .16]);
  if (go) tone(context, master, at + .028, [745, 985, .12, .09]);
}

export function sweepSound() {
  const c=context;
  if (!c || c.state !== 'running' || muted) return;
  const start=c.currentTime;
  tone(c,master,start,[303,300,.12,.11]);
  tone(c,master,start+.18,[403,422,.14,.12]);
}
