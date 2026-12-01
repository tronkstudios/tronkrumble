import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = (process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 850, height: 550 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  await page.goto(url);
  const ready = () => page.waitForFunction(() => window.rumbleInspect?.().ready);
  await ready();
  const minimumBones = [65, 65, 65, 65, 50, 51, 40, 52, 52];
  const roster = await page.locator('#player option').evaluateAll(options => options.map(o => o.value));
  assert.equal(roster.length, 9);
  for (const [index, id] of roster.entries()) {
    await page.locator('#player').selectOption(id);
    await ready();
    const [model] = await page.evaluate(() => window.rumbleInspect().models);
    assert.ok(model.bones >= minimumBones[index], id + ' is missing bones');
    assert.equal(model.skinned, 1, id);
    const expected = ['block', 'dodge', 'heavy', 'hurt', 'idle', 'jab', 'jump', 'ko', 'land', 'parry', 'run'];
    if (id === 'bronko') expected.push('intro');
    assert.deepEqual([...model.clips].sort(), expected.sort());
  }
  console.log('Nueve modelos con skin y once clips de combate por modelo');

  await page.locator('#player').selectOption('bronko');
  await page.locator('#mode').selectOption('local');
  await ready();
  await page.locator('#start').click();
  await page.waitForFunction(() => window.rumbleInspect().tick >= 10);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.rumbleInspect().positions[0].y > 1.3);
  await page.waitForFunction(() => window.rumbleInspect().positions[0].y < 1.04);
  await page.keyboard.press('l');
  await page.waitForFunction(() => window.rumbleInspect().moves[0] === 'dodge');
  await page.waitForFunction(() => !window.rumbleInspect().moves[0]);
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.rumbleInspect().moves[0] === 'parry');
  await page.keyboard.down('ArrowRight');
  await page.locator('#finish').waitFor({ state: 'visible' });
  await page.keyboard.up('ArrowRight');
  assert.match(await page.locator('#result').textContent(), /BRONKO GANA/);
  assert.match(await page.locator('#reason').textContent(), /cayó/);
  console.log('Partida local completa por expulsión');

  await page.locator('#again').click();
  await page.waitForFunction(() => window.rumbleInspect().tick >= 10);
  assert.equal(await page.locator('#hp-a').evaluate(el => el.value), 100);
  assert.equal(await page.locator('#hp-b').evaluate(el => el.value), 100);
  // Keep the defender near the center between impacts so this round ends by health.
  for (let turn = 0; turn < 5; turn++) {
    await page.waitForFunction(() => window.rumbleInspect().moves.every(move => !move));
    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction(() => window.rumbleInspect().positions[1].x <= 1.15);
    await page.keyboard.up('ArrowLeft');
    if (turn === 0) {
      await page.keyboard.down('d');
      await page.waitForFunction(() => window.rumbleInspect().positions[0].x >= -.70);
      await page.keyboard.up('d');
    }
    await page.keyboard.press('k');
    await page.waitForFunction(expected => document.querySelector('#hp-b').value === expected, Math.max(0, 100 - (turn + 1) * 24));
  }
  await page.locator('#finish').waitFor({ state: 'visible' });
  assert.match(await page.locator('#result').textContent(), /BRONKO GANA/);
  assert.match(await page.locator('#reason').textContent(), /sin vida/);
  console.log('Revancha local completa por KO');
  await page.locator('#back').click();
  await page.locator('#mode').selectOption('bot');
  await page.locator('#start').click();
  await page.locator('#finish').waitFor({ state: 'visible' });
  assert.match(await page.locator('#result').textContent(), /REXX GANA/);
  assert.match(await page.locator('#reason').textContent(), /cayó/);
  assert.ok(await page.locator('#hp-a').evaluate(el => el.value) < 100);
  assert.deepEqual(errors, []);
  console.log('Partida contra IA completa con daño y expulsión');
} finally {
  await browser.close();
}
