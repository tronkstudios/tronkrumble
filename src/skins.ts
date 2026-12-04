import type { FighterId } from './rules';

export const skinCatalog = {
  'bronko-eclipse': { fighter: 'bronko', name: 'Vigía del Eclipse' },
  'bur-darsena': { fighter: 'bur', name: 'As de la Dársena' },
} as const satisfies Record<string, { fighter: FighterId; name: string }>;

export type SkinId = keyof typeof skinCatalog;
export const founderSkins = Object.keys(skinCatalog) as SkinId[];

export function isFighterSkin(fighter: FighterId, skin: unknown): skin is SkinId {
  return typeof skin === 'string' && Object.hasOwn(skinCatalog, skin) && skinCatalog[skin as SkinId].fighter === fighter;
}

export function skinAsset(id: SkinId, art: 'color' | 'card') {
  return import.meta.env.BASE_URL + 'skins/' + id + (art === 'card' ? '-card' : '') + '.webp';
}
