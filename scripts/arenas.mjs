import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const output = process.env.SCREENSHOTS_DIR;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const maps = [
  ['turbine', 'La Turbina'], ['dock', 'Dársena de Ámbar', 'darsena-ambar'],
  ['caldera', 'Caldera del Sol', 'caldera'], ['market', 'Mercado del Vendaval', 'market'],
  ['observatory', 'Observatorio del Eclipse', 'observatory'],
];
try {
  const desktop = output ? { width: 1120, height: 760 } : { width: 960, height: 640 };
  const page = await browser.newPage({ viewport: desktop });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const url = (process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect';
  await page.goto(url);
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  assert.equal(await page.locator('#arena-select option').count(), maps.length);
  for (const [arena, name, model] of maps) {
    for (const mode of ['survival', 'score']) {
      await page.setViewportSize(desktop);
      await page.locator('input[value="' + mode + '"]').check();
      const art = mode === 'survival' && model && page.waitForResponse(response => response.url().endsWith('/arenas/' + model + '.glb'));
      await page.locator('#arena-select').selectOption(arena);
      if (art) assert.ok((await art).ok());
      assert.equal(await page.locator('#arena-select option:checked').textContent(), name);
      await page.locator('#start').click();
      await page.waitForFunction(({ arena, mode }) => {
        const match = window.rumbleInspect?.();
        return match?.arena === arena && match?.mode === mode && match?.fighters?.length === 8 && match.tick >= 8;
      }, { arena, mode });
      assert.equal(await page.locator('#round-arena').textContent(), name);
      assert.equal(await page.getByRole('meter', { name: /^Vida de/ }).count(), 8);
      const desktopFrame = await page.evaluate(() => window.rumbleInspect().screen);
      assert.ok(desktopFrame.every(({ x, y }) => Math.abs(x) < 1 && Math.abs(y) < .85), name + ' desktop');
      if (output && mode === 'survival') {
        await page.screenshot({path: output + '/' + arena + '.png', style: '#callout { visibility: hidden }'});
      }
      await page.setViewportSize({ width: 390, height: 740 });
      await page.waitForFunction(() => {
        const { seat, screen } = window.rumbleInspect();
        const own = screen[seat];
        return Math.abs(own.x) < .8 && Math.abs(own.y) < .7;
      });
      if (output && mode === 'score' && arena === 'observatory') {
        await page.screenshot({path: output + '/observatory-compact.png', style: '#callout { visibility: hidden }'});
      }
      await page.locator('#controls').click();
      await page.getByRole('button', { name: 'Salir de la partida' }).click();
      await page.waitForFunction(() => window.rumbleInspect().ready && !window.rumbleInspect().fighters);
      console.log(name + ' · ' + mode + ' · ocho plazas, encuadre de escritorio y jugador visible en vertical.');
    }
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
