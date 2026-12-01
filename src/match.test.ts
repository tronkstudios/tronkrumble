import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { Match, neutral, type MoveInput } from './match';
import { attackSpec, BODY_HEIGHT, RADIUS } from './rules';

await RAPIER.init();
const act = (action: MoveInput['action']): MoveInput => ({ ...neutral, action });
const guard = { ...neutral, guard: true };

function step(match: Match, frames: number, a = neutral, b = neutral) {
  for (let i = 0; i < frames; i++) match.step(a, b);
}

function arrange(match: Match) {
  match.fighters.forEach(({ body }, i) => {
    body.setTranslation({ x: i ? 1 : -1, y: BODY_HEIGHT, z: 0 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  });
  step(match, 5);
}

test('attacks telegraph and land once; guard, parry and dodge use distinct windows', () => {
  for (const defense of ['none', 'block', 'parry', 'dodge'] as const) {
    const match = new Match(['bronko', 'rexx']);
    try {
      arrange(match);
      const [a, b] = match.fighters;
      const { active, end, damage } = attackSpec('jab', a.id);
      match.step(act('jab'), defense === 'block' ? guard : neutral);
      step(match, active - 3, neutral, defense === 'block' ? guard : neutral);
      assert.equal(b.hp, 100, 'an attack cannot hit during its wind-up');
      if (defense === 'parry') match.step(neutral, act('parry'));
      if (defense === 'dodge') match.step(neutral, { ...act('dodge'), z: 1 });
      step(match, end + 1, neutral, defense === 'block' ? guard : neutral);
      assert.equal(b.hp, defense === 'none' ? 100 - damage : 100);
      if (defense === 'block') assert.ok(b.stamina < 100);
      if (defense === 'parry') assert.ok(match.events.some(event => event.kind === 'parry'));
      if (defense === 'dodge') assert.ok(match.events.some(event => event.kind === 'dodge'));
    } finally { match.world.free(); }
  }
});

test('jump requires a floor contact and cannot be extended by repeated input', () => {
  const match = new Match(['pico', 'rexx']);
  try {
    step(match, 12);
    const [fighter] = match.fighters;
    assert.equal(fighter.grounded, true);
    match.step(act('jump'), neutral);
    step(match, 17, act('jump'));
    assert.ok(fighter.body.translation().y > 2);
    assert.equal(match.events.filter(event => event.kind === 'jump').length, 1);
    step(match, 50);
    assert.equal(fighter.grounded, true);
  } finally { match.world.free(); }
});

test('survival ends from zero life or falling and allows a simultaneous trade', () => {
  const scenarios = ['ko', 'fall', 'trade'] as const;
  for (const scenario of scenarios) {
    const match = new Match(['rexx', 'rexx']);
    try {
      arrange(match);
      const [a, b] = match.fighters;
      if (scenario === 'fall') {
        b.body.setTranslation({ x: RADIUS + 1, y: BODY_HEIGHT, z: 0 }, true);
        step(match, 100);
        assert.equal(b.eliminated, 'fall');
      } else {
        b.hp = 5;
        if (scenario === 'trade') a.hp = 5;
        match.step(act('jab'), scenario === 'trade' ? act('jab') : neutral);
        step(match, 30);
        assert.equal(b.eliminated, 'ko');
      }
      assert.equal(match.result, scenario === 'trade' ? null : 0);
      const tick = match.tick;
      match.step(neutral, neutral);
      assert.equal(match.tick, tick);
    } finally { match.world.free(); }
  }
});
