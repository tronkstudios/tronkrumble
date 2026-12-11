import { createSurvivalSweepArt } from './survival-sweep-art';
import { survivalSweep, sweepMessage } from './survival-sweep';
import { portraitLids } from './showcase';
import * as T from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { createArena } from './arena';
import { difficulties, localLineup, readDifficulty, type Difficulty } from './ai';
import { arenas, type ArenaId } from './arenas';
import { createDock } from './dock';
import { createArenaWorld } from './arena-worlds';
import { disposeScenery, type ArenaScenery } from './scenery';
import { sweepSound, configureAudio, countdownSound, roundSound, sound, unlock } from './audio';
import { createEffects } from './effects';
import { createController, navigateController } from './controller';
import { bindingNames, bindingsList, keyLabel, standardKeys, validCode, type Binding } from './keyboard';
import { setupLobby } from './lobby';
import { Match, neutral, type MoveInput, type Point } from './match';
import { loadFighter, loadFighterLineup, type FighterModel } from './models';
import { founderSkinFor, founderSkins, type FounderSkinId } from './founder-skins';
import { createObjectiveArt, teamColors } from './objective-art';
import { connectRound, returningFromSteam, room, type Lobby, type NetworkRound } from './online';
import { createOpening } from './opening';
import { mountPerformancePanel } from './performance-panel';
import { mountRoundCountdown } from './round-countdown';
import { reviewSurvival } from './round-review';
import { attackSpec, BODY_HEIGHT, modes, PARTY_SIZE, profiles, roster, ROUND_LIMIT, SCORE_GOAL, STEP, teamNames, teamOf, type FighterId, type ModeId } from './rules';
import { menuScreens, mountProgression, mountRecords, type MenuScreen } from './menu';
import { createProfileStore, fighterPrices, formatRecord, recordKey, type Profile } from './progression';
import type { DefenseDrill } from './training';
import { drillNames, mountTrainingHud } from './training-hud';
import { mountTouchControls } from './touch-controls';
import { installFrame, snapshot } from './wire';

type LaunchOptions = { online?: Lobby; practice?: boolean; drill?: DefenseDrill; skin?: FounderSkinId; difficulty?: Difficulty };
function element<E extends HTMLElement>(id: string) { return document.getElementById(id) as E; }
const menu = element('menu'), hud = element('hud'), finish = element('finish'), help = element('help');
const status = element('status'), playStatus = element('play-status'), startButton = element<HTMLButtonElement>('start');
const onlineButton = element<HTMLButtonElement>('online');
const bindings = element<HTMLDialogElement>('bindings');
const fighterPreview = element('fighter-preview'), fighterStage = element('fighter-stage');
const arenaSelect = element<HTMLSelectElement>('arena-select');
const difficultySelect = element<HTMLSelectElement>('difficulty');
const inspection = new URLSearchParams(location.search).has('inspect');
const bones = element<HTMLInputElement>('bones'), clip = element<HTMLSelectElement>('clip');
const mute = element<HTMLButtonElement>('mute'), again = element<HTMLButtonElement>('again');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const profile = createProfileStore(reducedMotion);
configureAudio(profile.value.volume, profile.value.muted);
const opening = createOpening(inspection || returningFromSteam(), reducedMotion);
const portraitPath = (id: FighterId, frame: 'bust' | 'icon' = 'bust') =>
  import.meta.env.BASE_URL + 'portraits/' + id + (frame === 'icon' ? '-icon' : '') + '.webp';
const clockTime = (seconds: number) => String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');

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
  const sky = new T.HemisphereLight(0xffe6ca, 0x6f3a34, 2.36);
  const sun = new T.DirectionalLight(0xffdbc0, 3.15);
  sun.position.set(-7, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .025;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, far: 40 });
  const bounce = new T.DirectionalLight(0xffad6a, 2.55);
  bounce.position.set(6, 4, -8);
  scene.add(sky, sun, bounce);

  let scenery: ArenaScenery = createArena(scene);
  let displayedArena: ArenaId | undefined = 'turbine';
  function showArena(id: ArenaId) {
    if (displayedArena === id) return scenery;
    disposeScenery(scenery.root);
    const next = id === 'turbine' ? createArena(scene) : id === 'dock' ? createDock(scene) : createArenaWorld(scene, id);
    scenery = next;
    displayedArena = id;
    void scenery.ready?.catch(error => {
      if (scenery !== next) return;
      displayedArena = undefined;
      playStatus.textContent = 'No se pudo cargar el arte de la arena. Vuelve a seleccionarla.';
      console.error(error);
    });
    return scenery;
  }
  const effects = createEffects(scene, reducedMotion);
  const tracked = new T.Vector3(), target = new T.Vector3(), desired = new T.Vector3(), glove = new T.Vector3();
  const rings = Array.from({ length: PARTY_SIZE }, () => {
    const mesh = new T.Mesh(new T.RingGeometry(.62, .68, 32),
      new T.MeshBasicMaterial({ color: 0xff7c61, transparent: true }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  // An open arrow at the player's feet stays legible when all four allies share a colour.
  const pointerShape = new T.Shape();
  pointerShape.moveTo(-.26, 0);
  pointerShape.lineTo(0, .28);
  pointerShape.lineTo(.26, 0);
  pointerShape.lineTo(0, .11);
  pointerShape.closePath();
  const playerPointer = new T.Mesh(new T.ShapeGeometry(pointerShape),
    new T.MeshBasicMaterial({ color: 0xfff6d2, side: T.DoubleSide }));
  playerPointer.rotation.x = Math.PI / 2;
  scene.add(playerPointer);
  playerPointer.visible = false;
  const callout = element('callout');
  const messages = { jab: '', heavy: '¡GOLPE FUERTE!', block: 'BLOQUEO', parry: '¡PARRY!',
    break: 'GUARDIA ROTA', dodge: '', jump: '', ko: '¡KO!', fall: '¡FUERA!', swing: '' };
  let match: Match | undefined, network: NetworkRound | undefined, roomCode: string | undefined;
  let sweepArt: ReturnType<typeof createSurvivalSweepArt> | undefined;
  let announcedSweep=-1;
  function clearSweep() {
    if(sweepArt){scene.remove(sweepArt.root);sweepArt.dispose();sweepArt=undefined;}
    const info=element('round-info');
    info.removeAttribute('data-sweep');
    announcedSweep=-1;
  }
  let models: FighterModel[] = [];
  let objectiveArt: ReturnType<typeof createObjectiveArt> | undefined;
  let announcedGoals: readonly number[] = [0, 0];
  let previousPositions: Point[] = [];
  let seat = 0;
  let chosen = profile.value.active;
  let rosterRotation = 0;
  let viewed = chosen;
  let viewedSkin: FounderSkinId | undefined;
  let screen: MenuScreen = 'home';
  let rewardedRound: Match | undefined;
  const screens = Array.from(menu.querySelectorAll<HTMLElement>('[data-screen]'));
  const navigation = Array.from(menu.querySelectorAll<HTMLButtonElement>('#menu-nav [data-open]'));
  const introElement = element('opening');
  const performancePanel = mountPerformancePanel(element('performance-panel'));
  const roundCountdown = mountRoundCountdown(element('round-countdown'));
  const resultStatus = element('result-status');
  const resultPractice = element<HTMLButtonElement>('result-practice');
  const backButton = element<HTMLButtonElement>('back');
  const volume = element<HTMLInputElement>('volume');
  const shakeToggle = element<HTMLInputElement>('camera-shake');
  const buyFighter = element<HTMLButtonElement>('unlock-fighter');
  const founderPreview = element<HTMLButtonElement>('founder-preview');
  const founderTrial = element<HTMLButtonElement>('founder-trial');
  const founderAngle = element<HTMLInputElement>('founder-angle');
  let mode: ModeId = 'survival';
  const practiceButton = element<HTMLButtonElement>('practice');
  const drillSelect = element<HTMLSelectElement>('training-select');
  const trainingHud = mountTrainingHud(element('training-hud'));
  let selectedArena: ArenaId = 'turbine';
  let loadId = 0, messageTime = 0, finishTime = 0, shake = 0;
  let previewReady = false, launching = false, previewClip = 'idle', wasOpening = false;
  let snapCamera = false, previewLighting = false;
  let accumulator = 0, publishedFinish = false;
  let networkEvents: Match['events'] = [];
  let waitingSince = 0, lastHeartbeat = 0;

  const rosterPanel = element('roster');
  const cards = roster.map((id, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'fighter-card';
    card.dataset.fighter = id;
    card.dataset.portrait = id;
    const image = new Image(384, 416);
    image.src = portraitPath(id);
    image.alt = '';
    image.decoding = 'async';
    const portrait = document.createElement('span');
    portrait.className = 'fighter-art';
    portrait.setAttribute('aria-hidden', 'true');
    portrait.append(image);
    for (const [x, y, width, height, tilt, tint] of portraitLids[id]) {
      const lid = document.createElement('span');
      lid.className = 'portrait-lid';
      Object.assign(lid.style, {
        left: `${x / 1.8}%`, top: `${y / 1.95}%`,
        width: `${width / 1.8}%`, height: `${height / 1.95}%`,
        rotate: `${tilt}deg`, backgroundColor: tint,
        animationDelay: `${-index * .41}s`,
      });
      portrait.append(lid);
    }
    const name = document.createElement('strong');
    name.textContent = id.toUpperCase();
    const cost = document.createElement('span');
    cost.className = 'fighter-cost';
    card.append(portrait, name, cost);
    card.onclick = () => {
      if (profile.value.unlocked.includes(id)) void profile.change({ kind: 'fighter', id });
      if (viewed !== id || !previewReady) void preview(id);
    };
    rosterPanel.append(card);
    return card;
  });
  function updatePracticeChoice() {
    const chosenDrill = drillSelect.value as DefenseDrill | '';
    drillSelect.options[0].text = mode === 'football' ? 'Remates' : 'Combate libre';
    practiceButton.textContent = chosenDrill ? 'Empezar ejercicio' : mode === 'football' ? 'Practicar remates' : 'Practicar combate';
  }
  drillSelect.onchange = updatePracticeChoice;
  document.querySelectorAll<HTMLInputElement>('#modes input').forEach(button => {
    button.onchange = () => {
      if (!button.checked) return;
      mode = button.value as ModeId;
      updatePracticeChoice();
      updateRecordTarget();
    };
  });
  for (const [id, info] of Object.entries(arenas)) arenaSelect.add(new Option(info.name, id));
  for (const [id, info] of Object.entries(difficulties)) difficultySelect.add(new Option(info.name, id));
  difficultySelect.value = profile.value.difficulty;
  const localDifficulty = () => readDifficulty(difficultySelect.value);
  difficultySelect.onchange = () => {
    updateDifficulty();
    void profile.change({ kind: 'options', options: { difficulty: localDifficulty() } });
  };
  function updateDifficulty() {
    element('difficulty-description').textContent = difficulties[localDifficulty()].description;
    updateRecordTarget();
  }
  function updateRecordTarget() {
    const target = element('play-record');
    const ticks = profile.value.records[recordKey(mode, selectedArena, localDifficulty())];
    target.textContent = ticks ? 'Mejor victoria contra la IA · ' + formatRecord(ticks) : '';
    target.hidden = !ticks;
  }
  function updateArenaChoice() {
    const info = arenas[selectedArena];
    element('arena-description').textContent = info.description;
    showArena(selectedArena);
    updateRecordTarget();
  }
  arenaSelect.onchange = () => {
    selectedArena = arenaSelect.value as ArenaId;
    updateArenaChoice();
  };
  updateArenaChoice();
  element('inspection').hidden = !inspection;
  for (const name of ['idle', 'walk', 'run', 'jump', 'land', 'block', 'parry', 'dodge', 'hurt', 'ko', 'jab', 'heavy']) {
    clip.add(new Option(name, name));
  }
  clip.onchange = () => { previewClip = clip.value; };
  function refreshFighters(save: Profile) {
    cards.forEach((card, index) => {
      const id = roster[index], locked = !save.unlocked.includes(id);
      card.toggleAttribute('data-locked', locked);
      card.toggleAttribute('data-equipped', chosen === id);
      card.setAttribute('aria-pressed', String(viewed === id));
      card.querySelector('.fighter-cost')!.textContent = locked ? fighterPrices[id] + ' Fichas'
        : chosen === id ? 'En uso' : '';
    });
    const locked = !save.unlocked.includes(viewed);
    const price = fighterPrices[viewed];
    element('fighter-unlock').hidden = !locked;
    buyFighter.disabled = !locked || save.fichas < price;
    buyFighter.textContent = 'Desbloquear · ' + price + ' Fichas';
    element('unlock-message').textContent = save.fichas < price
      ? 'Te faltan ' + (price - save.fichas) + ' Fichas. Gánalas jugando contra la IA.' : 'Disponible con tus Fichas.';
    const skin = founderSkinFor(viewed);
    element('founder-fitting').hidden = !skin;
    element('founder-angle-label').hidden = !viewedSkin;
    if (skin) {
      element('founder-name').textContent = founderSkins[skin].name + ' · Pack Fundador';
      element('founder-description').textContent = founderSkins[skin].description;
      founderPreview.setAttribute('aria-pressed', String(viewedSkin === skin));
      founderPreview.textContent = viewedSkin === skin ? 'Ver traje original' : 'Vista previa 3D';
    }
    const home = element('home-portrait');
    home.dataset.portrait = chosen;
    const icon = home.querySelector('img')!;
    if (icon.getAttribute('src') !== portraitPath(chosen, 'icon')) icon.src = portraitPath(chosen, 'icon');
    element('home-name').textContent = chosen;
  }

  function openScreen(next: MenuScreen, focus = true) {
    if (launching) return;
    screen = next;
    document.body.dataset.screen = next;
    screens.forEach(panel => { panel.hidden = panel.dataset.screen !== next; });
    navigation.forEach(button => {
      if (button.dataset.open === next) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    if (next === 'home' && (viewed !== chosen || viewedSkin || !previewReady) && introElement.hidden) void preview(chosen);
    snapCamera = true;
    if (focus) {
      const target = next === 'fighters' ? cards.find(card => card.dataset.fighter === viewed) : navigation.find(button => button.dataset.open === next);
      target?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  const keyButtons = new Map<Binding, HTMLButtonElement>();
  let editingKey: Binding | undefined;
  const keyMessage = element('key-message');
  for (const binding of bindingsList) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiet';
    button.onclick = () => {
      editingKey = binding;
      keyMessage.textContent = 'Pulsa una letra, número, flecha, espacio o mayúsculas. Esc cancela.';
    };
    keyButtons.set(binding, button);
    element('key-grid').append(button);
  }
  function refreshKeyLabels(save: Profile) {
    const labels = bindingsList.map(binding => keyLabel(save.keys[binding]));
    const cells = bindings.querySelectorAll('tbody tr td:first-of-type kbd');
    const order = [labels.slice(0, 4).join(' '), ...labels.slice(4, 11), 'Esc', labels[11], 'F3'];
    cells.forEach((cell, index) => { cell.textContent = order[index]; });
    for (const [binding, button] of keyButtons) button.textContent = bindingNames[binding] + ' · ' + keyLabel(save.keys[binding]);
    if (match) updateHelp();
  }
  bindings.addEventListener('keydown', event => {
    if (!editingKey || event.repeat) return;
    if (event.code === 'Tab') { editingKey = undefined; keyMessage.textContent = ''; return; }
    event.preventDefault();
    event.stopPropagation();
    if (event.code === 'Escape') { editingKey = undefined; keyMessage.textContent = ''; return; }
    if (!validCode(event.code) || event.ctrlKey || event.altKey || event.metaKey) return;
    const keys = { ...profile.value.keys };
    const previous = bindingsList.find(binding => keys[binding] === event.code);
    if (previous) keys[previous] = keys[editingKey];
    keys[editingKey] = event.code;
    keyMessage.textContent = bindingNames[editingKey] + ' · ' + keyLabel(event.code);
    editingKey = undefined;
    void profile.change({ kind: 'options', options: { keys } });
  });
  element('reset-keys').onclick = () => {
    editingKey = undefined;
    keyMessage.textContent = 'Distribución original restaurada.';
    void profile.change({ kind: 'options', options: { keys: { ...standardKeys } } });
  };
  element<HTMLInputElement>('performance-mode').onchange = event => {
    void profile.change({ kind: 'options', options: { performanceMode: (event.target as HTMLInputElement).checked } });
  };
  mountProgression(profile);
  mountRecords(profile);
  profile.subscribe(save => {
    const changed = chosen !== save.active;
    chosen = save.active;
    document.body.dataset.frame = save.frame;
    volume.value = String(save.volume);
    element('volume-value').textContent = save.volume + '%';
    shakeToggle.checked = save.shake;
    element<HTMLInputElement>('performance-mode').checked = save.performanceMode;
    const density = Math.min(devicePixelRatio, save.performanceMode ? 1 : 1.65);
    if (renderer.getPixelRatio() !== density) renderer.setPixelRatio(density);
    renderer.shadowMap.enabled = !save.performanceMode;
    refreshKeyLabels(save);
    mute.setAttribute('aria-pressed', String(save.muted));
    mute.textContent = save.muted ? 'Sonido en silencio' : 'Sonido activo';
    configureAudio(save.volume, save.muted);
    refreshFighters(save);
    difficultySelect.value = save.difficulty;
    updateDifficulty();
    refreshStartButtons();
    if (changed && screen === 'home' && !match && !launching && introElement.hidden) void preview(chosen);
  });
  navigation.forEach((button, i) => { button.onclick = () => openScreen(menuScreens[i]); });
  element('change-fighter').onclick = () => openScreen('fighters');
  founderPreview.onclick = () => { void preview(viewed, viewedSkin ? undefined : founderSkinFor(viewed)); };
  for (const [skin, entry] of Object.entries(founderSkins)) {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = entry.name;
    const description = document.createElement('p');
    description.textContent = entry.description;
    const view = document.createElement('button');
    view.className = 'quiet';
    view.textContent = 'Ver ' + entry.name;
    view.onclick = () => {
      openScreen('fighters');
      void preview(entry.fighter, skin as FounderSkinId);
    };
    item.append(name, description, view);
    element('founder-items').append(item);
  }
  introElement.addEventListener('introclosed', () => openScreen('home', false));
  buyFighter.onclick = () => { void profile.change({ kind: 'fighter', id: viewed }); };
  volume.oninput = () => {
    configureAudio(volume.valueAsNumber, profile.value.muted);
    element('volume-value').textContent = volume.value + '%';
  };
  volume.onchange = () => { void profile.change({ kind: 'options', options: { volume: volume.valueAsNumber } }); };
  shakeToggle.onchange = () => { void profile.change({ kind: 'options', options: { shake: shakeToggle.checked } }); };
  mute.onclick = () => { void profile.change({ kind: 'options', options: { muted: !profile.value.muted } }); };

  function showModels(next: FighterModel[]) {
    for (const model of models) model.dispose();
    models = next;
    for (const model of models) scene.add(model.root, model.skeleton);
  }
  function refreshStartButtons(disabled = launching) {
    founderPreview.disabled = founderTrial.disabled = disabled || !previewReady;
    startButton.disabled = disabled || !previewReady || viewed !== chosen || Boolean(viewedSkin);
    practiceButton.disabled = startButton.disabled;
  }
  function blockSelection(disabled: boolean) {
    cards.forEach(card => { card.disabled = disabled; });
    again.disabled = resultPractice.disabled = backButton.disabled = disabled;
    onlineButton.disabled = disabled;
    arenaSelect.disabled = drillSelect.disabled = difficultySelect.disabled = disabled;
    refreshStartButtons(disabled);
    document.querySelectorAll<HTMLInputElement>('#modes input').forEach(option => { option.disabled = disabled; });
  }
  async function preview(id: FighterId, skin?: FounderSkinId) {
    viewed = id;
    viewedSkin = skin;
    founderAngle.value = "0";
    const request = ++loadId;
    previewReady = false;
    fighterPreview.setAttribute('aria-busy', 'true');
    refreshStartButtons();
    status.textContent = 'Cargando luchador…';
    if (screen === 'home') playStatus.textContent = 'Cargando luchador…';
    refreshFighters(profile.value);
    element('chosen').textContent = id;
    fighterPreview.dataset.portrait = id;
    element('style-a').textContent = profiles[id].label;
    element<HTMLMeterElement>('fighter-speed').value = profiles[id].speed;
    element<HTMLMeterElement>('fighter-reach').value = attackSpec('jab', id).reach;
    element<HTMLMeterElement>('fighter-force').value = attackSpec('heavy', id).force;
    try {
      const model = await loadFighter(id, skin);
      if (request !== loadId) { model.dispose(); return; }
      showModels([model]);
      previewReady = true;
      status.textContent = inspection ? id + ' · ' + model.bones + ' huesos' : '';
      playStatus.textContent = '';
    } catch (error) {
      if (request !== loadId) return;
      console.error(error);
      status.textContent = playStatus.textContent = 'No se pudo cargar el luchador. Pulsa su ficha para reintentar.';
    } finally {
      if (request === loadId) {
        fighterPreview.removeAttribute('aria-busy');
        refreshStartButtons();
      }
    }
  }

  const keys = new Set<string>();
  const combatActions = ['jump', 'jab', 'heavy', 'dodge', 'parry'] as const;
  let queued: MoveInput['action'];
  const readController = createController();
  let controllerInput: MoveInput = neutral;
  let controllerConnected = false;
  type InputDevice = 'keyboard' | 'standard' | 'sony';
  let inputDevice: InputDevice = 'keyboard';
  const padLabels = {
    standard: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', pause: 'Menú', reset: 'Vista' },
    sony: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', pause: 'Options', reset: 'Share' },
  };
  function updateHelp() {
    if (!match) return;
    const shots = match.practice && match.mode === 'football';
    const pad = inputDevice === 'keyboard' ? undefined : padLabels[inputDevice];
    const label = (id: Binding) => keyLabel(profile.value.keys[id]);
    const move = ['up', 'left', 'down', 'right'].map(id => label(id as Binding)).join('');
    roundCountdown.setControls({ move: pad ? 'Stick' : move, attack: pad?.x ?? label('jab'), guard: pad?.lt ?? label('guard') });
    let text = pad
      ? 'Stick mover · ' + pad.rb + ' correr · ' + pad.a + ' salto · ' + pad.x + ' ataque · ' + pad.y +
        ' fuerte · ' + pad.b + ' esquiva · ' + pad.lt + ' bloqueo · ' + pad.lb + ' parry'
      : move + ' caminar · ' + label('sprint') + ' correr · ' + label('jump') + ' salto · ' + label('jab') + ' ataque · ' + label('heavy') + ' fuerte · ' + label('dodge') + ' esquiva · ' + label('guard') + ' bloqueo · ' + label('parry') + ' parry';
    if (shots) text = pad ? 'Stick mover · ' + pad.rb + ' correr · ' + pad.x + ' remate · ' + pad.y + ' tiro fuerte'
      : move + ' mover · ' + label('sprint') + ' correr · ' + label('jab') + ' remate · ' + label('heavy') + ' tiro fuerte';
    help.textContent = text + (match.practice ? ' · ' + (pad?.reset ?? label('reset')) + ' reiniciar' : '');
    element('round-info').dataset.reset = pad?.reset ?? label('reset');
  }
  function setInputDevice(device: InputDevice) {
    if (inputDevice === device) return;
    inputDevice = device;
    document.body.toggleAttribute('data-gamepad', device !== 'keyboard');
    const labels = padLabels[device === 'sony' ? 'sony' : 'standard'];
    document.querySelectorAll<HTMLElement>('[data-pad-key]').forEach(key => {
      key.textContent = labels[key.dataset.padKey as keyof typeof labels];
    });
    updateHelp();
  }
  const active = () => match && match.result === undefined && (network || (!launching && !bindings.open));
  const touch = mountTouchControls(element('touch-controls'),
    () => Boolean(active() && !bindings.open), action => { if (!roundCountdown.active) queued = action; });
  addEventListener('keydown', event => {
    if (event.code === 'F3') {
      if (introElement.hidden && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault();
        if (!event.repeat) performancePanel.toggle();
      }
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    setInputDevice('keyboard');
    if (event.code === 'Escape' && active() && !bindings.open && !event.repeat) {
      event.preventDefault();
      element('controls').click();
      return;
    }
    if (!active() || bindings.open || (event.code === 'Space' && event.target instanceof HTMLButtonElement)) return;
    if (match?.practice && event.code === profile.value.keys.reset) {
      event.preventDefault();
      if (!event.repeat) start(true);
      return;
    }
    if (!Object.values(profile.value.keys).includes(event.code) && event.code !== 'ShiftRight') return;
    event.preventDefault();
    keys.add(event.code);
    const action = combatActions.find(id => profile.value.keys[id] === event.code);
    if (!roundCountdown.active && !event.repeat && action) queued = action;
  });
  addEventListener('keyup', e => keys.delete(e.code));
  function clearInput() {
    keys.clear();
    queued = undefined;
    controllerInput = neutral;
    touch.reset();
    if (match) match.fighters[seat].buffered = undefined;
  }
  const leaveMatch = element<HTMLButtonElement>('leave-match');
  const restartMatch = element<HTMLButtonElement>('restart-match');
  const pauseError = element('pause-error');
  function openControls() {
    if (launching || bindings.open) return;
    clearInput();
    leaveMatch.hidden = !match;
    restartMatch.hidden = !match || Boolean(network) || match.result !== undefined;
    restartMatch.textContent = match?.practice ? 'Reiniciar práctica' : 'Reiniciar partida';
    element('resume-match').textContent = match ? 'Reanudar' : 'Cerrar';
    element('bindings-title').textContent = match && !network ? 'Pausa' : 'Controles';
    pauseError.hidden = true;
    bindings.showModal();
  }
  element('controls').onclick = openControls;
  element('show-controls').onclick = openControls;
  bindings.addEventListener('close', () => {
    editingKey = undefined;
    keyMessage.textContent = '';
    if (match && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  restartMatch.onclick = () => {
    if (!match || network || match.result !== undefined) return;
    bindings.close();
    start(true);
  };
  leaveMatch.onclick = () => { bindings.close(); void back(Boolean(network)); };
  function suspendLocal() {
    clearInput();
    if (match && !network && match.result === undefined && !launching) openControls();
  }
  addEventListener('blur', suspendLocal);
  addEventListener('pointerdown', () => setInputDevice('keyboard'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspendLocal(); });
  function pollController(now: number) {
    const pad = readController(now);
    controllerInput = neutral;
    if (!pad) {
      if (controllerConnected && inputDevice !== 'keyboard') {
        clearInput();
        setInputDevice('keyboard');
        if (active() && !network) element('controls').click();
      }
      controllerConnected = false;
      return;
    }
    controllerConnected = true;
    if (pad.used) setInputDevice(pad.sony ? 'sony' : 'standard');
    const intro = element('opening');
    const dialogue = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (!intro.hidden) {
      if (pad.cancel) element('skip').click();
      else if (pad.navigate || pad.confirm) navigateController(intro, pad.navigate, pad.confirm);
      return;
    }
    if (dialogue) {
      if (pad.cancel || (pad.pause && dialogue === bindings)) {
        if (dialogue.dispatchEvent(new Event('cancel', { cancelable: true }))) dialogue.close();
      } else if (pad.navigate || pad.confirm) navigateController(dialogue, pad.navigate, pad.confirm);
      return;
    }
    if (active()) {
      if (pad.pause) { element('controls').click(); return; }
      if (pad.reset && match?.practice) { start(true); return; }
      controllerInput = pad.movement;
      if (!roundCountdown.active && pad.action) queued = pad.action;
      return;
    }
    if (pad.cancel && !finish.hidden) element('back').click();
    else if (pad.cancel && screen !== 'home') openScreen('home');
    else if (pad.pause && !menu.hidden) openScreen('options');
    else if (pad.switchPage && !menu.hidden) {
      const index = menuScreens.indexOf(screen) + pad.switchPage;
      openScreen(menuScreens[(index + menuScreens.length) % menuScreens.length]);
    } else if (pad.navigate || pad.confirm) navigateController(finish.hidden ? element('interface') : finish, pad.navigate, pad.confirm);
  }
  function input(): MoveInput {
    const map = profile.value.keys;
    const down = (key: Binding) => Number(keys.has(map[key]));
    const action = queued;
    queued = undefined;
    const x = down('right') - down('left'), z = down('down') - down('up');
    const finger = touch.read();
    const movement = x || z ? { x, z } : finger.x || finger.z ? finger : controllerInput;
    return { x: movement.x, z: movement.z,
      guard: keys.has(map.guard) || controllerInput.guard || finger.guard,
      sprint: keys.has(map.sprint) || (map.sprint === 'ShiftLeft' && !Object.values(map).includes('ShiftRight') && keys.has('ShiftRight')) || controllerInput.sprint || finger.sprint, action };
  }

  const lobby = setupLobby(() => ({ fighter: chosen, mode, arena: selectedArena }), async state => {
    if (state.players.length !== PARTY_SIZE) throw Error('La sala debe estar completa para empezar.');
    await launch([...state.players].sort((a, b) => a.slot - b.slot).map(entry => entry.fighter), state.mode, state.arena, { online: state });
  });
  onlineButton.onclick = lobby.open;

  function disconnect() {
    network?.close();
    if (roomCode) void room('leave_room', { room_code: roomCode }).catch(() => undefined);
    network = undefined;
    roomCode = undefined;
  }
  async function launch(ids: FighterId[], gameMode: ModeId, arena: ArenaId,
    { online, practice = false, drill, skin, difficulty = 'normal' }: LaunchOptions = {}) {
    if (launching) return;
    launching = true;
    blockSelection(true);
    ++loadId;
    const loadingStatus = finish.hidden ? playStatus : resultStatus;
    loadingStatus.textContent = 'Cargando luchadores…';
    try {
      const stage = showArena(arena);
      const loaded = await loadFighterLineup(ids, stage.ready, count => {
        loadingStatus.textContent = count < ids.length
          ? 'Luchadores cargados ' + count + ' de ' + ids.length + '.' : 'Preparando partida…';
      }, practice ? skin : undefined);
      const connection = online ? await connectRound(online).catch(error => {
        loaded.forEach(model => model.dispose());
        throw error;
      }) : undefined;
      disconnect();
      match?.world.free();
      network = connection;
      roomCode = online?.code;
      seat = online?.you ?? 0;
      match = new Match(ids, gameMode, arena, practice, drill, difficulty);
      clearSweep();
      sweepArt=match.sweepEnabled?createSurvivalSweepArt(arena,reducedMotion):undefined;
      if(sweepArt)scene.add(sweepArt.root);
      trainingHud.reset();
      rewardedRound = undefined;
      objectiveArt?.dispose();
      objectiveArt = match.objective ? createObjectiveArt(match.objective, arena) : undefined;
      if (objectiveArt) scene.add(objectiveArt.root);
      announcedGoals = [0, 0];
      showModels(loaded);
      previousPositions = match.fighters.map(f => f.body.translation());
      clearInput();
      document.body.classList.add('in-match');
      finish.hidden = menu.hidden = true;
      element('controls').hidden = false;
      hud.hidden = false;
      touch.setVisible(true);
      help.hidden = !practice || Boolean(drill);
      updateHelp();
      if (practice || online) roundCountdown.reset();
      else {
        roundCountdown.start();
        countdownSound(false);
      }
      callout.dataset.tone = '';
      callout.removeAttribute('data-small');
      callout.textContent = online ? '¡A LUCHAR!' : '';
      messageTime = online ? .9 : 0;
      finishTime = accumulator = 0;
      snapCamera = true;
      networkEvents = [];
      publishedFinish = false;
      waitingSince = online ? performance.now() : 0;
      lastHeartbeat = 0;
      buildHud(ids);
      updateHud();
      document.activeElement instanceof HTMLElement && document.activeElement.blur();
    } finally {
      launching = false;
      blockSelection(false);
      loadingStatus.textContent = '';
    }
  }
  function start(replaying = false, practice = Boolean(replaying && match?.practice), drillOverride?: DefenseDrill) {
    if ((!replaying && (!previewReady || viewed !== chosen || screen !== 'home')) || launching) return;
    void unlock();
    const selected = replaying ? match?.mode ?? mode : mode;
    const chosenDrill = (drillSelect.value || undefined) as DefenseDrill | undefined;
    const runDrill = drillOverride ?? (replaying ? match?.training?.drill : chosenDrill);
    const drill = practice ? runDrill : undefined;
    const gameMode = practice && (drill || selected !== 'football') ? 'score' : selected;
    const fighter = replaying && match ? match.fighters[seat].id : chosen;
    const fighters = practice && !match?.practice ? localLineup(fighter).slice(0, gameMode === 'football' ? 1 : 2)
      : replaying && match ? match.fighters.map(entry => entry.id) : localLineup(fighter, rosterRotation);
    const difficulty = practice ? 'normal' : replaying && match ? match.difficulty : localDifficulty();
    void launch(fighters, gameMode, replaying ? match?.arena ?? selectedArena : selectedArena, {
      practice, drill, difficulty, skin: replaying && practice ? models[seat]?.skin : undefined,
    }).then(() => { if (!replaying && !practice) rosterRotation++; }).catch(error => {
      console.error(error);
      const message = 'No se pudo cargar la partida. Puedes reintentar.';
      if (replaying && match && match.result === undefined) {
        openControls();
        pauseError.textContent = message;
        pauseError.hidden = false;
      } else if (!finish.hidden) {
        resultStatus.textContent = message;
        again.focus();
      } else playStatus.textContent = message;
    });
  }
  founderTrial.onclick = () => {
    const skin = founderSkinFor(viewed);
    if (!skin || !previewReady || launching) return;
    void unlock();
    void launch(localLineup(viewed).slice(0, 2), 'score', selectedArena, { practice: true, skin })
      .catch(error => {
        console.error(error);
        status.textContent = 'No se pudo cargar la prueba del traje.';
      });
  };
  startButton.onclick = () => start();
  practiceButton.onclick = () => start(false, true);
  async function back(online = false) {
    disconnect();
    match?.world.free();
    clearSweep();
    match = undefined;
    touch.setVisible(false);
    trainingHud.reset();
    roundCountdown.reset();
    objectiveArt?.dispose();
    objectiveArt = undefined;
    showModels([]);
    previewReady = false;
    finish.hidden = hud.hidden = help.hidden = true;
    menu.hidden = false;
    element('controls').hidden = true;
    openScreen('home', false);
    updateArenaChoice();
    document.body.classList.remove('in-match');
    rings.forEach(ring => { ring.visible = false; });
    playerPointer.visible = false;
    callout.textContent = '';
    if (online) lobby.open();
    else navigation[0].focus({ preventScroll: true });
  }
  again.onclick = () => network ? void back(true) : continueRound('rematch');
  resultPractice.onclick = () => { if (!finish.hidden && !resultPractice.hidden) start(true, true, 'block'); };
  backButton.onclick = () => { void back(); };
  addEventListener('pagehide', () => { if (roomCode) network?.close(); });

  let players: { card: HTMLElement; hp: HTMLElement; value: HTMLElement; status: HTMLElement; stamina?: HTMLMeterElement; health?: number }[] = [];
  function buildHud(ids: FighterId[]) {
    const round = match!;
    element('team-score').hidden = !round.objective;
    element('hud-roster').setAttribute('aria-label', round.objective ? 'Aliados y rivales' : 'Rivales');
    players = ids.map((id, i) => {
      const card = document.createElement('div');
      card.className = 'hud-card';
      const local = i === seat;
      card.dataset.local = String(local);
      card.dataset.portrait = id;
      if (round.objective) card.dataset.team = String(teamOf(i, ids.length));
      const portraitFrame = document.createElement('div');
      portraitFrame.className = 'portrait-frame';
      const portrait = new Image(176, 176);
      portrait.src = portraitPath(id, 'icon');
      portrait.alt = '';
      portraitFrame.append(portrait);
      const stats = document.createElement('div');
      stats.className = 'hud-stats';
      const line = document.createElement('div');
      line.className = 'hud-name';
      const name = document.createElement('b');
      name.textContent = id.toUpperCase();
      line.append(name);
      if (local) {
        const badge = document.createElement('span');
        badge.className = 'hud-you';
        badge.textContent = 'Tú';
        line.append(badge);
      }
      const value = document.createElement('span');
      value.className = 'hud-value';
      value.setAttribute('aria-hidden', 'true');
      line.append(value);
      const hp = document.createElement('div');
      hp.className = 'hud-health';
      hp.setAttribute('role', 'meter');
      hp.setAttribute('aria-label', 'Vida de ' + id);
      hp.setAttribute('aria-valuemin', '0');
      hp.setAttribute('aria-valuemax', '100');
      const status = document.createElement('small');
      status.className = 'hud-status';
      stats.append(line, hp);
      let stamina: HTMLMeterElement | undefined;
      if (local) {
        const endurance = document.createElement('div');
        endurance.className = 'hud-endurance';
        const label = document.createElement('span');
        label.textContent = 'Resistencia';
        stamina = document.createElement('meter');
        stamina.setAttribute('aria-label', 'Resistencia');
        stamina.max = 100;
        endurance.append(label, stamina);
        stats.append(endurance);
      }
      stats.append(status);
      card.append(portraitFrame, stats);
      return { card, hp, value, status, stamina };
    });
    element('hud-self').replaceChildren(players[seat].card);
    element('hud-roster').replaceChildren(...players.filter((_, i) => i !== seat).map(p => p.card));
    element('round-mode').textContent = round.training ? drillNames[round.training.drill]
      : round.practice ? round.objective ? 'Práctica de remates' : 'Práctica de combate' : modes[round.mode].name;
    element('round-arena').textContent = arenas[match!.arena].name;
  }
  function updateHud() {
    const round = match;
    if (!round) return;
    const competition = round.mode === 'score';
    const objective = round.objective;
    const respawn = network ? 'Reapareces…'
      : 'Reapareces en ' + Math.ceil(Math.max(0, round.fighters[seat].respawnAt - round.tick) * STEP) + ' s';
    round.fighters.forEach((fighter, index) => {
      const p = players[index];
      if (p.stamina) p.stamina.value = fighter.eliminated ? 0 : Math.round(fighter.stamina);
      const health = fighter.eliminated ? 0 : fighter.hp;
      if (p.health !== health) {
        p.health = health;
        const label = String(Math.round(health));
        p.hp.setAttribute('aria-valuenow', label);
        p.hp.style.setProperty('--health', health + '%');
        p.value.textContent = label;
        p.card.toggleAttribute('data-critical', health > 0 && health <= 25);
      }
      p.card.toggleAttribute('data-eliminated', Boolean(fighter.eliminated));
      const respawn = fighter.respawnAt > round.tick
        ? 'Reapareces en ' + Math.ceil((fighter.respawnAt - round.tick) * STEP) + ' s' : 'Reapareces…';
      const state = round.practice ? index !== seat ? 'Rival de práctica' : fighter.eliminated ? respawn : '' :
        competition || objective ? (competition ? fighter.score + (index === seat ? '/' + SCORE_GOAL : '') + ' KO' : teamNames[teamOf(index, round.fighters.length)]) +
        (index === seat && fighter.eliminated ? ' · ' + respawn :
          index === seat && fighter.spawnShield > round.tick ? ' · Protección' : '') :
        fighter.eliminated === 'fall' ? 'Fuera' : fighter.eliminated ? 'KO' : '';
      if (p.status.textContent !== state) p.status.textContent = state;
    });
    const ticks = competition || objective ? Math.max(0, ROUND_LIMIT - round.tick) : round.tick;
    const seconds = Math.floor(ticks * STEP);
    element('clock').textContent = round.practice ? 'Libre' : clockTime(seconds);
    const wave=round.sweepEnabled&&round.result===undefined?survivalSweep(round.arena,round.tick):undefined;
    if(wave?.warning && wave.cycle!==announcedSweep){
      announcedSweep=wave.cycle;
      sweepSound();
    }
    const info=element('round-info');
    info.toggleAttribute('data-sweep',Boolean(wave));
    info.textContent = wave ? sweepMessage(wave) : round.practice ? (touch.available ? 'Práctica' :
      (element('round-info').dataset.reset ?? 'R') + ' · Reiniciar') : objective
      ? objective.mode === 'football' ? 'Meta · 3 goles' : objective.controller === null ? 'Zona neutral' : teamNames[objective.controller]
      : competition ? 'Meta · 5 KO' : round.fighters.filter(f => !f.eliminated).length + ' en pie';
    if (round.training) {
      const pad = inputDevice === 'keyboard' ? undefined : padLabels[inputDevice];
      const bindings = touch.available ? { block: 'Bloqueo', parry: 'Parry', dodge: 'Esquiva' } :
        { block: pad?.lt ?? keyLabel(profile.value.keys.guard), parry: pad?.lb ?? keyLabel(profile.value.keys.parry), dodge: pad?.b ?? keyLabel(profile.value.keys.dodge) };
      trainingHud.update(round, bindings[round.training.drill]);
    }
    if (objective) {
      const [blue, amber] = objective.points;
      const football = objective.mode === 'football';
      for (const [id, points] of [['blue-score', blue], ['amber-score', amber]] as const) {
        const score = element(id);
        const text = football ? String(points) : Math.floor(points / 60) + ' s';
        if (score.textContent !== text) score.textContent = text;
      }
      if (football && (blue > announcedGoals[0] || amber > announcedGoals[1])) {
        const team = blue > announcedGoals[0] ? 0 : 1;
        callout.textContent = team === 0 ? '¡GOL DEL AZUL!' : '¡GOL DEL ÁMBAR!';
        callout.dataset.tone = '';
        callout.removeAttribute('data-small');
        messageTime = 1.15;
        roundSound('goal');
      }
      if (football) announcedGoals = [blue, amber];
    }
  }
  const nextArenaButton = element<HTMLButtonElement>('next-arena');
  const nextRivalsButton = element<HTMLButtonElement>('next-rivals');
  const arenaOrder = Object.keys(arenas) as ArenaId[];
  function nextArena(current: ArenaId) {
    return arenaOrder[(arenaOrder.indexOf(current) + 1) % arenaOrder.length];
  }
  function continueRound(choice: 'rematch' | 'arena' | 'rivals') {
    if (!match || network || launching || finish.hidden) return;
    const arena = choice === 'arena' ? nextArena(match.arena) : match.arena;
    const previous = match.fighters.map(fighter => fighter.id);
    let ids = previous;
    if (choice === 'rivals') {
      ids = localLineup(previous[seat], rosterRotation++);
      if (ids.every(id => previous.includes(id))) ids = localLineup(previous[seat], rosterRotation++);
    }
    const backButton = element<HTMLButtonElement>('back');
    again.disabled = nextArenaButton.disabled = nextRivalsButton.disabled = backButton.disabled = true;
    void launch(ids, match.mode, arena, { difficulty: match.difficulty }).then(() => {
      selectedArena = arena;
      arenaSelect.value = arena;
      updateArenaChoice();
    }).catch(error => {
      console.error(error);
      resultStatus.textContent = 'No se pudo cargar la partida. Puedes reintentarlo.';
      again.focus();
    }).finally(() => { again.disabled = nextArenaButton.disabled = nextRivalsButton.disabled = backButton.disabled = false; });
  }
  nextArenaButton.onclick = () => continueRound('arena');
  nextRivalsButton.onclick = () => continueRound('rivals');

  function showResult(disconnected = false) {
    if (!match) return;
    roundCountdown.reset();
    resultStatus.textContent = '';
    const winner = match.result;
    const winnerName = winner == null ? '' : match.objective ? teamNames[teamOf(winner, match.fighters.length)] : match.fighters[winner].id;
    const review = !disconnected && !network && !match.practice && match.mode === 'survival'
      ? reviewSurvival(match.tick, match.fighters, seat) : undefined;
    element('result').textContent = disconnected ? 'SALA INTERRUMPIDA' : winner == null ? 'EMPATE' : winnerName.toUpperCase() + ' GANA';
    const context = modes[match.mode].name + ' · ' + arenas[match.arena].name + (network ? '' : ' · ' + difficulties[match.difficulty].name);
    const cause = disconnected ? 'La sala perdió la conexión o no se conectaron los ocho jugadores a tiempo.'
      : review?.cause === 'fall' ? 'Caíste fuera de la arena.'
      : review?.cause === 'ko' ? 'Te eliminaron por KO.'
      : review ? 'Fuiste el último luchador en pie.'
      : '';
    element('reason').textContent = disconnected ? cause : [cause, context].filter(Boolean).join(' ');
    element('round-review').hidden = !review;
    resultPractice.hidden = review?.cause !== 'ko';
    if (review) {
      element('round-place-label').textContent = review.tied ? 'Puesto compartido' : 'Puesto';
      element('round-place').textContent = review.place + '.º de ' + review.total;
      element('round-eliminations').textContent = String(review.eliminations);
      element('round-survived').textContent = clockTime(review.survivedSeconds);
      const tip = element('round-tip');
      tip.hidden = !review.cause;
      tip.textContent = review.cause === 'fall'
        ? 'Pelea un paso más adentro. Cerca del borde, deja de correr antes de atacar.'
        : 'Gira hacia quien te ataca y bloquea de frente. Si te rodean, busca espacio.';
    }
    const reward = element('round-reward');
    const record = element('round-record');
    reward.hidden = record.hidden = true;
    const objective = match.objective;
    const won = winner != null && (objective ? teamOf(winner, match.fighters.length) === teamOf(seat, match.fighters.length) : winner === seat);
    const summary = element('round-summary');
    summary.replaceChildren();
    summary.hidden = disconnected;
    nextArenaButton.hidden = nextRivalsButton.hidden = disconnected || Boolean(network) || match.practice;
    nextArenaButton.textContent = 'Ir a ' + arenas[nextArena(match.arena)].name;
    if (!disconnected) {
      roundSound(winner == null ? 'draw' : won ? 'win' : 'loss');
      const elapsedSeconds = Math.floor(match.tick * STEP);
      const time = Math.floor(elapsedSeconds / 60) + ':' + String(elapsedSeconds % 60).padStart(2, '0');
      const result = winner === null ? 'Empate' : won ? 'Victoria' : 'Derrota';
      const [metric, value] = objective
        ? [objective.mode === 'football' ? 'Goles' : 'Control', [...objective.points].map(points =>
          objective.mode === 'hill' ? Math.floor(points * STEP) + ' s' : points).join(' – ')]
        : ['Tus eliminaciones', String(match.fighters[seat].score)];
      for (const [label, text] of [['Tu resultado', result], [metric, value], ['Duración', time]]) {
        const cell = document.createElement('div'), term = document.createElement('dt'), data = document.createElement('dd');
        term.textContent = label;
        data.textContent = text;
        cell.append(term, data);
        summary.append(cell);
      }
    }
    if (!disconnected && !network && !match.practice && winner !== undefined && rewardedRound !== match) {
      const round = match;
      rewardedRound = round;
      const key = recordKey(round.mode, round.arena, round.difficulty);
      void profile.change({ kind: 'round', won, record: { key, ticks: round.tick } }).then(({ before, after }) => {
        if (match !== round || finish.hidden) return;
        reward.textContent = '+' + (after.fichas - before.fichas) + ' Fichas' +
          (after.xp > before.xp ? ' · +' + (after.xp - before.xp) + ' XP' : '');
        reward.hidden = false;
        const best = after.records[key];
        if (best) {
          record.textContent = (best !== before.records[key] ? 'Nueva marca personal' : 'Tu mejor victoria') + ' · ' + formatRecord(best);
          record.hidden = false;
        }
      });
    }
    again.textContent = network ? 'Volver al online' : 'Revancha';
    finish.hidden = false;
    touch.setVisible(false);
    help.hidden = true;
    again.focus();
  }

  function playEffects(events: Match['events']) {
    const fighter = match!.fighters[seat];
    const player = fighter.eliminated ? tracked : fighter.body.translation();
    for (const event of events) {
      effects.add(event);
      const dx = event.point.x - player.x;
      const distance = Math.hypot(dx, event.point.z - player.z);
      if (distance < 12) sound(event.kind, dx);
      const involved = event.subject === seat || event.instigator === seat;
      const nearby = event.subject === undefined ? distance < 5 : involved;
      const credited = event.instigator === seat && (event.kind === 'ko' || event.kind === 'fall');
      const message = credited && event.subject !== undefined
        ? '¡ELIMINASTE A ' + match!.fighters[event.subject].id.toUpperCase() + '!' : messages[event.kind];
      if (message && nearby && !match?.training) {
        callout.textContent = message;
        callout.dataset.tone = event.kind === 'block' || event.kind === 'parry' ? 'defense' : '';
        callout.setAttribute('data-small', '');
        messageTime = .46;
      }
      if (nearby && profile.value.shake && (event.kind === 'heavy' || event.kind === 'parry' || event.kind === 'ko')) shake = .18;
    }
  }
  function advancePositions(round: Match, advance: () => void) {
    const previous = round.fighters.map(fighter => ({
      position: fighter.body.translation(), eliminated: fighter.eliminated, shieldUntil: fighter.spawnShield,
    }));
    advance();
    previousPositions = previous.map((state, index) => {
      const fighter = round.fighters[index];
      if (fighter.eliminated || (!state.eliminated && fighter.spawnShield <= state.shieldUntil)) return state.position;
      models[index].reset();
      return fighter.body.translation();
    });
  }
  function step() {
    if (!match || !active()) return;
    if (network?.host && waitingSince) {
      const now = performance.now();
      if (!network.allReady()) {
        callout.textContent = 'ESPERANDO A LOS 8';
        messageTime = .22;
        if (now - lastHeartbeat > 900) {
          network.publish(snapshot(match, []));
          lastHeartbeat = now;
        }
        if (now - waitingSince > 45000) {
          match.result = null;
          network.publish(snapshot(match, []));
          showResult(true);
        }
        return;
      }
      waitingSince = 0;
      callout.textContent = '¡A LUCHAR!';
      callout.removeAttribute('data-small');
      messageTime = .95;
    }
    const round = match;
    const localInput = input();
    advancePositions(round, () => round.step(network ? network.inputs(localInput) : [localInput]));
    playEffects(match.events);
    if (network) {
      networkEvents.push(...match.events);
      if (match.tick % 5 === 0 || match.result !== undefined) {
        network.publish(snapshot(match, networkEvents));
        networkEvents = [];
      }
      publishedFinish = match.result !== undefined;
    }
    match.events.length = 0;
  }
  function advanceRemote() {
    if (!match || !network || network.host || !active()) return;
    network.send(input());
    const frame = network.take();
    if (frame) {
      const round = match;
      advancePositions(round, () => installFrame(round, frame));
      playEffects(frame.effects);
    }
    if (performance.now() - network.lastFrameTime > 14000 && match.result === undefined) {
      match.result = null;
      showResult(true);
    }
  }

  function frameCombat(round: Match) {
    const points = round.fighters.filter(f => !f.eliminated).map(f => f.body.translation()).filter(p => p.y > -.25);
    const ball = round.objective?.ball?.translation();
    if (ball && ball.y > 0) points.push(ball);
    if (round.objective?.mode === 'football' && camera.aspect >= 1.28) {
      const { goalX, z } = round.objective.field;
      points.push({ x: -goalX, y: 1, z }, { x: goalX, y: 1, z });
    }
    if (!points.length) return;
    const own = round.fighters[seat];
    const local = own.body.translation();
    const wide = T.MathUtils.smoothstep(camera.aspect, .62, 1.28);
    const radius = 8.5 + wide * 28;
    const followLocal = !own.eliminated && local.y > -.25;
    const group = followLocal && wide < 1 ? points.filter(p => Math.hypot(p.x - local.x, p.z - local.z) <= radius) : points;
    const bounds = new T.Box3().setFromPoints(group.map(p => new T.Vector3(p.x, 0, p.z)));
    bounds.getCenter(target);
    if (followLocal) target.lerp(new T.Vector3(local.x, 0, local.z), .64 * (1 - wide));
    target.y = 1.05;
    const sin = .54, cos = Math.sqrt(1 - sin * sin);
    const fov = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    const clearance = round.arena === 'turbine' ? 0 : round.arena === 'dock' ? .9 : 3.8;
    let distance = round.training ? 10.1 : 14.5 + clearance * wide;
    for (const point of group) {
      const dx = point.x - target.x, dy = point.y + .2 - target.y, dz = point.z - target.z;
      const depth = dy * sin + dz * cos;
      const horizontal = (Math.abs(dx) + .95) / (fov * camera.aspect * .91);
      const vertical = (Math.abs(dy * cos - dz * sin) + .95) / (fov * .67);
      distance = Math.max(distance, depth + Math.max(horizontal, vertical));
    }
    desired.set(target.x, target.y + distance * sin, target.z + distance * cos);
  }

  function render(dt: number, now: number) {
    if (!match && introElement.hidden && screen !== 'home' && screen !== 'fighters') {
      performancePanel.resetSample();
      return;
    }
    const openingShot = opening.showingFighter && models.length > 0;
    const stage = !openingShot && !match && !menu.hidden
      ? screen === 'fighters' ? fighterStage.getBoundingClientRect()
        : screen === 'home' ? element('home-stage').getBoundingClientRect() : undefined
      : undefined;
    if (Boolean(stage) !== previewLighting) {
      previewLighting = Boolean(stage);
      sky.color.setHex(previewLighting ? 0xe2edff : 0xffe6ca);
      sky.groundColor.setHex(previewLighting ? 0x4c4274 : 0x6f3a34);
      sun.color.setHex(previewLighting ? 0xfff1de : 0xffdbc0);
      bounce.color.setHex(previewLighting ? 0x9cbaff : 0xffad6a);
    }
    if (stage?.height) {
      const offsetX = innerWidth / 2 - stage.left - stage.width / 2;
      const offsetY = innerHeight / 2 - stage.top - stage.height / 2;
      const view = camera.view;
      if (!view?.enabled || view.fullWidth !== innerWidth || view.fullHeight !== innerHeight ||
        view.offsetX !== offsetX || view.offsetY !== offsetY) {
        camera.setViewOffset(innerWidth, innerHeight, offsetX, offsetY, innerWidth, innerHeight);
      }
    } else if (camera.view?.enabled) camera.clearViewOffset();
    if (openingShot) {
      const stage = models[0];
      const phase = opening.poseTime();
      const anticipation = T.MathUtils.smoothstep(phase, .20, .44);
      stage.root.visible = true;
      stage.root.position.set(.13, 0, -.60 + .39 * anticipation);
      stage.root.rotation.y = -.22 + phase * .15;
      stage.stage(dt, phase);
      target.set(.05 - .25 * anticipation, 1.26 + .15 * anticipation, .44);
      desired.set(-.22, 1.65, 3.82 - 1.88 * anticipation);
      tracked.copy(target);
      camera.position.copy(desired);
      wasOpening = true;
    } else if (match) {
      sweepArt?.update(match.tick,match.result!==undefined);
      frameCombat(match);
      if (snapCamera) {
        camera.position.copy(desired);
        tracked.copy(target);
        snapCamera = false;
      }
      const preparing = match.tick === 0 && !match.practice && !network;
      models.forEach((model, index) => {
        const f = match!.fighters[index], p = f.body.translation();
        const ratio = network && !network.host ? (performance.now() - network.lastFrameTime) / 84 : accumulator / STEP;
        const fraction = Math.min(1, Math.max(0, ratio));
        const previous = previousPositions[index];
        const smooth = match!.result === undefined && previous ? {
          x: previous.x + (p.x - previous.x) * fraction,
          y: previous.y + (p.y - previous.y) * fraction,
          z: previous.z + (p.z - previous.z) * fraction,
        } : p;
        const tick = match!.tick + (match!.result === undefined ? fraction : finishTime / STEP);
        model.root.visible = !f.eliminated || (f.eliminated === 'ko' && tick < (f.move?.ends ?? 0) + 35);
        if (preparing) {
          model.root.position.set(p.x, p.y - BODY_HEIGHT, p.z);
          model.root.rotation.y = f.angle;
          model.preview(dt);
        } else {
          const foot = model.update(f, tick, dt, smooth);
          if (foot && active() && !f.eliminated) {
            const listener = match!.fighters[seat].eliminated ? tracked : match!.fighters[seat].body.translation();
            if (Math.hypot(p.x - listener.x, p.z - listener.z) < 12) sound(foot, p.x - listener.x);
          }
        }
        const ring = rings[index];
        ring.position.set(smooth.x, .026, smooth.z);
        ring.visible = (preparing || f.grounded) && !f.eliminated;
        if (index === seat) {
          playerPointer.visible = !f.eliminated;
          playerPointer.position.set(smooth.x + Math.sin(f.angle) * .79, smooth.y - BODY_HEIGHT + .08,
            smooth.z + Math.cos(f.angle) * .79);
          playerPointer.rotation.order = 'YXZ';
          playerPointer.rotation.y = f.angle;
        }
        const signal = match!.training && index !== seat && match!.training.phase === 'telegraph';
        const color = match!.objective ? teamColors[teamOf(index, models.length)] : index === seat ? 0xffe09b : 0xe18b66;
        const cueColor = trainingHud.cue === 'window' ? 0x9af9db : 0xffca88;
        ring.material.color.setHex(signal ? cueColor : f.spawnShield > match!.tick ? 0xdeffff : color);
        ring.material.opacity = signal || index === seat || f.guard ? .95 : .56;
        ring.scale.setScalar(signal ? 1.65 : 1);
        model.skeleton.visible = model.root.visible && inspection && bones.checked;
      });
    } else {
      const stageHeight = stage?.height || innerHeight * .52;
      const stageFill = stageHeight < 300 ? .76 : .83;
      const distance = 2.15 * innerHeight / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * stageHeight * stageFill);
      target.set(0, 1.08, 0);
      desired.set(0, 1.85, distance);
      const model = models[0];
      if (model) {
        model.root.visible = previewReady && Boolean(stage?.height);
        model.root.position.set(0, 0, 0);
        model.root.rotation.y = -.23 + (model.skin ? T.MathUtils.degToRad(founderAngle.valueAsNumber) : 0);
        if (screen === 'fighters' && previewClip !== 'idle') model.preview(dt, previewClip);
        else if (reducedMotion || !introElement.hidden) model.preview(0);
        else model.root.rotation.y += model.showcase(dt);
        model.skeleton.visible = model.root.visible && screen === 'fighters' && inspection && bones.checked;
      }
      if (wasOpening || snapCamera) { camera.position.copy(desired); tracked.copy(target); wasOpening = snapCamera = false; }
    }
    tracked.lerp(target, 1 - Math.exp(-dt * 4.5));
    camera.position.lerp(desired, 1 - Math.exp(-dt * 4.8));
    camera.lookAt(tracked);
    if (openingShot && models[0].handPosition(glove)) {
      camera.updateMatrixWorld();
      glove.project(camera);
      opening.trackImpact(glove.x * .5 + .5, .5 - glove.y * .5);
    }
    if (shake > 0 && dt > 0) {
      camera.rotateZ(Math.sin(performance.now() * .072) * shake * .07);
      shake = Math.max(0, shake - dt);
    }
    scenery.update(reducedMotion ? 0 : dt);
    objectiveArt?.update();
    effects.update(dt);
    renderer.render(scene, camera);
    if (introElement.hidden) performancePanel.recordFrame(now, renderer.info.render);
  }

  let last = performance.now();
  function frame(now: number) {
    const wall = Math.max(0, (now - last) / 1000), dt = Math.min(.09, wall);
    last = now;
    if (!document.hidden) {
      if (document.hasFocus()) pollController(now);
      if (active() && roundCountdown.active) {
        // A slow first render must not consume the full preparation window.
        if (roundCountdown.advance(Math.min(.5, wall))) countdownSound(true);
      } else if (active()) {
        if (network && !network.host) advanceRemote();
        else {
          // Keep the drill's brief input window visible at low render frame rates.
          accumulator += Math.min(match?.training ? .07 : .25, wall);
          while (accumulator >= STEP) { step(); accumulator -= STEP; }
        }
        updateHud();
      } else if (match && match.result !== undefined && finish.hidden) {
        finishTime += dt;
        if (network?.host && publishedFinish && Math.floor(finishTime * 10) !== Math.floor((finishTime - dt) * 10))
          network.publish(snapshot(match, []));
        if (finishTime >= .60) showResult();
      }
      const paused = match && !network && bindings.open;
      if (!paused && messageTime > 0 && (messageTime -= dt) <= 0) callout.textContent = '';
      opening.update(Math.min(.30, wall));
      render(paused ? 0 : dt, now);
    }
    requestAnimationFrame(frame);
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    if (match) snapCamera = true;
  }
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    accumulator = 0;
    performancePanel.resetSample();
  });
  resize();
  addEventListener('resize', resize);
  camera.position.set(.20, 2.57, 7.8);
  tracked.set(-.44, .88, .05);
  requestAnimationFrame(frame);
  openScreen('home', false);
  await preview(introElement.hidden ? chosen : 'bronko');
  if (previewReady) opening.ready(); else opening.close();
  if (lobby.returned) lobby.open();

  if (inspection) Object.assign(window, { rumbleInspect: () => ({
    ready: previewReady, selected: viewed, choice: chosen, models: models.map(m => ({ bones: m.bones, skinned: m.skinned, clips: m.clips, activeClip: m.activeClip, skin: m.skin })),
    tick: match?.tick, phase: match?.result, positions: match?.fighters.map(f => f.body.translation()),
    moves: match?.fighters.map(f => f.move?.kind), sprinting: match?.fighters.map(f => f.sprinting), fighters: match?.fighters.map(f => f.id),
    mode: match?.mode, difficulty: match?.difficulty, arena: match?.arena ?? selectedArena, alive: match?.fighters.filter(f => !f.eliminated).length,
    screen: match?.fighters.map(f => {
      const p = f.body.translation();
      const projected = new T.Vector3(p.x, p.y + .2, p.z).project(camera);
      return { x: projected.x, y: projected.y, lost: Boolean(f.eliminated) };
    }),
    seat,
    practice: match?.practice ?? false,
    training: match?.training,
    objective: match?.objective && { points: [...match.objective.points], ball: match.objective.ball?.translation(), controller: match.objective.controller },
  }) });
}

void boot().catch(error => {
  console.error(error);
  opening.close();
  playStatus.textContent = 'No se pudo iniciar el juego. Comprueba que WebGL está disponible.';
});
