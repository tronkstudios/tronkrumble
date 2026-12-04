export type Direction = 'up' | 'down' | 'left' | 'right';
const actionButtons = [[0, 'jump'], [2, 'jab'], [3, 'heavy'], [1, 'dodge'], [4, 'parry']] as const;

export function stick(x: number, z: number) {
  const length = Math.hypot(x, z);
  if (!Number.isFinite(length) || length <= .2) return { x: 0, z: 0 };
  const scale = Math.min(1, (length - .2) / .8) / length;
  return { x: x * scale, z: z * scale };
}

export function createController() {
  let previous: boolean[] = [];
  let slot: number | undefined;
  let held: Direction | undefined;
  let repeatAt = 0;
  return (now: number) => {
    let pads: (Gamepad | null)[];
    try { pads = navigator.getGamepads?.() ?? []; } catch { return; }
    const current = slot === undefined ? undefined : pads[slot];
    const pad = current?.connected && current.mapping === 'standard' ? current :
      Array.from(pads).find(item => item?.connected && item.mapping === 'standard');
    if (!pad || pad.index !== slot) {
      previous = [];
      held = undefined;
      slot = pad?.index;
    }
    if (!pad) return;
    const buttons = pad.buttons.map(button => button.pressed || button.value >= .55);
    const pressed = (i: number) => Boolean(buttons[i] && !previous[i]);
    const axes = stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const x = Number(buttons[15] ?? false) - Number(buttons[14] ?? false) || axes.x;
    const z = Number(buttons[13] ?? false) - Number(buttons[12] ?? false) || axes.z;
    const direction: Direction | undefined = Math.abs(x) > Math.abs(z) ? (Math.abs(x) > .5 ? (x > 0 ? 'right' : 'left') : undefined)
      : Math.abs(z) > .5 ? (z > 0 ? 'down' : 'up') : undefined;
    const navigate = direction && (direction !== held || now >= repeatAt) ? direction : undefined;
    if (navigate) repeatAt = now + (direction === held ? 135 : 340);
    held = direction;
    const state = {
      movement: { x, z, sprint: Boolean(buttons[5]), guard: Boolean(buttons[6]) },
      action: actionButtons.find(([button]) => pressed(button))?.[1],
      confirm: pressed(0), cancel: pressed(1), pause: pressed(9), reset: pressed(8), navigate, switchPage: Number(pressed(5)) - Number(pressed(4)),
      used: Math.hypot(x, z) > .15 || buttons.some(Boolean),
      sony: /dualshock|dualsense|playstation|054c|sony/i.test(pad.id),
    };
    previous = buttons;
    return state;
  };
}

export function navigateController(scope: HTMLElement, direction?: Direction, confirm = false) {
  const items = Array.from(scope.querySelectorAll<HTMLElement>('button:enabled, select:enabled, input:enabled:not([type="hidden"])'))
    .filter(item => item.getClientRects().length && !item.closest('[inert]') && getComputedStyle(item).visibility === 'visible');
  if (!items.length) return;
  const focused = document.activeElement as HTMLElement;
  const selected = items.includes(focused) ? focused : (items.find(item => item.matches('.fighter-card[aria-pressed="true"]')) ?? items[0]);
  if (selected !== focused) selected.focus();
  if (selected instanceof HTMLSelectElement && selected.length && (confirm || direction === 'left' || direction === 'right')) {
    const offset = direction === 'left' ? -1 : 1;
    selected.selectedIndex = (selected.selectedIndex + offset + selected.length) % selected.length;
    selected.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if (selected instanceof HTMLInputElement && selected.type === 'range' &&
    (direction === 'left' || direction === 'right')) {
    if (direction === 'left') selected.stepDown();
    else selected.stepUp();
    selected.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if (confirm) { selected.click(); return; }
  if (!direction || selected !== focused) return;
  const horizontal = direction === 'left' || direction === 'right';
  const sign = direction === 'left' || direction === 'up' ? -1 : 1;
  const bounds = (item: HTMLElement) => {
    const rect = item.getBoundingClientRect();
    const [start, end] = horizontal ? [rect.top, rect.bottom] : [rect.left, rect.right];
    const main = horizontal ? rect.left + rect.width / 2 : rect.top + rect.height / 2;
    return { main, start, end };
  };
  const origin = bounds(selected);
  let best: HTMLElement | undefined;
  let distance = Infinity;
  for (const item of items) {
    if (item === selected) continue;
    const target = bounds(item);
    const primary = (target.main - origin.main) * sign;
    if (primary <= 5) continue;
    const gap = Math.max(0, origin.start - target.end, target.start - origin.end);
    const offset = Math.abs(origin.start + origin.end - target.start - target.end) / 2;
    const cost = primary + gap * 3 + offset * .25;
    if (cost < distance) { best = item; distance = cost; }
  }
  best?.focus();
}
