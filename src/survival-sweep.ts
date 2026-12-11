import { arenaSupports, type ArenaId } from './arenas';
import { BODY_HEIGHT, defenseWindow, RADIUS, STEP, type ModeId } from './rules';
import type { Fighter, Point } from './match';

export const SWEEP_WARNING_TICKS = 132;
export const SWEEP_START_TICK = 360;
const PERIOD = 15 * 60;
export const SWEEP_HALF_WIDTH = .56;
const SPEED = .19; // metres per fixed simulation tick
type Axis = 'x' | 'z';
const layouts: Partial<Record<ArenaId, { axes: readonly [Axis,Axis]; edge: {x:number;z:number} }>> = {
  turbine: {axes:['x','z'], edge:{x:RADIUS,z:RADIUS}},
  observatory: {axes:['z','x'],edge:{x:14.6,z:14.6}},
  dock: {axes:['z','x'],edge:{x:15.05,z:8.64}},
  caldera: {axes:['z','x'],edge:{x:16,z:10}},
  market: {axes:['x','z'],edge:{x:16,z:11}},
};
export type Sweep = { cycle:number; axis:Axis; direction:1|-1; line:number; goesIn:number; warning:boolean };

export function hasSweep(mode:ModeId, arena:ArenaId, practice:boolean, chaos:boolean) {
  return mode==='survival' && !practice && !chaos && Object.hasOwn(layouts,arena);
}

export function survivalSweep(arena:ArenaId, tick:number): Sweep | undefined {
  const layout=layouts[arena];
  if (!layout || tick < SWEEP_START_TICK-SWEEP_WARNING_TICKS) return;
  const elapsed=tick-(SWEEP_START_TICK-SWEEP_WARNING_TICKS);
  const cycle=Math.floor(elapsed/PERIOD);
  const since=elapsed-cycle*PERIOD-SWEEP_WARNING_TICKS;
  const axis=layout.axes[cycle%2];
  const direction=cycle%4 < 2 ? 1 : -1;
  const edge=layout.edge[axis]+.35;
  const distance=Math.max(0,since)*SPEED;
  if (distance > 2*edge+SWEEP_HALF_WIDTH) return;
  return {cycle,axis,direction,line:direction*(-edge+distance),goesIn:Math.max(0,-since),warning:since<0};
}

export function sweepMessage(wave:Sweep|undefined) {
  if(!wave)return '';
  return wave.warning ? 'Barrido en '+Math.ceil(wave.goesIn*STEP)+' s · salta' : 'Barrido · salta o bloquea';
}

export class SweepContacts {
  private readonly seen:number[]=[];
  apply(arena:ArenaId, tick:number, wave:Sweep, fighters:readonly Fighter[]) {
    if(wave.warning)return;
    for(const [i,fighter] of fighters.entries()) {
      if(fighter.eliminated || fighter.hp<=0 || this.seen[i]===wave.cycle)continue;
      const p=fighter.body.translation();
      if(Math.abs(p[wave.axis]-wave.line)>SWEEP_HALF_WIDTH || !arenaSupports(arena,p.x,p.z))continue;
      const height=p.y;
      if(height<BODY_HEIGHT-.32)continue; // never touch somebody falling below the arena
      this.seen[i]=wave.cycle;
      if(fighter.spawnShield>tick)continue;
      if(height>BODY_HEIGHT+.45) {
        if(tick>=fighter.recoil)fighter.stamina=Math.min(100,fighter.stamina+14);
        continue;
      }
      const dodgeAge=tick-(fighter.move?.since??tick);
      if(fighter.move?.kind==='dodge' && dodgeAge>=1 && dodgeAge<=defenseWindow.dodge)continue;
      fighter.stamina=Math.max(0,fighter.stamina-(fighter.guard?7:29));
    }
  }
}

export function canBotJumpSweep(arena:ArenaId, wave:Sweep|undefined, point:Point) {
  if(!wave || wave.warning || !arenaSupports(arena,point.x,point.z))return false;
  const time=(point[wave.axis]-wave.line)*wave.direction/SPEED;
  return time>=10 && time<=15;
}
