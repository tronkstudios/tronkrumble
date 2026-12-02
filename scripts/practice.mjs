import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const output = process.env.SCREENSHOTS_DIR;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto((process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect');
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  await page.locator('#arena-select').selectOption('observatory');
  await page.getByRole('button', { name: 'Practicar combate' }).click();
  await page.waitForFunction(() => window.rumbleInspect().practice && window.rumbleInspect().tick >= 8);
  assert.equal(await page.locator('#round-mode').textContent(), 'Práctica de combate');
  assert.equal(await page.getByRole('meter', { name: /^Vida de/ }).count(), 2);
  const stamina = page.getByRole('meter', { name: 'Resistencia' });
  assert.equal(await stamina.evaluate(meter => meter.value), 100);
  await page.keyboard.press('l');
  await page.waitForFunction(() => document.querySelector('.hud-endurance meter').value < 90);
  await page.keyboard.press('r');
  await page.waitForFunction(() => {
    const s = window.rumbleInspect();
    return s.practice && s.tick >= 6 && Math.abs(s.positions[0].x + .87) < .1 && document.querySelector('.hud-endurance meter').value === 100;
  });
  await page.keyboard.press('j');
  await page.waitForFunction(() => Number(document.querySelector('#hud-roster .hud-health').getAttribute('aria-valuenow')) < 100);
  if (output) await page.screenshot({path: output + '/combate.png'});
  await page.locator('#controls').click();
  await page.locator('#leave-match').click();
  await page.waitForFunction(() => window.rumbleInspect().ready && !window.rumbleInspect().fighters);
  await page.locator('input[value="football"]').check();
  await page.getByRole('button', { name: 'Practicar remates' }).click();
  await page.waitForFunction(() => window.rumbleInspect().objective?.ball && window.rumbleInspect().tick >= 8);
  assert.equal(await page.locator('#round-mode').textContent(), 'Práctica de remates');
  assert.equal(await page.getByRole('meter', { name: /^Vida de/ }).count(), 1);
  await page.keyboard.press('k');
  await page.waitForFunction(() => {
    const { points, ball } = window.rumbleInspect().objective;
    return ball.x > 1 || points[0] > 0;
  });
  if (output) await page.screenshot({path: output + '/remates.png'});
  assert.deepEqual(errors, []);
  console.log('Práctica, resistencia, reinicio y remates comprobados en el Observatorio.');
} finally { await browser.close(); }
