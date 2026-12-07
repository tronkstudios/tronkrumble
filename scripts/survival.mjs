import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = (process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect';
const output = process.env.SCREENSHOTS_DIR;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: output ? {width:1120,height:800} : {width:740,height:540} });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  await page.addInitScript(() => {
    const key = 'tronk-rumble.profile.v1';
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({
        fichas: 125, prismas: 40, active: 'pico', frames: ['standard', 'ember'], frame: 'ember',
        skins: { bur: 'bur-darsena' },
      }));
    }
  });
  await page.goto(url);
  const ready = () => page.waitForFunction(() => window.rumbleInspect?.().ready);
  await ready();
  assert.equal(await page.locator('#fichas').textContent(), '125');
  assert.equal(await page.locator('#prismas').textContent(), '40');
  assert.equal(await page.locator('#home-name').textContent(), 'pico');
  await page.locator('[data-open=shop]').click();
  assert.equal(await page.locator('#founder-pack, #founder-skins').count(), 0);
  await page.getByRole('heading', { name: 'Pack Fundador' }).waitFor();
  assert.equal(await page.locator('#founder-items li').count(), 2);
  await page.getByRole('button', { name: 'Ver Farol Abisal' }).click();
  await page.waitForFunction(() => window.rumbleInspect()?.ready && window.rumbleInspect().models[0]?.skin);
  const fitting = await page.evaluate(() => window.rumbleInspect().models[0].skin);
  await page.locator('#founder-trial').click();
  await page.waitForFunction(skin => {
    const round = window.rumbleInspect();
    return round.practice && round.fighters?.length === 2 && round.models[0].skin === skin && round.tick > 0;
  }, fitting);
  await page.locator('#controls').click();
  await page.locator('#restart-match').click();
  await page.waitForFunction(skin => window.rumbleInspect().practice && window.rumbleInspect().models[0].skin === skin &&
    !document.getElementById('bindings').open, fitting);
  await page.locator('#controls').click();
  await page.locator('#leave-match').click();
  await ready();
  await page.locator('[data-open=shop]').click();
  await page.locator('#shop-items li').first().waitFor({ state: 'visible' });
  assert.equal(await page.locator('#frame-ember').textContent(), 'Equipado');

  await page.locator('[data-open=fighters]').click();
  const portraits = page.locator('.fighter-card img');
  assert.equal(await portraits.count(), 9);
  assert.equal(await page.locator('#start').isVisible(), false);
  await page.waitForFunction(() => [...document.querySelectorAll('.fighter-card img')]
    .every(img => img.naturalWidth === 384 && img.naturalHeight === 416));
  if (output) {
    await mkdir(output, { recursive:true });
    await page.screenshot({path: output + '/seleccion.png', fullPage:true});
  }
  await page.locator('[data-open=home]').click();
  if (!process.env.TEST_SUPABASE_CONFIGURED) {
    await page.locator('#online').click();
    await page.getByRole('dialog', { name:'Sala online' }).waitFor({state:'visible'});
    assert.match(await page.locator('#lobby-message').textContent(), /Supabase/);
    await page.locator('#room-close').click();
  }
  await page.locator('[data-open=fighters]').click();
  await page.locator('[data-fighter="bur"]').click();
  await ready();
  const preview = await page.evaluate(() => window.rumbleInspect());
  assert.equal(preview.selected, 'bur');
  assert.equal(await page.locator('#fighter-preview').getAttribute('data-portrait'), 'bur');
  assert.equal(await page.locator('#chosen').textContent(), 'bur');
  assert.equal(await page.locator('#fighter-skins, #fighter-skin-choices').count(), 0);
  assert.equal(preview.models[0].skinned, 1);
  assert.ok(preview.models[0].clips.includes('land'));
  assert.ok(preview.models[0].clips.includes('walk'));
  await page.waitForFunction(() => window.rumbleInspect()?.models[0].activeClip === 'idle');

  await page.locator('[data-open=home]').click();
  for (const mode of ['survival','score']) {
    if (mode === 'score') {
      await page.goto(url);
      await ready();
      await page.locator('input[value="score"]').check();
    }
    await page.locator('#arena-select').selectOption('dock');
    assert.equal(await page.locator('#arena-select option:checked').textContent(), 'Dársena de Ámbar');
    await page.locator('#start').click();
    await page.waitForFunction(expected => window.rumbleInspect()?.mode === expected &&
      window.rumbleInspect().fighters?.length === 8 && window.rumbleInspect().arena === 'dock', mode);
    assert.equal(await page.locator('#round-arena').textContent(), 'Dársena de Ámbar');
    assert.equal(await page.locator('.hud-card').count(), 8);
    assert.equal(await page.locator('#hud-roster .hud-card').count(), 7);
    assert.equal(await page.locator('#hud-self .hud-card[data-local=true]').count(), 1);
    assert.equal(await page.getByRole('meter', { name: /^Vida de/ }).count(), 8);
    await page.waitForFunction(() => [...document.querySelectorAll('.hud-health')].every(bar => bar.hasAttribute('aria-valuenow')));
    await page.waitForFunction(() => [...document.querySelectorAll('.hud-card img')]
      .every(img => img.naturalWidth === 176 && img.naturalHeight === 176));
    const self = await page.locator('#hud-self').boundingBox();
    const rivals = await page.locator('#hud-roster').boundingBox();
    assert.ok(self.y > rivals.y + rivals.height);
    const ids = await page.evaluate(() => window.rumbleInspect().fighters);
    assert.equal(new Set(ids).size, 8);
    if (mode === 'survival') {
      assert.equal(ids[0], 'bur');
      await page.waitForFunction(() => window.rumbleInspect().tick >= 10);
      await page.keyboard.down('d');
      await page.waitForFunction(() => window.rumbleInspect().models[0].activeClip === 'walk');
      await page.keyboard.down('Shift');
      await page.waitForFunction(() => window.rumbleInspect().sprinting[0] &&
        window.rumbleInspect().models[0].activeClip === 'run');
      await page.keyboard.up('Shift');
      await page.keyboard.up('d');
      await page.keyboard.press('Space');
      await page.waitForFunction(() => window.rumbleInspect().positions[0].y > 1.15);
    }
    if (output) await page.screenshot({path: output + '/' + mode + '.png'});
    if (mode === 'score') {
      await page.keyboard.down('Shift');
      await page.keyboard.down('a');
      await page.waitForFunction(() => {
        const { screen, seat } = window.rumbleInspect();
        return screen[seat].lost;
      });
      await page.keyboard.up('a');
      await page.keyboard.up('Shift');
      const state = page.locator('#hud-self .hud-status');
      await state.filter({ hasText: /Reapareces/ }).waitFor();
      await state.filter({ hasText: /Protección/ }).waitFor();
      assert.equal(await page.locator('#hud-self .hud-health').getAttribute('aria-valuenow'), '100');
      await page.locator('#controls').click();
      const paused = await page.evaluate(() => window.rumbleInspect());
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.evaluate(() => window.rumbleInspect().tick), paused.tick);
      await page.locator('#resume-match').click();
      await page.keyboard.down('d');
      await page.waitForFunction(point => {
        const next = window.rumbleInspect().positions[0];
        return Math.hypot(next.x - point.x, next.z - point.z) > .12;
      }, paused.positions[0]);
      await page.keyboard.up('d');
      await page.locator('#controls').click();
      const previousTick = await page.evaluate(() => window.rumbleInspect().tick);
      await page.locator('#restart-match').click();
      await page.waitForFunction(tick => {
        const state = window.rumbleInspect();
        return state.tick < tick && state.fighters?.length === 8 && state.arena === 'dock';
      }, previousTick);
      assert.equal(await page.locator('#hud-self .hud-health').getAttribute('aria-valuenow'), '100');
    }
  }
  await page.setViewportSize({width: 390, height: 740});
  const narrowSelf = await page.locator('#hud-self').boundingBox();
  const narrowRivals = await page.locator('#hud-roster').boundingBox();
  assert.equal(await page.locator('#help').isVisible(), false);
  assert.ok(narrowRivals.x >= 0 && narrowRivals.x + narrowRivals.width <= 390);
  assert.ok(narrowSelf.y >= narrowRivals.y + narrowRivals.height && narrowSelf.y + narrowSelf.height <= 740);
  if (output) await page.screenshot({path: output + '/hud-compacto.png'});
  if (process.env.PLAY_TO_RESULT) {
    await page.setViewportSize({width: 740, height: 540});
    await page.goto(url);
    await ready();
    await page.locator('#arena-select').selectOption('dock');
    await page.locator('#start').click();
    await page.waitForFunction(() => window.rumbleInspect()?.fighters?.length === 8);
    await page.keyboard.down('Shift');
    await page.keyboard.down('a');
    await page.waitForFunction(() => {
      const { screen, seat } = window.rumbleInspect();
      return screen[seat].lost;
    });
    await page.keyboard.up('a');
    await page.keyboard.up('Shift');
    await page.locator('#finish').waitFor({ state: 'visible', timeout: 300000 });
    const result = page.locator('#result');
    const review = page.locator('#round-review');
    const rematch = page.locator('#again');
    const completed = await page.evaluate(() => window.rumbleInspect());
    assert.match(await result.textContent(), /GANA|EMPATE/);
    assert.equal(completed.arena, 'dock');
    assert.equal(completed.fighters[completed.seat], 'bur');
    assert.ok(completed.alive <= 1);
    await page.locator('#round-reward').waitFor({ state: 'visible' });
    assert.match(await page.locator('#round-reward').textContent(), /\+\d+ Fichas/);

    await review.waitFor({ state: 'visible' });
    assert.match(await page.locator('#round-place').textContent(), /^[1-8]\.º de 8$/);
    assert.match(await page.locator('#round-eliminations').textContent(), /^[0-7]$/);
    assert.match(await page.locator('#round-survived').textContent(), /^\d{2}:[0-5]\d$/);
    const tip = page.locator('#round-tip');
    await tip.waitFor({ state: 'visible' });
    assert.ok((await tip.textContent()).trim());
    if (output) await page.screenshot({path: output + '/supervivencia-resultado.png'});

    await page.setViewportSize({ width: 390, height: 740 });
    for (const locator of [result, review, rematch]) {
      const box = await locator.boundingBox();
      assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 740,
        `${locator} queda fuera de la ventana de 390 × 740`);
    }
    if (output) await page.screenshot({path: output + '/supervivencia-resultado-compacto.png'});
    await rematch.click();
    await page.waitForFunction(previousTick => {
      const next = window.rumbleInspect();
      return next.mode === 'survival' && next.arena === 'dock' && next.fighters?.length === 8 &&
        next.fighters[next.seat] === 'bur' && next.phase === undefined && next.tick < previousTick;
    }, completed.tick);
    await review.waitFor({ state: 'hidden' });
    console.log('Resumen, consejo de eliminación, resultado en 390 px y revancha de Supervivencia en Dársena de Ámbar.');
  }
  assert.deepEqual(errors, []);
  console.log('Tienda de marcos, perfil anterior, nueve retratos, HUD de ocho, salas y marcha, carrera y salto con Bur.');
} finally { await browser.close(); }
