import test from 'node:test';
import assert from 'node:assert/strict';
import { fighterPrices, frameIds, frames, progress, readProfile, season, totalXp, xpPerTier } from './progression';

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

test('skin preferences are fighter-specific, optional and independent of balances', () => {
  const legacy = readProfile('{"fichas":80,"prismas":40,"xp":100}');
  assert.deepEqual(legacy.skins, {});
  const bronko = progress(legacy, { kind: 'skin', fighter: 'bronko', id: 'bronko-eclipse' });
  assert.equal(bronko.skins.bronko, 'bronko-eclipse');
  assert.equal(progress(bronko, { kind: 'skin', fighter: 'bronko', id: 'bur-darsena' }), bronko);
  const bur = progress(bronko, { kind: 'skin', fighter: 'bur', id: 'bur-darsena', select: true });
  assert.deepEqual(bur.skins, { bronko: 'bronko-eclipse', bur: 'bur-darsena' });
  assert.equal(bur.active, 'bur');
  assert.equal(progress(bur, { kind: 'skin', fighter: 'bur', id: 'bur-darsena', select: true }), bur);
  assert.deepEqual(readProfile(JSON.stringify(bur)), bur);
  const original = progress(bur, { kind: 'skin', fighter: 'bronko' });
  assert.deepEqual(original.skins, { bur: 'bur-darsena' });
  assert.deepEqual({ ...original, skins: {}, active: 'bronko' }, legacy);
  assert.deepEqual(readProfile('{"skins":{"bronko":"bur-darsena","bur":"__proto__"}}').skins, {});
});
