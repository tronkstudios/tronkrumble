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
  await page.goto(url);
  const ready = () => page.waitForFunction(() => window.rumbleInspect?.().ready);
  await ready();
  const portraits = page.locator('.fighter-card img');
  assert.equal(await portraits.count(), 9);
  await page.waitForFunction(() => [...document.querySelectorAll('.fighter-card img')].every(img => img.naturalWidth === 300));
  if (output) {
    await mkdir(output, { recursive:true });
    await page.screenshot({path: output + '/seleccion.png', fullPage:true});
  }
  if (!process.env.TEST_SUPABASE_CONFIGURED) {
    await page.locator('#online').click();
    await page.getByRole('dialog', { name:'Sala online' }).waitFor({state:'visible'});
    assert.match(await page.locator('#lobby-message').textContent(), /Supabase/);
    await page.locator('#room-close').click();
  }
  await page.locator('[data-fighter="bur"]').click();
  await ready();
  const preview = await page.evaluate(() => window.rumbleInspect());
  assert.equal(preview.selected, 'bur');
  assert.equal(preview.models[0].skinned, 1);
  assert.ok(preview.models[0].clips.includes('land'));
  assert.ok(preview.models[0].clips.includes('walk'));
  await page.waitForFunction(() => window.rumbleInspect()?.models[0].activeClip === 'idle');

  for (const mode of ['survival','score']) {
    if (mode === 'score') {
      await page.goto(url);
      await ready();
      await page.locator('input[value="score"]').check();
    }
    await page.locator('#arena-select').selectOption('dock');
    assert.equal(await page.locator('#arena-name').textContent(), 'Dársena de Ámbar');
    await page.locator('#start').click();
    await page.waitForFunction(expected => window.rumbleInspect()?.mode === expected &&
      window.rumbleInspect().fighters?.length === 8 && window.rumbleInspect().arena === 'dock', mode);
    assert.equal(await page.locator('#round-arena').textContent(), 'Dársena de Ámbar');
    assert.equal(await page.locator('.hud-card').count(), 8);
    assert.equal(await page.locator('.hud-card[data-local=true]').count(), 1);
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
  }
  assert.deepEqual(errors, []);
  console.log('Nueve retratos, selección de luchador, sala online y caminar y correr con Bur, y 8 participantes en los dos modos.');
} finally { await browser.close(); }
