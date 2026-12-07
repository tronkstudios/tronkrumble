import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const pad = {
      id: 'Xbox virtual', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    window.testPad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => pad.connected ? [pad] : [] });
  });
  const button = (index, pressed) => page.evaluate(([i, down]) => {
    window.testPad.buttons[i] = { pressed: down, value: Number(down) };
  }, [index, pressed]);
  const frames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const tap = async (index, check = frames) => {
    await button(index, true);
    await check();
    await button(index, false);
    await frames();
  };
  const focusIs = selector => page.waitForFunction(value => document.activeElement.matches(value), selector);

  await page.goto(url);
  await page.waitForFunction(() => !document.querySelector('#start').disabled);
  await tap(0, () => page.waitForFunction(() => document.querySelector('#opening').dataset.phase === 'windup'));
  await tap(1, () => page.locator('#opening').waitFor({ state: 'hidden' }));
  await focusIs('[data-open=home]');
  console.log('Entrada y salida de la intro con mando.');

  await page.goto(url + '/?inspect');
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  await tap(5, () => focusIs('[data-fighter="bronko"]'));
  await tap(15, () => focusIs('[data-fighter="pico"]'));
  await tap(0, () => page.waitForFunction(() => window.rumbleInspect().selected === 'pico'));
  await page.waitForFunction(() => window.rumbleInspect().ready);
  await tap(15, () => focusIs('[data-fighter="rusty"]'));
  await tap(0, () => page.waitForFunction(() => window.rumbleInspect().selected === 'rusty'));
  assert.equal(await page.evaluate(() => window.rumbleInspect().choice), 'pico');
  await tap(4, () => focusIs('[data-open=home]'));
  await page.waitForFunction(() => window.rumbleInspect().ready && window.rumbleInspect().selected === 'pico');
  await page.locator('input[value="survival"]').focus();
  await tap(13, () => focusIs('input[value="football"]'));
  await tap(0, () => page.waitForFunction(() => document.querySelector('input[value="football"]').checked));
  await tap(12, () => focusIs('input[value="survival"]'));
  await tap(0, () => page.waitForFunction(() => document.querySelector('input[value="survival"]').checked));
  await tap(13, () => focusIs('input[value="football"]'));
  await tap(13, () => focusIs('#arena-select'));
  await tap(15, () => page.waitForFunction(() => document.querySelector('#arena-select').selectedIndex === 1));
  assert.ok(await page.locator('.controller-hint').isVisible());
  console.log('Navegación por luchadores, modos y mapas con cruceta.');
  if (process.env.SCREENSHOTS_DIR) await page.screenshot({path: process.env.SCREENSHOTS_DIR + '/mando-menu.png'});
  await tap(13, () => focusIs('#difficulty'));
  await tap(15, () => page.waitForFunction(() => document.querySelector('#difficulty').value === 'expert'));
  await tap(14, () => page.waitForFunction(() => document.querySelector('#difficulty').value === 'normal'));
  await tap(13, () => focusIs('#start'));
  await tap(13, () => focusIs('#online'));
  await tap(13, () => focusIs('#training-select'));
  await tap(15, () => page.waitForFunction(() => document.querySelector('#training-select').value === 'block'));
  await tap(14, () => page.waitForFunction(() => document.querySelector('#training-select').value === ''));
  await tap(13, () => focusIs('#practice'));
  await tap(0, () => page.waitForFunction(() => window.rumbleInspect().practice && window.rumbleInspect().tick >= 8));
  assert.match(await page.locator('#help').textContent(), /RB correr/);
  const axes = (x, z) => page.evaluate(values => window.testPad.axes.splice(0, 2, ...values), [x, z]);
  const x = () => page.evaluate(() => window.rumbleInspect().positions[0].x);
  const origin = await x();
  await axes(-.10, 0);
  await frames();
  assert.ok(Math.abs(await x() - origin) < .02);
  await axes(-.65, 0);
  await page.waitForFunction(start => window.rumbleInspect().positions[0].x < start - .18, origin);
  await button(5, true);
  await page.waitForFunction(() => window.rumbleInspect().sprinting[0]);
  await button(5, false);
  await axes(0, 0);
  await tap(0, () => page.waitForFunction(() => window.rumbleInspect().positions[0].y > 1.15));
  await tap(9, () => page.locator('#bindings').waitFor({ state: 'visible' }));
  const pausedTick = await page.evaluate(() => window.rumbleInspect().tick);
  await frames();
  assert.equal(await page.evaluate(() => window.rumbleInspect().tick), pausedTick);
  await tap(1, () => page.locator('#bindings').waitFor({ state: 'hidden' }));
  await tap(8, () => page.waitForFunction(tick => window.rumbleInspect().tick < tick, pausedTick));
  await page.waitForFunction(() => window.rumbleInspect().tick >= 8);
  const move = kind => page.waitForFunction(value => window.rumbleInspect().moves[0] === value, kind);
  const recovered = () => page.waitForFunction(() => !window.rumbleInspect().moves[0]);
  await tap(2, () => move('jab'));
  await recovered();
  await tap(3, () => move('heavy'));
  await recovered();
  await tap(4, () => move('parry'));
  await recovered();
  await tap(1, () => move('dodge'));
  await recovered();
  await button(6, true);
  await page.waitForFunction(() => window.rumbleInspect().models[0].activeClip === 'block');
  await button(6, false);
  await page.evaluate(() => window.testPad.connected = false);
  await page.locator('#bindings').waitFor({ state: 'visible' });
  assert.match(await page.locator('#help').textContent(), /WASD/);
  await page.evaluate(() => { window.testPad.connected = true; window.testPad.id = 'DualSense'; });
  await tap(1, () => page.locator('#bindings').waitFor({ state: 'hidden' }));
  assert.match(await page.locator('#help').textContent(), /□ ataque/);
  await tap(9, () => page.locator('#bindings').waitFor({ state: 'visible' }));
  await page.locator('#leave-match').focus();
  await tap(0, () => page.waitForFunction(() => window.rumbleInspect().ready && !window.rumbleInspect().fighters));

  console.log('Intro, selector, arena, práctica, sprint, combate, pausa y reconexión con mando estándar simulado.');
  if (process.env.PLAY_TO_RESULT) {
    await page.setViewportSize({ width: 540, height: 420 });
    await page.locator('#start').focus();
    await tap(0, () => page.waitForFunction(() => window.rumbleInspect().fighters?.length === 8));
    await page.locator('#finish').waitFor({ state: 'visible', timeout: 300000 });
    assert.ok(await page.evaluate(() => window.rumbleInspect().alive <= 1));
    assert.match(await page.locator('#result').textContent(), /GANA|EMPATE/);
    await focusIs('#again');
    await tap(0, () => page.waitForFunction(() => window.rumbleInspect().tick < 60 && window.rumbleInspect().phase === undefined));
    assert.equal(await page.locator('#finish').isVisible(), false);
    console.log('Supervivencia de ocho y revancha confirmada con mando.');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
