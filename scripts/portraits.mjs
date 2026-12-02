import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const faces = {
  bronko: [314, 237, 472],
  pico: [243, 285, 487],
  rusty: [300, 228, 520],
  bur: [307, 316, 508],
  rexx: [301, 236, 510],
  krakx: [312, 236, 522],
  wartis: [266, 248, 528],
  burgor: [333, 273, 525],
  lornton: [314, 223, 500],
};
const requested = process.argv.slice(2);
const roster = requested.length ? requested : Object.keys(faces);
if (roster.some(id => !Object.hasOwn(faces, id))) throw new Error('Luchador desconocido');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await mkdir('public/portraits', { recursive: true });
  for (const id of roster) {
    const png = await readFile('art/portraits/' + id + '.png', 'base64');
    const images = await page.evaluate(async ({ png, focus }) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + png;
      await image.decode();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      canvas.width = 384;
      canvas.height = 416;
      ctx.imageSmoothingQuality = 'high';
      const scale = Math.min(376 / image.width, 404 / image.height);
      const width = image.width * scale, height = image.height * scale;
      ctx.drawImage(image, (384 - width) / 2, 414 - height, width, height);
      const portrait = canvas.toDataURL('image/webp', .94);

      canvas.width = canvas.height = 176;
      ctx.imageSmoothingQuality = 'high';
      const [x, y, size] = focus;
      const zoom = 176 / size;
      ctx.drawImage(image, 88 - x * zoom, 88 - y * zoom, image.width * zoom, image.height * zoom);
      return { portrait, icon: canvas.toDataURL('image/webp', .94) };
    }, { png, focus: faces[id] });
    for (const [suffix, image] of [['', images.portrait], ['-icon', images.icon]]) {
      if (!image.startsWith('data:image/webp;base64,')) throw Error('Formato de retrato inesperado');
      await writeFile('public/portraits/' + id + suffix + '.webp', Buffer.from(image.split(',')[1], 'base64'));
    }
    console.log(id);
  }
} finally { await browser.close(); }
