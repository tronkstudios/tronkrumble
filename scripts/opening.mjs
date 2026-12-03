import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = process.env.BASE_URL ?? 'http://localhost:5173';
const origin = new URL(url).origin;
const output = process.env.SCREENSHOTS_DIR;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
if (output) await mkdir(output, { recursive: true });

try {
  const page = await browser.newPage({ viewport: output ? { width: 1240, height: 800 } : { width: 920, height: 620 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const asset = new URL(request.url());
    if (['http:', 'https:'].includes(asset.protocol) && asset.origin !== origin) {
      errors.push('Recurso externo: ' + request.url());
    }
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  await page.addInitScript(() => {
    let activated = false;
    const pending = [];
    addEventListener('click', () => {
      activated = true;
      for (const resolve of pending.splice(0)) resolve();
    }, { once: true, capture: true });
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(2, 48000, 48000);
        window.introAudio = this;
        window.firstPunchPhase = null;
      }
      get state() { return activated ? 'running' : 'suspended'; }
      resume() {
        if (activated) return Promise.resolve();
        return new Promise(resolve => pending.push(resolve));
      }
      createOscillator() {
        window.firstPunchPhase ??= document.querySelector('#opening').dataset.phase;
        return super.createOscillator();
      }
    };
  });

  await page.goto(url);
  const intro = page.locator('#opening');
  await intro.waitFor({ state: 'visible' });
  assert.equal(await intro.getAttribute('data-phase'), 'gate');
  assert.equal(await page.locator('.opening-credit').isVisible(), false);
  assert.equal(await page.locator('#interface').evaluate(el => el.inert), true);
  await page.locator('#enter').click();
  await intro.locator('canvas').waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.querySelector('#opening').dataset.phase === 'windup');
  if (output) await page.screenshot({path: output + '/punch.png'});
  await page.waitForFunction(() => document.querySelector('#opening').dataset.phase === 'broken');
  const credit = page.locator('.opening-credit');
  assert.equal(await credit.locator('p').textContent(), 'GAME BY');
  assert.ok(await credit.getByRole('img', { name: 'Tronk Studios' }).evaluate(img => img.naturalWidth === 648));
  assert.equal(await page.evaluate(() => window.firstPunchPhase), 'windup');
  await page.waitForFunction(() => parseFloat(document.querySelector('#opening').style.getPropertyValue('--reveal')) > 64);
  if (output) await page.screenshot({path: output + '/credit.png'});
  const sound = await page.evaluate(async () => {
    const buffer = await window.introAudio.startRendering();
    return buffer.getChannelData(0).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
  });
  assert.ok(Number.isFinite(sound) && sound > .03 && sound < 1, 'punch peak ' + sound);

  await intro.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#interface').evaluate(el => el.inert), false);
  assert.ok(await page.locator('#title img').evaluate(img => img.naturalWidth > 700));
  if (output) await page.screenshot({path: output + '/menu-desktop.png'});
  await page.locator('[data-open=options]').click();
  await page.locator('#show-controls').click();
  await page.getByRole('dialog', { name: 'Controles', exact: true }).waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await page.locator('#bindings').waitFor({ state: 'hidden' });
  await page.locator('[data-open=home]').click();
  await page.locator('#start').click();
  await page.locator('#hud').waitFor({ state: 'visible' });
  if (output) await page.screenshot({path: output + '/arena.png'});
  assert.deepEqual(errors, []);
  console.log('Intro, impacto antes del crédito, señal de audio, logo, controles e inicio del duelo');
  await page.close();

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', isMobile: true });
  mobile.setDefaultTimeout(75000);
  await mobile.addInitScript(() => {
    AudioContext.prototype.resume = () => new Promise(() => {});
  });
  await mobile.goto(url, { waitUntil: 'domcontentloaded' });
  await mobile.waitForFunction(() => document.getElementById('skip').onclick);
  await mobile.locator('#skip').click();
  await mobile.locator('#opening').waitFor({ state: 'hidden' });
  await mobile.locator('.fighter-card').first().waitFor({ state: 'attached' });
  await mobile.waitForFunction(() => !document.querySelector('#start').disabled);
  assert.equal(await mobile.locator('#game').evaluate(el => el.scrollWidth), 390);
  assert.ok(await mobile.locator('#start').isVisible());
  if (output) await mobile.screenshot({path: output + '/menu-mobile.png', fullPage: true});
  console.log('Entrada sin intro y menú móvil sin desbordamiento horizontal');
} finally {
  await browser.close();
}
