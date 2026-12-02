import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const output = process.env.SCREENSHOTS_DIR;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: output ? { width: 1120, height: 760 } : { width: 740, height: 540 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const url = (process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect';
  for (const [arena, name, mode] of [
    ['caldera', 'Caldera del Sol', 'survival'],
    ['market', 'Mercado del Vendaval', 'score'],
    ['observatory', 'Observatorio del Eclipse', 'survival'],
  ]) {
    await page.goto(url);
    await page.waitForFunction(() => window.rumbleInspect?.().ready);
    assert.equal(await page.locator('#arena-select option').count(), 5);
    await page.locator('input[value="' + mode + '"]').check();
    const art = page.waitForResponse(response => response.url().endsWith('/arenas/' + arena + '.glb'));
    await page.locator('#arena-select').selectOption(arena);
    assert.equal((await art).status(), 200);
    assert.equal(await page.locator('#arena-name').textContent(), name);
    await page.locator('#start').click();
    await page.waitForFunction(({ arena, mode }) => {
      const match = window.rumbleInspect?.();
      return match?.arena === arena && match?.mode === mode && match?.fighters?.length === 8 && match.tick >= 8;
    }, { arena, mode });
    assert.equal(await page.locator('#round-arena').textContent(), name);
    assert.equal(await page.getByRole('meter').count(), 8);
    if (output) await page.screenshot({path: output + '/' + arena + '.png', style: '#callout { visibility: hidden }'});
    console.log(name + ' · ocho luchadores y escena cargada.');
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
