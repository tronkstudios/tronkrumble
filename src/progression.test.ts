import test from 'node:test';
import assert from 'node:assert/strict';
import { fighterPrices, formatRecord, frameIds, frames, progress, readProfile, recordKey, season, totalXp, xpPerTier } from './progression';

test('completed rounds award Fichas and XP and unlock a chosen fighter once', () => {
  const start = readProfile(null);
  assert.deepEqual(start.unlocked, ['bronko', 'pico', 'bur']);
  assert.equal(progress(start, { kind: 'fighter', id: 'rusty' }), start);
  const earned = [true, false, false].reduce((state, won) => progress(state, { kind: 'round', won }), start);
  const unlocked = progress(earned, { kind: 'fighter', id: 'rusty' });
  assert.equal(unlocked.active, 'rusty');
  assert.equal(unlocked.fichas, earned.fichas - fighterPrices.rusty);
  assert.equal(unlocked.xp, 350);
  assert.equal(progress(unlocked, { kind: 'fighter', id: 'rusty' }).fichas, unlocked.fichas);
  assert.deepEqual(readProfile(JSON.stringify(unlocked)), unlocked);
});

test('pass rewards are claimable once and shop spending only affects Prismas', () => {
  const start = readProfile('{"fichas":300}');
  assert.equal(progress(start, { kind: 'claim', level: 1 }), start);
  assert.equal(progress(start, { kind: 'frame', id: 'ember' }), start);
  const earned = progress(start, { kind: 'round', won: false });
  const claimed = progress(earned, { kind: 'claim', level: 1 });
  assert.equal(progress(claimed, { kind: 'claim', level: 1 }), claimed);
  const bought = progress(claimed, { kind: 'frame', id: 'ember' });
  assert.equal(bought.frame, 'ember');
  assert.equal(bought.prismas, 0);
  assert.equal(bought.fichas, 345);
  assert.equal(progress(bought, { kind: 'frame', id: 'ember' }), bought);
  assert.equal(progress(bought, { kind: 'equip', id: 'eclipse' }), bought);
  assert.equal(progress(bought, { kind: 'equip', id: 'standard' }).frame, 'standard');
});

test('the last pass reward can be equipped and progress is capped', () => {
  let profile = readProfile(null);
  for (let i = 0; i < season.length + 2; i++) profile = progress(profile, { kind: 'round', won: false });
  assert.equal(profile.xp, totalXp);
  assert.equal(totalXp, season.length * xpPerTier);
  assert.equal(progress(profile, { kind: 'frame', id: 'eclipse' }), profile);
  profile = progress(profile, { kind: 'claim', level: season.length });
  assert.equal(progress(profile, { kind: 'equip', id: 'eclipse' }).frame, 'eclipse');
});

test('the season contains enough Prismas to collect every store frame', () => {
  let profile = readProfile(JSON.stringify({ xp: totalXp }));
  for (let level = 1; level <= season.length; level++) profile = progress(profile, { kind: 'claim', level });
  for (const id of frameIds) {
    if (frames[id].price !== null) profile = progress(profile, { kind: 'frame', id });
  }
  assert.ok(frameIds.every(id => profile.frames.includes(id)));
});

test('a malformed save restores valid options and an unlocked fighter', () => {
  const save = readProfile('{"active":"rusty","fichas":-99,"frame":"orchid","volume":120,"claimed":[1]}', true);
  assert.equal(save.active, 'bronko');
  assert.equal(save.fichas, 0);
  assert.equal(save.frame, 'standard');
  assert.equal(save.volume, 100);
  assert.equal(save.shake, false);
  assert.deepEqual(save.claimed, []);
  assert.equal(readProfile('{').volume, 75);
});

test('personal times track only faster wins per mode and arena and validate saved data', () => {
  const key = recordKey('survival', 'dock');
  const other = recordKey('score', 'dock');
  const start = readProfile(null);
  const round = (state: ReturnType<typeof readProfile>, ticks: number, won: boolean, matchKey = key) =>
    progress(state, { kind: 'round', won, record: { key: matchKey, ticks } });
  assert.equal(round(start, 30, false).records[key], undefined);
  const first = round(start, 3600, true);
  assert.equal(formatRecord(first.records[key]!), '01:00.00');
  const slower = round(first, 4200, true);
  assert.equal(slower.records[key], 3600);
  const faster = round(round(slower, 1800, true, other), 2000, true);
  assert.deepEqual(readProfile(JSON.stringify(faster)).records, { [key]: 2000, [other]: 1800 });
  assert.deepEqual(readProfile(JSON.stringify({ records: { [key]: -2, bogus: 30 } })).records, {});
});

test('difficulty is persisted and legacy times remain in the Normal category', () => {
  const normal = recordKey('survival', 'dock');
  const expert = recordKey('survival', 'dock', 'expert');
  const old = readProfile(JSON.stringify({ records: { [normal]: 3000 } }));
  assert.equal(old.difficulty, 'normal');
  assert.equal(old.records[expert], undefined);
  const updated = progress(old, { kind: 'options', options: { difficulty: 'expert' } });
  const won = progress(updated, { kind: 'round', won: true, record: { key: expert, ticks: 4100 } });
  assert.deepEqual(readProfile(JSON.stringify(won)), won);
  assert.deepEqual(won.records, { [normal]: 3000, [expert]: 4100 });
  assert.equal(readProfile('{"difficulty":"bad"}').difficulty, 'normal');
});

test('older profiles keep standard controls and malformed bindings recover together', () => {
  const original = readProfile(null);
  assert.equal(original.keys.jump, 'Space');
  assert.equal(original.performanceMode, false);
  const keys = { ...original.keys, jump: 'ArrowUp' };
  const saved = readProfile(JSON.stringify({ keys, performanceMode: true }));
  assert.deepEqual(saved.keys, keys);
  assert.equal(saved.performanceMode, true);
  assert.deepEqual(readProfile(JSON.stringify({ keys: { ...keys, down: 'ArrowUp' } })).keys, original.keys);
  assert.deepEqual(readProfile(JSON.stringify({ keys: { ...keys, up: 'Escape' } })).keys, original.keys);
});
