import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = (process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  await page.locator('#practice').tap();
  const inputs = page.locator('#touch-controls');
  const stick = page.locator('#touch-stick');
  await inputs.waitFor();
  await page.waitForFunction(() => window.rumbleInspect()?.tick >= 8);
  const box = await stick.boundingBox();
  const jump = await page.getByRole('button', { name: 'Salto', exact: true }).boundingBox();
  const local = await page.locator('#hud-self').boundingBox();
  assert.ok(local.y + local.height <= jump.y);
  assert.ok(jump.x + jump.width <= 390 && jump.y + jump.height <= 740);

  const cdp = await page.context().newCDPSession(page);
  const initial = await page.evaluate(() => window.rumbleInspect().positions[0].x);
  const x = box.x + box.width * .79, y = box.y + box.height * .5;
  const finger = { x, y, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
  await page.waitForFunction(initial => window.rumbleInspect().positions[0].x > initial + .12, initial);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
    finger, { x: jump.x + jump.width / 2, y: jump.y + jump.height / 2, id: 2 },
  ] });
  await page.waitForFunction(() => window.rumbleInspect().positions[0].y > 1.15);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  assert.equal(await stick.evaluate(el => el.style.getPropertyValue('--stick-x')), '');
  await page.locator('#controls').tap();
  await page.getByRole('dialog', { name: 'Pausa' }).waitFor();
  await page.locator('#leave-match').tap();
  await inputs.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  console.log('Movimiento y salto simultáneos, cancelación, pausa y salida táctiles verificados.');
} finally { await browser.close(); }
