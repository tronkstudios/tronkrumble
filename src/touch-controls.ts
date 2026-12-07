import { neutral, type MoveInput } from './match';

type EdgeAction = NonNullable<MoveInput['action']>;
type HoldAction = 'guard' | 'sprint';

export function mountTouchControls(container: HTMLElement, canPlay: () => boolean, queue: (action: EdgeAction) => void) {
  const pointer = matchMedia('(any-pointer: coarse)');
  const stick = container.querySelector<HTMLElement>('#touch-stick')!;
  const held = new Map<number, HoldAction>();
  let moving: number | undefined;
  let x = 0, z = 0;
  let visible = false;

  function move(clientX: number, clientY: number) {
    const rect = stick.getBoundingClientRect();
    const radius = rect.width * .36;
    const dx = (clientX - rect.x - rect.width / 2) / radius;
    const dz = (clientY - rect.y - rect.height / 2) / radius;
    const length = Math.hypot(dx, dz);
    const strength = Math.min(1, Math.max(0, (length - .13) / .87));
    x = length ? dx / length * strength : 0;
    z = length ? dz / length * strength : 0;
    stick.style.setProperty('--stick-x', x * 72 + '%');
    stick.style.setProperty('--stick-z', z * 72 + '%');
  }

  function releaseStick() {
    const id = moving;
    moving = undefined;
    if (id !== undefined && stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
    x = z = 0;
    stick.style.removeProperty('--stick-x');
    stick.style.removeProperty('--stick-z');
  }
  const reset = () => { releaseStick(); held.clear(); };
  const playable = (event: PointerEvent) => event.pointerType !== 'mouse' && canPlay();

  stick.addEventListener('pointerdown', event => {
    if (!playable(event) || moving !== undefined) return;
    event.preventDefault();
    stick.setPointerCapture(event.pointerId);
    moving = event.pointerId;
    move(event.clientX, event.clientY);
  });
  stick.addEventListener('pointermove', event => {
    if (moving === event.pointerId) move(event.clientX, event.clientY);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    stick.addEventListener(type, event => { if (moving === event.pointerId) releaseStick(); });
  }

  container.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach(button => {
    const action = button.dataset.touch as EdgeAction | HoldAction;
    button.addEventListener('pointerdown', event => {
      if (!playable(event)) return;
      event.preventDefault();
      if (action === 'guard' || action === 'sprint') {
        button.setPointerCapture(event.pointerId);
        held.set(event.pointerId, action);
      } else queue(action);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(type, event => held.delete(event.pointerId));
    }
  });

  function show() {
    container.hidden = !visible || !pointer.matches;
    if (container.hidden) reset();
  }
  pointer.addEventListener('change', show);
  return {
    get available() { return pointer.matches; },
    setVisible(value: boolean) { visible = value; show(); },
    reset,
    read(): MoveInput {
      if (container.hidden) return neutral;
      let guard = false, sprint = false;
      for (const action of held.values()) {
        if (action === 'guard') guard = true;
        else sprint = true;
      }
      return { x, z, guard, sprint };
    },
  };
}
