import type { FighterId } from './rules';

type Entrance = {
  clip: string;
  duration: number;
  yaw: number;
  breath: number;
  sway: number;
};

// Los clips pertenecen a cada modelo. El encuadre y la respiración completan
// el gesto de entrada y le dan un ritmo propio a la espera del selector.
export const entrances = {
  bronko:  { clip: 'heavy', duration: 1.16, yaw: -.38, breath: 3.2, sway: .028 },
  pico:    { clip: 'jab',   duration:  .62, yaw:  .40, breath: 2.2, sway: .040 },
  rusty:   { clip: 'parry', duration:  .76, yaw: -.24, breath: 3.7, sway: .016 },
  bur:     { clip: 'dodge', duration:  .84, yaw:  .50, breath: 2.9, sway: .038 },
  rexx:    { clip: 'block', duration:  .92, yaw: -.50, breath: 3.0, sway: .027 },
  krakx:   { clip: 'jump',  duration:  .88, yaw:  .32, breath: 2.6, sway: .032 },
  wartis:  { clip: 'walk',  duration:  .94, yaw: -.32, breath: 2.5, sway: .043 },
  burgor:  { clip: 'heavy', duration: 1.34, yaw:  .52, breath: 3.9, sway: .021 },
  lornton: { clip: 'run',   duration:  .79, yaw: -.44, breath: 3.4, sway: .031 },
} satisfies Record<FighterId, Entrance>;

// Coordenadas de los párpados sobre los retratos, en una cuadrícula de 180 × 195.
type Lid = [x: number, y: number, width: number, height: number, tilt: number, tint: string];

export const portraitLids: Record<FighterId, Lid[]> = {
  bronko:  [[88, 69, 13, 9, 18, '#ae707b']],
  pico:    [[60, 85, 15, 11, 25, '#a74528'], [81, 85, 15, 11, -25, '#a74528']],
  rusty:   [[74, 69, 19, 13, 18, '#55262a'], [97, 68, 16, 13, -22, '#55262a']],
  bur:     [[98, 91, 16, 10, 23, '#cf8549']],
  rexx:    [[82, 50, 16, 9, -36, '#b84b29']],
  krakx:   [[72, 81, 19, 11, 24, '#bc362c'], [105, 80, 16, 11, -24, '#bc362c']],
  wartis:  [[59, 57, 12, 12, 29, '#9e732d'], [92, 54, 22, 16, -35, '#a17626']],
  burgor:  [[68, 76, 11, 7, 16, '#b96334'], [82, 73, 16, 8, -20, '#b96334']],
  lornton: [[66, 59, 14, 8, 24, '#b86d42'], [89, 59, 17, 8, -28, '#b86d42']],
};
