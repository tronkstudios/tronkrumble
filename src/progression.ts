import { roster, type FighterId } from './rules';
import { isFighterSkin, type SkinId } from './skins';

export const profileKey = 'tronk-rumble.profile.v1';
export const fighterPrices: Record<FighterId, number> = {
  bronko: 0, pico: 0, bur: 0, rusty: 150, rexx: 180, krakx: 210, wartis: 240, burgor: 270, lornton: 300,
};
export const frames = {
  standard: { name: 'Clásico', price: 0 },
  ember: { name: 'Cobre vivo', price: 30 },
  tide: { name: 'Marea turquesa', price: 40 },
  orchid: { name: 'Pulso violeta', price: 60 },
  grove: { name: 'Bosque eléctrico', price: 80 },
  eclipse: { name: 'Eclipse de Ámbar', price: null },
} as const;
export type FrameId = keyof typeof frames;
export const frameIds = Object.keys(frames) as FrameId[];
type Reward = { fichas: number } | { prismas: number } | { frame: FrameId };
export const season: readonly Reward[] = [
  { prismas: 30 }, { fichas: 75 }, { prismas: 40 }, { fichas: 100 },
  { prismas: 60 }, { fichas: 125 }, { prismas: 90 }, { frame: 'eclipse' },
];
export const xpPerTier = 100;
export const totalXp = season.length * xpPerTier;
export const roundRewards = (won: boolean) => ({ fichas: won ? 65 : 45, xp: won ? 150 : 100 });

export type Profile = {
  fichas: number; prismas: number; xp: number; unlocked: FighterId[]; active: FighterId;
  frames: FrameId[]; frame: FrameId; claimed: number[];
  skins: Partial<Record<FighterId, SkinId>>;
  volume: number; muted: boolean; shake: boolean;
};
type Change =
  | { kind: 'round'; won: boolean }
  | { kind: 'fighter'; id: FighterId }
  | { kind: 'skin'; fighter: FighterId; id?: SkinId; select?: boolean }
  | { kind: 'frame'; id: FrameId }
  | { kind: 'equip'; id: FrameId }
  | { kind: 'claim'; level: number }
  | { kind: 'options'; options: Partial<Pick<Profile, 'volume' | 'muted' | 'shake'>> };

const starters = roster.filter(id => fighterPrices[id] === 0);
const amount = (value: unknown, max = 999999) =>
  typeof value === 'number' && Number.isSafeInteger(value) ? Math.min(max, Math.max(0, value)) : 0;
const allowed = <T>(value: unknown, values: readonly T[]) =>
  Array.isArray(value) ? values.filter(item => value.includes(item)) : [];
export function readProfile(raw: string | null, reducedMotion = false): Profile {
  let saved: Partial<Profile> = {};
  try { saved = JSON.parse(raw ?? '{}') ?? {}; } catch { /* Start with the default profile. */ }
  const unlocked = [...new Set<FighterId>([...starters, ...allowed(saved.unlocked, roster)])];
  const owned = [...new Set<FrameId>(['standard', ...allowed(saved.frames, frameIds)])];
  const skins: Profile['skins'] = {};
  for (const fighter of unlocked) {
    const skin = saved.skins?.[fighter];
    if (isFighterSkin(fighter, skin)) skins[fighter] = skin;
  }
  const xp = amount(saved.xp, totalXp);
  return {
    fichas: amount(saved.fichas), prismas: amount(saved.prismas), xp,
    unlocked, active: saved.active && unlocked.includes(saved.active) ? saved.active : 'bronko',
    frames: owned, frame: saved.frame && owned.includes(saved.frame) ? saved.frame : 'standard',
    skins,
    claimed: allowed(saved.claimed, season.map((_, i) => i + 1)).filter(level => level * xpPerTier <= xp),
    volume: Number.isSafeInteger(saved.volume) ? amount(saved.volume, 100) : 75,
    muted: saved.muted === true, shake: typeof saved.shake === 'boolean' ? saved.shake : !reducedMotion,
  };
}

export function progress(state: Profile, change: Change): Profile {
  switch (change.kind) {
    case 'round': {
      const reward = roundRewards(change.won);
      return { ...state, fichas: amount(state.fichas + reward.fichas), xp: amount(state.xp + reward.xp, totalXp) };
    }
    case 'fighter': {
      if (state.unlocked.includes(change.id)) return { ...state, active: change.id };
      const price = fighterPrices[change.id];
      return state.fichas < price ? state : {
        ...state, fichas: state.fichas - price, unlocked: [...state.unlocked, change.id], active: change.id,
      };
    }
    case 'skin': {
      const { fighter, id, select } = change;
      if (!state.unlocked.includes(fighter) || (id && !isFighterSkin(fighter, id))) return state;
      const active = select ? fighter : state.active;
      if (state.skins[fighter] === id && state.active === active) return state;
      const skins = { ...state.skins };
      if (id) skins[fighter] = id;
      else delete skins[fighter];
      return { ...state, active, skins };
    }
    case 'frame': {
      const price = frames[change.id].price;
      return price === null || state.frames.includes(change.id) || state.prismas < price ? state : {
        ...state, prismas: state.prismas - price, frames: [...state.frames, change.id], frame: change.id,
      };
    }
    case 'equip':
      return state.frames.includes(change.id) ? { ...state, frame: change.id } : state;
    case 'claim': {
      const reward = season[change.level - 1];
      if (!reward || change.level * xpPerTier > state.xp || state.claimed.includes(change.level)) return state;
      const next = { ...state, claimed: [...state.claimed, change.level] };
      if ('prismas' in reward) next.prismas = amount(next.prismas + reward.prismas);
      if ('fichas' in reward) next.fichas = amount(next.fichas + reward.fichas);
      if ('frame' in reward) next.frames = [...new Set([...next.frames, reward.frame])];
      return next;
    }
    case 'options':
      return { ...state, ...change.options };
  }
}

export function createProfileStore(reducedMotion: boolean) {
  function load() {
    try { return readProfile(localStorage.getItem(profileKey), reducedMotion); }
    catch { return readProfile(null, reducedMotion); }
  }
  let current = load(), memoryOnly = false;
  const listeners = new Set<(profile: Profile) => void>();
  const notify = () => listeners.forEach(callback => callback(current));
  addEventListener('storage', event => {
    if (!memoryOnly && (event.key === profileKey || event.key === null)) { current = load(); notify(); }
  });
  return {
    get value() { return current; },
    subscribe(callback: (profile: Profile) => void) { listeners.add(callback); callback(current); },
    change(change: Change) {
      function commit() {
        const before = memoryOnly ? current : load();
        const after = progress(before, change);
        current = after;
        if (!memoryOnly && after !== before) {
          try { localStorage.setItem(profileKey, JSON.stringify(after)); } catch { memoryOnly = true; }
        }
        notify();
        return { before, after };
      }
      return navigator.locks?.request(profileKey, commit) ?? Promise.resolve(commit());
    },
  };
}
