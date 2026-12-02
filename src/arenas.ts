import { ARENA_SCALE, RADIUS } from './rules';

export const arenas = {
  turbine: { name: 'La Turbina', description: 'Plataforma circular · borde abierto' },
  dock: { name: 'Dársena de Ámbar', description: 'Dos muelles · paso estrecho' },
} as const;
export type ArenaId = keyof typeof arenas;

export const dock = {
  bridge: { x: 0, width: 7.2 * ARENA_SCALE, depth: 4.4 * ARENA_SCALE },
  wings: [
    { x: -6.5 * ARENA_SCALE, width: 5.8 * ARENA_SCALE, depth: 10.8 * ARENA_SCALE },
    { x: 6.5 * ARENA_SCALE, width: 5.8 * ARENA_SCALE, depth: 10.8 * ARENA_SCALE },
  ],
  thickness: .85,
  spawns: [
    [-7.2, 0], [-5.9, 3.2], [-5.9, -3.2], [-1.6, 0],
    [7.2, 0], [5.9, -3.2], [5.9, 3.2], [1.6, 0],
  ].map(([x, z]) => [x * ARENA_SCALE, z * ARENA_SCALE] as const),
} as const;

export const dockFloors = [...dock.wings, dock.bridge];

export function arenaSupports(id: ArenaId, x: number, z: number) {
  if (id === 'turbine') return Math.hypot(x, z) <= RADIUS;
  return dockFloors.some(floor => Math.abs(x - floor.x) <= floor.width / 2 && Math.abs(z) <= floor.depth / 2);
}

export function dockSteering(from: { x: number; z: number }, to: { x: number; z: number }) {
  const edge = dock.bridge.width / 2;
  const lane = dock.bridge.depth / 2 - .72;
  const wingDepth = dock.wings[0].depth / 2;
  const outer = dock.wings[1].x + dock.wings[1].width / 2;
  const side = Math.sign(from.x) || 1;
  const sameWing = from.x * side >= edge && to.x * side >= edge;
  if (!arenaSupports('dock', from.x, from.z)) {
    const hasWing = Math.abs(from.x) >= edge - .2;
    return {
      x: (hasWing ? side * dock.wings[1].x : from.x) - from.x,
      z: Math.max(-lane, Math.min(lane, from.z)) - from.z,
    };
  }
  if (!sameWing && Math.abs(from.x) >= edge && Math.abs(from.z) > lane) {
    return { x: side * Math.max(edge + .72, Math.min(outer - .7, Math.abs(from.x))) - from.x, z: -from.z };
  }
  const depth = sameWing ? wingDepth - .58 : lane;
  return {
    x: Math.max(-outer + .55, Math.min(outer - .55, to.x)) - from.x,
    z: Math.max(-depth, Math.min(depth, to.z)) - from.z,
  };
}
