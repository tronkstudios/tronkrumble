alter table public.rumble_rooms drop constraint rumble_rooms_mode_check;
alter table public.rumble_rooms add constraint rumble_rooms_mode_check
  check (mode in ('survival', 'score', 'football', 'hill'));
