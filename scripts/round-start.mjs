import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL('?inspect', (process.env.BASE_URL ?? 'http://localhost:5173').replace(/\/?$/, '/'));
const output = process.env.SCREENSHOTS_DIR;
if (output) await mkdir(output, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  let picoRequests = 0;
  const picoModel = /\/models\/animated\/pico\.glb$/;
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    const intendedFailure = response.status() === 503 && picoModel.test(new URL(response.url()).pathname);
    if (response.status() >= 400 && !intendedFailure) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.route(url => picoModel.test(url.pathname), route => {
    picoRequests++;
    if (picoRequests === 1) return route.fulfill({ status: 503, body: 'Fallo inyectado en la primera carga' });
    return route.continue();
  });

  // Keep the game clock still between test inputs, independent of WebGL speed.
  // Advancing the clock still runs every frame and all normal game code.
  await page.addInitScript(() => {
    const pad = {
      id: 'DualSense', index: 0, connected: false, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    window.testPad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => pad.connected ? [pad] : [] });
    const requestFrame = window.requestAnimationFrame.bind(window);
    let previousFrame, clock, resolveAdvance;
    let remaining = 0;
    let moves = [];
    window.advanceRoundClock = milliseconds => new Promise(resolve => {
      remaining = milliseconds;
      resolveAdvance = resolve;
      moves = [];
    });
    window.requestAnimationFrame = callback => requestFrame(time => {
      if (time !== previousFrame) {
        if (!window.rumbleInspect?.().fighters) clock = time;
        else {
          const step = Math.min(remaining, 50);
          clock = (clock ?? time) + step;
          remaining -= step;
        }
        previousFrame = time;
      }
      callback(clock ?? time);
      if (resolveAdvance) {
        const round = window.rumbleInspect();
        moves.push(round.moves?.[round.seat] ?? null);
        if (remaining === 0) {
          resolveAdvance(moves);
          resolveAdvance = undefined;
        }
      }
    });
  });

  const inspect = () => page.evaluate(() => window.rumbleInspect());
  const advance = milliseconds => page.evaluate(ms => window.advanceRoundClock(ms), milliseconds);
  const button = page.locator('#start');
  const status = page.locator('#play-status');
  const countdown = page.locator('#round-countdown');
  const count = page.locator('#round-count');
  const pause = page.locator('#controls');
  const dialog = page.locator('#bindings');

  await page.goto(url.href);
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  await page.locator('input[value="score"]').check();
  await page.locator('#arena-select').selectOption('turbine');
  await button.click();
  await status.filter({ hasText: /No se pudo cargar la partida.*reintentar/i }).waitFor();
  assert.equal(picoRequests, 1);
  assert.ok(await button.isEnabled(), 'Jugar debe volver a estar disponible al fallar la carga');
  assert.equal((await inspect()).fighters, undefined);

  await button.click();
  await countdown.waitFor({ state: 'visible' });
  await page.waitForFunction(() => window.rumbleInspect().models.every(model => model.activeClip === 'idle'));
  assert.equal(picoRequests, 2);
  const starting = await inspect();
  assert.equal(starting.mode, 'score');
  assert.equal(starting.arena, 'turbine');
  assert.equal(starting.fighters.length, 8);
  assert.equal(starting.tick, 0);
  assert.equal((await count.textContent()).trim(), '3');
  const hints = await countdown.locator('kbd').allTextContents();
  for (const key of ['WASD', 'J', 'Q']) assert.ok(hints.includes(key), `Falta la tecla ${key} en la cuenta atrás`);
  if (output) await page.screenshot({ path: join(output, 'cuenta-atras.png') });

  await page.setViewportSize({ width: 390, height: 740 });
  const bounds = await countdown.locator('.countdown-panel').boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 &&
    bounds.x + bounds.width <= 390 && bounds.y + bounds.height <= 740, 'La cuenta atrás debe caber en 390 × 740');
  if (output) await page.screenshot({ path: join(output, 'cuenta-atras-compacta.png') });

  await advance(1200);
  assert.equal((await count.textContent()).trim(), '2');
  assert.equal((await inspect()).tick, 0);
  await page.evaluate(() => {
    window.testPad.connected = true;
    window.testPad.axes[0] = .7;
  });
  await countdown.locator('[data-countdown-key="guard"]').filter({ hasText: 'L2' }).waitFor();
  assert.equal(await countdown.locator('[data-countdown-key="attack"]').textContent(), '□');
  await page.evaluate(() => { window.testPad.axes[0] = 0; });
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'visible' });
  await advance(1250);
  assert.equal((await count.textContent()).trim(), '2', 'La cuenta debe mantenerse al pausar');
  assert.equal((await inspect()).tick, 0);
  await page.locator('#resume-match').click();
  await dialog.waitFor({ state: 'hidden' });
  await advance(1100);
  assert.equal((await count.textContent()).trim(), '1');
  assert.equal((await inspect()).tick, 0);

  await page.keyboard.press('j');
  const openingMoves = await advance(850);
  const combat = await inspect();
  assert.ok(combat.tick > 0);
  assert.ok(!openingMoves.includes('jab'), 'J durante la cuenta atrás no debe iniciar un golpe');

  await pause.focus();
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'controls');
  assert.equal(await pause.evaluate(button => button.dispatchEvent(new KeyboardEvent('keydown', {
    code: 'KeyD', ctrlKey: true, cancelable: true, bubbles: true,
  }))), true, 'El juego debe respetar los atajos del navegador');
  await page.keyboard.down('d');
  await advance(150);
  await page.keyboard.up('d');
  const afterMove = (await inspect()).positions[combat.seat];
  assert.ok(afterMove.x > combat.positions[combat.seat].x + .10, 'D debe mover al luchador con Pausa enfocada');
  await page.keyboard.press('j');
  assert.ok((await advance(45)).includes('jab'), 'J debe atacar con Pausa enfocada');
  assert.equal(await dialog.isVisible(), false);

  await pause.focus();
  await page.keyboard.press('Space');
  await dialog.waitFor({ state: 'visible' });
  const pausedTick = (await inspect()).tick;
  await advance(250);
  assert.equal((await inspect()).tick, pausedTick);
  assert.deepEqual(errors, []);
  console.log('Reintento de carga, cuenta atrás, pausa, etiquetas de mando y controles con foco verificados.');
} finally {
  await browser.close();
}
