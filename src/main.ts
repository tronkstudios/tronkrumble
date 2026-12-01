import * as T from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { createArena } from './arena';
import { createEffects } from './effects';
import { loadFighter, type FighterModel } from './models';
import { Match, type MoveInput } from './match';
import { profiles, roster, STEP, type FighterId } from './rules';
import { sound, toggleMute, unlock } from './audio';

function element<E extends HTMLElement>(id: string) { return document.getElementById(id) as E; }
const menu = element('menu'), hud = element('hud'), finish = element('finish'), help = element('help');
const status = element('status'), startButton = element<HTMLButtonElement>('start');
const selects = [element<HTMLSelectElement>('player'), element<HTMLSelectElement>('rival')];
const mode = element<HTMLSelectElement>('mode');
const inspection = new URLSearchParams(location.search).has('inspect');
const bones = element<HTMLInputElement>('bones');
const clip = element<HTMLSelectElement>('clip');
const mute = element<HTMLButtonElement>('mute');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function boot() {
  await RAPIER.init();
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(42, innerWidth / innerHeight, .1, 150);
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  element('view').append(renderer.domElement);
  const sky = new T.HemisphereLight(0xffeed9, 0x44576b, 2.45);
  const sun = new T.DirectionalLight(0xffe6bc, 3.1);
  sun.position.set(-7, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .025;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, far: 40 });
  const bounce = new T.DirectionalLight(0x9fe0fa, 1.3);
  bounce.position.set(6, 4, -8);
  scene.add(sky, sun, bounce);

  const updateArena = createArena(scene);
  const effects = createEffects(scene);
  const tracked = new T.Vector3(), target = new T.Vector3(), desired = new T.Vector3();
  const rings = [0x73fff0, 0xff9a5d].map(color => {
    const mesh = new T.Mesh(new T.RingGeometry(.62, .68, 32), new T.MeshBasicMaterial({ color, transparent: true }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  const panels = ['a', 'b'].map(key => ({
    name: element('name-' + key), text: element('text-' + key),
    hp: element<HTMLMeterElement>('hp-' + key), stamina: element<HTMLMeterElement>('stamina-' + key),
  }));
  const callout = element('callout');
  const clock = element('clock');
  const messages = { jab: '', heavy: '¡GOLPE FUERTE!', block: 'BLOQUEO', parry: '¡PARRY!',
    break: 'GUARDIA ROTA', dodge: '', jump: '', ko: '¡KO!', fall: '¡FUERA!', swing: '' };
  let match: Match | undefined;
  let models: FighterModel[] = [];
  let activeIds: [FighterId, FighterId] = ['bronko', 'rexx'];
  let loadId = 0, messageTime = 0, finishTime = 0, shake = 0;
  let previewReady = false, local = false, previewClip = 'idle';
  let accumulator = 0;

  selects.forEach((select, index) => {
    for (const id of roster) select.add(new Option(id.toUpperCase(), id));
    select.value = activeIds[index];
    select.onchange = () => { void preview(); };
  });
  element('inspection').hidden = !inspection;
  for (const name of ['idle', 'run', 'jump', 'block', 'parry', 'dodge', 'hurt', 'ko', 'jab', 'heavy']) {
    clip.add(new Option(name, name));
  }
  clip.onchange = () => { previewClip = clip.value; };
  mute.onclick = () => {
    const off = toggleMute();
    mute.setAttribute('aria-pressed', String(off));
    mute.textContent = off ? 'Sonido en silencio' : 'Sonido activo';
    if (active()) mute.blur();
  };

  function showModels(next: FighterModel[]) {
    for (const model of models) {
      scene.remove(model.root, model.skeleton);
      model.skeleton.dispose();
    }
    models = next;
    for (const model of models) scene.add(model.root, model.skeleton);
  }

  async function preview() {
    const request = ++loadId;
    previewReady = false;
    startButton.disabled = true;
    startButton.textContent = '¡A luchar!';
    status.textContent = 'Cargando luchadores…';
    const ids = selects.map(select => select.value as FighterId) as [FighterId, FighterId];
    element('styles').textContent = ids.map(id => profiles[id].label).join(' · ');
    try {
      const next = await Promise.all(ids.map(loadFighter));
      if (request !== loadId) {
        next.forEach(model => model.skeleton.dispose());
        return;
      }
      showModels(next);
      activeIds = ids;
      previewReady = true;
      status.textContent = inspection ? next.map((m, i) => ids[i] + ' · ' + m.bones + ' huesos').join(' / ') : '';
    } catch (error) {
      if (request !== loadId) return;
      console.error(error);
      status.textContent = 'No se pudo cargar un luchador.';
      startButton.textContent = 'Reintentar carga';
    } finally {
      if (request === loadId) startButton.disabled = false;
    }
  }

  const keys = new Set<string>();
  type Binding = readonly [string, string, string, string, string];
  const controls: [Binding, Binding] = [
    ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyQ'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ShiftRight'],
  ];
  const actions: Record<string, [number, NonNullable<MoveInput['action']>]> = {
    Space: [0, 'jump'], KeyJ: [0, 'jab'], KeyK: [0, 'heavy'], KeyL: [0, 'dodge'], KeyE: [0, 'parry'],
    Enter: [1, 'jump'], Comma: [1, 'jab'], Period: [1, 'heavy'], Slash: [1, 'dodge'], KeyM: [1, 'parry'],
  };
  const playable = new Set([...controls.flat(), ...Object.keys(actions)]);
  const queued: [MoveInput['action'], MoveInput['action']] = [undefined, undefined];
  const active = () => match && match.result === undefined;
  addEventListener('keydown', event => {
    if (!active() || !playable.has(event.code) || event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    keys.add(event.code);
    const binding = actions[event.code];
    if (!event.repeat && binding) queued[binding[0]] = binding[1];
  });
  addEventListener('keyup', event => keys.delete(event.code));
  function clearInput() {
    keys.clear();
    queued.fill(undefined);
  }
  addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', clearInput);
  const down = (key: string) => Number(keys.has(key));
  function input(index: number): MoveInput {
    const [left, right, forward, back, guard] = controls[index];
    const action = queued[index];
    queued[index] = undefined;
    return { x: down(right) - down(left), z: down(back) - down(forward), guard: keys.has(guard), action };
  }

  function start() {
    if (!previewReady) {
      void preview();
      return;
    }
    unlock();
    clearInput();
    match?.world.free();
    match = new Match(activeIds);
    local = mode.value === 'local';
    finish.hidden = menu.hidden = true;
    hud.hidden = help.hidden = false;
    help.textContent = local ? 'J1 WASD · Espacio J K L Q E   /   J2 flechas · Enter , . / Shift derecho M'
      : 'WASD mover · Espacio salto · J ataque · K fuerte · L esquiva · Q bloqueo · E parry';
    document.activeElement instanceof HTMLElement && document.activeElement.blur();
    rings.forEach(ring => { ring.visible = true; });
    callout.textContent = '¡A LUCHAR!';
    messageTime = .9;
    finishTime = 0;
    accumulator = 0;
    updateHud();
  }
  startButton.onclick = start;
  element('again').onclick = start;
  element('back').onclick = () => {
    match?.world.free();
    match = undefined;
    finish.hidden = hud.hidden = help.hidden = true;
    menu.hidden = false;
    rings.forEach(ring => { ring.visible = false; });
    startButton.focus();
  };

  function updateHud() {
    if (!match) return;
    match.fighters.forEach((fighter, index) => {
      const panel = panels[index];
      panel.name.textContent = fighter.id.toUpperCase() + (index === 1 && !local ? ' · IA' : '');
      panel.hp.value = fighter.hp;
      panel.stamina.value = fighter.stamina;
      panel.text.textContent = fighter.hp + ' PV';
    });
    const seconds = Math.floor(match.tick * STEP);
    clock.textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }
  function showResult() {
    if (!match) return;
    const winner = match.result;
    element('result').textContent = winner == null ? 'EMPATE' : match.fighters[winner].id.toUpperCase() + ' GANA';
    element('reason').textContent = winner == null ? 'Los dos luchadores quedaron eliminados en el mismo instante.'
      : match.fighters[1 - winner].eliminated === 'ko' ? 'El rival se quedó sin vida.' : 'El rival cayó de la plataforma.';
    finish.hidden = false;
    help.hidden = true;
    element('again').focus();
  }

  function step() {
    if (!active() || !match) return;
    match.step(input(0), local ? input(1) : undefined);
    for (const event of match.events) {
      effects.add(event);
      sound(event.kind, event.point.x);
      const message = messages[event.kind];
      if (message) {
        callout.textContent = message;
        messageTime = .65;
      }
      if (!reducedMotion && (event.kind === 'heavy' || event.kind === 'parry' || event.kind === 'ko')) shake = .18;
    }
    match.events.length = 0;
    updateHud();
  }

  function render(dt: number) {
    if (match) {
      const [a, b] = match.fighters.map(f => f.body.translation());
      const gap = Math.hypot(a.x - b.x, a.z - b.z);
      target.set((a.x + b.x) * .5, Math.max(.62, (a.y + b.y) * .45), (a.z + b.z) * .5);
      const pull = Math.min(7.5, gap * .5) + Math.max(0, 1.4 - camera.aspect) * 5;
      desired.set(target.x * .58, 7.7 + pull * .69, target.z + 11.6 + pull);
      models.forEach((model, index) => {
        const f = match!.fighters[index], p = f.body.translation();
        const tick = match!.tick + (match!.result === undefined ? accumulator / STEP : finishTime / STEP);
        model.update(f, tick, dt);
        const ring = rings[index];
        ring.position.set(p.x, .026, p.z);
        ring.visible = f.grounded && !f.eliminated;
        ring.material.opacity = f.guard ? 1 : .65;
        model.skeleton.visible = inspection && bones.checked;
      });
    } else {
      target.set(-.55, .91, .30);
      desired.set(0, 7.4, 12.5);
      models.forEach((model, index) => {
        model.root.position.set(index === 0 ? 1.3 : 3.85, 0, index === 0 ? 2.0 : .9);
        model.root.rotation.y = index === 0 ? .22 : -.34;
        model.preview(dt, previewClip);
        model.skeleton.visible = inspection && bones.checked;
      });
    }
    tracked.lerp(target, 1 - Math.exp(-dt * 4.5));
    camera.position.lerp(desired, 1 - Math.exp(-dt * 4.8));
    camera.lookAt(tracked);
    if (shake > 0) {
      camera.rotateZ(Math.sin(performance.now() * .072) * shake * .07);
      shake = Math.max(0, shake - dt);
    }
    updateArena(reducedMotion ? 0 : dt);
    effects.update(dt);
    renderer.render(scene, camera);
  }

  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min(.09, (now - last) / 1000);
    last = now;
    if (!document.hidden) {
      if (active()) {
        accumulator += dt;
        while (accumulator >= STEP) {
          step();
          accumulator -= STEP;
        }
      } else if (match && finish.hidden) {
        finishTime += dt;
        if (finishTime >= .60) showResult();
      }
      if (messageTime > 0 && (messageTime -= dt) <= 0) callout.textContent = '';
      render(dt);
    }
    requestAnimationFrame(frame);
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
  }
  resize();
  addEventListener('resize', resize);
  camera.position.set(0, 7.4, 12.5);
  tracked.set(-.55, .91, .30);
  requestAnimationFrame(frame);
  await preview();

  if (inspection) Object.assign(window, { rumbleInspect: () => ({
    ready: previewReady, models: models.map(m => ({ bones: m.bones, skinned: m.skinned, clips: m.clips })),
    tick: match?.tick, phase: match?.result, positions: match?.fighters.map(f => f.body.translation()),
    moves: match?.fighters.map(f => f.move?.kind), facing: match?.fighters.map(f => f.angle),
  }) });
}

void boot().catch(error => {
  console.error(error);
  status.textContent = 'No se pudo iniciar el juego. Comprueba que WebGL está disponible.';
});
