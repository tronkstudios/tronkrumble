import { ARENA_SCALE, RADIUS } from './rules';

export const arenas = {
  turbine: { name: 'La Turbina', description: 'Plataforma circular · borde abierto' },
  dock: { name: 'Dársena de Ámbar', description: 'Dos muelles · paso estrecho' },
  caldera: { name: 'Caldera del Sol', description: 'Forja volcánica · arena alargada' },
  market: { name: 'Mercado del Vendaval', description: 'Azotea del bazar · terrazas biseladas' },
  observatory: { name: 'Observatorio del Eclipse', description: 'Anillo astronómico · caída central' },
} as const;
export type ArenaId = keyof typeof arenas;
export type PolygonArena = Exclude<ArenaId, 'turbine' | 'dock'>;
type Vertex = readonly [number, number];
type Footprint = { outline: readonly Vertex[]; hole?: readonly Vertex[]; floors: readonly (readonly Vertex[])[]; spawns: readonly Vertex[] };

function octagon(radius: number): Vertex[] {
  return Array.from({ length: 8 }, (_, i) => {
    const angle = (i + .5) * Math.PI / 4;
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  });
}

const outside = octagon(15.7), inside = octagon(4.5);
const caldera: Vertex[] = [[-16,-5], [-11,-10], [10,-10], [16,-5], [16,5], [11,10], [-10,10], [-16,5]];
const market: Vertex[] = [[-15,-7], [-8,-11], [10,-11], [15,-5], [15,6], [8,11], [-12,11], [-16,5]];
export const footprints: Record<PolygonArena, Footprint> = {
  caldera: { outline: caldera, floors: [caldera], spawns: [[-11,0],[-7,-6],[0,-6],[7,-6],[11,0],[7,6],[0,6],[-7,6]] },
  market: { outline: market, floors: [market], spawns: [[-11,2],[-9,-4],[-3,-7],[4,-7],[10,-3],[10,4],[4,7],[-5,7]] },
  observatory: {
    outline: outside, hole: inside,
    floors: outside.map((start, i) => {
      const end = (i + 1) % outside.length;
      return [start, outside[end], inside[end], inside[i]];
    }),
    spawns: octagon(10.2),
  },
};

function within(polygon: readonly Vertex[], x: number, z: number, margin = 0) {
  return polygon.every(([ax, az], i) => {
    const [bx, bz] = polygon[(i + 1) % polygon.length];
    return (bx - ax) * (z - az) - (bz - az) * (x - ax) >= margin * Math.hypot(bx - ax, bz - az) - 1e-8;
  });
}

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
  if (id === 'dock') return dockFloors.some(floor => Math.abs(x - floor.x) <= floor.width / 2 && Math.abs(z) <= floor.depth / 2);
  const { outline, hole } = footprints[id];
  return within(outline, x, z) && (!hole || !within(hole, x, z, 1e-6));
}

type XZ = { x: number; z: number };

export function arenaSteering(id: Exclude<ArenaId, 'turbine'>, from: XZ, to: XZ): XZ {
  if (id === 'dock') return dockSteering(from, to);
  const { outline } = footprints[id];
  let x = to.x, z = to.z;
  if (!within(outline, x, z, .65)) {
    let low = 0, high = 1;
    for (let i = 0; i < 9; i++) {
      const middle = (low + high) / 2;
      if (within(outline, x * middle, z * middle, .65)) low = middle;
      else high = middle;
    }
    x *= low;
    z *= low;
  }
  if (id === 'observatory') {
    const angle = Math.atan2(from.z, from.x);
    const targetAngle = Math.atan2(z, x);
    const delta = Math.atan2(Math.sin(targetAngle - angle), Math.cos(targetAngle - angle));
    const dx = x - from.x, dz = z - from.z;
    const approach = Math.min(1, Math.max(0, -(from.x * dx + from.z * dz) / Math.max(.001, dx * dx + dz * dz)));
    if (Math.hypot(from.x + dx * approach, from.z + dz * approach) < 5.2) {
      const next = angle + Math.sign(delta) * Math.min(.60, Math.abs(delta));
      x = Math.cos(next) * 8.6;
      z = Math.sin(next) * 8.6;
    }
  }
  return { x: x - from.x, z: z - from.z };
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
