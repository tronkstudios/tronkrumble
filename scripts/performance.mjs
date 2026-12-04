import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const output = process.env.SCREENSHOTS_DIR;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(process.env.BASE_URL ?? 'http://localhost:5173');

  const panel = page.getByRole('complementary', { name: 'Rendimiento', includeHidden: true });
  await page.locator('#opening').waitFor({ state: 'visible' });
  await page.waitForFunction(() => !document.getElementById('start').disabled);
  await page.keyboard.press('F3');
  assert.equal(await panel.isVisible(), false);
  await page.getByRole('button', { name: 'Saltar intro' }).click();
  await page.locator('#start:enabled').waitFor();
  const fighters = page.getByRole('button', { name: 'Luchadores', exact: true });
  await fighters.click();
  await fighters.focus();
  assert.equal(await panel.isVisible(), false);

  const measured = previous => page.waitForFunction(old => {
    const fps = Number(document.getElementById('performance-fps').textContent.replace(',', '.'));
    const calls = Number(document.getElementById('performance-calls').textContent.replace(/\./g, ''));
    const triangles = Number(document.getElementById('performance-triangles').textContent.replace(/\./g, ''));
    if (fps > 0 && calls > 0 && triangles > 0 && (!old || old.calls !== calls || old.triangles !== triangles)) {
      return { calls, triangles };
    }
  }, previous).then(handle => handle.jsonValue());

  await page.keyboard.down('F3');
  await page.keyboard.down('F3');
  await page.keyboard.up('F3');
  await panel.waitFor({ state: 'visible' });
  assert.equal(await fighters.evaluate(button => button === document.activeElement), true);
  await measured();
  const selectorPanel = await panel.boundingBox();
  const attributes = await page.locator('.fighter-details').boundingBox();
  assert.ok(selectorPanel.x + selectorPanel.width < attributes.x);
  if (output) await page.screenshot({ path: output + '/selector-f3.png' });
  await page.keyboard.press('F3');
  await panel.waitFor({ state: 'hidden' });
  await page.keyboard.press('F3');
  await panel.waitFor({ state: 'visible' });

  await page.getByRole('button', { name: 'Opciones', exact: true }).click();
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#performance-panel dd'))
    .every(value => value.textContent === '—'));
  await page.getByRole('button', { name: 'Inicio', exact: true }).click();
  const menuMetrics = await measured();
  await page.locator('#start').click();
  await page.locator('#hud').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#hud-roster [role="meter"]').count(), 7);
  const battleMetrics = await measured(menuMetrics);
  if (output) await page.screenshot({ path: output + '/combate-f3.png' });
  await page.setViewportSize({ width: 390, height: 780 });
  const above = async target => {
    const panelBox = await panel.boundingBox();
    const targetBox = await page.locator(target).boundingBox();
    assert.ok(panelBox.y + panelBox.height < targetBox.y, `F3 tapa ${target}`);
  };
  await above('#hud-self');
  await page.keyboard.press('F3');
  await panel.waitFor({ state: 'hidden' });
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Pausa' }).waitFor({ state: 'visible' });
  await page.locator('#leave-match').click();

  await page.setViewportSize({ width: 900, height: 650 });
  await page.locator('#training-select').selectOption('block');
  await page.locator('#practice:enabled').click();
  await page.locator('#training-hud').waitFor({ state: 'visible' });
  await page.keyboard.press('F3');
  await panel.waitFor({ state: 'visible' });
  await above('#training-hud');
  assert.deepEqual(errors, []);
  console.log('F3 comprobado en el selector y en una partida contra la IA.', { menuMetrics, battleMetrics });
} finally { await browser.close(); }
