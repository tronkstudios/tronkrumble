import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attackSpec, hitOutcome, inArc, survivalResult } from './rules';

test('a frontal guard consumes stamina and breaks against heavier hits', () => {
  assert.equal(hitOutcome('jab', true, 'block', 25), 'block');
  assert.equal(hitOutcome('heavy', true, 'block', 25), 'break');
  assert.equal(hitOutcome('heavy', false, 'block', 100), 'hit');
});
test('parry covers the front only', () => {
  assert.equal(hitOutcome('heavy', true, 'parry', 0), 'parry');
  assert.equal(hitOutcome('jab', false, 'parry', 100), 'hit');
  assert.equal(inArc(0, 1, 0, .38), true);
  assert.equal(inArc(0, -1, 0, .38), false);
});
test('fighter styles change timing and reach', () => {
  assert.ok(attackSpec('heavy', 'pico').active < attackSpec('heavy', 'bronko').active);
  assert.ok(attackSpec('jab', 'rusty').reach > attackSpec('jab', 'krakx').reach);
});
test('survival ends with one fighter or a simultaneous elimination', () => {
  assert.equal(survivalResult([true, true]), undefined);
  assert.equal(survivalResult([false, true]), 1);
  assert.equal(survivalResult([false, false]), null);
});
