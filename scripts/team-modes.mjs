import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const output = process.env.SCREENSHOTS_DIR;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 880, height: 620 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const url = (process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect';
  await page.goto(url);
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  assert.equal(await page.locator('#modes input').count(), 4);
  for (const [mode, arena, title] of [
    ['football', 'market', 'Fútbol'], ['hill', 'observatory', 'Rey de la Colina'],
  ]) {
    await page.setViewportSize({ width: 880, height: 620 });
    await page.locator('#arena-select').selectOption(arena);
    const difficulty = mode === 'football' ? 'expert' : 'normal';
    await page.locator('#difficulty').selectOption(difficulty);
    await page.locator('input[value="' + mode + '"]').check();
    await page.locator('#start').click();
    await page.waitForFunction(mode => {
      const state = window.rumbleInspect();
      return state.mode === mode && state.tick >= 8 && state.fighters.length === 8 && state.objective;
    }, mode);
    assert.equal(await page.locator('#round-mode').textContent(), title);
    assert.equal(await page.evaluate(() => window.rumbleInspect().difficulty), difficulty);
    assert.equal(await page.locator('.hud-card[data-team="0"]').count(), 4);
    assert.equal(await page.locator('.hud-card[data-team="1"]').count(), 4);
    assert.equal(await page.locator('#team-score').isVisible(), true);
    assert.equal(Boolean(await page.evaluate(() => window.rumbleInspect().objective.ball)), mode === 'football');
    if (output) await page.screenshot({path: output + '/' + mode + '.png', style: '#callout { visibility: hidden }'});
    await page.setViewportSize({ width: 520, height: 430 });
    await page.waitForFunction(() => window.rumbleInspect().objective.points.some(p => p > 0), undefined, {timeout: 150000});
    if (process.env.PLAY_TO_RESULT) {
      await page.locator('#finish').waitFor({ state: 'visible', timeout: 300000 });
      assert.match(await page.locator('#result').textContent(), /^EQUIPO (AZUL|ÁMBAR) GANA$|^EMPATE$/);
      await page.locator('#back').click();
    } else {
      await page.locator('#controls').click();
      await page.locator('#leave-match').click();
    }
    await page.waitForFunction(() => window.rumbleInspect().ready && !window.rumbleInspect().fighters);
    console.log(title + ' · marcador, equipos y puntuación verificados.');
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
