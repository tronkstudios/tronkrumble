import RAPIER from '@dimforge/rapier3d-compat';
import type { ArenaId } from './arenas';
import type { Point } from './match';
import { BODY_HEIGHT, GOAL_TARGET, HILL_TARGET, scoreResult, teamOf, type TeamMode } from './rules';

export const BALL_RADIUS = .47;
export const GOAL_HALF_WIDTH = 2.45;
export const GOAL_HEIGHT = 2.25;
export const HILL_RADIUS = 2.8;

export const fields = {
  turbine: { goalX: 10.6, z: 0 }, dock: { goalX: 12.6, z: 0 },
  caldera: { goalX: 13.1, z: 0 }, market: { goalX: 12.4, z: 0 },
  observatory: { goalX: 9.7, z: -8.1 },
} satisfies Record<ArenaId, { goalX: number; z: number }>;

type Participant = { position: Point; playing: boolean };

export class Objective {
  readonly points: [number, number] = [0, 0];
  readonly ball?: RAPIER.RigidBody;
  readonly field: typeof fields[ArenaId];
  controller: 0 | 1 | null = null;

  constructor(readonly mode: TeamMode, arena: ArenaId, world: RAPIER.World) {
    this.field = fields[arena];
    if (mode === 'football') {
      this.ball = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCanSleep(false)
        .setLinearDamping(.67).setAngularDamping(.8).setCcdEnabled(true));
      world.createCollider(RAPIER.ColliderDesc.ball(BALL_RADIUS).setDensity(.38).setFriction(.34).setRestitution(.45), this.ball);
      this.resetBall();
      for (const sign of [-1, 1]) {
        const x = sign * this.field.goalX;
        for (const edge of [-1, 1]) {
          world.createCollider(RAPIER.ColliderDesc.cylinder(GOAL_HEIGHT / 2, .13)
            .setTranslation(x, GOAL_HEIGHT / 2, this.field.z + edge * GOAL_HALF_WIDTH));
        }
        world.createCollider(RAPIER.ColliderDesc.cuboid(.115, .08, GOAL_HALF_WIDTH + .13)
          .setTranslation(x, GOAL_HEIGHT, this.field.z));
      }
    }
  }

  resetBall() {
    if (!this.ball) return;
    this.ball.setTranslation({ x: 0, y: BALL_RADIUS + .12, z: this.field.z }, true);
    this.ball.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.ball.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  update(before: Point | undefined, players: readonly Participant[]) {
    if (this.ball && before) {
      const p = this.ball.translation();
      for (const team of [0, 1] as const) {
        const sign = team === 0 ? 1 : -1;
        const plane = this.field.goalX + BALL_RADIUS;
        if (before.x * sign >= plane || p.x * sign < plane) continue;
        const t = (sign * plane - before.x) / (p.x - before.x);
        const y = before.y + (p.y - before.y) * t;
        const z = before.z + (p.z - before.z) * t;
        if (y < BALL_RADIUS * .5 || y > GOAL_HEIGHT - BALL_RADIUS || Math.abs(z - this.field.z) > GOAL_HALF_WIDTH - BALL_RADIUS) continue;
        this.points[team]++;
        this.resetBall();
        return team;
      }
      if (p.y < -3.4 || Math.abs(p.x) > this.field.goalX + BALL_RADIUS) this.resetBall();
    } else if (this.mode === 'hill') {
      const present = [0, 0];
      players.forEach(({ position: p, playing }, i) => {
        if (playing && Math.abs(p.y - BODY_HEIGHT) <= .52 && Math.hypot(p.x, p.z - this.field.z) <= HILL_RADIUS) {
          present[teamOf(i, players.length)]++;
        }
      });
      this.controller = present[0] === present[1] ? null : present[0] > present[1] ? 0 : 1;
      if (this.controller !== null) this.points[this.controller]++;
    }
  }

  result(tick: number, total: number) {
    const winner = scoreResult(this.points, tick, this.mode === 'football' ? GOAL_TARGET : HILL_TARGET);
    return winner === 1 ? Math.ceil(total / 2) : winner;
  }
}
