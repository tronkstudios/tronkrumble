begin;
do $$
declare room_code text; tickets uuid;
begin
  insert into auth.users select ('00000000-0000-0000-0000-' || lpad(n::text,12,'0'))::uuid from generate_series(1,9) n;
  insert into public.rumble_steam_accounts(steam_id,user_id)
    select lpad(n::text,17,'0'), ('00000000-0000-0000-0000-' || lpad(n::text,12,'0'))::uuid from generate_series(1,9) n;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
  room_code := public.rumble_create_room('survival','bronko')->>'code';
  if room_code is null then raise exception 'host did not reserve a seat'; end if;
  begin
    perform public.rumble_start_room(room_code);
    raise division_by_zero;
  exception when raise_exception then
    if sqlerrm <> 'Se necesitan 8 luchadores' then raise; end if;
  end;
  for n in 2..8 loop
    perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-' || lpad(n::text,12,'0'), true);
    if (public.rumble_join_room(room_code,'pico')->>'you')::integer <> n - 1 then raise exception 'bad seat'; end if;
  end loop;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000009',true);
  begin
    perform public.rumble_join_room(room_code,'pico');
    raise division_by_zero;
  exception when raise_exception then
    if sqlerrm <> 'Sala completa' then raise; end if;
  end;
  if public.rumble_lobby(room_code) is not null then raise exception 'outsider lobby visibility'; end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
  begin
    perform public.rumble_start_room(room_code);
    raise division_by_zero;
  exception when raise_exception then
    if sqlerrm <> 'Solo el anfitrión puede iniciar' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
  if public.rumble_start_room(room_code)->>'phase' <> 'playing' then raise exception 'room did not start'; end if;
  if not public.rumble_realtime_access('rumble:'||room_code||':state',true) then raise exception 'host cannot publish'; end if;
  if not public.rumble_realtime_access('rumble:'||room_code||':input:4',false) then raise exception 'host cannot receive input'; end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
  if public.rumble_realtime_access('rumble:'||room_code||':state',true) then raise exception 'spoofed host'; end if;
  if public.rumble_realtime_access('rumble:'||room_code||':input:7',true) then raise exception 'spoofed seat'; end if;
  if not public.rumble_realtime_access('rumble:'||room_code||':input:1',true) then raise exception 'own input disabled'; end if;
  insert into public.rumble_steam_attempts(challenge,steam_id) values (repeat('a',64),'12345678901234567') returning id into tickets;
  if public.rumble_take_steam_attempt(tickets,repeat('b',64)) is not null then raise exception 'invalid verifier accepted'; end if;
  if public.rumble_take_steam_attempt(tickets,repeat('a',64)) <> '12345678901234567' then raise exception 'valid verifier failed'; end if;
  if public.rumble_take_steam_attempt(tickets,repeat('a',64)) is not null then raise exception 'ticket reuse'; end if;
end $$;
select 'Eight seats, host permissions and one-time Steam proof verified' as outcome;
rollback;
