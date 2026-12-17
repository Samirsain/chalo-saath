-- Chalo Saath schema v1, from the PRD's data model. Row Level Security is on for every table.
-- Ids are short text keys (c-…, u-…, b-…) so the sample data and URLs stay readable.
begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- people
create table public.admins (user_id uuid primary key references auth.users on delete cascade);

create table public.customers (
  id text primary key default 'u-' || substr(gen_random_uuid()::text, 1, 8),
  user_id uuid unique references auth.users on delete set null,
  name text not null,
  verified boolean not null default false,
  rating numeric(2,1),
  outings int not null default 0,
  emergency_name text,
  emergency_phone text,
  photo_url text,
  created_at timestamptz not null default now()
);

create table public.companions (
  id text primary key default 'c-' || substr(gen_random_uuid()::text, 1, 8),
  user_id uuid unique references auth.users on delete set null,
  name text not null,
  gender text,
  age_range text,
  city text not null,
  languages text[] not null default '{}',
  activities jsonb not null default '{}',   -- activity key -> hourly rate in rupees
  bio text not null default '',
  bio_pending boolean not null default false,
  rating numeric(2,1),
  outings int not null default 0,
  response_mins int,
  cancel_rate int not null default 0,
  police boolean not null default false,
  tint text,
  availability jsonb not null default '[]', -- Monday..Sunday: [from, to] hours or null
  online boolean not null default true,
  min_outings int not null default 0,
  venue_ids text[],
  live boolean not null default true,       -- approved and visible in Explore
  created_at timestamptz not null default now()
);

create table public.venues (
  id text primary key,
  city text not null,
  name text not null,
  kind text not null,
  area text,
  open_hour int not null check (open_hour between 0 and 23),
  close_hour int not null check (close_hour between 1 and 24),
  partner boolean not null default false,
  approved boolean not null default true
);

-- ---------------------------------------------------------------- bookings and chat
create table public.bookings (
  id text primary key default 'b-' || substr(gen_random_uuid()::text, 1, 8),
  customer_id text not null references public.customers on delete cascade,
  companion_id text not null references public.companions on delete cascade,
  activity text not null,
  venue_id text not null references public.venues,
  start_at timestamptz not null,
  hours int not null check (hours between 1 and 8),
  rate int not null check (rate > 0),
  status text not null default 'requested' check (status in ('requested','accepted','declined','cancelled_customer','cancelled_companion','checked_in','completed','reported','refunded','paid_out')),
  start_code text not null default lpad((floor(random() * 9000) + 1000)::int::text, 4, '0'),
  refund int check (refund between 0 and 100),
  rated_by_customer int check (rated_by_customer between 1 and 5),
  rated_by_companion int check (rated_by_companion between 1 and 5),
  risk text[],
  hold_reason text,
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null references public.bookings on delete cascade,
  sender text not null check (sender in ('customer','companion','system')),
  body text not null check (char_length(body) <= 500),
  flagged text,                              -- set by the message filter; blocked text never reaches the other side
  created_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  companion_id text not null references public.companions on delete cascade,
  customer_id text not null references public.customers on delete cascade,
  body text not null check (char_length(body) <= 200),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- safety
create table public.reports (
  id text primary key default 'r-' || substr(gen_random_uuid()::text, 1, 8),
  booking_id text not null,
  by_id text not null,
  against_id text not null,
  category text not null,
  detail text not null default '',
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  action text,
  created_at timestamptz not null default now()
);

create table public.sos_events (
  id text primary key default 's-' || substr(gen_random_uuid()::text, 1, 8),
  booking_id text not null,
  by_id text not null,
  timeline text[] not null default '{}',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.blocks (
  booking_id text primary key references public.bookings on delete cascade,
  created_at timestamptz not null default now()
);

create table public.waitlist (
  city text not null,
  customer_id text not null references public.customers on delete cascade,
  created_at timestamptz not null default now(),
  primary key (city, customer_id)
);

-- ---------------------------------------------------------------- photos and admin
create table public.media (
  id uuid primary key default gen_random_uuid(),
  owner_kind text not null check (owner_kind in ('customer','companion')),
  owner_id text not null,
  url text not null,
  status text not null default 'in_review' check (status in ('in_review','approved','rejected')),
  created_at timestamptz not null default now()
);

create table public.admin_decisions (
  item_id text primary key,
  outcome text not null,
  decided_by uuid references auth.users,
  decided_at timestamptz not null default now()
);

create index on public.bookings (customer_id);
create index on public.bookings (companion_id);
create index on public.messages (booking_id, created_at);
create index on public.media (owner_kind, owner_id);

-- ---------------------------------------------------------------- who am I (security definer, so policies do not recurse through RLS)
create function public.is_admin() returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from admins where user_id = auth.uid()) $$;
create function public.my_customer_id() returns text language sql stable security definer set search_path = public
  as $$ select id from customers where user_id = auth.uid() $$;
create function public.my_companion_id() returns text language sql stable security definer set search_path = public
  as $$ select id from companions where user_id = auth.uid() $$;
create function public.in_booking(b text) returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from bookings where id = b and (customer_id = my_customer_id() or companion_id = my_companion_id())) $$;

-- ---------------------------------------------------------------- Row Level Security
alter table public.admins enable row level security;
alter table public.customers enable row level security;
alter table public.companions enable row level security;
alter table public.venues enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;
alter table public.questions enable row level security;
alter table public.reports enable row level security;
alter table public.sos_events enable row level security;
alter table public.blocks enable row level security;
alter table public.waitlist enable row level security;
alter table public.media enable row level security;
alter table public.admin_decisions enable row level security;

create policy "admins see the admin list" on public.admins for select using (is_admin());

create policy "approved venues are public" on public.venues for select using (approved or is_admin());
create policy "admins manage venues" on public.venues for all using (is_admin()) with check (is_admin());

create policy "live companions are public" on public.companions for select using (live or user_id = auth.uid() or is_admin());
create policy "companions edit their own profile" on public.companions for update using (user_id = auth.uid() or is_admin()) with check (user_id = auth.uid() or is_admin());

-- A companion sees the customers who booked them (verification, rating, outings), nothing else.
create policy "customers see themselves; companions see who booked them" on public.customers for select
  using (user_id = auth.uid() or is_admin() or id in (select customer_id from bookings where companion_id = my_companion_id()));
create policy "customers create their own row" on public.customers for insert with check (user_id = auth.uid());
create policy "customers edit their own row" on public.customers for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "the two people in a booking see it" on public.bookings for select
  using (customer_id = my_customer_id() or companion_id = my_companion_id() or is_admin());
create policy "customers request bookings" on public.bookings for insert
  with check (customer_id = my_customer_id() and status = 'requested');
-- ponytail: status changes are trusted to the app for now; move them into a security-definer function before launch.
create policy "the two people in a booking update it" on public.bookings for update
  using (customer_id = my_customer_id() or companion_id = my_companion_id() or is_admin());

create policy "the two people in a booking read its chat" on public.messages for select using (in_booking(booking_id) or is_admin());
-- System notices come from the server (service role); a person can only speak as themselves.
create policy "people send chat as themselves" on public.messages for insert with check (
  (sender = 'customer' and exists (select 1 from bookings where id = booking_id and customer_id = my_customer_id()))
  or (sender = 'companion' and exists (select 1 from bookings where id = booking_id and companion_id = my_companion_id())));

create policy "questions: the asker, the companion and admins" on public.questions for select
  using (customer_id = my_customer_id() or companion_id = my_companion_id() or is_admin());
create policy "customers ask as themselves" on public.questions for insert with check (customer_id = my_customer_id());

create policy "reports: the reporter and admins" on public.reports for select using (by_id in (my_customer_id(), my_companion_id()) or is_admin());
create policy "people in a booking report it" on public.reports for insert with check (by_id in (my_customer_id(), my_companion_id()) and in_booking(booking_id));
create policy "admins act on reports" on public.reports for update using (is_admin()) with check (is_admin());

create policy "sos: the people in the booking and admins" on public.sos_events for select using (in_booking(booking_id) or is_admin());
create policy "people in a booking press sos" on public.sos_events for insert with check (by_id in (my_customer_id(), my_companion_id()) and in_booking(booking_id));
create policy "sos is resolved by the presser or admins" on public.sos_events for update using (by_id in (my_customer_id(), my_companion_id()) or is_admin());

create policy "customers manage their blocks" on public.blocks for all
  using (exists (select 1 from bookings where id = booking_id and customer_id = my_customer_id()))
  with check (exists (select 1 from bookings where id = booking_id and customer_id = my_customer_id()));

create policy "customers manage their waitlist" on public.waitlist for all using (customer_id = my_customer_id()) with check (customer_id = my_customer_id());

create policy "approved photos are public; owners and admins see the rest" on public.media for select using (
  status = 'approved' or is_admin()
  or (owner_kind = 'customer' and owner_id = my_customer_id())
  or (owner_kind = 'companion' and owner_id = my_companion_id()));
create policy "people add their own photos for review" on public.media for insert with check (
  status = 'in_review' and ((owner_kind = 'customer' and owner_id = my_customer_id()) or (owner_kind = 'companion' and owner_id = my_companion_id())));
create policy "people remove their own photos" on public.media for delete using (
  (owner_kind = 'customer' and owner_id = my_customer_id()) or (owner_kind = 'companion' and owner_id = my_companion_id()) or is_admin());
create policy "admins review photos" on public.media for update using (is_admin()) with check (is_admin());

create policy "admins record decisions" on public.admin_decisions for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------- storage
-- ponytail: photos sit in a public bucket under unguessable paths and only approved ones are listed; switch to signed URLs before launch.
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('kyc', 'kyc', false) on conflict (id) do nothing;

create policy "people upload photos to their own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "people delete their own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and owner = auth.uid());
create policy "people upload their own ID files" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "only admins read ID files" on storage.objects for select to authenticated
  using (bucket_id = 'kyc' and public.is_admin());

commit;
