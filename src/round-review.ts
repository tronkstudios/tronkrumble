import type { Fighter } from './match';
import { STEP } from './rules';

export function reviewSurvival(tick: number, fighters: readonly Pick<Fighter, 'score' | 'eliminated' | 'eliminatedAtTick'>[], seat: number) {
  const player = fighters[seat];
  const cause = player.eliminated;
  const eliminatedAt = cause ? player.eliminatedAtTick : undefined;
  let place = 1;
  let tied = false;

  if (eliminatedAt !== undefined) {
    for (const [index, other] of fighters.entries()) {
      if (index === seat) continue;
      if (!other.eliminated || (other.eliminatedAtTick !== undefined && other.eliminatedAtTick > eliminatedAt)) place++;
      else if (other.eliminatedAtTick === eliminatedAt) tied = true;
    }
  }

  return {
    place, tied, total: fighters.length, survivedSeconds: Math.floor((eliminatedAt ?? tick) * STEP),
    eliminations: player.score, cause,
  };
}
