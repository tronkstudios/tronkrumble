import * as T from 'three';
import { arenaSupports, type ArenaId } from './arenas';
import type { Objective } from './objectives';
import { BALL_RADIUS, GOAL_HALF_WIDTH, GOAL_HEIGHT, HILL_RADIUS } from './objectives';
import { disposeScenery } from './scenery';

export const teamColors = [0x65bafa, 0xffae51] as const;

export function createObjectiveArt(objective: Objective, arena: ArenaId) {
  const root = new T.Group();
  const z = objective.field.z;
  if (!objective.ball) {
    const material = new T.MeshBasicMaterial({ color: 0xffddaa, transparent: true, opacity: .8 });
    const boundary = new T.Mesh(new T.RingGeometry(HILL_RADIUS - .11, HILL_RADIUS, 72), material);
    const inset = new T.Mesh(new T.CircleGeometry(HILL_RADIUS - .13, 72),
      new T.MeshBasicMaterial({ color: 0xffddaa, transparent: true, opacity: .13, depthWrite: false }));
    for (const mesh of [boundary, inset]) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(0, .041, z);
      root.add(mesh);
    }
    return { root, update() {
      const color = objective.controller === null ? 0xffddaa : teamColors[objective.controller];
      material.color.setHex(color);
      inset.material.color.setHex(color);
    }, dispose: () => disposeScenery(root) };
  }
  const ball = new T.Mesh(new T.IcosahedronGeometry(BALL_RADIUS, 1), new T.MeshStandardMaterial({ color: 0xffedc4, roughness: .48 }));
  const band = new T.Mesh(new T.TorusGeometry(BALL_RADIUS - .012, .023, 6, 32), new T.MeshBasicMaterial({ color: 0xad3f24 }));
  band.rotation.x = .55;
  ball.add(band);
  ball.castShadow = true;
  const landingMarker = new T.Mesh(new T.RingGeometry(.42, .48, 36),
    new T.MeshBasicMaterial({ color: 0xffe6a3, transparent: true, opacity: .8, depthWrite: false }));
  landingMarker.rotation.x = -Math.PI / 2;
  root.add(ball, landingMarker);
  for (const sign of [-1, 1]) {
    const color = teamColors[sign < 0 ? 0 : 1];
    const x = sign * objective.field.goalX;
    const frame = new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .24, metalness: .28 });
    for (const edge of [-1, 1]) {
      const pole = new T.Mesh(new T.CylinderGeometry(.13, .13, GOAL_HEIGHT, 12), frame);
      pole.position.set(x, GOAL_HEIGHT / 2, z + edge * GOAL_HALF_WIDTH);
      root.add(pole);
    }
    const bar = new T.Mesh(new T.BoxGeometry(.23, .16, GOAL_HALF_WIDTH * 2 + .26), frame);
    bar.position.set(x, GOAL_HEIGHT, z);
    root.add(bar);
    const net = new T.Mesh(new T.PlaneGeometry(GOAL_HALF_WIDTH * 2, GOAL_HEIGHT, 12, 6),
      new T.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: .37, side: T.DoubleSide }));
    net.rotation.y = Math.PI / 2;
    net.position.set(x + sign * .85, GOAL_HEIGHT / 2, z);
    root.add(net);
  }
  return { root, update() {
    const p = objective.ball!.translation();
    ball.position.set(p.x, p.y, p.z);
    const height = Math.max(0, p.y - BALL_RADIUS);
    landingMarker.visible = height > .25 && arenaSupports(arena, p.x, p.z);
    if (landingMarker.visible) {
      landingMarker.position.set(p.x, .045, p.z);
      landingMarker.scale.setScalar(1 + Math.min(height, 4) * .15);
    }
    ball.rotation.z = p.x / BALL_RADIUS;
    ball.rotation.x = p.z / BALL_RADIUS;
  }, dispose: () => disposeScenery(root) };
}
