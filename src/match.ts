import { canBotJumpSweep, hasSweep, survivalSweep, SweepContacts, type Sweep } from './survival-sweep';
import RAPIER from '@dimforge/rapier3d-compat';
import { difficulties, type Difficulty } from './ai';
import { arenaSteering, arenaSupports, dock, dockFloors, footprints, type ArenaId } from './arenas';
import { fields, HILL_RADIUS, Objective } from './objectives';
import { isTeamMode, teamOf } from './rules';
import { DefenseTraining, type DefenseDrill } from './training';
import { attackSpec, BODY_HEIGHT, defenseWindow, hitOutcome, inArc, MAX_HP, profiles, RADIUS, SPAWN_SHIELD_TICKS, SPRINT_MULTIPLIER, STEP, WALK_MULTIPLIER, scoreResult, survivalResult, type ModeId, type Action, type Attack, type FighterId } from './rules';

export type Point = { x: number; y: number; z: number };
export type MoveInput = { x: number; z: number; guard: boolean; sprint?: boolean; action?: Attack | 'dodge' | 'parry' | 'jump' };
export const neutral: MoveInput = { x: 0, z: 0, guard: false };
const INPUT_BUFFER_TICKS = 7;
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
  eliminatedAtTick?: number;
  move?: Move;
  recoil: number;
  lockedUntil: number;
  score: number;
  spawnShield: number;
  respawnAt: number;
  lastHit?: { by: number; tick: number };
  buffered?: { action: NonNullable<MoveInput['action']>; expires: number };
}

export class Match {
  readonly world = new RAPIER.World({ x: 0, y: -23, z: 0 });
  readonly floors: RAPIER.Collider[];
  readonly fighters: Fighter[];
  readonly objective?: Objective;
  readonly training?: DefenseTraining;
  readonly sweepEnabled: boolean;
  private readonly sweepContacts = new SweepContacts();
  private wave?: Sweep;
  readonly events: { kind: Effect; point: Point; angle: number; attack?: Attack; subject?: number; instigator?: number }[] = [];
  tick = 0;
  result: number | null | undefined;
  private readonly botDecision: number[] = [];
  private readonly botDefense: number[] = [];

  constructor(ids: readonly FighterId[], readonly mode: ModeId = 'survival', readonly arena: ArenaId = 'turbine',
    readonly practice = false, drill?: DefenseDrill, readonly difficulty: Difficulty = 'normal') {
    this.world.timestep = STEP;
    this.sweepEnabled = hasSweep(mode,arena,practice,false);
    this.floors = this.createFloors();
    if (isTeamMode(mode)) this.objective = new Objective(mode, arena, this.world);
    this.fighters = ids.map((id, index) => this.spawn(id, index, ids.length));
    if (drill && practice && !this.objective && ids.length === 2) this.training = new DefenseTraining(drill);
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
    if (this.practice) {
      return { x: index === 0 ? (this.mode === 'football' ? -1.82 : -.87) : .87,
        y: BODY_HEIGHT + .03, z: fields[this.arena].z };
    }
    if (this.objective) {
      const team = teamOf(index, total);
      const size = Math.ceil(total / 2);
      const slot = index % size;
      const { goalX, z } = this.objective.field;
      return { x: (team === 0 ? -1 : 1) * goalX * (slot === 0 ? .43 : .65),
        y: BODY_HEIGHT + .03, z: z + (slot === 0 ? 0 : (slot - 2) * 2.45) };
    }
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
    return { id, body, hp: MAX_HP, stamina: 100, angle: Math.atan2(-point.x, (this.objective?.field.z ?? 0) - point.z),
      grounded: false, guard: false, sprinting: false, recoil: 0, lockedUntil: 0, score: 0, respawnAt: 0, spawnShield: 0 };
  }

  private emit(kind: Effect, fighter: Fighter, angle = fighter.angle, attack?: Attack, instigator?: Fighter) {
    this.events.push({ kind, point: fighter.body.translation(), angle, attack, subject: this.fighters.indexOf(fighter),
      instigator: instigator && this.fighters.indexOf(instigator) });
  }

  private prepare(f: Fighter, rival: Fighter | undefined, input: MoveInput, controlled: boolean) {
    if (f.eliminated) return;
    if (f.move && this.tick >= f.move.ends) f.move = undefined;
    if (controlled && input.action) f.buffered = { action: input.action, expires: this.tick + INPUT_BUFFER_TICKS };
    if (f.buffered && this.tick > f.buffered.expires) f.buffered = undefined;
    const action = controlled ? f.buffered?.action : input.action;
    const pos = f.body.translation();
    const ball = this.objective?.ball?.translation();
    const nearBall = ball && (action === 'jab' || action === 'heavy') &&
      Math.hypot(ball.x - pos.x, ball.y - pos.y, ball.z - pos.z) < 3.2;
    const target = (nearBall ? ball : rival?.body.translation()) ?? { x: 0, y: 0, z: 0 };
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
      if ((action === 'jab' || action === 'heavy') && !f.guard) {
        f.buffered = undefined;
        f.spawnShield = 0;
        f.move = { kind: action, since: this.tick, ends: this.tick + attackSpec(action, f.id).frames };
      }
      if (action === 'parry' && f.stamina >= 19) {
        f.buffered = undefined;
        f.stamina -= 19;
        f.move = { kind: 'parry', since: this.tick, ends: this.tick + 27 };
        f.guard = false;
        this.emit('swing', f);
      }
      if (action === 'dodge' && f.stamina >= 24 && f.grounded) {
        f.buffered = undefined;
        f.stamina -= 24;
        f.guard = false;
        f.move = { kind: 'dodge', since: this.tick, ends: this.tick + 24 };
        f.body.setLinvel({ x: (length ? dx : -Math.sin(aim)) * 9, y: vel.y, z: (length ? dz : -Math.cos(aim)) * 9 }, true);
        this.emit('dodge', f);
        return;
      }
      if (action === 'jump' && f.grounded && !f.guard) {
        f.buffered = undefined;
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
    const speed = profiles[f.id].speed * pace * moving * edge * (controlled ? Math.min(1, length) : 1);
    const b = f.body.linvel();
    f.body.setLinvel({ x: b.x + (dx * speed - b.x) * .24 * air, y: b.y,
      z: b.z + (dz * speed - b.z) * .24 * air }, true);
  }

  private attack(f: Fighter, index: number) {
    const move = f.move;
    if (!move || f.eliminated || (move.kind !== 'jab' && move.kind !== 'heavy')) return;
    const age = this.tick - move.since;
    const spec = attackSpec(move.kind, f.id);
    if (age === spec.active) this.emit('swing', f, f.angle, move.kind);
    if (move.landed || age < spec.active || age >= spec.end) return;
    const point = f.body.translation();
    const ball = this.objective?.ball;
    if (ball) {
      const p = ball.translation();
      const dx = p.x - point.x, dz = p.z - point.z, length = Math.hypot(dx, dz);
      if (length > .01 && length <= spec.reach && Math.abs(p.y - point.y) < 1.3 && inArc(dx, dz, f.angle, spec.arc)) {
        const speed = move.kind === 'heavy' ? 21 : 12;
        ball.setLinvel({ x: speed * dx / length, y: move.kind === 'heavy' ? 3.05 : 1.35, z: speed * dz / length }, true);
        move.landed = true;
        this.events.push({ kind: move.kind, point: p, angle: f.angle, attack: move.kind });
        return;
      }
    }
    const candidates = this.fighters.flatMap((other, otherIndex) => {
      if (other === f || other.eliminated || this.tick < other.spawnShield ||
        (this.objective && teamOf(index, this.fighters.length) === teamOf(otherIndex, this.fighters.length))) return [];
      const y = other.body.translation();
      const dx = y.x - point.x, dz = y.z - point.z, distance = Math.hypot(dx, dz);
      if (distance > spec.reach || Math.abs(y.y - point.y) > 1.22 || !inArc(dx, dz, f.angle, spec.arc)) return [];
      const defenseAge = this.tick - (other.move?.since ?? 0);
      if (other.move?.kind === 'dodge' && defenseAge >= 1 && defenseAge <= defenseWindow.dodge) return [];
      const defense = other.move?.kind === 'parry' && defenseAge >= 1 && defenseAge <= defenseWindow.parry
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
    if (this.training && f === this.fighters[1] && other === this.fighters[0]) this.training.trackContact(outcome);
    if (outcome === 'parry') {
      f.move = { kind: 'hurt', since: this.tick, ends: this.tick + 31 };
      f.lockedUntil = this.tick + 31;
      this.emit('parry', other, f.angle, move, f);
      return;
    }
    const blocked = outcome === 'block';
    if (blocked) other.stamina = Math.max(0, other.stamina - (move === 'heavy' ? 34 : 18));
    if (outcome === 'break') other.stamina = 0;
    const wasAlive = other.hp > 0;
    other.hp = Math.max(0, other.hp - (blocked ? 0 : spec.damage));
    this.emit(outcome === 'hit' ? move : outcome, other, f.angle, move, f);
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

  private nearest(fighter: Fighter, index: number) {
    const origin = fighter.body.translation();
    let closest: Fighter | undefined;
    let distance = Infinity;
    for (const [otherIndex, other] of this.fighters.entries()) {
      if (other === fighter || other.eliminated) continue;
      if (this.objective && teamOf(index, this.fighters.length) === teamOf(otherIndex, this.fighters.length)) continue;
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
    if (f.eliminated) return neutral;
    if(this.difficulty!=='rookie' && f.grounded && !f.move && this.tick>=Math.max(f.recoil,f.lockedUntil) &&
       canBotJumpSweep(this.arena,this.wave,b) &&
       (this.difficulty==='expert' || ((this.wave!.cycle+index)%3)!==0))
      return {...neutral,action:'jump'};
    const objective = this.objective;
    const rhythm = difficulties[this.difficulty];
    if (objective?.ball) {
      const ball = objective.ball.translation();
      const team = teamOf(index, this.fighters.length);
      const sign = team === 0 ? 1 : -1;
      const dx = ball.x - b.x, dz = ball.z - b.z;
      const aim = objective.field.z - ball.z;
      const shotZ = Math.max(-1, Math.min(1, aim / Math.max(2, objective.field.goalX - ball.x * sign)));
      const length = Math.hypot(dx, dz);
      const expert = this.difficulty === 'expert';
      const shotRange = expert ? Math.min(2.4, attackSpec('heavy', f.id).reach - .14) : 2.05;
      if (length < shotRange && dx * sign > .40 && Math.abs(dz / Math.abs(dx) - shotZ) < .57) {
        if (this.difficulty === 'rookie') {
          if (f.move || this.tick < (this.botDecision[index] ?? 0)) return neutral;
          this.botDecision[index] = this.tick + rhythm.cooldown;
          return { ...neutral, action: 'jab' };
        }
        return { ...neutral, action: 'heavy' };
      }
      const closer = this.fighters.filter((ally, slot) => {
        if (ally === f || ally.eliminated || teamOf(slot, this.fighters.length) !== team) return false;
        const p = ally.body.translation();
        return p.y >= 0 && Math.hypot(p.x - ball.x, p.z - ball.z) < length;
      }).length;
      if (closer >= 2 && length > 2.3) {
        const edge = objective.field.goalX * .78;
        const lane = ball.z < objective.field.z ? 3.2 : -3.2;
        const x = closer === 2 ? Math.max(-edge, Math.min(edge, ball.x + sign * 2.7)) : -sign * edge;
        const z = objective.field.z + (closer === 2 ? lane : -lane * .45);
        const target = arenaSupports(this.arena, x, z) ? { x, z } : { x, z: objective.field.z };
        if (Math.hypot(target.x - b.x, target.z - b.z) < .6) return neutral;
        return { ...this.steer(b, target), guard: false, sprint: false };
      }
      const behind = { x: ball.x - sign * 1.20, z: ball.z - shotZ * 1.20 };
      if (expert && length > 2.3) {
        const velocity = objective.ball.linvel();
        const lead = .16;
        const ahead = { x: behind.x + velocity.x * lead, z: behind.z + velocity.z * lead };
        if (arenaSupports(this.arena, ahead.x, ahead.z)) return { ...this.steer(b, ahead), guard: false, sprint: true };
      }
      const target = arenaSupports(this.arena, behind.x, behind.z) ? behind : ball;
      return { ...this.steer(b, target), guard: false, sprint: length > (this.difficulty === 'rookie' ? 3.8 : 2.4) };
    }
    if (objective?.mode === 'hill' && (!rival || Math.hypot(b.x, b.z - objective.field.z) > HILL_RADIUS + .4)) {
      const team = teamOf(index, this.fighters.length);
      const slot = index % Math.ceil(this.fighters.length / 2);
      return { ...this.steer(b, { x: (team === 0 ? -1 : 1) * .78, z: objective.field.z + (slot - 1.5) * .48 }), guard: false, sprint: this.difficulty !== 'rookie' };
    }
    if (!rival) return neutral;
    const radial = Math.hypot(b.x, b.z);
    const a = rival.body.translation(), x = a.x - b.x, z = a.z - b.z;
    const range = Math.hypot(x, z);
    if (this.arena === 'turbine' && radial > RADIUS - .85 && (range > 2.0 || x * b.x + z * b.z > 0)) {
      return { x: -b.x, z: -b.z, guard: false };
    }
    if (this.difficulty === 'expert') {
      const defense = this.reactToAttack(index, f, rival, x, z, range);
      if (defense) return defense;
    }
    if (range > Math.min(1.86, 1.76 * profiles[f.id].reach)) {
      return { ...this.steer(b, a), guard: false, sprint: range > rhythm.sprintAt };
    }
    if (this.tick < (this.botDecision[index] ?? index * 6) || f.move) return neutral;
    this.botDecision[index] = this.tick + rhythm.cooldown + (Math.floor(this.tick / 8 + index * 17) % rhythm.variation);
    const pattern = (Math.floor(this.tick / 29) + index * 2) % 5;
    if (this.difficulty === 'rookie') return { ...neutral, action: pattern === 0 ? 'heavy' : 'jab' };
    return { ...neutral, action: pattern < 3 ? 'heavy' : pattern === 4 && rival.move?.kind === 'heavy' ? 'parry' : 'jab' };
  }

  private reactToAttack(index: number, fighter: Fighter, rival: Fighter, x: number, z: number, range: number): MoveInput | undefined {
    const move = rival.move;
    if (fighter.move || this.tick < fighter.lockedUntil || fighter.stamina < 19 || !move || move.landed ||
      (move.kind !== 'heavy' && move.kind !== 'jab')) return;
    const age = this.tick - move.since;
    const strike = attackSpec(move.kind, rival.id);
    // Solo valora ataques visibles que ya han empezado y podrían alcanzarle.
    if (age < 5 || age >= strike.end || strike.active - age > 5 || range > strike.reach ||
      !inArc(-x, -z, rival.angle, strike.arc) || !inArc(x, z, fighter.angle, .12)) return;
    const choice = (Math.floor(move.since / 7) + index * 3) % 8;
    if (choice >= 5) return;
    if (this.tick < (this.botDefense[index] ?? 0)) return;
    if (choice < 2 && age < strike.active) {
      this.botDefense[index] = this.tick + 78;
      return { ...neutral, action: 'parry' };
    }
    if (fighter.stamina >= (move.kind === 'heavy' ? 34 : 19)) {
      // Mantén la guardia durante la ventana de impacto si no hay contacto.
      this.botDecision[index] = Math.max(this.botDecision[index] ?? 0, move.since + strike.end + 14);
      return { ...neutral, guard: true };
    }
  }

  private steer(from: Point, to: Pick<Point, 'x' | 'z'>) {
    return this.arena === 'turbine' ? { x: to.x - from.x, z: to.z - from.z } : arenaSteering(this.arena, from, to);
  }

  private respawn(fighter: Fighter, index: number) {
    const total = this.fighters.length;
    if (this.practice || this.mode === 'football') {
      this.place(fighter, this.spawnPoint(index, total));
      return;
    }
    const threats = this.fighters.filter(other => other !== fighter && !other.eliminated).map(other => other.body.translation());
    const clearance = (point: Point) => Math.min(...threats.map(p => Math.hypot(p.x - point.x, p.z - point.z)));
    const points = this.fighters.flatMap((_, slot) => {
      const seat = (slot + index) % total;
      return this.objective && teamOf(seat, total) !== teamOf(index, total) ? [] : [this.spawnPoint(seat, total)];
    });
    const at = points.sort((a, b) => clearance(b) - clearance(a))[0];
    this.place(fighter, at);
  }

  private place(fighter: Fighter, at: Point) {
    fighter.body.setTranslation(at, true);
    fighter.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    fighter.body.setEnabled(true);
    Object.assign(fighter, { hp: MAX_HP, stamina: 100, angle: Math.atan2(-at.x, (this.objective?.field.z ?? 0) - at.z), guard: false, grounded: false, sprinting: false,
      eliminated: undefined, eliminatedAtTick: undefined, move: undefined, recoil: 0, lockedUntil: 0, spawnShield: this.tick + SPAWN_SHIELD_TICKS,
      respawnAt: 0, lastHit: undefined, buffered: undefined });
  }

  private trainingInputs(input: MoveInput = neutral): readonly [MoveInput, MoveInput] {
    const training = this.training!;
    if (training.advance(this.tick, this.fighters[1].id)) {
      this.fighters.forEach((fighter, index) => {
        this.place(fighter, this.spawnPoint(index, this.fighters.length));
        fighter.spawnShield = 0;
        fighter.score = 0;
      });
    }
    if (training.phase === 'result') return [neutral, neutral];
    const action = input.action === 'dodge' || input.action === 'parry' ? input.action : undefined;
    training.trackInput(this.tick, input.guard, action);
    // During preparation capture early inputs without letting them change the starting distance.
    const defense = training.phase === 'ready' ? undefined : action;
    const movement = defense === 'dodge' ? input : neutral;
    return [
      { x: movement.x, z: movement.z, guard: input.guard, action: defense },
      { ...neutral, action: training.attackAt(this.tick) },
    ];
  }

  step(first: MoveInput | readonly (MoveInput | undefined)[], second?: MoveInput) {
    if (this.result !== undefined) return;
    this.tick++;
    this.wave = this.sweepEnabled ? survivalSweep(this.arena,this.tick) : undefined;
    const supplied = Array.isArray(first) ? first : [first as MoveInput, second];
    const inputs = this.training ? this.trainingInputs(supplied[0]) : supplied;
    this.fighters.forEach((f, index) => {
      if (this.mode !== 'survival' && f.eliminated && this.tick >= f.respawnAt) this.respawn(f, index);
      const rival = this.nearest(f, index);
      const input = inputs[index];
      this.prepare(f, rival, input ?? (this.practice ? neutral : this.bot(index, rival)), input !== undefined);
    });
    const playerMove = this.fighters[0]?.move;
    if (this.training && playerMove?.kind === 'dodge' && playerMove.since === this.tick) this.training.trackDodge(this.tick);
    const candidates = this.fighters.map((fighter, index) => this.attack(fighter, index));
    for (const hit of candidates) if (hit) this.resolve(hit);
    this.training?.finishAttempt(this.tick);
    const oldBall = this.objective?.ball?.translation();
    this.world.step();
    if(this.wave)this.sweepContacts.apply(this.arena,this.tick,this.wave,this.fighters);
    for (const f of this.fighters) {
      if (f.eliminated) continue;
      const pos = f.body.translation();
      const reason = f.hp <= 0 ? 'ko' : pos.y < -5.2 ? 'fall' : undefined;
      if (!reason) continue;
      f.eliminated = reason;
      f.eliminatedAtTick = this.tick;
      f.move = { kind: 'ko', since: this.tick, ends: this.tick + 34 };
      f.guard = f.sprinting = false;
      f.respawnAt = this.tick + 105;
      f.body.setEnabled(false);
      const scorer = f.lastHit && this.tick - f.lastHit.tick < 240 ? this.fighters[f.lastHit.by] : undefined;
      if (scorer) scorer.score++;
      this.emit(reason, f, f.angle, undefined, scorer);
    }
    if (this.objective) {
      const goal = this.objective.update(oldBall, this.fighters.map(f => ({ position: f.body.translation(), playing: !f.eliminated })));
      if (!this.practice) this.result = this.objective.result(this.tick, this.fighters.length);
      if (goal !== undefined && this.result === undefined) {
        this.fighters.forEach((f, index) => this.place(f, this.spawnPoint(index, this.fighters.length)));
      }
      return;
    }
    if (this.practice) return;
    this.result = this.mode === 'score' ? scoreResult(this.fighters.map(f => f.score), this.tick)
      : survivalResult(this.fighters.map(f => !f.eliminated));
  }
}
