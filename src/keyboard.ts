export const standardKeys = {
  up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', sprint: 'ShiftLeft',
  jump: 'Space', jab: 'KeyJ', heavy: 'KeyK', dodge: 'KeyL', guard: 'KeyQ', parry: 'KeyE', reset: 'KeyR',
};
export type Binding = keyof typeof standardKeys;
export type KeyMap = Record<Binding, string>;
export const bindingNames: Record<Binding, string> = {
  up: 'Avanzar', left: 'Izquierda', down: 'Retroceder', right: 'Derecha', sprint: 'Correr',
  jump: 'Saltar', jab: 'Golpe básico', heavy: 'Golpe fuerte', dodge: 'Esquivar',
  guard: 'Bloquear', parry: 'Parry', reset: 'Reiniciar práctica',
};
export const bindingsList = Object.keys(standardKeys) as Binding[];
export const validCode = (code: unknown): code is string => typeof code === 'string' &&
  /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right))$/.test(code);
export function readKeys(raw: unknown): KeyMap {
  if (!raw || typeof raw !== 'object') return { ...standardKeys };
  const keys = raw as KeyMap;
  const codes = bindingsList.map(key => keys[key]);
  return codes.every(validCode) && new Set(codes).size === codes.length
    ? Object.fromEntries(bindingsList.map(key => [key, keys[key]])) as KeyMap : { ...standardKeys };
}
export function keyLabel(code: string) {
  const special: Record<string, string> = { Space: 'Espacio', ShiftLeft: 'Mayús izq.', ShiftRight: 'Mayús der.',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  return special[code] ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ');
}
