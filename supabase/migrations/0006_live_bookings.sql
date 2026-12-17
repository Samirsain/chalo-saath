-- Live app: realtime for bookings and chat, server-written notices, and a start code only the customer can see.

-- 1. Realtime: the two people in a booking get its status and chat as they change (RLS still filters rows).
alter publication supabase_realtime add table public.bookings, public.messages;

-- 2. System notices are written by the database on every status change, so nobody can fake one.
create or replace function public.booking_notice() returns trigger language plpgsql security definer set search_path = public as $$
declare txt text;
begin
  if tg_op = 'UPDATE' and new.status = old.status then return new; end if;
  txt := case new.status
    when 'requested' then 'Request sent. The companion has 6 hours to accept. Nothing is paid now: pay at the meetup, by UPI QR or cash.'
    when 'accepted' then 'Accepted. Chat and calls are open until 24 hours after the outing.'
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
drop trigger if exists booking_notice on public.bookings;
create trigger booking_notice after insert or update of status on public.bookings for each row execute function public.booking_notice();

-- 3. The start code: the customer reads it, the companion only checks it. Column grants hide it from everyone else.
revoke select, update on public.bookings from anon, authenticated;
grant select (id, customer_id, companion_id, activity, venue_id, start_at, hours, rate, status, refund,
  rated_by_customer, rated_by_companion, risk, hold_reason, created_at) on public.bookings to authenticated;
grant update (status, refund, rated_by_customer, rated_by_companion, hold_reason) on public.bookings to authenticated;

create or replace function public.my_start_code(b text) returns text language sql stable security definer set search_path = public as $$
  select start_code from bookings where id = b and customer_id = my_customer_id() $$;

create or replace function public.start_outing(b text, code text) returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform set_config('chalo.checkin', 'ok', true);
  update bookings set status = 'checked_in'
    where id = b and companion_id = my_companion_id() and status = 'accepted' and start_code = code;
  return found;
end $$;

-- Only start_outing may move a booking to checked_in.
create or replace function public.guard_checkin() returns trigger language plpgsql as $$
begin
  if new.status = 'checked_in' and old.status <> 'checked_in' and coalesce(current_setting('chalo.checkin', true), '') <> 'ok' then
    raise exception 'Use the start code to begin the outing';
  end if;
  return new;
end $$;
drop trigger if exists guard_checkin on public.bookings;
create trigger guard_checkin before update of status on public.bookings for each row execute function public.guard_checkin();

revoke execute on function public.my_start_code(text), public.start_outing(text, text) from anon;
grant execute on function public.my_start_code(text), public.start_outing(text, text) to authenticated;
