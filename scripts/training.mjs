import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = (process.env.BASE_URL ?? 'http://localhost:5173') + '/?inspect';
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
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

  // Freeze the presentation clock at a selected tick so slow frames cannot skip
  // a narrow timing window between observing the telegraph and pressing a key.
  await page.addInitScript(() => {
    const nativeFrame = window.requestAnimationFrame.bind(window);
    const step = 1000 / 60;
    let previousFrame, presentationTime;
    window.requestAnimationFrame = callback => nativeFrame(time => {
      if (time !== previousFrame) {
        presentationTime ??= time;
        const state = window.rumbleInspect?.();
        const drill = state?.training;
        const hold = window.trainingTestHold;
        let delta = time - (previousFrame ?? time);
        if (hold && drill?.phase === 'telegraph' && drill.attempts === hold.attempts && drill.impact !== undefined) {
          delta = Math.min(delta, Math.max(0, drill.impact - hold.beforeImpact - state.tick) * step);
        } else {
          delta = Math.min(delta, 80);
        }
        presentationTime += delta;
        previousFrame = time;
      }
      callback(presentationTime);
    });
  });

  const profile = () => page.evaluate(() => localStorage.getItem('tronk-rumble.profile.v1'));
  const ready = () => page.waitForFunction(() => window.rumbleInspect?.().ready);
  const hud = page.locator('#training-hud');
  const message = page.locator('#training-message');
  const setHold = (beforeImpact, attempts = 0) => page.evaluate(hold => {
    window.trainingTestHold = hold;
  }, beforeImpact === undefined ? undefined : { beforeImpact, attempts });
  const heldAt = (beforeImpact, attempts = 0) => page.waitForFunction(expected => {
    const { tick, training } = window.rumbleInspect?.() ?? {};
    return training?.phase === 'telegraph' && training.attempts === expected.attempts &&
      tick === training.impact - expected.beforeImpact;
  }, { beforeImpact, attempts });
  const result = async (attempts, outcome, successes) => {
    await page.waitForFunction(expected => {
      const t = window.rumbleInspect?.().training;
      return t?.phase === 'result' && t.attempts === expected.attempts;
    }, { attempts });
    const training = await page.evaluate(() => window.rumbleInspect().training);
    assert.equal(training.outcome, outcome);
    assert.equal(training.successes, successes);
    assert.match(await message.textContent(), outcome === 'success' ? /A tiempo/ : /Demasiado pronto/);
    assert.equal(await page.locator('#training-count').textContent(), successes + ' / ' + attempts + ' aciertos');
  };
  async function start(drill, beforeImpact) {
    await setHold(beforeImpact);
    await page.locator('#training-select').selectOption(drill);
    await page.locator('#practice').click();
    await hud.waitFor({ state: 'visible' });
    await page.waitForFunction(expected => window.rumbleInspect()?.training?.drill === expected, drill);
    await heldAt(beforeImpact);
  }
  async function leave() {
    await setHold();
    await page.locator('#controls').click();
    await page.locator('#leave-match').click();
    await page.waitForFunction(() => window.rumbleInspect().ready && !window.rumbleInspect().fighters);
    assert.equal(await hud.isVisible(), false);
  }

  await page.goto(url);
  await ready();
  const originalProfile = await profile();
  await page.locator('#arena-select').selectOption('observatory');

  await start('block', 18);
  await page.keyboard.down('q');
  await setHold();
  await result(1, 'success', 1);
  await page.keyboard.up('q');
  assert.equal(await page.locator('#hud-self .hud-health').getAttribute('aria-valuenow'), '100');
  if (output) await page.screenshot({ path: output + '/entrenamiento-bloqueo.png' });
  await leave();

  await start('parry', 20);
  await page.keyboard.press('e');
  await setHold(5, 1);
  await result(1, 'early', 0);
  await heldAt(5, 1);
  await page.keyboard.press('e');
  await setHold();
  await result(2, 'success', 1);
  if (output) await page.screenshot({ path: output + '/entrenamiento-parry.png' });
  await page.keyboard.press('r');
  await page.waitForFunction(() => {
    const t = window.rumbleInspect().training;
    return t?.drill === 'parry' && t.attempts === 0 && t.successes === 0;
  });
  await leave();

  await start('dodge', 5);
  await page.keyboard.press('l');
  await setHold();
  await result(1, 'success', 1);
  await leave();
  assert.equal(await profile(), originalProfile);
  assert.deepEqual(errors, []);
  console.log('Bloqueo, parry anticipado, parry correcto, esquiva y reinicio verificados en el Observatorio.');
} finally {
  await browser.close();
}
