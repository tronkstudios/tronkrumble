import test from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { Match,neutral } from './match';
import { BODY_HEIGHT,roster } from './rules';
import { arenas,type ArenaId } from './arenas';
import { hasSweep,survivalSweep,SweepContacts,sweepMessage,SWEEP_START_TICK,SWEEP_WARNING_TICKS } from './survival-sweep';
import { createSurvivalSweepArt } from './survival-sweep-art';
import { installFrame,readFrame,snapshot } from './wire';

await RAPIER.init();
test('a Supervivencia wave alternates axis and announces before moving on each map',()=>{
  const warning=SWEEP_START_TICK-SWEEP_WARNING_TICKS;
  for(const arena of Object.keys(arenas) as ArenaId[]){
    assert.ok(hasSweep('survival',arena,false,false));
    assert.equal(hasSweep('score',arena,false,false),false);
    assert.equal(hasSweep('survival',arena,true,false),false);
    assert.equal(survivalSweep(arena,warning-1),undefined);
    assert.match(sweepMessage(survivalSweep(arena,warning)),/Barrido en 3 s/);
    const start=survivalSweep(arena,SWEEP_START_TICK)!;
    assert.equal(start.warning,false);
    assert.notEqual(survivalSweep(arena,SWEEP_START_TICK+900)?.axis,start.axis);
  }
});

test('the hazard costs stamina once, block mitigates, jump restores, and life is untouched',()=>{
  const m=new Match(['bronko','bur','pico','rusty'],'survival','turbine');
  try{
    m.fighters.forEach((f,i)=>{
      f.body.setTranslation({x:i===3?10:0,y:BODY_HEIGHT+(i===2?.7:0),z:i},true);
      f.stamina=50;f.hp=72;
    });
    m.fighters[1].guard=true;
    const contacts=new SweepContacts();
    const wave={axis:'x',direction:1,line:0,warning:false,cycle:0,goesIn:0} as const;
    for(let i=0;i<8;i++)contacts.apply('turbine',SWEEP_START_TICK+i,wave,m.fighters);
    assert.deepEqual(m.fighters.map(f=>f.stamina),[21,43,64,50]);
    assert.ok(m.fighters.every(f=>f.hp===72 && !f.lastHit));
  } finally {m.world.free();}
});

test('an authoritative sweep sends exact stamina and matching phase without a protocol change',()=>{
  const m=new Match(roster.slice(0,8),'survival','turbine');
  const g=new Match(roster.slice(0,8),'survival','turbine');
  try{
    const x=-2;
    const tick=SWEEP_START_TICK+Math.round((x-survivalSweep('turbine',SWEEP_START_TICK)!.line)/.19);
    m.tick=tick-1;
    m.fighters.forEach((f,i)=>{
      f.body.setTranslation({x:i===1?x:5,y:BODY_HEIGHT+.01,z:i-3},true);
      f.stamina=50;
    });
    m.step(Array(8).fill(neutral));
    assert.ok(m.fighters[1].stamina<23);
    const frame=readFrame(JSON.parse(JSON.stringify(snapshot(m,[]))))!;
    assert.ok(frame);
    installFrame(g,frame);
    assert.equal(m.fighters[1].stamina,g.fighters[1].stamina);
    assert.deepEqual(survivalSweep(m.arena,m.tick),survivalSweep(g.arena,g.tick));
  } finally {m.world.free();g.world.free();}
});

test('render model leaves the central hole in Observatorio clear',()=>{
  const art=createSurvivalSweepArt('observatory',true);
  try{
    const outer=survivalSweep('observatory',SWEEP_START_TICK)!.line;
    const tick=SWEEP_START_TICK+Math.round(-outer/.19);
    art.update(tick,false);
    assert.ok(art.root.visible);
    const mesh=art.root.children[0] as unknown as {geometry:{drawRange:{count:number};getAttribute:(key:string)=>{array:ArrayLike<number>}}};
    const xs=Array.from(mesh.geometry.getAttribute('position').array).slice(0,mesh.geometry.drawRange.count*3).filter((_,i)=>i%3===0);
    assert.ok(xs.length>10 && xs.every(x=>Math.abs(x)>3.6));
    art.update(tick,true);
    assert.equal(art.root.visible,false);
  } finally {art.dispose();}
});
