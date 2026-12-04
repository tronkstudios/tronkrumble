alter table public.rumble_rooms add column arena text not null default 'turbine'
  check (arena in ('turbine', 'dock', 'caldera', 'market', 'observatory'));

create or replace function public.rumble_lobby(room_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', r.code, 'mode', r.mode, 'arena', r.arena, 'phase', r.phase, 'you', me.seat,
    'players', coalesce((select jsonb_agg(jsonb_build_object('slot', s.seat, 'fighter', s.fighter) order by s.seat)
         from public.rumble_seats s where s.room = r.code), '[]'::jsonb))
  from public.rumble_rooms r join public.rumble_seats me on me.room = r.code
  where r.code = upper(room_code) and me.user_id = auth.uid();
$$;

create function public.rumble_create_room(game_mode text, fighter_id text, arena_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare code_of_room text;
begin
  if arena_id is null or arena_id not in ('turbine', 'dock', 'caldera', 'market', 'observatory') then
    raise exception 'Arena no disponible';
  end if;
  code_of_room := public.rumble_create_room(game_mode, fighter_id)->>'code';
  update public.rumble_rooms set arena = arena_id where code = code_of_room;
  return public.rumble_lobby(code_of_room);
end;
$$;

revoke execute on function public.rumble_create_room(text,text,text) from public, anon;
grant execute on function public.rumble_create_room(text,text,text) to authenticated;
