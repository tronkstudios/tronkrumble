type Controls = { move: string; attack: string; guard: string };

const DURATION_SECONDS = 3;

export function mountRoundCountdown(element: HTMLElement) {
  const count = element.querySelector<HTMLElement>('#round-count')!;
  const move = element.querySelector<HTMLElement>('[data-countdown-key="move"]')!;
  const attack = element.querySelector<HTMLElement>('[data-countdown-key="attack"]')!;
  const guard = element.querySelector<HTMLElement>('[data-countdown-key="guard"]')!;
  let remaining = 0;

  function show(seconds: number) {
    const text = String(seconds);
    if (count.textContent !== text) count.textContent = text;
  }

  function reset() {
    remaining = 0;
    element.hidden = true;
  }

  return {
    start() {
      remaining = DURATION_SECONDS;
      show(DURATION_SECONDS);
      element.hidden = false;
    },
    reset,
    get active() { return remaining > 0; },
    advance(seconds: number) {
      if (remaining <= 0 || !Number.isFinite(seconds) || seconds <= 0) return false;
      remaining -= seconds;
      const wholeSeconds = Math.ceil(remaining - 1e-9);
      if (wholeSeconds > 0) {
        show(wholeSeconds);
        return false;
      }
      reset();
      return true;
    },
    setControls(keys: Controls) {
      move.textContent = keys.move;
      attack.textContent = keys.attack;
      guard.textContent = keys.guard;
    },
  };
}
