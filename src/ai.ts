import { PARTY_SIZE, roster, type FighterId } from './rules';

export const difficulties = {
  rookie: { name: 'Principiante', description: 'Los rivales tardan más entre ataques.', cooldown: 52, variation: 26, sprintAt: 4.8 },
  normal: { name: 'Normal', description: 'Ritmo y presión equilibrados.', cooldown: 31, variation: 25, sprintAt: 3 },
  expert: { name: 'Experto', description: 'Los rivales presionan más y pueden reaccionar a tus ataques.', cooldown: 24, variation: 19, sprintAt: 2.45 },
} as const;
export type Difficulty = keyof typeof difficulties;
export const difficultyIds = Object.keys(difficulties) as Difficulty[];
export const readDifficulty = (value: unknown): Difficulty =>
  difficultyIds.find(id => id === value) ?? 'normal';

export function localLineup(player: FighterId, rotation = 0): FighterId[] {
  const others = roster.filter(id => id !== player);
  const position = rotation % others.length;
  return [player, ...others.slice(position), ...others.slice(0, position)].slice(0, PARTY_SIZE);
}
