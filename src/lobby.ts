import { arenas, type ArenaId } from './arenas';
import { beginSteam, onlineConfigured, returningFromSteam, room, steamSession, type Lobby } from './online';
import { modes, PARTY_SIZE, type FighterId, type ModeId } from './rules';

export function setupLobby(selection: () => { fighter: FighterId; mode: ModeId; arena: ArenaId }, begin: (lobby: Lobby) => Promise<void>) {
  function byId<E extends HTMLElement>(id: string) { return document.getElementById(id) as E; }
  const modal = byId<HTMLDialogElement>('online-lobby');
  const message = byId('lobby-message');
  const signin = byId<HTMLButtonElement>('steam-login');
  const options = byId('room-actions');
  const fields = byId('room-wait');
  const listing = byId('room-seats');
  const ready = byId<HTMLButtonElement>('room-start');
  let current: Lobby | undefined;
  let polling: ReturnType<typeof setTimeout>;
  let generation = 0;
  let busy = false;

  function status(text: string) { message.textContent = text; }
  async function display(lobby: Lobby) {
    clearTimeout(polling);
    current = lobby;
    if (lobby.phase === 'closed') throw Error('El anfitrión cerró la sala.');
    if (lobby.phase === 'playing') {
      status('Conectando a la partida…');
      await begin(lobby);
      current = undefined;
      modal.close();
      return;
    }
    options.hidden = true;
    fields.hidden = false;
    byId('room-label').textContent = lobby.code;
    byId('room-count').textContent = lobby.players.length + ' / ' + PARTY_SIZE;
    byId('room-mode').textContent = modes[lobby.mode].name;
    byId('room-arena').textContent = arenas[lobby.arena].name;
    listing.replaceChildren(...Array.from({ length: PARTY_SIZE }, (_, slot) => {
      const item = document.createElement('li');
      const p = lobby.players.find(s => s.slot === slot);
      item.textContent = p ? p.fighter.toUpperCase() + (slot === lobby.you ? ' · Tú' : '') : 'Plaza libre';
      return item;
    }));
    ready.hidden = lobby.you !== 0;
    ready.disabled = lobby.players.length !== PARTY_SIZE;
    status(lobby.players.length === PARTY_SIZE ? 'Sala completa.' : 'Comparte el código con los demás jugadores.');
    poll(lobby, 1400);
  }
  function poll(lobby: Lobby, delay: number) {
    const token = generation;
    polling = setTimeout(() => {
      if (token !== generation || busy) return;
      void operation(async () => {
        let updated: Lobby;
        try { updated = (await room('lobby', { room_code: lobby.code }))!; }
        catch {
          status('Se perdió el contacto con la sala. Reconectando…');
          poll(lobby, Math.min(delay * 2, 8000));
          return;
        }
        await display(updated);
      });
    }, delay);
  }
  async function operation(operation: () => Promise<void>) {
    if (busy) return;
    busy = true;
    try { await operation(); } catch (error) { status(error instanceof Error ? error.message : 'Error de conexión.'); }
    finally { busy = false; }
  }

  signin.onclick = () => { void operation(async () => { status('Abriendo Steam…'); await beginSteam(); }); };
  byId('room-create').onclick = () => { void operation(async () => {
    clearTimeout(polling);
    const { fighter, mode, arena } = selection();
    await display((await room('create_room', { game_mode: mode, fighter_id: fighter, arena_id: arena }))!);
  }); };
  byId<HTMLFormElement>('room-join').onsubmit = event => {
    event.preventDefault();
    void operation(async () => {
      clearTimeout(polling);
      const code = byId<HTMLInputElement>('room-code').value.trim().toUpperCase();
      await display((await room('join_room', { room_code: code, fighter_id: selection().fighter }))!);
    });
  };
  ready.onclick = () => { void operation(async () => {
    clearTimeout(polling);
    try { await display((await room('start_room', { room_code: current!.code }))!); }
    catch (error) { if (current) await display(current); throw error; }
  }); };
  modal.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  byId('room-close').onclick = () => { if (!busy) modal.close(); };
  modal.addEventListener('close', () => {
    generation++;
    clearTimeout(polling);
    if (current) void room('leave_room', { room_code: current.code }).catch(() => undefined);
    current = undefined;
  });

  function open() {
    if (modal.open) return;
    modal.showModal();
    signin.hidden = options.hidden = fields.hidden = true;
    if (!onlineConfigured) {
      status('El juego online estará disponible cuando se conecte el proyecto de Supabase.');
      return;
    }
    status('Comprobando la sesión de Steam…');
    void operation(async () => {
      try {
        const loggedIn = await steamSession();
        signin.hidden = loggedIn;
        options.hidden = !loggedIn;
        status(loggedIn ? 'Sesión de Steam activa.' : 'Accede con Steam para crear una sala o unirte.');
      } catch (error) {
        signin.hidden = false;
        throw error;
      }
    });
  }
  return { open, returned: returningFromSteam() };
}
