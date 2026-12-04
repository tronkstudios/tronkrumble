import { drillSound } from './audio';
import type { Match } from './match';
import { defenseWindow } from './rules';
import type { DefenseDrill } from './training';

export const drillNames: Record<DefenseDrill, string> = { block: 'Bloqueo', parry: 'Parry', dodge: 'Esquiva' };

const resultMessage = {
  success: 'A tiempo. Prepárate para el siguiente golpe.',
  early: 'Demasiado pronto. Espera la señal verde.',
  late: 'Llegaste tarde. Pulsa cuando aparezca la señal verde.',
  miss: 'Prueba la defensa indicada en el siguiente golpe.',
};

const text = (element: HTMLElement, value: string) => {
  if (element.textContent !== value) element.textContent = value;
};

export function mountTrainingHud(panel: HTMLElement) {
  const title = panel.querySelector<HTMLElement>('#training-title')!;
  const count = panel.querySelector<HTMLElement>('#training-count')!;
  const key = panel.querySelector<HTMLElement>('#training-key')!;
  const cue = panel.querySelector<HTMLElement>('#training-cue')!;
  const message = panel.querySelector<HTMLElement>('#training-message')!;
  const windowMarker = panel.querySelector<HTMLElement>('.training-timing b')!;
  let previousState = '', previousAttempt = -1;
  let previousPhase = '';
  return {
    reset() {
      previousState = previousPhase = '';
      previousAttempt = -1;
      panel.hidden = true;
    },
    update(round: Match, binding: string) {
      const exercise = round.training;
      if (!exercise) return;
      panel.hidden = false;
      const { drill, phase, until, started, impact, attack, outcome, attempts, successes } = exercise;
      const blocking = drill === 'block';
      const strike = attack === 'heavy' ? 'Golpe fuerte' : 'Golpe rápido';
      const before = (impact ?? until) - round.tick;
      const total = Math.max(1, (impact ?? until) - started);
      const windowTicks = blocking ? total : defenseWindow[drill] + 1;
      const state = phase !== 'telegraph' ? phase
        : before <= 1 ? 'impact' : before <= windowTicks ? 'window' : 'warning';
      const progress = phase === 'telegraph' ? 100 * Math.min(1, Math.max(0, 1 - before / total)) : phase === 'result' ? 100 : 0;
      panel.style.setProperty('--timing', progress + '%');
      windowMarker.hidden = phase !== 'telegraph' || blocking;
      if (!windowMarker.hidden) panel.style.setProperty('--window', (100 * Math.max(0, 1 - windowTicks / total)) + '%');
      if (panel.dataset.cue !== state) panel.dataset.cue = state;
      if (panel.dataset.result !== (outcome ?? '')) panel.dataset.result = outcome ?? '';

      text(title, 'Entrenamiento de ' + drillNames[drill].toLowerCase());
      text(count, successes + ' / ' + attempts + ' aciertos');
      text(key, binding);
      text(cue, state === 'window' ? blocking ? 'Mantén' : '¡Ahora!'
        : state === 'warning' ? strike : state === 'impact' ? 'Impacto'
        : outcome ? outcome === 'success' ? '¡Acierto!' : 'Reintenta' : 'Prepárate');
      text(message, outcome ? (blocking && outcome !== 'success'
        ? 'Mantén el bloqueo hasta que pase el golpe.' : resultMessage[outcome])
        : blocking ? 'Mantén el bloqueo cuando el rival prepare el ataque.'
          : 'Pulsa al ver la señal verde.');

      if (phase === 'telegraph' && previousPhase !== phase) drillSound('ready');
      if (!blocking && state === 'window' && previousState !== state) drillSound('window');
      if (phase === 'result' && attempts !== previousAttempt) drillSound(outcome === 'success' ? 'success' : 'miss');
      previousPhase = phase;
      previousState = state;
      previousAttempt = attempts;
    },
    get cue() { return previousState; },
  };
}
