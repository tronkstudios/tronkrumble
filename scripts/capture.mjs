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
  page.setDefaultTimeout(75000);
  page.on('pageerror', error => console.error(error));
  await page.goto(base + '/?inspect');
  await page.waitForFunction(() => window.rumbleInspect?.().ready, undefined, { timeout: 60000 });
  await page.screenshot({path: output + '/menu.png'});
  for (const screen of ['pass', 'shop', 'options']) {
    await page.locator('[data-open="' + screen + '"]').click();
    if (screen === 'shop') await page.locator('#founder-skins img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
    await page.screenshot({path: output + '/' + screen + '.png'});
  }
  await page.locator('[data-open=fighters]').click();
  await page.screenshot({path: output + '/fighters.png'});
  await page.locator('#bones').check();
  await page.locator('#clip').selectOption('heavy');
  for (const id of ['bronko', 'pico', 'rusty', 'bur', 'rexx', 'krakx', 'wartis', 'burgor', 'lornton']) {
    await page.locator(`[data-fighter="${id}"]`).click();
    await page.waitForFunction(fighter => window.rumbleInspect()?.ready && window.rumbleInspect().selected === fighter, id);
    await page.waitForTimeout(200);
    await page.screenshot({path: output + '/' + id + '.png'});
  }
  await page.locator('#bones').uncheck();
  await page.locator('[data-fighter="bur"]').click();
  await page.waitForFunction(() => window.rumbleInspect()?.ready && window.rumbleInspect().selected === 'bur');
  for (const clip of ['idle', 'walk', 'run', 'jab', 'heavy']) {
    await page.locator('#clip').selectOption(clip);
    await page.waitForFunction(name => window.rumbleInspect()?.models[0]?.activeClip === name, clip);
    await page.screenshot({path: output + '/bur-' + clip + '.png'});
  }
  await page.locator('[data-open=home]').click();
  await page.locator('#arena-select').selectOption('dock');
  await page.locator('#start').click();
  await page.waitForFunction(() => window.rumbleInspect()?.fighters?.length === 8 && window.rumbleInspect().arena === 'dock');
  await page.waitForTimeout(750);
  await page.screenshot({path: output + '/arena.png'});
} finally {
  await browser.close();
}
