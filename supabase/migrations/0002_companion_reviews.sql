-- Sample reviews shown on companion profiles until real reviews come from completed bookings.
alter table public.companions add column if not exists reviews jsonb not null default '[]';
