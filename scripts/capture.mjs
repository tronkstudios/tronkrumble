import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = process.env.BASE_URL ?? 'http://localhost:5173';
const output = process.env.SCREENSHOTS_DIR ?? 'captures';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  page.on('pageerror', error => console.error(error));
  await page.goto(base + '/?inspect');
  await page.waitForFunction(() => window.rumbleInspect?.().ready, undefined, { timeout: 60000 });
  await page.screenshot({path: output + '/menu.png'});
  await page.locator('#bones').check();
  await page.locator('#clip').selectOption('heavy');
  const first = page.locator('#player'), second = page.locator('#rival');
  const pairs = [['bronko', 'pico'], ['rusty', 'bur'], ['rexx', 'krakx'], ['wartis', 'burgor'], ['lornton', 'bronko']];
  for (const [a, b] of pairs) {
    await first.selectOption(a);
    await second.selectOption(b);
    await page.waitForFunction(() => window.rumbleInspect().ready);
    await page.waitForTimeout(350);
    await page.screenshot({ path: output + '/' + a + '-' + b + '.png' });
  }
  await page.locator('#bones').uncheck();
  await first.selectOption('bronko');
  await second.selectOption('rexx');
  await page.waitForFunction(() => window.rumbleInspect().ready);
  await page.locator('#mode').selectOption('local');
  await page.locator('#start').click();
  await page.waitForTimeout(750);
  await page.screenshot({path: output + '/arena.png'});
} finally {
  await browser.close();
}
