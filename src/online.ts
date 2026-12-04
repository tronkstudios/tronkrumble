import { arenas, type ArenaId } from './arenas';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { modes, PARTY_SIZE, roster, type FighterId, type ModeId } from './rules';
import { neutral, type MoveInput } from './match';
import { readFrame, readInput, type Frame } from './wire';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const onlineConfigured = Boolean(url && key);
export type Lobby = {
  code: string; mode: ModeId; arena: ArenaId; phase: 'waiting' | 'playing' | 'closed';
  you: number; players: { slot: number; fighter: FighterId }[];
};
let client: Promise<SupabaseClient> | undefined;
function database() {
  if (!url || !key) throw Error('Supabase está pendiente de conectar.');
  return client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(url, key));
}

async function invoke(body: Record<string, unknown>) {
  const db = await database();
  const { data, error } = await db.functions.invoke('steam-auth', { body });
  if (error || data?.error) throw Error('No se pudo completar el acceso con Steam.');
  return data;
}
function hex(bytes: Uint8Array) { return [...bytes].map(value => value.toString(16).padStart(2, '0')).join(''); }
const verifierKey = 'rumble.steam.verifier';
export async function beginSteam() {
  const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(verifierKey, verifier);
  const { login } = await invoke({ method: 'begin', challenge });
  const remote = new URL(login);
  if (remote.origin !== 'https://steamcommunity.com' || remote.pathname !== '/openid/login') throw Error('Destino de Steam no válido.');
  location.assign(remote);
}
export function returningFromSteam() {
  const query = new URLSearchParams(location.search);
  return query.has('steam_ticket') || query.has('steam_error');
}
export async function steamSession() {
  const current = new URL(location.href);
  const ticket = current.searchParams.get('steam_ticket');
  const errorParam = current.searchParams.has('steam_error');
  if (ticket || errorParam) {
    current.searchParams.delete('steam_ticket');
    current.searchParams.delete('steam_error');
    history.replaceState(null, '', current);
    const verifier = sessionStorage.getItem(verifierKey);
    sessionStorage.removeItem(verifierKey);
    if (!ticket || !verifier || errorParam) throw Error('Steam no confirmó la sesión. Puedes intentarlo de nuevo.');
    const { access_token, refresh_token } = await invoke({ method: 'redeem', ticket, verifier });
    const db = await database();
    const { error } = await db.auth.setSession({ access_token, refresh_token });
    if (error) throw Error('No se pudo iniciar la sesión de Steam.');
  }
  const db = await database();
  const { data } = await db.auth.getSession();
  return Boolean(data.session);
}
export async function room(action: 'create_room' | 'join_room' | 'lobby' | 'start_room' | 'leave_room',
  args: Record<string, string>) {
  const db = await database();
  const { data, error } = await db.rpc('rumble_' + action, args);
  if (error) throw Error(error.message);
  if (action === 'leave_room') return;
  const state = data as Lobby | null;
  if (!state || !/^[A-F0-9]{7}$/.test(state.code) || !Object.hasOwn(modes, state.mode) || !Object.hasOwn(arenas, state.arena)
    || !['waiting', 'playing', 'closed'].includes(state.phase)
    || !Array.isArray(state.players) || state.players.length > PARTY_SIZE
    || state.players.some(p => !roster.includes(p.fighter) || !Number.isInteger(p.slot) || p.slot < 0 || p.slot >= PARTY_SIZE)
    || new Set(state.players.map(p => p.slot)).size !== state.players.length
    || !state.players.some(p => p.slot === state.you)) throw Error('Sala no disponible.');
  return state;
}

function subscribe(channel: RealtimeChannel) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('La sala no respondió.')), 12000);
    channel.subscribe(status => {
      if (status === 'SUBSCRIBED') { clearTimeout(timeout); resolve(); }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        clearTimeout(timeout);
        reject(Error('No se pudo conectar con la sala.'));
      }
    });
  });
}
export async function connectRound(lobby: Lobby) {
  const db = await database();
  const host = lobby.you === 0;
  const base = 'rumble:' + lobby.code + ':';
  const state = db.channel(base + 'state', { config: { private: true, broadcast: { ack: false } } });
  const channels = [state];
  const rosterInputs: ({ value: MoveInput; seq: number; seen: number } | undefined)[] = [];
  let latest: Frame | undefined;
  let receivedTick = -1;
  let lastFrameTime = performance.now();
  let pendingEffects: Frame['effects'] = [];
  let inputStream: RealtimeChannel | undefined;
  if (host) {
    for (let slot = 1; slot < PARTY_SIZE; slot++) {
      const pipe = db.channel(base + 'input:' + slot, { config: { private: true, broadcast: { ack: false } } });
      pipe.on('broadcast', { event: 'input' }, ({ payload }) => {
        const input = readInput(payload);
        const previous = rosterInputs[slot];
        if (!input || input.seq <= (previous?.seq ?? -1)) return;
        rosterInputs[slot] = {
          value: { ...input, action: input.action ?? previous?.value.action },
          seq: input.seq, seen: performance.now(),
        };
      });
      channels.push(pipe);
    }
  } else {
    inputStream = db.channel(base + 'input:' + lobby.you, { config: { private: true, broadcast: { ack: false } } });
    channels.push(inputStream);
    state.on('broadcast', { event: 'frame' }, ({ payload }) => {
      const frame = readFrame(payload);
      if (!frame || frame.tick < receivedTick) return;
      lastFrameTime = performance.now();
      if (frame.tick === receivedTick && !frame.ended) return;
      receivedTick = frame.tick;
      latest = frame;
      pendingEffects = [...pendingEffects, ...frame.effects].slice(-100);
    });
  }
  const close = () => { for (const stream of channels) void db.removeChannel(stream); };
  try { await Promise.all(channels.map(subscribe)); } catch (error) { close(); throw error; }
  let sequence = Date.now() * 100;
  let lastSend = -Infinity;
  let lastInput: MoveInput | undefined;
  let action: MoveInput['action'];
  return {
    host, slot: lobby.you, close,
    get lastFrameTime() { return lastFrameTime; },
    allReady() { return Array.from({ length: PARTY_SIZE - 1 }, (_, slot) => rosterInputs[slot + 1]).every(entry => entry && performance.now() - entry.seen < 6500); },
    publish(frame: Frame) { void state.send({ type: 'broadcast', event: 'frame', payload: frame }); },
    send(input: MoveInput) {
      action ??= input.action;
      const now = performance.now();
      if (now - lastSend < 38 || !inputStream) return;
      const changed = !lastInput || input.x !== lastInput.x || input.z !== lastInput.z || input.guard !== lastInput.guard || input.sprint !== lastInput.sprint;
      if (!changed && !action && now - lastSend < 260) return;
      lastSend = now;
      lastInput = input;
      void inputStream.send({ type: 'broadcast', event: 'input', payload: { ...input, seq: sequence++, action } });
      action = undefined;
    },
    inputs(local: MoveInput) {
      return Array.from({ length: PARTY_SIZE }, (_, slot) => {
        if (slot === 0) return local;
        const entry = rosterInputs[slot];
        if (!entry || performance.now() - entry.seen > 750) return neutral;
        const value = entry.value;
        entry.value = { ...value, action: undefined };
        return value;
      });
    },
    take() {
      if (!latest) return;
      const frame = { ...latest, effects: pendingEffects };
      latest = undefined;
      pendingEffects = [];
      return frame;
    },
  };
}

export type NetworkRound = Awaited<ReturnType<typeof connectRound>>;
