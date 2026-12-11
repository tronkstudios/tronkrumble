export type Attack = 'jab' | 'heavy';
export type Action = Attack | 'dodge' | 'parry' | 'hurt' | 'ko';
export const roster = ['bronko', 'pico', 'rusty', 'bur', 'rexx', 'krakx', 'wartis', 'burgor', 'lornton'] as const;
export type FighterId = typeof roster[number];
export const STEP = 1 / 60;
export const ARENA_SCALE = 1.6;
export const TURBINE_RADIUS = 8.5;
export const RADIUS = TURBINE_RADIUS * ARENA_SCALE;
export const WALK_MULTIPLIER = .49;
export const SPRINT_MULTIPLIER = 1.28;
export const MAX_HP = 100;
export const BODY_HEIGHT = .94;
export const defenseWindow = { parry: 9, dodge: 11 } as const;

export const profiles: Record<FighterId, { label: string; speed: number; reach: number; rhythm: number; force: number }> = {
  bronko: { label: 'Martillazo', speed: 5.2, reach: 1.02, rhythm: 1.08, force: 1.10 },
  pico: { label: 'Patada veloz', speed: 6.6, reach: 1.02, rhythm: .88, force: .89 },
  rusty: { label: 'Directo largo', speed: 5.7, reach: 1.15, rhythm: 1.05, force: .94 },
  bur: { label: 'Patadas rápidas', speed: 5.6, reach: .95, rhythm: .91, force: 1.02 },
  rexx: { label: 'Gancho', speed: 6, reach: 1.03, rhythm: 1, force: 1 },
  krakx: { label: 'Codazo', speed: 5.8, reach: .90, rhythm: .94, force: 1.13 },
  wartis: { label: 'Patada zurda', speed: 6.3, reach: 1.05, rhythm: .94, force: .92 },
  burgor: { label: 'Doble impacto', speed: 5, reach: 1.04, rhythm: 1.13, force: 1.18 },
  lornton: { label: 'Barrido amplio', speed: 5.9, reach: 1.14, rhythm: 1.10, force: .98 },
};

const attacks = {
  jab: { frames: 23, active: 9, damage: 11, reach: 2.15, arc: .38, force: 3.2, lift: .5 },
  heavy: { frames: 46, active: 20, damage: 24, reach: 2.55, arc: .24, force: 7.8, lift: 3.3 },
};

export function attackSpec(kind: Attack, id: FighterId) {
  const move = attacks[kind];
  const profile = profiles[id];
  const frames = Math.round(move.frames * profile.rhythm);
  const active = Math.round(move.active * profile.rhythm);
  return { ...move, frames, active, end: active + 4, reach: move.reach * profile.reach, force: move.force * profile.force };
}

export function inArc(dx: number, dz: number, facing: number, cosine: number) {
  return dx * Math.sin(facing) + dz * Math.cos(facing) >= Math.hypot(dx, dz) * cosine;
}

export function hitOutcome(kind: Attack, frontal: boolean, defense: 'none' | 'block' | 'parry', stamina: number): 'hit' | 'block' | 'parry' | 'break' {
  if (!frontal) return 'hit';
  if (defense === 'parry') return 'parry';
  if (defense === 'block') return stamina >= (kind === 'heavy' ? 34 : 18) ? 'block' : 'break';
  return 'hit';
}

export function survivalResult(alive: readonly boolean[]) {
  const survivors = alive.flatMap((isAlive, index) => isAlive ? [index] : []);
  if (survivors.length > 1) return undefined;
  return survivors[0] ?? null;
}

export const PARTY_SIZE = 8;
export const SPAWN_SHIELD_TICKS = 40;
export const modes = {
  survival: { name: 'Supervivencia', description: 'Gana el último en pie. Salta el barrido para recuperar resistencia o bloquéalo.' },
  score: { name: 'Refriega', description: 'Reaparece y suma 5 eliminaciones antes que los demás.' },
  football: { name: 'Fútbol', description: 'Golpea el balón. El primer equipo en marcar 3 goles gana.' },
  hill: { name: 'Rey de la Colina', description: 'Domina la zona con tu equipo durante 25 segundos.' },
} as const;
export type ModeId = keyof typeof modes;
export type TeamMode = 'football' | 'hill';
export const isTeamMode = (mode: ModeId): mode is TeamMode => mode === 'football' || mode === 'hill';
export const teamNames = ['Equipo Azul', 'Equipo Ámbar'] as const;
export const teamOf = (index: number, total: number) => index < Math.ceil(total / 2) ? 0 : 1;
export const GOAL_TARGET = 3;
export const HILL_TARGET = 25 * 60;
export const SCORE_GOAL = 5;
export const ROUND_LIMIT = 150 * 60;

export function scoreResult(scores: readonly number[], tick: number, goal = SCORE_GOAL, limit = ROUND_LIMIT) {
  const best = Math.max(...scores);
  if (best < goal && tick < limit) return undefined;
  const winners = scores.flatMap((score, index) => score === best ? [index] : []);
  return winners.length === 1 ? winners[0] : null;
}
