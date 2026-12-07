import { PARTY_SIZE, SPAWN_SHIELD_TICKS, type Action } from './rules';
import type { Match, MoveInput, Point } from './match';

export type FrameFighter = {
  p: Point; v: Point; hp: number; stamina: number; angle: number; score: number;
  guard: boolean; grounded: boolean; sprinting?: boolean; shieldUntil?: number;
  lost?: 'ko' | 'fall'; move?: { kind: Action; since: number; ends: number };
};
type ObjectiveFrame = { points: [number, number]; controller: 0 | 1 | null; ball?: Point };
export type Frame = { tick: number; ended: boolean; winner: number | null; fighters: FrameFighter[]; effects: Match['events']; objective?: ObjectiveFrame };
export type WireInput = MoveInput & { seq: number };

const moves = ['jab', 'heavy', 'dodge', 'parry', 'jump'];
const actions = [...moves, 'hurt', 'ko'];
const effects = [...actions, 'block', 'break', 'fall', 'swing'];

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined;
}
function bounded(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}
function point(value: unknown) {
  const p = record(value);
  return p && bounded(p.x, -100, 100) && bounded(p.y, -120, 120) && bounded(p.z, -100, 100);
}

export function readInput(value: unknown): WireInput | undefined {
  const input = record(value);
  if (!input || !bounded(input.x, -1, 1) || !bounded(input.z, -1, 1) || typeof input.guard !== 'boolean'
    || (input.sprint !== undefined && typeof input.sprint !== 'boolean')
    || !bounded(input.seq, 0, Number.MAX_SAFE_INTEGER) || !Number.isInteger(input.seq)
    || (input.action !== undefined && !moves.includes(String(input.action)))) return;
  return { x: input.x, z: input.z, guard: input.guard, sprint: input.sprint === true, seq: input.seq, action: input.action as MoveInput['action'] };
}
export function readFrame(value: unknown): Frame | undefined {
  const data = record(value);
  if (!data || !bounded(data.tick, 0, 10000000) || !Number.isInteger(data.tick) || typeof data.ended !== 'boolean'
    || (data.winner !== null && (!bounded(data.winner, 0, PARTY_SIZE - 1) || !Number.isInteger(data.winner)))
    || !Array.isArray(data.fighters) || data.fighters.length !== PARTY_SIZE
    || !Array.isArray(data.effects) || data.effects.length > 100) return;
  if (data.objective !== undefined) {
    const o = record(data.objective);
    if (!o || !Array.isArray(o.points) || o.points.length !== 2 ||
      o.points.some(p => !bounded(p, 0, 9000) || !Number.isInteger(p)) ||
      (o.controller !== null && o.controller !== 0 && o.controller !== 1) ||
      (o.ball !== undefined && !point(o.ball))) return;
  }
  for (const raw of data.fighters) {
    const f = record(raw);
    if (!f || !point(f.p) || !point(f.v) || !bounded(f.hp, 0, 100) || !bounded(f.stamina, 0, 100)
      || !bounded(f.angle, -Math.PI, Math.PI) || !bounded(f.score, 0, 999)
      || typeof f.grounded !== 'boolean' || typeof f.guard !== 'boolean'
      || (f.sprinting !== undefined && typeof f.sprinting !== 'boolean')
      || (f.shieldUntil !== undefined && (!bounded(f.shieldUntil, data.tick + 1, data.tick + SPAWN_SHIELD_TICKS) || !Number.isInteger(f.shieldUntil)))
      || (f.lost !== undefined && f.lost !== 'ko' && f.lost !== 'fall')) return;
    if (f.move !== undefined) {
      const move = record(f.move);
      if (!move || !actions.includes(String(move.kind)) || !bounded(move.since, 0, data.tick)
        || !bounded(move.ends, move.since + 1, data.tick + 180)) return;
    }
  }
  for (const raw of data.effects) {
    const effect = record(raw);
    if (!effect || !effects.includes(String(effect.kind)) || !point(effect.point) || !bounded(effect.angle, -Math.PI, Math.PI)
      || [effect.subject, effect.instigator].some(slot => slot !== undefined && (!bounded(slot, 0, PARTY_SIZE - 1) || !Number.isInteger(slot)))
      || (effect.attack !== undefined && effect.attack !== 'jab' && effect.attack !== 'heavy')) return;
  }
  return value as Frame;
}
export function snapshot(match: Match, events: Match['events']): Frame {
  return {
    tick: match.tick, ended: match.result !== undefined, winner: match.result ?? null,
    objective: match.objective && {
      points: [...match.objective.points], controller: match.objective.controller, ball: match.objective.ball?.translation(),
    },
    fighters: match.fighters.map(f => ({
      p: f.body.translation(), v: f.body.linvel(), hp: f.hp, stamina: f.stamina, angle: f.angle, score: f.score,
      guard: f.guard, grounded: f.grounded, sprinting: f.sprinting, lost: f.eliminated, move: f.move ? { ...f.move } : undefined,
      shieldUntil: !f.eliminated && f.spawnShield > match.tick ? f.spawnShield : undefined,
    })),
    effects: events.slice(-100),
  };
}
export function installFrame(match: Match, frame: Frame) {
  match.tick = frame.tick;
  match.result = frame.ended ? frame.winner : undefined;
  if (match.objective && frame.objective) {
    const { points, controller, ball } = frame.objective;
    match.objective.points[0] = points[0];
    match.objective.points[1] = points[1];
    match.objective.controller = controller;
    if (ball) match.objective.ball?.setTranslation(ball, true);
  }
  frame.fighters.forEach((source, i) => {
    const f = match.fighters[i];
    const alive = !source.lost;
    if (f.body.isEnabled() !== alive) f.body.setEnabled(alive);
    f.body.setTranslation(source.p, true);
    f.body.setLinvel(source.v, true);
    Object.assign(f, { hp: source.hp, stamina: source.stamina, angle: source.angle, score: source.score,
      guard: source.guard, grounded: source.grounded, sprinting: source.sprinting === true,
      eliminated: source.lost, move: source.move, spawnShield: source.shieldUntil ?? 0 });
  });
}
