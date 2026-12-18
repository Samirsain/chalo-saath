-- Companion flow, and the booking rules moved from the app into the database. Additive: apply BEFORE deploying the matching app.
-- 0013 then locks the private columns; apply that one AFTER the deploy.

-- 1. First names for everyone else; the full name stays private (0013 removes it from public reads).
alter table public.customers add column if not exists first_name text generated always as (split_part(name, ' ', 1)) stored;
alter table public.companions add column if not exists first_name text generated always as (split_part(name, ' ', 1)) stored;

-- 2. Age range comes from the date of birth, and companions can set their languages.
create or replace function public.set_age_range() returns trigger language plpgsql as $$
declare a int := extract(year from age(new.dob));
begin
  if new.dob is null then return new; end if;
  new.age_range := case when a < 22 then '18 to 21' when a < 26 then '22 to 25' when a < 30 then '26 to 29' when a < 36 then '30 to 35'
    when a < 41 then '36 to 40' else (a / 5 * 5)::text || ' to ' || (a / 5 * 5 + 4)::text end;
  return new;
end $$;
drop trigger if exists set_age_range on public.companions;
create trigger set_age_range before insert or update of dob on public.companions for each row execute function public.set_age_range();
update public.companions set dob = dob where dob is not null;
grant update (languages) on public.companions to authenticated;

-- 3. One emergency contact per login, for customers and companions. Only the owner reads it (and staff, through service_role).
create table if not exists public.emergency_contacts (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  phone text not null check (phone ~ '^\+91[6-9][0-9]{9}$')
);
alter table public.emergency_contacts enable row level security;
drop policy if exists "people manage their own emergency contact" on public.emergency_contacts;
create policy "people manage their own emergency contact" on public.emergency_contacts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.emergency_contacts to authenticated;
grant all on public.emergency_contacts to service_role;

-- 4. Blocks work from either side, stop new messages and new requests, and can be undone by whoever made them.
alter table public.blocks add column if not exists by_id text;
create or replace function public.set_block_owner() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select case when customer_id = my_customer_id() then customer_id when companion_id = my_companion_id() then companion_id end
    into new.by_id from bookings where id = new.booking_id;
  return new;
end $$;
drop trigger if exists set_block_owner on public.blocks;
create trigger set_block_owner before insert on public.blocks for each row execute function public.set_block_owner();
update public.blocks b set by_id = k.customer_id from public.bookings k where k.id = b.booking_id and b.by_id is null;
alter table public.blocks drop constraint if exists blocks_pkey;
alter table public.blocks add primary key (booking_id, by_id);
drop policy if exists "customers manage their blocks" on public.blocks;
drop policy if exists "people manage the blocks they made" on public.blocks;
create policy "people manage the blocks they made" on public.blocks for all
  using (by_id in (my_customer_id(), my_companion_id())) with check (by_id in (my_customer_id(), my_companion_id()));

create or replace function public.pair_blocked(cust text, comp text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks b join bookings k on k.id = b.booking_id where k.customer_id = cust and k.companion_id = comp) $$;

create or replace function public.chat_open(b text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings where id = b and not pair_blocked(customer_id, companion_id)
    and (status in ('accepted', 'checked_in') or (status = 'completed' and now() < start_at + make_interval(hours => hours + 24)))) $$;
drop policy if exists "chat only while it is open" on public.messages;
create policy "chat only while it is open" on public.messages as restrictive for insert to authenticated with check (chat_open(booking_id));

-- 5. A request must match what the companion offers. The messages are shown to the customer as they are.
create or replace function public.check_request() returns trigger language plpgsql security definer set search_path = public as $$
declare c companions; v venues; h numeric := extract(hour from new.start_at at time zone 'Asia/Kolkata') + extract(minute from new.start_at at time zone 'Asia/Kolkata') / 60;
begin
  if auth.uid() is null then return new; end if;
  select * into c from companions where id = new.companion_id;
  select * into v from venues where id = new.venue_id;
  if c.live is not true then raise exception 'This companion isn’t taking bookings.'; end if;
  if not c.online then raise exception 'This companion has paused bookings for now.'; end if;
  if c.user_id = auth.uid() then raise exception 'You can’t book yourself.'; end if;
  if pair_blocked(new.customer_id, new.companion_id) then raise exception 'You can’t book this companion.'; end if;
  if (c.activities ->> new.activity)::int is distinct from new.rate then raise exception 'The price has changed. Reload the page and try again.'; end if;
  if v.approved is not true or v.city <> c.city or (c.venue_ids is not null and not v.id = any (c.venue_ids)) then raise exception 'Choose another venue for this companion.'; end if;
  if new.start_at <= now() or new.start_at > now() + interval '31 days' then raise exception 'Pick a time in the next 30 days.'; end if;
  if h < 8 or h + new.hours > 22 or (new.hours > 4 and new.activity <> 'event') then raise exception 'Outings run between 8am and 10pm, for up to 4 hours.'; end if;
  if (select outings from customers where id = new.customer_id) < c.min_outings then raise exception 'This companion accepts customers with at least % completed outings.', c.min_outings; end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists check_request on public.bookings;
create trigger check_request before insert on public.bookings for each row execute function public.check_request();

-- 6. Who may move a booking where. Replaces the app-side trust noted in 0001, and 0006's guard_checkin.
create or replace function public.guard_booking() returns trigger language plpgsql security definer set search_path = public as $$
declare cust boolean := coalesce(old.customer_id = my_customer_id(), false); comp boolean := coalesce(old.companion_id = my_companion_id(), false);
begin
  if auth.uid() is null or is_admin() then return new; end if;
  if new.status <> old.status and not (case new.status
    when 'accepted' then comp and old.status = 'requested' and now() < old.created_at + interval '6 hours' and now() < old.start_at
    when 'declined' then comp and old.status = 'requested'
    when 'cancelled_customer' then cust and old.status in ('requested', 'accepted')
    when 'cancelled_companion' then comp and old.status in ('requested', 'accepted')
    when 'checked_in' then comp and old.status = 'accepted' and coalesce(current_setting('chalo.checkin', true), '') = 'ok'
    when 'completed' then old.status = 'checked_in'
    when 'reported' then true
    else false end) then raise exception 'That change isn’t allowed for this booking.'; end if;
  if new.rated_by_customer is distinct from old.rated_by_customer and not (cust and old.rated_by_customer is null and new.status in ('completed', 'paid_out')) then raise exception 'Only the customer can rate this outing, once.'; end if;
  if new.rated_by_companion is distinct from old.rated_by_companion and not (comp and old.rated_by_companion is null and new.status in ('completed', 'paid_out')) then raise exception 'Only the companion can rate this outing, once.'; end if;
  return new;
end $$;
drop trigger if exists guard_checkin on public.bookings;
drop trigger if exists guard_booking on public.bookings;
create trigger guard_booking before update on public.bookings for each row execute function public.guard_booking();
drop function if exists public.guard_checkin();

-- 7. Ratings and completed outings add up from real bookings.
create or replace function public.booking_stats() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update companions set
    outings = (select count(*) from bookings where companion_id = new.companion_id and status in ('completed', 'paid_out')),
    rating = (select round(avg(rated_by_customer), 1) from bookings where companion_id = new.companion_id),
    cancel_rate = (select coalesce(round(100.0 * count(*) filter (where status = 'cancelled_companion') / nullif(count(*) filter (where status in ('completed', 'paid_out', 'cancelled_companion')), 0)), 0) from bookings where companion_id = new.companion_id)
    where id = new.companion_id;
  update customers set
    outings = (select count(*) from bookings where customer_id = new.customer_id and status in ('completed', 'paid_out')),
    rating = (select round(avg(rated_by_companion), 1) from bookings where customer_id = new.customer_id)
    where id = new.customer_id;
  return new;
end $$;
drop trigger if exists booking_stats on public.bookings;
create trigger booking_stats after update of status, rated_by_customer, rated_by_companion on public.bookings for each row execute function public.booking_stats();

-- 8. A customer becomes a companion with the same login. The profile starts hidden until a person approves it.
create or replace function public.apply_as_companion() returns text language plpgsql security definer set search_path = public as $$
declare u customers; cid text;
begin
  select id into cid from companions where user_id = auth.uid();
  if cid is not null then return cid; end if;
  select * into u from customers where user_id = auth.uid();
  if u.id is null then raise exception 'Create your account first.'; end if;
  if u.dob is null or u.dob > current_date - interval '18 years' then raise exception 'Your date of birth is missing. Please contact our team.'; end if;
  insert into companions (user_id, name, city, dob, gender, live) values (u.user_id, u.name, coalesce(u.city, 'jaipur'), u.dob, u.gender, false) returning id into cid;
  return cid;
end $$;
revoke execute on function public.apply_as_companion() from public, anon;
grant execute on function public.apply_as_companion() to authenticated;

-- The other way round: a companion starts booking outings with the same login.
create or replace function public.add_customer_profile() returns text language plpgsql security definer set search_path = public as $$
declare c companions; cid text;
begin
  select id into cid from customers where user_id = auth.uid();
  if cid is not null then return cid; end if;
  select * into c from companions where user_id = auth.uid();
  if c.id is null then raise exception 'Create your account first.'; end if;
  insert into customers (user_id, name, city, dob, gender) values (c.user_id, c.name, c.city, c.dob, c.gender) returning id into cid;
  return cid;
end $$;
revoke execute on function public.add_customer_profile() from public, anon;
grant execute on function public.add_customer_profile() to authenticated;

-- 9. Voice calls don't exist yet, so the notice only promises chat.
create or replace function public.booking_notice() returns trigger language plpgsql security definer set search_path = public as $$
declare txt text;
begin
  if tg_op = 'UPDATE' and new.status = old.status then return new; end if;
  txt := case new.status
    when 'requested' then 'Request sent. The companion has 6 hours to accept. Nothing is paid now: pay at the meetup, by UPI QR or cash.'
    when 'accepted' then 'Accepted. Chat is open until 24 hours after the outing.'
    when 'declined' then 'Declined. Nothing was paid.'
    when 'cancelled_customer' then 'Cancelled by the customer.'
    when 'cancelled_companion' then 'Cancelled by the companion.'
    when 'checked_in' then 'Start code confirmed. The outing has started.'
    when 'completed' then 'The outing ended. Chat stays open for 24 hours.'
    when 'reported' then 'This booking is frozen while our trust team reviews a report.'
    else null end;
  if txt is not null then insert into messages (booking_id, sender, body) values (new.id, 'system', txt); end if;
  return new;
end $$;
