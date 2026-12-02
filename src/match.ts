import RAPIER from '@dimforge/rapier3d-compat';
import { arenaSteering, arenaSupports, dock, dockFloors, footprints, type ArenaId } from './arenas';
import { attackSpec, BODY_HEIGHT, hitOutcome, inArc, MAX_HP, profiles, RADIUS, SPAWN_SHIELD_TICKS, SPRINT_MULTIPLIER, STEP, WALK_MULTIPLIER, scoreResult, survivalResult, type ModeId, type Action, type Attack, type FighterId } from './rules';

export type Point = { x: number; y: number; z: number };
export type MoveInput = { x: number; z: number; guard: boolean; sprint?: boolean; action?: Attack | 'dodge' | 'parry' | 'jump' };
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
  sprinting: boolean;
  eliminated?: Elimination;
  move?: Move;
  recoil: number;
  lockedUntil: number;
  score: number;
  spawnShield: number;
  respawnAt: number;
  lastHit?: { by: number; tick: number };
}

export class Match {
  readonly world = new RAPIER.World({ x: 0, y: -23, z: 0 });
  readonly floors: RAPIER.Collider[];
  readonly fighters: Fighter[];
  readonly events: { kind: Effect; point: Point; angle: number; attack?: Attack }[] = [];
  tick = 0;
  result: number | null | undefined;
  private readonly botDecision: number[] = [];

  constructor(ids: readonly FighterId[], readonly mode: ModeId = 'survival', readonly arena: ArenaId = 'turbine') {
    this.world.timestep = STEP;
    this.floors = this.createFloors();
    this.fighters = ids.map((id, index) => this.spawn(id, index, ids.length));
  }

  private createFloors() {
    if (this.arena === 'turbine') return [this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(.58, RADIUS).setTranslation(0, -.58, 0).setFriction(.35))];
    if (this.arena === 'dock') return dockFloors.map(floor => this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(floor.width / 2, dock.thickness / 2, floor.depth / 2)
        .setTranslation(floor.x, -dock.thickness / 2, 0).setFriction(.35)));
    return footprints[this.arena].floors.map(polygon => {
      const vertices = new Float32Array(polygon.flatMap(([x, z]) => [x, 0, z, x, -.85, z]));
      const floor = RAPIER.ColliderDesc.convexHull(vertices);
      if (!floor) throw new Error('Superficie de arena inválida: ' + this.arena);
      return this.world.createCollider(floor.setFriction(.35));
    });
  }

  private spawnPoint(index: number, total: number) {
    if (this.arena !== 'turbine') {
      const spawns = this.arena === 'dock' ? dock.spawns : footprints[this.arena].spawns;
      const [x, z] = spawns[Math.floor(index * spawns.length / total)];
      return { x, y: BODY_HEIGHT + .03, z };
    }
    const angle = -Math.PI / 2 + index * Math.PI * 2 / total;
    const ring = total === 2 ? 2.35 : RADIUS * .61;
    return { x: Math.sin(angle) * ring, y: BODY_HEIGHT + .03, z: Math.cos(angle) * ring };
  }

  private spawn(id: FighterId, index: number, total: number): Fighter {
    const point = this.spawnPoint(index, total);
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(point.x, point.y, point.z).lockRotations().setCcdEnabled(true));
    this.world.createCollider(RAPIER.ColliderDesc.capsule(.54, .40).setFriction(.13).setDensity(1), body);
    return { id, body, hp: MAX_HP, stamina: 100, angle: Math.atan2(-point.x, -point.z),
      grounded: false, guard: false, sprinting: false, recoil: 0, lockedUntil: 0, score: 0, respawnAt: 0, spawnShield: 0 };
  }

  private emit(kind: Effect, fighter: Fighter, angle = fighter.angle, attack?: Attack) {
    this.events.push({ kind, point: fighter.body.translation(), angle, attack });
  }

  private prepare(f: Fighter, rival: Fighter | undefined, input: MoveInput) {
    if (f.eliminated) return;
    if (f.move && this.tick >= f.move.ends) f.move = undefined;
    const pos = f.body.translation();
    const target = rival?.body.translation() ?? { x: 0, y: 0, z: 0 };
    const vel = f.body.linvel();
    const ray = new RAPIER.Ray(pos, { x: 0, y: -1, z: 0 });
    const overFloor = arenaSupports(this.arena, pos.x, pos.z);
    // Convex ray casts can report a contact just beyond a beveled edge.
    f.grounded = overFloor && pos.y >= BODY_HEIGHT - .18 && vel.y <= .2 &&
      this.floors.some(floor => floor.castRay(ray, BODY_HEIGHT + .13, true) >= 0);
    const available = !f.move && this.tick >= f.lockedUntil;
    f.guard = available && input.guard && f.stamina >= 1;
    f.sprinting = false;
    const aim = Math.atan2(target.x - pos.x, target.z - pos.z);
    const length = Math.hypot(input.x, input.z);
    const dx = length ? input.x / length : 0;
    const dz = length ? input.z / length : 0;
    if (available) {
      f.angle = length && !f.guard ? Math.atan2(dx, dz) : aim;
      if ((input.action === 'jab' || input.action === 'heavy') && !f.guard) {
        f.spawnShield = 0;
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
    f.sprinting = f.grounded && moving === 1 && length > .01 && Boolean(input.sprint);
    const pace = f.sprinting || (!f.grounded && Boolean(input.sprint)) ? SPRINT_MULTIPLIER : WALK_MULTIPLIER;
    const air = f.grounded ? 1 : .22;
    const edge = overFloor ? 1 : .38;
    const speed = profiles[f.id].speed * pace * moving * edge;
    const b = f.body.linvel();
    f.body.setLinvel({ x: b.x + (dx * speed - b.x) * .24 * air, y: b.y,
      z: b.z + (dz * speed - b.z) * .24 * air }, true);
  }

  private attack(f: Fighter) {
    const move = f.move;
    if (!move || f.eliminated || (move.kind !== 'jab' && move.kind !== 'heavy')) return;
    const age = this.tick - move.since;
    const spec = attackSpec(move.kind, f.id);
    if (age === spec.active) this.emit('swing', f, f.angle, move.kind);
    if (move.landed || age < spec.active || age >= spec.end) return;
    const point = f.body.translation();
    const candidates = this.fighters.flatMap(other => {
      if (other === f || other.eliminated || this.tick < other.spawnShield) return [];
      const y = other.body.translation();
      const dx = y.x - point.x, dz = y.z - point.z, distance = Math.hypot(dx, dz);
      if (distance > spec.reach || Math.abs(y.y - point.y) > 1.22 || !inArc(dx, dz, f.angle, spec.arc)) return [];
      const defenseAge = this.tick - (other.move?.since ?? 0);
      if (other.move?.kind === 'dodge' && defenseAge >= 1 && defenseAge < 12) return [];
      const defense = other.move?.kind === 'parry' && defenseAge >= 1 && defenseAge <= 9
        ? 'parry' : other.guard ? 'block' : 'none';
      return [{ f, other, move: move.kind as Attack, spec, dx, dz, distance, outcome: hitOutcome(
        move.kind as Attack, inArc(-dx, -dz, other.angle, .12), defense, other.stamina) }];
    });
    const target = candidates.sort((a, b) => a.distance - b.distance)[0];
    if (target) move.landed = true;
    return target;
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
    const wasAlive = other.hp > 0;
    other.hp = Math.max(0, other.hp - (blocked ? 0 : spec.damage));
    this.emit(outcome === 'hit' ? move : outcome, other, f.angle, move);
    const force = spec.force * (blocked ? .23 : 1 + (100 - other.hp) / 135);
    const fallbackX = Math.sin(f.angle), fallbackZ = Math.cos(f.angle);
    other.body.setLinvel({ x: (distance ? dx / distance : fallbackX) * force,
      y: spec.lift * (blocked ? 0 : 1), z: (distance ? dz / distance : fallbackZ) * force }, true);
    other.recoil = this.tick + (blocked ? 7 : move === 'heavy' ? 25 : 11);
    if (!blocked) {
      if (wasAlive) other.lastHit = { by: this.fighters.indexOf(f), tick: this.tick };
      other.guard = false;
      other.move = { kind: 'hurt', since: this.tick, ends: this.tick + (outcome === 'break' ? 38 : 21) };
    }
  }

  private nearest(fighter: Fighter) {
    const origin = fighter.body.translation();
    let closest: Fighter | undefined;
    let distance = Infinity;
    for (const other of this.fighters) {
      if (other === fighter || other.eliminated) continue;
      const point = other.body.translation();
      if (point.y < 0 && origin.y >= 0) continue;
      const gap = Math.hypot(point.x - origin.x, point.y - origin.y, point.z - origin.z);
      if (gap < distance) {
        closest = other;
        distance = gap;
      }
    }
    return closest;
  }

  private bot(index: number, rival: Fighter | undefined): MoveInput {
    const f = this.fighters[index], b = f.body.translation();
    if (f.eliminated || !rival) return neutral;
    const radial = Math.hypot(b.x, b.z);
    const a = rival.body.translation(), x = a.x - b.x, z = a.z - b.z;
    const range = Math.hypot(x, z);
    if (this.arena === 'turbine' && radial > RADIUS - .85 && (range > 2.0 || x * b.x + z * b.z > 0)) {
      return { x: -b.x, z: -b.z, guard: false };
    }
    if (range > Math.min(1.86, 1.76 * profiles[f.id].reach)) {
      return { ...(this.arena === 'turbine' ? { x, z } : arenaSteering(this.arena, b, a)), guard: false, sprint: range > 3 };
    }
    if (this.tick < (this.botDecision[index] ?? index * 6) || f.move) return neutral;
    this.botDecision[index] = this.tick + 31 + (Math.floor(this.tick / 8 + index * 17) % 25);
    const pattern = (Math.floor(this.tick / 29) + index * 2) % 5;
    return { ...neutral, action: pattern < 3 ? 'heavy' : pattern === 4 && rival.move?.kind === 'heavy' ? 'parry' : 'jab' };
  }

  private respawn(fighter: Fighter, index: number) {
    const threats = this.fighters.filter(other => other !== fighter && !other.eliminated).map(other => other.body.translation());
    const total = this.fighters.length;
    const clearance = (point: Point) => Math.min(...threats.map(p => Math.hypot(p.x - point.x, p.z - point.z)));
    const points = this.fighters.map((_, slot) => this.spawnPoint((slot + index) % total, total));
    const at = points.sort((a, b) => clearance(b) - clearance(a))[0];
    fighter.body.setTranslation(at, true);
    fighter.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    fighter.body.setEnabled(true);
    Object.assign(fighter, { hp: MAX_HP, stamina: 100, angle: Math.atan2(-at.x, -at.z), guard: false, grounded: false, sprinting: false,
      eliminated: undefined, move: undefined, recoil: 0, lockedUntil: 0, spawnShield: this.tick + SPAWN_SHIELD_TICKS, respawnAt: 0, lastHit: undefined });
  }

  step(first: MoveInput | readonly (MoveInput | undefined)[], second?: MoveInput) {
    if (this.result !== undefined) return;
    this.tick++;
    const inputs = Array.isArray(first) ? first : [first as MoveInput, second];
    this.fighters.forEach((f, index) => {
      if (this.mode === 'score' && f.eliminated && this.tick >= f.respawnAt) this.respawn(f, index);
      const rival = this.nearest(f);
      this.prepare(f, rival, inputs[index] ?? this.bot(index, rival));
    });
    const candidates = this.fighters.map(fighter => this.attack(fighter));
    for (const hit of candidates) if (hit) this.resolve(hit);
    this.world.step();
    for (const f of this.fighters) {
      if (f.eliminated) continue;
      const pos = f.body.translation();
      const reason = f.hp <= 0 ? 'ko' : pos.y < -5.2 ? 'fall' : undefined;
      if (!reason) continue;
      f.eliminated = reason;
      f.move = { kind: 'ko', since: this.tick, ends: this.tick + 34 };
      f.guard = f.sprinting = false;
      f.respawnAt = this.tick + 105;
      f.body.setEnabled(false);
      if (f.lastHit && this.tick - f.lastHit.tick < 240) this.fighters[f.lastHit.by].score++;
      this.emit(reason, f);
    }
    this.result = this.mode === 'score' ? scoreResult(this.fighters.map(f => f.score), this.tick)
      : survivalResult(this.fighters.map(f => !f.eliminated));
  }
}
