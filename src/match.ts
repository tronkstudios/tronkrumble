import RAPIER from '@dimforge/rapier3d-compat';
import { attackSpec, BODY_HEIGHT, hitOutcome, inArc, MAX_HP, profiles, RADIUS, STEP, survivalResult, type Action, type Attack, type FighterId } from './rules';

type Point = { x: number; y: number; z: number };
export type MoveInput = { x: number; z: number; guard: boolean; action?: Attack | 'dodge' | 'parry' | 'jump' };
export const neutral: MoveInput = { x: 0, z: 0, guard: false };
type Effect = 'jab' | 'heavy' | 'block' | 'parry' | 'break' | 'dodge' | 'jump' | 'ko' | 'fall' | 'swing';
type Elimination = 'ko' | 'fall';
type Move = { kind: Action; since: number; ends: number; landed?: boolean };
export interface Fighter {
  id: FighterId;
  body: RAPIER.RigidBody;
  hp: number;
  stamina: number;
  angle: number;
  guard: boolean;
  grounded: boolean;
  eliminated?: Elimination;
  move?: Move;
  recoil: number;
  lockedUntil: number;
}

export class Match {
  readonly world = new RAPIER.World({ x: 0, y: -23, z: 0 });
  readonly floor: RAPIER.Collider;
  readonly fighters: [Fighter, Fighter];
  readonly events: { kind: Effect; point: Point; angle: number; attack?: Attack }[] = [];
  tick = 0;
  result: number | null | undefined;
  private botDecision = 0;

  constructor(ids: [FighterId, FighterId]) {
    this.world.timestep = STEP;
    this.floor = this.world.createCollider(RAPIER.ColliderDesc.cylinder(.58, RADIUS)
      .setTranslation(0, -.58, 0).setFriction(.35));
    this.fighters = [this.spawn(ids[0], -2.35), this.spawn(ids[1], 2.35)];
  }

  private spawn(id: FighterId, x: number): Fighter {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, BODY_HEIGHT + .03, 0).lockRotations().setCcdEnabled(true));
    this.world.createCollider(RAPIER.ColliderDesc.capsule(.54, .40).setFriction(.13).setDensity(1), body);
    return { id, body, hp: MAX_HP, stamina: 100, angle: x < 0 ? Math.PI / 2 : -Math.PI / 2,
      grounded: false, guard: false, recoil: 0, lockedUntil: 0 };
  }

  private emit(kind: Effect, fighter: Fighter, angle = fighter.angle, attack?: Attack) {
    this.events.push({ kind, point: fighter.body.translation(), angle, attack });
  }

  private prepare(f: Fighter, rival: Fighter, input: MoveInput) {
    if (f.eliminated) return;
    if (f.move && this.tick >= f.move.ends) f.move = undefined;
    const pos = f.body.translation();
    const target = rival.body.translation();
    const vel = f.body.linvel();
    const radial = Math.hypot(pos.x, pos.z);
    const ray = new RAPIER.Ray(pos, { x: 0, y: -1, z: 0 });
    f.grounded = vel.y <= .2 && this.floor.castRay(ray, BODY_HEIGHT + .13, true) >= 0;
    const available = !f.move && this.tick >= f.lockedUntil;
    f.guard = available && input.guard && f.stamina >= 1;
    const aim = Math.atan2(target.x - pos.x, target.z - pos.z);
    const length = Math.hypot(input.x, input.z);
    const dx = length ? input.x / length : 0;
    const dz = length ? input.z / length : 0;
    if (available) {
      f.angle = length && !f.guard ? Math.atan2(dx, dz) : aim;
      if ((input.action === 'jab' || input.action === 'heavy') && !f.guard) {
        f.move = { kind: input.action, since: this.tick, ends: this.tick + attackSpec(input.action, f.id).frames };
      }
      if (input.action === 'parry' && f.stamina >= 19) {
        f.stamina -= 19;
        f.move = { kind: 'parry', since: this.tick, ends: this.tick + 27 };
        f.guard = false;
        this.emit('swing', f);
      }
      if (input.action === 'dodge' && f.stamina >= 24 && f.grounded) {
        f.stamina -= 24;
        f.guard = false;
        f.move = { kind: 'dodge', since: this.tick, ends: this.tick + 24 };
        f.body.setLinvel({ x: (length ? dx : -Math.sin(aim)) * 9, y: vel.y, z: (length ? dz : -Math.cos(aim)) * 9 }, true);
        this.emit('dodge', f);
        return;
      }
      if (input.action === 'jump' && f.grounded && !f.guard) {
        f.grounded = false;
        f.body.setLinvel({ x: vel.x, y: 8.1, z: vel.z }, true);
        this.emit('jump', f);
      }
    }
    if (!f.guard && !f.move) f.stamina = Math.min(100, f.stamina + .38);
    if (this.tick < f.recoil || (f.move?.kind === 'dodge' && this.tick - f.move.since < 14)) return;
    const moving = f.guard ? .34 : f.move ? .18 : 1;
    const air = f.grounded ? 1 : .22;
    const edge = radial > RADIUS && !f.grounded ? .38 : 1;
    const speed = profiles[f.id].speed * moving * edge;
    const b = f.body.linvel();
    f.body.setLinvel({ x: b.x + (dx * speed - b.x) * .24 * air, y: b.y,
      z: b.z + (dz * speed - b.z) * .24 * air }, true);
  }

  private attack(f: Fighter, other: Fighter) {
    const move = f.move;
    if (!move || f.eliminated || other.eliminated || (move.kind !== 'jab' && move.kind !== 'heavy')) return;
    const age = this.tick - move.since;
    const spec = attackSpec(move.kind, f.id);
    if (age === spec.active) this.emit('swing', f, f.angle, move.kind);
    if (move.landed || age < spec.active || age >= spec.end) return;
    const x = f.body.translation(), y = other.body.translation();
    const dx = y.x - x.x, dz = y.z - x.z;
    const distance = Math.hypot(dx, dz);
    if (distance > spec.reach || Math.abs(y.y - x.y) > 1.22 || !inArc(dx, dz, f.angle, spec.arc)) return;
    const defenseAge = this.tick - (other.move?.since ?? 0);
    if (other.move?.kind === 'dodge' && defenseAge >= 1 && defenseAge < 12) return;
    move.landed = true;
    const defense = other.move?.kind === 'parry' && defenseAge >= 1 && defenseAge <= 9 ? 'parry' : other.guard ? 'block' : 'none';
    return { f, other, move: move.kind, spec, dx, dz, distance, outcome: hitOutcome(
      move.kind, inArc(-dx, -dz, other.angle, .12), defense, other.stamina) };
  }

  private resolve(hit: NonNullable<ReturnType<Match['attack']>>) {
    const { f, other, move, spec, dx, dz, distance, outcome } = hit;
    if (outcome === 'parry') {
      f.move = { kind: 'hurt', since: this.tick, ends: this.tick + 31 };
      f.lockedUntil = this.tick + 31;
      this.emit('parry', other, f.angle, move);
      return;
    }
    const blocked = outcome === 'block';
    if (blocked) other.stamina = Math.max(0, other.stamina - (move === 'heavy' ? 34 : 18));
    if (outcome === 'break') other.stamina = 0;
    other.hp = Math.max(0, other.hp - (blocked ? 0 : spec.damage));
    this.emit(outcome === 'hit' ? move : outcome, other, f.angle, move);
    const force = spec.force * (blocked ? .23 : 1 + (100 - other.hp) / 135);
    const fallbackX = Math.sin(f.angle), fallbackZ = Math.cos(f.angle);
    other.body.setLinvel({ x: (distance ? dx / distance : fallbackX) * force,
      y: spec.lift * (blocked ? 0 : 1), z: (distance ? dz / distance : fallbackZ) * force }, true);
    other.recoil = this.tick + (blocked ? 7 : move === 'heavy' ? 25 : 11);
    if (!blocked) {
      other.guard = false;
      other.move = { kind: 'hurt', since: this.tick, ends: this.tick + (outcome === 'break' ? 38 : 21) };
    }
  }

  private bot(): MoveInput {
    const [player, bot] = this.fighters;
    const a = player.body.translation(), b = bot.body.translation();
    if (Math.hypot(b.x, b.z) > RADIUS - .9) return { x: -b.x, z: -b.z, guard: false };
    const x = a.x - b.x, z = a.z - b.z;
    const range = Math.hypot(x, z);
    if (range > 1.85) return { x, z, guard: false };
    if (this.tick < this.botDecision || bot.move) return neutral;
    this.botDecision = this.tick + 40 + (Math.floor(this.tick / 8) % 17);
    const pattern = Math.floor(this.tick / 29) % 5;
    return { ...neutral, action: pattern < 2 ? 'heavy' : pattern === 4 && player.move?.kind === 'heavy' ? 'parry' : 'jab' };
  }

  step(first: MoveInput, second?: MoveInput) {
    if (this.result !== undefined) return;
    this.tick++;
    const [a, b] = this.fighters;
    this.prepare(a, b, first);
    this.prepare(b, a, second ?? this.bot());
    // Resolve from the same pre-impact snapshot so simultaneous hits can trade.
    const candidates = [this.attack(a, b), this.attack(b, a)];
    for (const hit of candidates) if (hit) this.resolve(hit);
    this.world.step();
    for (const f of this.fighters) {
      if (f.eliminated) continue;
      const pos = f.body.translation();
      const reason = f.hp <= 0 ? 'ko' : pos.y < -5.2 ? 'fall' : undefined;
      if (!reason) continue;
      f.eliminated = reason;
      f.move = { kind: 'ko', since: this.tick, ends: this.tick + 34 };
      f.guard = false;
      this.emit(reason, f);
    }
    this.result = survivalResult(this.fighters.map(f => !f.eliminated));
  }
}
