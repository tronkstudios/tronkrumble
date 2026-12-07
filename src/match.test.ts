import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { localLineup } from './ai';
import { arenas, arenaSteering, arenaSupports, dock, type ArenaId } from './arenas';
import { Match, neutral, type MoveInput } from './match';
import { BALL_RADIUS, GOAL_HALF_WIDTH, GOAL_HEIGHT, HILL_RADIUS } from './objectives';
import { reviewSurvival } from './round-review';
import { attackSpec, BODY_HEIGHT, GOAL_TARGET, HILL_TARGET, PARTY_SIZE, RADIUS, roster, ROUND_LIMIT, SPAWN_SHIELD_TICKS } from './rules';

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

test('survival review uses the elimination tick and existing KO credit', () => {
  const match = new Match(['bronko', 'bur', 'pico', 'rexx']);
  try {
    const [first, player, runnerUp, winner] = match.fighters;
    const inputs = match.fighters.map(() => neutral);
    first.hp = 0;
    first.lastHit = { by: 1, tick: match.tick };
    for (let i = 0; i < 60; i++) match.step(inputs);
    assert.equal(first.eliminatedAtTick, 1);

    player.body.setTranslation({ x: RADIUS + 1, y: -6, z: 0 }, true);
    match.step(inputs);
    assert.equal(player.eliminatedAtTick, 61);

    for (let i = 0; i < 60; i++) match.step(inputs);
    runnerUp.hp = 0;
    match.step(inputs);
    assert.equal(match.result, 3);
    assert.equal(winner.eliminatedAtTick, undefined);
    assert.deepEqual(reviewSurvival(match.tick, match.fighters, 1), {
      place: 3, tied: false, total: 4, survivedSeconds: 1, eliminations: 1, cause: 'fall',
    });
    assert.deepEqual(reviewSurvival(match.tick, match.fighters, 3), {
      place: 1, tied: false, total: 4, survivedSeconds: 2, eliminations: 0, cause: undefined,
    });
  } finally { match.world.free(); }
});

test('simultaneous eliminations share a position, including at the top', () => {
  const players = [
    { score: 0, eliminated: 'fall', eliminatedAtTick: 119 },
    { score: 2, eliminated: 'ko', eliminatedAtTick: 119 },
  ] as const;
  for (const seat of [0, 1]) {
    assert.deepEqual(reviewSurvival(119, players, seat), {
      place: 1, tied: true, total: 2, survivedSeconds: 1, eliminations: players[seat].score, cause: players[seat].eliminated,
    });
    assert.deepEqual(reviewSurvival(119, [...players, { score: 0 }], seat), {
      place: 2, tied: true, total: 3, survivedSeconds: 1, eliminations: players[seat].score, cause: players[seat].eliminated,
    });
  }
});

for (const arena of Object.keys(arenas) as ArenaId[]) {
  test(`eight fighters finish both public modes on ${arena}`, () => {
    for (const mode of ['survival', 'score'] as const) {
      const match = new Match(roster.slice(0, PARTY_SIZE), mode, arena);
      try {
        assert.equal(match.fighters.length, PARTY_SIZE);
        assert.equal(new Set(match.fighters.map(f => JSON.stringify(f.body.translation()))).size, PARTY_SIZE);
        for (let i = 0; i < 10; i++) match.step(match.fighters.map(() => neutral));
        assert.ok(match.fighters.every(f => f.grounded), 'all spawn points support a fighter');
        let eliminated = false;
        for (let i = 0; i <= ROUND_LIMIT * 2 && match.result === undefined; i++) {
          match.step([neutral]);
          eliminated ||= match.events.some(event => event.kind === 'ko' || event.kind === 'fall');
          match.events.length = 0;
        }
        assert.ok(eliminated, mode);
        assert.notEqual(match.result, undefined, mode);
        if (mode === 'survival') assert.ok(match.fighters.filter(f => !f.eliminated).length <= 1);
        else assert.ok(match.result === null || match.fighters[match.result!].score > 0);
      } finally { match.world.free(); }
    }
  });

  test(`edge falls and respawn rules work on ${arena}`, () => {
    for (const mode of ['survival', 'score'] as const) {
      const match = new Match(roster.slice(0, PARTY_SIZE), mode, arena);
      const [attacker, falling] = match.fighters;
      const inputs = match.fighters.map(() => neutral);
      try {
        const spawn = falling.body.translation();
        falling.body.setTranslation({ ...spawn, y: -.1 }, true);
        falling.body.setLinvel({ x: 0, y: -1, z: 0 }, true);
        match.step(inputs.map((input, i) => i === 1 ? act('jump') : input));
        assert.ok(!match.events.some(event => event.kind === 'jump'));
        const outside = arena === 'observatory' ? 0 : RADIUS + 5;
        falling.body.setTranslation({ x: outside, y: -4.8, z: 0 }, true);
        falling.body.setLinvel({ x: 0, y: -4, z: 0 }, true);
        falling.lastHit = { by: 0, tick: match.tick };
        for (let i = 0; i < 12 && !falling.eliminated; i++) match.step(inputs);
        assert.equal(falling.eliminated, 'fall');
        const eliminatedAt = match.tick;
        assert.equal(falling.eliminatedAtTick, eliminatedAt);
        assert.equal(attacker.score, 1);
        assert.ok(!falling.body.isEnabled());
        const respawn = falling.respawnAt;
        for (let tick = match.tick; tick < respawn; tick++) match.step(inputs);
        if (mode === 'survival') {
          assert.equal(falling.eliminated, 'fall');
          assert.equal(falling.eliminatedAtTick, eliminatedAt);
        } else {
          assert.equal(falling.eliminated, undefined);
          assert.equal(falling.eliminatedAtTick, undefined);
          assert.ok(falling.body.isEnabled());
          const point = falling.body.translation();
          assert.ok(arenaSupports(arena, point.x, point.z));
          assert.equal(falling.spawnShield, match.tick + SPAWN_SHIELD_TICKS);
          match.step(inputs.map((input, i) => i === 1 ? act('jab') : input));
          assert.equal(falling.spawnShield, 0, 'attacking cancels protection');
        }
      } finally { match.world.free(); }
    }
  });
}

test('playable footprints match the Rapier floor geometry across all five maps', () => {
  for (const arena of Object.keys(arenas) as ArenaId[]) {
    const match = new Match(['bronko', 'pico'], 'survival', arena);
    try {
      for (let x = -17.31; x < 18; x += .81) {
        for (let z = -16.77; z < 17; z += .77) {
          assert.equal(match.floors.some(floor => floor.containsPoint({ x, y: -.4, z })),
            arenaSupports(arena, x, z), `${arena} at ${x},${z}`);
        }
      }
    } finally { match.world.free(); }
  }
});

test('jumping just past the visible market edge is denied', () => {
  const match = new Match(['bronko', 'pico'], 'score', 'market');
  try {
    const player = match.fighters[0];
    player.body.setTranslation({ x: 15.09, y: BODY_HEIGHT, z: 5.56 }, true);
    match.step([act('jump'), neutral]);
    assert.ok(!match.events.some(event => event.kind === 'jump'));
  } finally { match.world.free(); }
});

test('the observatory joins ring sectors and its central hole eliminates fighters', () => {
  const match = new Match(['bronko', 'pico'], 'survival', 'observatory');
  try {
    const [walker, falling] = match.fighters;
    walker.body.setTranslation({ x: 8, y: BODY_HEIGHT + .03, z: 2.7 }, true);
    for (let i = 0; i < 35; i++) {
      match.step([{ ...neutral, z: 1 }, neutral]);
      assert.ok(walker.body.translation().y > .89);
    }
    assert.ok(walker.body.translation().z > 3.5);
    const chase = arenaSteering('observatory', { x: 8, z: 0 }, { x: -8, z: 0 });
    assert.ok(Math.abs(chase.z) > Math.abs(chase.x), 'route around the central hole');
    assert.equal(arenaSupports('observatory', 0, 0), false);
    falling.body.setTranslation({ x: 0, y: BODY_HEIGHT + .03, z: 0 }, true);
    for (let i = 0; i < 70 && match.result === undefined; i++) match.step([neutral, neutral]);
    assert.equal(falling.eliminated, 'fall');
    assert.equal(match.result, 0);
  } finally { match.world.free(); }
});

test('the dock joins both wings while uncovered space beside the bridge eliminates fighters', () => {
  const match = new Match(['bronko', 'pico'], 'survival', 'dock');
  try {
    const [walker, falling] = match.fighters;
    const seam = dock.bridge.width / 2;
    walker.body.setTranslation({ x: seam - .65, y: BODY_HEIGHT + .03, z: 1.15 }, true);
    for (let i = 0; i < 35; i++) {
      match.step([{ ...neutral, x: 1 }, neutral]);
      assert.ok(walker.body.translation().y > .89, 'walk across the seam without falling');
    }
    assert.ok(walker.body.translation().x > seam + .25);
    falling.body.setTranslation({ x: .3, y: BODY_HEIGHT + .03, z: dock.bridge.depth / 2 + 1.22 }, true);
    falling.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    for (let i = 0; i < 70 && match.result === undefined; i++) match.step([neutral, neutral]);
    assert.equal(falling.eliminated, 'fall');
    assert.equal(match.result, 0);
  } finally { match.world.free(); }
});

test('Refriega awards a point to the last attacker and respawns the eliminated fighter', () => {
  const match = new Match(roster.slice(0, PARTY_SIZE), 'score');
  const inputs = Array.from({ length: PARTY_SIZE }, () => neutral);
  try {
    const target = match.fighters[1];
    target.lastHit = { by: 0, tick: 0 };
    target.hp = 0;
    match.step(inputs);
    assert.equal(match.fighters[0].score, 1);
    assert.equal(target.eliminated, 'ko');
    for (let i = 0; i < 110; i++) match.step(inputs);
    assert.equal(target.eliminated, undefined);
    assert.equal(target.hp, 100);
    assert.equal(target.body.isEnabled(), true);
  } finally { match.world.free(); }
});

test('sprint accelerates beyond walking and guard cancels it', () => {
  const match = new Match(['bur', 'pico'], 'survival', 'dock');
  try {
    const [bur] = match.fighters;
    bur.body.setTranslation({ x: 0, y: BODY_HEIGHT + .03, z: 0 }, true);
    for (let i = 0; i < 20; i++) match.step([{ ...neutral, x: 1 }, neutral]);
    const walk = bur.body.linvel().x;
    assert.equal(bur.sprinting, false);
    for (let i = 0; i < 20; i++) match.step([{ ...neutral, x: 1, sprint: true }, neutral]);
    assert.ok(bur.body.linvel().x > walk * 1.5);
    assert.equal(bur.sprinting, true);
    match.step([{ ...neutral, x: 1, sprint: true, guard: true }, neutral]);
    assert.equal(bur.sprinting, false);
  } finally { match.world.free(); }
});

test('analog walking scales to the stick and a keyboard diagonal stays capped', () => {
  function speed(x: number, z: number) {
    const match = new Match(['bur', 'pico'], 'score', 'turbine', true);
    try {
      const [bur, pico] = match.fighters;
      bur.body.setTranslation({ x: 0, y: BODY_HEIGHT + .03, z: 0 }, true);
      pico.body.setTranslation({ x: -4, y: BODY_HEIGHT + .03, z: 0 }, true);
      for (let i = 0; i < 30; i++) match.step([{ ...neutral, x, z }, neutral]);
      const velocity = bur.body.linvel();
      return Math.hypot(velocity.x, velocity.z);
    } finally { match.world.free(); }
  }
  const full = speed(1, 0);
  assert.ok(full > 0);
  const partial = speed(.5, 0);
  assert.ok(partial > 0 && partial < full * .75);
  assert.ok(Math.abs(speed(1, 1) / full - 1) < .05);
});

for (const arena of Object.keys(arenas) as ArenaId[]) {
  test(`football and hill have supported starts and complete on ${arena}`, () => {
    for (const mode of ['football', 'hill'] as const) {
      const match = new Match(roster.slice(0, PARTY_SIZE), mode, arena);
      try {
        const objective = match.objective!;
        for (const { body } of match.fighters) {
          const { x, z } = body.translation();
          assert.ok(arenaSupports(arena, x, z), 'all eight spawns support a fighter');
        }
        for (const z of [-HILL_RADIUS, 0, HILL_RADIUS]) assert.ok(arenaSupports(arena, 0, objective.field.z + z));
        for (let i = 0; i < ROUND_LIMIT && match.result === undefined; i++) {
          match.step([neutral]);
          match.events.length = 0;
        }
        assert.ok(objective.points.some(value => value > 0), 'bots score with one idle human');
        assert.ok(match.result === 0 || match.result === 4 || match.result === null);
      } finally { match.world.free(); }
    }
  });
}

test('football requires crossing between the posts below the bar and ends on the third goal', () => {
  const match = new Match(roster.slice(0, PARTY_SIZE), 'football');
  try {
    const objective = match.objective!;
    const ball = objective.ball!;
    const inputs = match.fighters.map(() => neutral);
    const shoot = (y: number, z: number) => {
      ball.setTranslation({ x: objective.field.goalX + BALL_RADIUS - .08, y, z }, true);
      ball.setLinvel({ x: 12, y: 0, z: 0 }, true);
      match.step(inputs);
    };
    shoot(GOAL_HEIGHT + .7, objective.field.z);
    shoot(BALL_RADIUS, objective.field.z + GOAL_HALF_WIDTH + 1);
    assert.deepEqual(objective.points, [0, 0]);
    for (let i = 0; i < GOAL_TARGET; i++) shoot(BALL_RADIUS + .03, objective.field.z);
    assert.deepEqual(objective.points, [GOAL_TARGET, 0]);
    assert.equal(match.result, 0);
    assert.equal(ball.translation().x, 0, 'ball returns to kickoff');
  } finally { match.world.free(); }
});

test('a football attack kicks the ball and ignores a nearby teammate', () => {
  const match = new Match(['bronko', 'pico', 'bur', 'rexx'], 'football');
  try {
    const positions = [-2, -1.05, 7, 9];
    match.fighters.forEach(({ body }, i) => body.setTranslation({ x: positions[i], y: BODY_HEIGHT, z: 0 }, true));
    const inputs = match.fighters.map(() => neutral);
    for (let i = 0; i < 10; i++) match.step(inputs);
    const ball = match.objective!.ball!;
    const before = ball.translation().x;
    match.step(inputs.map((input, i) => i === 0 ? act('jab') : input));
    for (let i = 0; i < 15; i++) match.step(inputs);
    assert.ok(ball.translation().x > before + .3);
    assert.equal(match.fighters[1].hp, 100);
  } finally { match.world.free(); }
});

test('a contested hill freezes scoring and control wins at the specified time', () => {
  const match = new Match(['bronko', 'pico', 'bur', 'rexx'], 'hill', 'observatory');
  try {
    const objective = match.objective!;
    const position = { x: 0, y: BODY_HEIGHT, z: objective.field.z };
    const inside = { position, playing: true };
    const outside = { position: { ...position, x: 8 }, playing: true };
    objective.update(undefined, [inside, outside, inside, outside]);
    assert.deepEqual(objective.points, [0, 0]);
    assert.equal(objective.controller, null);
    for (let i = 0; i < HILL_TARGET; i++) objective.update(undefined, [inside, inside, outside, inside]);
    assert.deepEqual(objective.points, [HILL_TARGET, 0]);
    assert.equal(objective.result(0, 4), 0);
  } finally { match.world.free(); }
});

test('a controlled fighter buffers a late tap once but drops an early tap', () => {
  for (const remaining of [4, 12]) {
    const match = new Match(['bronko', 'pico']);
    try {
      const [fighter] = match.fighters;
      match.step(act('jab'), neutral);
      const end = fighter.move!.ends;
      while (match.tick < end - remaining - 1) match.step(neutral, neutral);
      match.step(act('heavy'), neutral);
      assert.equal(fighter.move?.kind, 'jab');
      while (match.tick < end) match.step(neutral, neutral);
      assert.equal(fighter.move?.kind, remaining === 4 ? 'heavy' : undefined);
      assert.equal(fighter.buffered, undefined);
    } finally { match.world.free(); }
  }
});

test('practice spawns safely on all maps, keeps the rival passive and has no result', () => {
  for (const arena of Object.keys(arenas) as ArenaId[]) {
    const match = new Match(['bronko', 'pico'], 'score', arena, true);
    try {
      assert.ok(match.fighters.every(({ body }) => {
        const p = body.translation();
        return arenaSupports(arena, p.x, p.z);
      }));
      const [player, dummy] = match.fighters;
      match.tick = ROUND_LIMIT - 1;
      for (let i = 0; i < 80; i++) match.step([neutral]);
      assert.equal(dummy.move, undefined);
      assert.equal(player.hp, 100);
      assert.equal(match.result, undefined);
    } finally { match.world.free(); }
  }
  const match = new Match(['bronko'], 'football', 'observatory', true);
  try {
    const objective = match.objective!;
    objective.points[0] = GOAL_TARGET;
    match.tick = ROUND_LIMIT;
    match.step([neutral]);
    assert.equal(match.result, undefined);
    assert.equal(match.fighters.length, 1);
  } finally { match.world.free(); }
});

test('defensive drills teach real parries, blocks and dodges on every arena', () => {
  for (const arena of Object.keys(arenas) as ArenaId[]) {
    for (const drill of ['parry', 'block', 'dodge'] as const) {
      const match = new Match(['bur', 'pico'], 'score', arena, true, drill);
      try {
        const training = match.training!;
        const [player, rival] = match.fighters;
        step(match, training.until);
        assert.equal(training.phase, 'telegraph');
        assert.equal(training.attack, 'heavy');
        assert.ok(training.impact! > training.started);
        const impact = training.impact!;
        const evaluateAt = training.until;
        const defense = drill === 'dodge' ? { ...act('dodge'), z: 1 } : act('parry');
        while (match.tick < evaluateAt) {
          const next = match.tick + 1;
          match.step([drill === 'block' && next >= impact - 5 ? guard : next === impact - 4 ? defense : neutral]);
        }
        assert.equal(training.outcome, 'success', arena + '/' + drill);
        assert.equal(training.attempts, 1);
        assert.equal(training.successes, 1);
        assert.equal(player.hp, 100);
        assert.ok(player.stamina < 100);
        assert.ok(match.events.some(event => event.kind === drill));
        if (drill === 'parry') assert.equal(rival.move?.kind, 'hurt');
      } finally { match.world.free(); }
    }
  }
});

test('defensive practice distinguishes early, late and absent parries and resets the arena', () => {
  for (const feedback of ['early', 'late', 'miss'] as const) {
    const match = new Match(['bur', 'pico'], 'score', 'dock', true, 'parry');
    try {
      const training = match.training!;
      const [player, rival] = match.fighters;
      step(match, training.until);
      const impact = training.impact!;
      const evaluateAt = training.until;
      const press = feedback === 'early' ? impact - 13 : feedback === 'late' ? impact + 2 : -1;
      while (match.tick < evaluateAt) match.step([match.tick + 1 === press ? act('parry') : neutral]);
      assert.equal(training.outcome, feedback);
      assert.equal(training.attempts, 1);
      assert.equal(training.successes, 0);
      assert.equal(player.hp, 100 - attackSpec('heavy', rival.id).damage);
      const resetAt = training.until;
      step(match, resetAt - match.tick);
      assert.equal(training.phase, 'ready');
      assert.equal(player.hp, 100);
      assert.equal(player.stamina, 100);
      assert.equal(player.spawnShield, 0);
      assert.ok(player.body.isEnabled());
      assert.ok(Math.abs(player.body.translation().x + .87) < .02);
      step(match, training.until - match.tick);
      assert.equal(training.phase, 'telegraph');
      assert.equal(training.attack, 'jab');
      assert.equal(match.result, undefined);
    } finally { match.world.free(); }
  }
});

test('releasing a guard before impact is early and attack input stays out of defensive practice', () => {
  const match = new Match(['bur', 'pico'], 'score', 'turbine', true, 'block');
  try {
    const training = match.training!;
    const [player] = match.fighters;
    step(match, training.until);
    match.step([act('jab')]);
    assert.equal(player.move, undefined);
    const impact = training.impact!;
    const evaluateAt = training.until;
    while (match.tick < evaluateAt) match.step([match.tick < impact - 1 ? guard : neutral]);
    assert.equal(training.outcome, 'early');
    assert.ok(player.hp < 100);
  } finally { match.world.free(); }
});

test('expert bots read a committed strike and rookie bots leave it open', () => {
  for (const difficulty of ['rookie', 'expert'] as const) {
    const match = new Match(['bronko', 'bur'], 'score', 'turbine', false, undefined, difficulty);
    try {
      arrange(match);
      const [player, rival] = match.fighters;
      const strike = attackSpec('heavy', player.id);
      // The bot's deterministic pattern chooses a parry for a strike started on tick 35.
      match.tick = 34;
      match.step(act('heavy'), neutral);
      step(match, strike.active - 6, neutral, neutral);
      assert.equal(rival.hp, 100);
      for (let i = 0; i <= 10; i++) match.step([neutral]);
      if (difficulty === 'expert') {
        assert.ok(match.events.some(event => event.kind === 'parry'));
        assert.equal(rival.hp, 100);
        assert.equal(rival.stamina, 81);
      } else {
        assert.equal(rival.hp, 100 - strike.damage);
      }
    } finally { match.world.free(); }
  }
});

test('each rival rotation changes the lineup without moving the player seat or duplicating fighters', () => {
  const absent = new Set<string>();
  for (let next = 0; next < roster.length - 1; next++) {
    const ids = localLineup('pico', next);
    assert.equal(ids[0], 'pico');
    assert.equal(new Set(ids).size, PARTY_SIZE);
    absent.add(roster.find(id => !ids.includes(id))!);
  }
  assert.equal(absent.size, roster.length - 1);
  assert.deepEqual(localLineup('pico', roster.length - 1), localLineup('pico', 0));
});

test('expert football bots attempt a longer shot within their existing reach', () => {
  for (const difficulty of ['normal', 'expert'] as const) {
    const match = new Match(['rusty', 'pico'], 'football', 'turbine', false, undefined, difficulty);
    try {
      const [shooter, other] = match.fighters;
      shooter.body.setTranslation({ x: -2.22, y: BODY_HEIGHT, z: 0 }, true);
      other.body.setTranslation({ x: 6, y: BODY_HEIGHT, z: 3 }, true);
      match.step([undefined, neutral]);
      assert.equal(shooter.move?.kind, difficulty === 'expert' ? 'heavy' : undefined);
      assert.equal(shooter.hp, 100);
    } finally { match.world.free(); }
  }
});
