import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 384, height: 416 } });
  await page.route(base + '/portrait-capture', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Retratos</title>' }));
  await page.goto(base + '/portrait-capture');
  await mkdir('public/portraits', { recursive: true });
  const roster = ['bronko', 'pico', 'rusty', 'bur', 'rexx', 'krakx', 'wartis', 'burgor', 'lornton'];
  const selection = process.argv.slice(2);
  if (selection.some(id => !roster.includes(id))) throw new Error('Luchador desconocido');
  for (const id of selection.length ? selection : roster) {
    const image = await page.evaluate(async fighter => {
      const { portrait } = await import('/scripts/portrait-scene.ts');
      return portrait(fighter);
    }, id);
    if (!image.startsWith('data:image/webp;base64,')) throw Error('Formato de retrato inesperado');
    await writeFile('public/portraits/' + id + '.webp', Buffer.from(image.split(',')[1], 'base64'));
    console.log(id);
  }
} finally { await browser.close(); }
