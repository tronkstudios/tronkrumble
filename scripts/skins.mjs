import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.env.BASE_URL ?? 'http://localhost:5173');
url.searchParams.set('inspect', '');
const founderSkins = { bronko: 'bronko-eclipse', bur: 'bur-darsena' };
const output = process.env.SCREENSHOTS_DIR;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  page.setDefaultTimeout(75000);
  const errors = [];
  const skinAssets = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => {
    const status = response.status();
    if (status >= 400) errors.push(`${status} ${response.url()}`);
    const asset = new URL(response.url()).pathname.match(/\/skins\/([^/]+\.webp)$/);
    if (asset && status >= 200 && status < 400) skinAssets.add(asset[1]);
  });

  const go = screen => page.locator(`[data-open="${screen}"]`).click();
  const fighter = id => page.locator(`[data-fighter="${id}"]`).click();
  const skinButton = id => page.locator(`#fighter-skins [data-skin-value="${id}"]`);
  const founder = id => page.locator(`#founder-pack [data-founder-skin="${id}"]`);
  const inspect = () => page.evaluate(() => window.rumbleInspect());

  async function waitPreview(id, skin = null) {
    await page.waitForFunction(({ id, skin }) => {
      const state = window.rumbleInspect?.();
      const model = state?.models[0];
      return state?.ready && state.selected === id && state.choice === id && state.models.length === 1 &&
        (model.skin ?? null) === skin && model.activeClip === 'idle';
    }, { id, skin });
    const { bones, skinned, clips } = (await inspect()).models[0];
    assert.ok(bones > 0);
    assert.ok(skinned > 0);
    assert.ok(clips.includes('walk') && clips.includes('heavy'));
    return { bones, skinned, clips };
  }

  async function assertSelected(id, skin) {
    const rig = await waitPreview(id, skin);
    const classic = skinButton('classic');
    const variant = skinButton(founderSkins[id]);
    assert.ok(await classic.isVisible());
    assert.ok(await variant.isVisible());
    assert.equal(await classic.getAttribute('aria-pressed'), String(!skin));
    assert.equal(await variant.getAttribute('aria-pressed'), String(Boolean(skin)));
    return rig;
  }

  async function assertNoRewards() {
    const progress = await page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem('tronk-rumble.profile.v1') ?? '{}');
      return [save.fichas ?? 0, save.prismas ?? 0, save.xp ?? 0];
    });
    assert.deepEqual(progress, [0, 0, 0]);
    assert.equal(await page.locator('#fichas').textContent(), '0');
    assert.equal(await page.locator('#prismas').textContent(), '0');
  }

  await page.goto(url.href);
  await page.waitForFunction(() => window.rumbleInspect?.().ready);
  await go('fighters');
  const bronkoRig = await assertSelected('bronko', null);
  await fighter('bur');
  const burRig = await assertSelected('bur', null);
  await assertNoRewards();

  await go('shop');
  for (const skin of Object.values(founderSkins)) {
    const cardArt = founder(skin).locator('img');
    await cardArt.scrollIntoViewIfNeeded();
    await cardArt.evaluate(image => image.decode());
  }
  if (output) await page.screenshot({ path: join(output, 'pack-fundador-tienda.png') });
  await founder('bronko-eclipse').click();
  assert.deepEqual(await assertSelected('bronko', 'bronko-eclipse'), bronkoRig);
  if (output) await page.screenshot({ path: join(output, 'pack-fundador-bronko.png') });
  await skinButton('classic').click();
  assert.deepEqual(await assertSelected('bronko', null), bronkoRig);
  await skinButton('bronko-eclipse').click();
  await assertSelected('bronko', 'bronko-eclipse');

  await go('shop');
  await founder('bur-darsena').click();
  assert.deepEqual(await assertSelected('bur', 'bur-darsena'), burRig);
  for (const skin of Object.values(founderSkins)) {
    assert.ok(skinAssets.has(`${skin}.webp`), `Falta el atlas de ${skin}`);
    assert.ok(skinAssets.has(`${skin}-card.webp`), `Falta la carta de ${skin}`);
  }
  if (output) await page.screenshot({ path: join(output, 'pack-fundador-bur.png') });
  await assertNoRewards();

  await go('home');
  await waitPreview('bur', 'bur-darsena');
  await page.reload();
  await waitPreview('bur', 'bur-darsena');
  await go('fighters');
  await fighter('bronko');
  await assertSelected('bronko', 'bronko-eclipse');

  await go('home');
  await page.locator('#start').click();
  await page.waitForFunction(() => window.rumbleInspect()?.fighters?.length === 8 && window.rumbleInspect().tick >= 8);
  const match = await inspect();
  assert.equal(match.models.length, 8);
  assert.equal(match.fighters[match.seat], 'bronko');
  assert.equal(match.models[match.seat].skin, 'bronko-eclipse');
  assert.ok(match.fighters.includes('bur'));
  assert.ok(match.models.every((model, index) => index === match.seat || model.skin === undefined));
  assert.equal(await page.locator('#hud [data-local="true"]').getAttribute('data-skin'), 'bronko-eclipse');
  assert.equal(await page.locator('#hud [data-local="false"]').count(), 7);
  assert.equal(await page.locator('#hud [data-local="false"][data-skin]').count(), 0);
  assert.equal(await page.getByRole('meter', { name: /^Vida de/ }).count(), 8);
  if (output) await page.screenshot({ path: join(output, 'pack-fundador-partida.png') });

  await page.locator('#controls').click();
  await page.locator('#leave-match').click();
  await waitPreview('bronko', 'bronko-eclipse');
  await go('fighters');
  await fighter('bur');
  await assertSelected('bur', 'bur-darsena');
  await skinButton('classic').click();
  assert.deepEqual(await assertSelected('bur', null), burRig);
  await go('home');
  await page.reload();
  await waitPreview('bur');
  await go('fighters');
  await fighter('bronko');
  await assertSelected('bronko', 'bronko-eclipse');
  await assertNoRewards();

  await page.setViewportSize({ width: 390, height: 844 });
  for (const [screen, section] of [['shop', '#founder-pack'], ['fighters', '#fighter-skins']]) {
    await go(screen);
    const panel = page.locator(section);
    assert.ok(await panel.isVisible());
    assert.ok(await panel.evaluate(element => {
      const { left, right } = element.getBoundingClientRect();
      const { clientWidth, scrollWidth } = document.documentElement;
      return scrollWidth <= clientWidth && left >= 0 && right <= clientWidth + 1;
    }), `${section} desborda el viewport de 390 px`);
  }
  assert.deepEqual(errors, []);
  console.log('Pack Fundador comprobado en Tienda, Luchadores, Inicio y una partida de ocho. Equipo local y progreso intactos. Tienda y selector caben en 390 px.');
} finally { await browser.close(); }
