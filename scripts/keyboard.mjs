import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(75000);
  await page.goto((process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect');
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  await page.locator('[data-open=options]').click();
  await page.locator('#performance-mode').check();
  await page.waitForFunction(() => document.querySelector('#view canvas').width === innerWidth);
  await page.locator('#show-controls').click();
  await page.locator('#key-editor summary').click();
  await page.getByRole('button', { name: 'Saltar · Espacio' }).click();
  await page.keyboard.press('ArrowUp');
  await page.getByRole('button', { name: 'Saltar · ↑' }).waitFor();
  await page.reload();
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  await page.locator('#practice').click();
  await page.waitForFunction(() => window.rumbleInspect()?.tick > 15);
  assert.match(await page.locator('#help').innerText(), /↑ salto/);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => window.rumbleInspect().positions[0].y > 1.4);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await page.getByRole('dialog', { name: 'Pausa' }).waitFor();
  const paused = await page.evaluate(() => window.rumbleInspect().tick);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.rumbleInspect().tick), paused);
  await page.locator('#key-editor summary').click();
  await page.locator('#reset-keys').click();
  await page.getByRole('button', { name: 'Saltar · Espacio' }).waitFor();
  await page.locator('#resume-match').click();
  await page.waitForFunction(tick => window.rumbleInspect().tick > tick, paused);
  console.log('Tecla reasignada y persistida, salto, escala gráfica y pausa automática verificados.');
} finally { await browser.close(); }
