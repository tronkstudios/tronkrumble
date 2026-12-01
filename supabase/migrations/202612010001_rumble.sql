create table public.rumble_steam_accounts (
  steam_id text primary key check (steam_id ~ '^[0-9]{17}$'),
  user_id uuid unique not null references auth.users(id) on delete cascade
);
create table public.rumble_steam_attempts (
  id uuid primary key default gen_random_uuid(),
  challenge text not null check (challenge ~ '^[a-f0-9]{64}$'),
  steam_id text,
  expires_at timestamptz not null default (now() + interval '10 minutes')
);
create table public.rumble_rooms (
  code text primary key check (code ~ '^[A-F0-9]{7}$'),
  host uuid not null references public.rumble_steam_accounts(user_id) on delete cascade,
  mode text not null check (mode in ('survival', 'score')),
  phase text not null default 'waiting' check (phase in ('waiting', 'playing', 'closed')),
  created_at timestamptz not null default now()
);
create table public.rumble_seats (
  room text not null references public.rumble_rooms(code) on delete cascade,
  user_id uuid not null references public.rumble_steam_accounts(user_id) on delete cascade,
  seat integer not null check (seat between 0 and 7),
  fighter text not null check (fighter in ('bronko','pico','rusty','bur','rexx','krakx','wartis','burgor','lornton')),
  primary key(room, user_id),
  unique (room, seat)
);
alter table public.rumble_steam_accounts enable row level security;
alter table public.rumble_steam_attempts enable row level security;
alter table public.rumble_rooms enable row level security;
alter table public.rumble_seats enable row level security;

grant select on public.rumble_steam_accounts to authenticated;
grant select, insert, delete, update on public.rumble_steam_accounts, public.rumble_steam_attempts to service_role;
create policy "read your Steam connection" on public.rumble_steam_accounts
for select to authenticated using (auth.uid() = user_id);

create function public.rumble_take_steam_attempt(ticket uuid, proof text) returns text
language sql security definer set search_path = '' as $$
  delete from public.rumble_steam_attempts
  where id = ticket and challenge = proof and expires_at > now() and steam_id is not null
  returning steam_id;
$$;

create function public.rumble_lobby(room_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', r.code, 'mode', r.mode, 'phase', r.phase, 'you', me.seat,
    'players', coalesce((select jsonb_agg(jsonb_build_object('slot', s.seat, 'fighter', s.fighter) order by s.seat)
         from public.rumble_seats s where s.room = r.code), '[]'::jsonb))
  from public.rumble_rooms r join public.rumble_seats me on me.room = r.code
  where r.code = upper(room_code) and me.user_id = auth.uid();
$$;

create function public.rumble_create_room(game_mode text, fighter_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare room_code text;
begin
  if not exists (select 1 from public.rumble_steam_accounts where user_id = auth.uid()) then
    raise exception 'Vincula tu cuenta de Steam';
  end if;
  delete from public.rumble_rooms where created_at < now() - interval '1 day';
  loop
    room_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 7));
    insert into public.rumble_rooms(code, host, mode) values (room_code, auth.uid(), game_mode)
      on conflict (code) do nothing;
    if found then exit; end if;
  end loop;
  insert into public.rumble_seats(room, user_id, seat, fighter) values (room_code, auth.uid(), 0, fighter_id);
  return public.rumble_lobby(room_code);
end;
$$;

create function public.rumble_join_room(room_code text, fighter_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare lobby public.rumble_rooms; slot integer;
begin
  if not exists (select 1 from public.rumble_steam_accounts where user_id = auth.uid()) then
    raise exception 'Vincula tu cuenta de Steam';
  end if;
  select * into lobby from public.rumble_rooms where code = upper(room_code) for update;
  if lobby.code is null or lobby.phase = 'closed' or lobby.created_at < now() - interval '1 day' then
    raise exception 'Sala no disponible';
  end if;
  if exists (select 1 from public.rumble_seats where room = lobby.code and user_id = auth.uid()) then
    return public.rumble_lobby(lobby.code);
  end if;
  if lobby.phase <> 'waiting' then raise exception 'La partida ya empezó'; end if;
  select n into slot from generate_series(1,7) n
    where not exists (select 1 from public.rumble_seats where room = lobby.code and seat = n)
    order by n limit 1;
  if slot is null then raise exception 'Sala completa'; end if;
  insert into public.rumble_seats(room, user_id, seat, fighter) values (lobby.code, auth.uid(), slot, fighter_id);
  return public.rumble_lobby(lobby.code);
end;
$$;

create function public.rumble_start_room(room_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare lobby public.rumble_rooms;
begin
  select * into lobby from public.rumble_rooms where code = upper(room_code) for update;
  if lobby.code is null or lobby.host is distinct from auth.uid() or lobby.phase <> 'waiting' then
    raise exception 'Solo el anfitrión puede iniciar';
  end if;
  if (select count(*) from public.rumble_seats where room = lobby.code) <> 8 then
    raise exception 'Se necesitan 8 luchadores';
  end if;
  update public.rumble_rooms set phase = 'playing' where code = lobby.code;
  return public.rumble_lobby(lobby.code);
end;
$$;

create function public.rumble_leave_room(room_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare lobby public.rumble_rooms;
begin
  select * into lobby from public.rumble_rooms where code = upper(room_code) for update;
  if lobby.host = auth.uid() then
    update public.rumble_rooms set phase = 'closed' where code = lobby.code;
  elsif lobby.phase = 'waiting' then
    delete from public.rumble_seats where room = lobby.code and user_id = auth.uid();
  end if;
end;
$$;

create function public.rumble_realtime_access(channel text, writing boolean) returns boolean
language sql security definer stable set search_path = '' as $$
  select coalesce((select case
      when channel = 'rumble:' || m.room || ':state' then not writing or m.seat = 0
      when channel = 'rumble:' || m.room || ':input:' || m.seat::text then true
      when channel ~ ('^rumble:' || m.room || ':input:[1-7]$') then not writing and m.seat = 0
      else false end
    from public.rumble_seats m join public.rumble_rooms r on r.code = m.room
    where m.user_id = auth.uid() and m.room = split_part(channel, ':', 2)
      and r.phase = 'playing'), false)
$$;

create policy "rumble members read authorized streams" on realtime.messages
for select to authenticated using (extension = 'broadcast' and public.rumble_realtime_access(realtime.topic(), false));
create policy "rumble members write their stream" on realtime.messages
for insert to authenticated with check (extension = 'broadcast' and public.rumble_realtime_access(realtime.topic(), true));

revoke execute on function public.rumble_take_steam_attempt(uuid, text) from public, anon, authenticated;
grant execute on function public.rumble_take_steam_attempt(uuid, text) to service_role;
revoke execute on function public.rumble_lobby(text), public.rumble_create_room(text,text), public.rumble_join_room(text,text),
  public.rumble_start_room(text), public.rumble_leave_room(text), public.rumble_realtime_access(text,boolean) from public, anon;
grant execute on function public.rumble_lobby(text), public.rumble_create_room(text,text), public.rumble_join_room(text,text),
  public.rumble_start_room(text), public.rumble_leave_room(text), public.rumble_realtime_access(text,boolean) to authenticated;
