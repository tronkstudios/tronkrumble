import RAPIER from '@dimforge/rapier3d-compat';
import { difficulties, readDifficulty, type Difficulty } from '../src/ai';
import { arenas, type ArenaId } from '../src/arenas';
import { Match } from '../src/match';
import {
  GOAL_TARGET, HILL_TARGET, PARTY_SIZE, ROUND_LIMIT, SCORE_GOAL, STEP, modes, roster, teamNames, teamOf,
  type FighterId, type ModeId,
} from '../src/rules';

const modeIds = Object.keys(modes) as ModeId[];
const arenaIds = Object.keys(arenas) as ArenaId[];
const rotations = [0, PARTY_SIZE / 2];
const survivalCap = 2 * ROUND_LIMIT;
const targets = { score: SCORE_GOAL, football: GOAL_TARGET, hill: HILL_TARGET };
const seconds = (ticks: number) => Number((ticks * STEP).toFixed(2));

function play(mode: ModeId, arena: ArenaId, ids: FighterId[], difficulty: Difficulty) {
  const match = new Match(ids, mode, arena, false, undefined, difficulty);
  try {
    let knockouts = 0, ringOuts = 0;
    const cap = mode === 'survival' ? survivalCap : ROUND_LIMIT;
    while (match.result === undefined && match.tick < cap) {
      // Passing zero human inputs runs the regular AI for all eight seats.
      match.step([]);
      for (const { kind } of match.events) {
        if (kind === 'ko') knockouts++;
        if (kind === 'fall') ringOuts++;
      }
      match.events.length = 0;
    }
    const scores = match.fighters.map(fighter => fighter.score);
    const points = match.objective ? [...match.objective.points] : null;
    const leader = match.result == null ? null : match.objective
      ? teamNames[teamOf(match.result, ids.length)] : ids[match.result];
    let end = 'pendiente';
    if (match.result !== undefined) {
      end = mode === 'survival' ? 'supervivencia' : Math.max(...(points ?? scores)) >= targets[mode] ? 'objetivo' : 'tiempo';
    }
    return {
      ids, ticks: match.tick, duration: seconds(match.tick), end, leader, scores, points, knockouts, ringOuts,
    };
  } finally {
    match.world.free();
  }
}

function describe(mode: ModeId, result: ReturnType<typeof play>) {
  const winner = result.end === 'pendiente' ? 'Pendiente' : result.leader ?? 'Empate';
  const suffix = result.end === 'tiempo' ? ' · fin del tiempo' : '';
  if (mode === 'survival') {
    const falls = result.ringOuts + (result.ringOuts === 1 ? ' expulsión' : ' expulsiones');
    return winner + ' · ' + result.knockouts + ' KO, ' + falls;
  }
  if (mode === 'score') return winner + ' · ' + Math.max(...result.scores) + ' puntos' + suffix;
  const pointText = mode === 'hill' ? result.points!.map(seconds).join('–') + ' s de control'
    : result.points!.join('–') + ' goles';
  return winner + ' · ' + pointText + suffix;
}

async function main() {
  const args = process.argv.slice(2);
  const level = args.find(arg => arg.startsWith('--difficulty='))?.slice('--difficulty='.length);
  if (args.some(arg => arg !== '--json' && arg !== '--difficulty=' + level) || level !== undefined && !Object.hasOwn(difficulties, level)) {
    throw Error('Uso: tsx scripts/balance.ts [--json] [--difficulty=rookie|normal|expert]');
  }
  const difficulty = readDifficulty(level);
  await RAPIER.init();
  const scenarios = modeIds.flatMap((mode, modeIndex) => {
    const base = Array.from({ length: PARTY_SIZE }, (_, slot) => roster[(modeIndex + slot) % roster.length]);
    return arenaIds.map(arena => ({
      mode, arena, rounds: rotations.map(shift =>
        play(mode, arena, base.map((_, slot) => base[(slot + shift) % base.length]), difficulty)),
    }));
  });
  const rounds = scenarios.flatMap(scenario => scenario.rounds);
  const pending = rounds.filter(result => result.end === 'pendiente').length;

  if (args.includes('--json')) {
    console.log(JSON.stringify({ difficulty, seats: PARTY_SIZE, step: STEP, rotations, survivalCapSeconds: seconds(survivalCap),
      completed: rounds.length - pending, pending, scenarios }, null, 2));
  } else {
    console.log(difficulties[difficulty].name + ' · ' + rounds.length + ' partidas de ' + PARTY_SIZE + ' bots. Cada modo usa la misma alineación en todas las arenas.');
    console.log('La segunda ronda desplaza ' + rotations[1] + ' plazas. Se muestran segundos simulados y se observa Supervivencia hasta ' +
      seconds(survivalCap) + ' s. Los marcadores por equipos se leen Azul–Ámbar.');
    for (const mode of modeIds) {
      console.log('\n' + modes[mode].name);
      console.table(scenarios.filter(scenario => scenario.mode === mode).map(({ arena, rounds }) => ({
        Arena: arenas[arena].name,
        'Ronda 1 (s)': rounds[0].duration,
        'Resultado 1': describe(mode, rounds[0]),
        'Ronda 2 (s)': rounds[1].duration,
        'Resultado 2': describe(mode, rounds[1]),
      })));
    }
    console.log(rounds.length - pending + ' partidas completadas y ' + pending + ' pendientes.');
  }
  if (pending) process.exitCode = 1;
}

void main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
