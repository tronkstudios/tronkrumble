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
    const key = 'tronk-rumble.profile.v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ fichas: 105, records: { 'survival/turbine': 3000, 'survival/turbine/expert': 4800 } }));
    const nativeFrame = window.requestAnimationFrame.bind(window);
    let elapsed = 0;
    window.requestAnimationFrame = callback => nativeFrame(time => {
      if (window.fastRound) elapsed += 250;
      callback(time + elapsed);
    });
    for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const original = WebGL2RenderingContext.prototype[method];
      WebGL2RenderingContext.prototype[method] = function (...args) {
        if (!window.fastRound) return original.apply(this, args);
      };
    }
  });
  const go = name => page.locator('[data-open="' + name + '"]').click();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('tronk-rumble.profile.v1')));
  async function enter() {
    await page.goto(url);
    await page.locator('#skip').click();
    await page.waitForFunction(() => !document.querySelector('#start').disabled);
  }
  await enter();
  assert.ok(await page.locator('#start').isVisible());
  await go('records');
  assert.match(await page.locator('#records-body tr').first().textContent(), /00:50\.00/);
  await page.locator('#records-difficulty').selectOption('expert');
  assert.match(await page.locator('#records-body tr').first().textContent(), /01:20\.00/);
  await page.locator('#records-mode').selectOption('hill');
  assert.match(await page.locator('#records-body tr').first().textContent(), /Sin marca/);
  await go('fighters');
  await page.locator('[data-fighter=rusty]').click();
  assert.ok(await page.locator('#unlock-fighter').isDisabled());
  assert.equal(await page.locator('#start').isVisible(), false);
  assert.match(await page.locator('#unlock-message').textContent(), /45 Fichas/);
  await go('home');
  await page.locator('#difficulty').selectOption('rookie');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('tronk-rumble.profile.v1')).difficulty === 'rookie');
  await page.locator('input[value=score]').check();
  await page.waitForFunction(() => !document.querySelector('#start').disabled);
  console.log('Plantel, precios y selección comprobados.');
  await page.evaluate(() => window.fastRound = true);
  await page.locator('#start').click();
  await page.locator('#hud').waitFor();
  await page.locator('#finish').waitFor({ timeout: 150000 });
  await page.locator('#round-reward').waitFor();
  let earned = await saved();
  assert.match(await page.locator('#reason').textContent(), /Principiante/);
  const getRoster = () => page.locator('#hud-roster .hud-name b').allTextContents();
  const rivals = await getRoster();
  assert.ok(earned.xp >= 100 && earned.fichas >= 150);
  assert.equal(await page.locator('#round-summary dt').count(), 3);
  assert.match(await page.locator('#round-summary').textContent(), /Tus eliminaciones/);
  const next = page.locator('#next-arena');
  assert.match(await next.textContent(), /Dársena de Ámbar/);
  await page.evaluate(() => window.fastRound = false);
  await next.click();
  await page.locator('#finish').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#round-arena').textContent(), 'Dársena de Ámbar');
  assert.deepEqual(await saved(), earned);
  assert.deepEqual(await getRoster(), rivals);
  await page.evaluate(() => window.fastRound = true);
  await page.locator('#finish').waitFor({ timeout: 150000 });
  await page.locator('#round-reward').waitFor();
  assert.match(await page.locator('#reason').textContent(), /Principiante/);
  earned = await saved();
  await page.evaluate(() => window.fastRound = false);
  await page.locator('#next-rivals').click();
  await page.locator('#finish').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#round-arena').textContent(), 'Dársena de Ámbar');
  assert.equal((await getRoster()).filter(id => !rivals.includes(id)).length, 1);
  assert.deepEqual(await saved(), earned);
  await page.locator('#controls').click();
  await page.locator('#leave-match').click();
  await page.waitForFunction(() => !document.querySelector('#start').disabled);
  console.log('Ronda completa, recompensa y cambio de arena desde el resultado comprobados.');

  await go('pass');
  assert.equal(await page.locator('#pass-tiers li').count(), 8);
  await page.locator('#claim-1').click();
  await page.waitForFunction(() => document.querySelector('#prismas').textContent === '30');
  assert.ok(await page.locator('#claim-1').isDisabled());
  await go('shop');
  await page.locator('#frame-ember').click();
  await page.waitForFunction(() => document.body.dataset.frame === 'ember');
  assert.equal((await saved()).prismas, 0);
  assert.equal((await saved()).fichas, earned.fichas);

  await go('fighters');
  await page.locator('[data-fighter=rusty]').click();
  await page.locator('#unlock-fighter').click();
  await page.waitForFunction(() => document.querySelector('[data-fighter=rusty]').hasAttribute('data-equipped'));
  assert.equal((await saved()).fichas, earned.fichas - 150);
  await go('home');
  await page.waitForFunction(() => !document.querySelector('#start').disabled);
  await go('options');
  await page.locator('#mute').click();
  await page.locator('#camera-shake').uncheck();
  await page.locator('#volume').fill('40');
  await page.waitForFunction(() => {
    const save = JSON.parse(localStorage.getItem('tronk-rumble.profile.v1'));
    return save.volume === 40 && save.muted && !save.shake;
  });

  await enter();
  assert.equal(await page.locator('#home-name').textContent(), 'rusty');
  assert.equal(await page.locator('body').getAttribute('data-frame'), 'ember');
  assert.equal((await saved()).claimed.join(','), '1');
  assert.equal(await page.locator('#difficulty').inputValue(), 'rookie');
  await page.locator('#start').click();
  await page.locator('#hud').waitFor();
  assert.equal(await page.locator('#hud-self .hud-name b').textContent(), 'RUSTY');
  assert.deepEqual(errors, []);
  console.log('Recompensa de partida, pase, compra y equipamiento, desbloqueo y opciones persistentes.');
} finally { await browser.close(); }
