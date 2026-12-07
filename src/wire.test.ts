import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { Match, neutral } from './match';
import { PARTY_SIZE, roster } from './rules';
import { installFrame, readFrame, readInput, snapshot } from './wire';

await RAPIER.init();
test('online messages validate bounded inputs and patch all eight fighters', () => {
  assert.ok(readInput({ ...neutral, seq: 12, action: 'jab' }));
  assert.equal(readInput({ ...neutral, seq: 13, sprint: true })?.sprint, true);
  assert.equal(readInput({ x: 0, z: 0, guard: false, seq: 14 })?.sprint, false);
  assert.equal(readInput({ ...neutral, seq: NaN }), undefined);
  assert.equal(readInput({ ...neutral, seq: 2, x: Infinity }), undefined);
  assert.equal(readInput({ ...neutral, seq: 1, action: 'ko' }), undefined);
  const a = new Match(roster.slice(0, PARTY_SIZE), 'score');
  const b = new Match(roster.slice(0, PARTY_SIZE), 'score');
  try {
    for (let i = 0; i < 50; i++) a.step([{ ...neutral, x: 1, sprint: true }]);
    const good = readFrame(JSON.parse(JSON.stringify(snapshot(a, a.events))));
    assert.ok(good);
    installFrame(b, good);
    assert.equal(b.tick, a.tick);
    assert.equal(b.fighters[0].sprinting, true);
    assert.deepEqual(b.fighters.map(f => f.body.translation()), a.fighters.map(f => f.body.translation()));
    assert.equal(readFrame({ ...good, fighters: good.fighters.slice(0, 7) }), undefined);
    assert.equal(readFrame({ ...good, winner: 8 }), undefined);
    const fighters = good.fighters.map((fighter, index) => {
      if (index === 0) return { ...fighter, shieldUntil: good.tick + 10 };
      if (index === 1) return { ...fighter, lost: 'fall' as const };
      return fighter;
    });
    const contact = { kind: 'parry', point: good.fighters[0].p, angle: 0, subject: 0, instigator: 6 };
    assert.ok(readFrame({ ...good, effects: [contact] }));
    assert.equal(readFrame({ ...good, effects: [{ ...contact, subject: 8 }] }), undefined);
    const protectedFrame = readFrame({ ...good, fighters });
    assert.ok(protectedFrame);
    installFrame(b, protectedFrame);
    assert.equal(b.fighters[0].spawnShield, good.tick + 10);
    assert.ok(!b.fighters[1].body.isEnabled());
    installFrame(b, good);
    assert.equal(b.fighters[0].spawnShield, 0);
    assert.ok(b.fighters[1].body.isEnabled());
  } finally { a.world.free(); b.world.free(); }
});

test('football broadcast carries the ball and team goals', () => {
  const a = new Match(roster.slice(0, PARTY_SIZE), 'football', 'observatory');
  const b = new Match(roster.slice(0, PARTY_SIZE), 'football', 'observatory');
  try {
    a.objective!.points[1] = 2;
    a.objective!.ball!.setTranslation({x: 2, y: 1, z: -7}, true);
    const frame = readFrame(JSON.parse(JSON.stringify(snapshot(a, []))));
    assert.ok(frame?.objective);
    installFrame(b, frame);
    assert.deepEqual(b.objective!.points, [0, 2]);
    assert.deepEqual(b.objective!.ball!.translation(), a.objective!.ball!.translation());
    assert.equal(readFrame({ ...frame, objective: { ...frame.objective, points: [0, -1] } }), undefined);
  } finally { a.world.free(); b.world.free(); }
});
