import { frameIds, formatRecord, frames, recordKey, season, totalXp, xpPerTier, type createProfileStore, type Profile } from './progression';

import { arenas, type ArenaId } from './arenas';
import { difficulties, readDifficulty } from './ai';
import { modes, type ModeId } from './rules';

export const menuScreens = ['home', 'fighters', 'pass', 'shop', 'options', 'records'] as const;
export type MenuScreen = typeof menuScreens[number];
const byId = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;

function rewardCard(parent: HTMLElement, title: string, label: string, accent: string) {
  const item = document.createElement('li');
  item.className = 'reward-card';
  const display = document.createElement('div');
  display.className = 'reward-art';
  display.dataset.reward = accent;
  display.setAttribute('aria-hidden', 'true');
  const portrait = accent === 'ficha' || accent === 'prisma' ? undefined : new Image(176, 176);
  if (portrait) {
    portrait.alt = '';
    display.append(portrait);
  }
  const tier = document.createElement('span');
  tier.className = 'reward-level';
  tier.textContent = label;
  tier.hidden = !label;
  const heading = document.createElement('h3');
  heading.textContent = title;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'quiet';
  item.append(tier, display, heading, button);
  parent.append(item);
  return { item, button, portrait };
}

export function mountProgression(store: ReturnType<typeof createProfileStore>) {
  const pass = byId('pass-tiers'), shop = byId('shop-items');
  const tiers = season.map((reward, i) => {
    const level = i + 1;
    const label = 'frame' in reward ? frames[reward.frame].name
      : 'fichas' in reward ? reward.fichas + ' Fichas' : reward.prismas + ' Prismas';
    const card = rewardCard(pass, label, 'Nivel ' + level,
      'frame' in reward ? reward.frame : 'fichas' in reward ? 'ficha' : 'prisma');
    card.button.id = 'claim-' + level;
    card.button.onclick = async () => {
      const { before, after } = await store.change({ kind: 'claim', level });
      if (before !== after) byId('pass-message').textContent = 'Recompensa recibida. ' + label + '.';
    };
    return card;
  });
  const inventory = frameIds.map(id => {
    const { name, price } = frames[id];
    const card = rewardCard(shop, name, '', id);
    card.button.id = 'frame-' + id;
    card.button.onclick = async () => {
      const owned = store.value.frames.includes(id);
      const { after } = await store.change({ kind: owned ? 'equip' : 'frame', id });
      if (after.frame === id) byId('shop-message').textContent = name + ' equipado.';
    };
    return { ...card, id, price };
  });

  const xp = byId<HTMLProgressElement>('pass-xp');
  xp.max = totalXp;
  function refresh(profile: Profile) {
    byId('fichas').textContent = String(profile.fichas);
    byId('prismas').textContent = String(profile.prismas);
    xp.value = profile.xp;
    const level = Math.floor(profile.xp / xpPerTier);
    byId('xp-value').textContent = 'Nivel ' + level + ' · ' + profile.xp + ' / ' + totalXp + ' XP';
    const portraitUrl = import.meta.env.BASE_URL + 'portraits/' + profile.active + '-icon.webp';
    for (const { portrait } of [...tiers, ...inventory]) {
      if (portrait && portrait.getAttribute('src') !== portraitUrl) portrait.src = portraitUrl;
    }
    tiers.forEach(({ item, button }, i) => {
      const claimed = profile.claimed.includes(i + 1), available = level >= i + 1;
      item.dataset.state = claimed ? 'owned' : available ? 'ready' : 'locked';
      button.disabled = claimed || !available;
      button.textContent = claimed ? 'Reclamado' : available ? 'Reclamar' : 'Bloqueado';
    });
    for (const { id, price, item, button } of inventory) {
      const owned = profile.frames.includes(id), equipped = profile.frame === id;
      item.dataset.state = equipped ? 'ready' : owned ? 'owned' : 'locked';
      button.disabled = equipped || (!owned && (price === null || profile.prismas < price));
      button.textContent = equipped ? 'Equipado' : owned ? 'Equipar' : price === null ? 'Recompensa del pase'
        : profile.prismas < price ? price + ' Prismas · Saldo insuficiente' : 'Comprar · ' + price + ' Prismas';
    }
  }
  store.subscribe(refresh);
}

export function mountRecords(store: ReturnType<typeof createProfileStore>) {
  const mode = byId<HTMLSelectElement>('records-mode');
  const difficulty = byId<HTMLSelectElement>('records-difficulty');
  for (const [id, info] of Object.entries(modes)) mode.add(new Option(info.name, id));
  for (const [id, info] of Object.entries(difficulties)) difficulty.add(new Option(info.name, id));
  difficulty.value = store.value.difficulty;
  const body = byId('records-body');
  function refresh() {
    body.replaceChildren(...(Object.keys(arenas) as ArenaId[]).map(arena => {
      const row = document.createElement('tr');
      const heading = document.createElement('th'), value = document.createElement('td');
      heading.scope = 'row';
      heading.textContent = arenas[arena].name;
      const best = store.value.records[recordKey(mode.value as ModeId, arena, readDifficulty(difficulty.value))];
      value.textContent = best ? formatRecord(best) : 'Sin marca';
      row.append(heading, value);
      return row;
    }));
  }
  mode.onchange = difficulty.onchange = refresh;
  store.subscribe(refresh);
}
