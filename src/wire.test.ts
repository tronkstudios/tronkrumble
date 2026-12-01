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
  } finally { a.world.free(); b.world.free(); }
});
