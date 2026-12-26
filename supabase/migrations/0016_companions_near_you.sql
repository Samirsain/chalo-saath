-- Customers only get companions from their own city, in the list and by direct link, and can only book there.
-- Safe to repeat. Apply BEFORE deploying the matching app: the app that is live now keeps working with it.

create or replace function public.my_city() returns text language sql stable security definer set search_path = public
  as $$ select city from customers where user_id = auth.uid() $$;
revoke execute on function public.my_city() from public, anon;
grant execute on function public.my_city() to authenticated, service_role;

-- 1. A customer can change their city, for example when they travel.
grant update (city) on public.customers to authenticated;

-- 2. Live companions: only those in the customer's city, plus anyone they have booked, so past outings keep their name after a move.
drop policy if exists "live companions are public" on public.companions;
drop policy if exists "customers see live companions in their city" on public.companions;
create policy "customers see live companions in their city" on public.companions for select using (
  user_id = auth.uid() or is_admin()
  or (live and (city = (select my_city()) or id in (select companion_id from bookings where customer_id = (select my_customer_id())))));

-- 3. Companions' photos follow the same rule: the inner select only finds companions this person may see.
drop policy if exists "approved photos are public; owners and admins see the rest" on public.media;
drop policy if exists "approved photos of people you can see; owners and admins see the rest" on public.media;
create policy "approved photos of people you can see; owners and admins see the rest" on public.media for select using (
  (status = 'approved' and (owner_kind <> 'companion' or owner_id in (select id from companions))) or is_admin()
  or (owner_kind = 'customer' and owner_id = my_customer_id())
  or (owner_kind = 'companion' and owner_id = my_companion_id()));

-- 4. A booking needs both people in the same city. The message is shown to the customer as it is.
create or replace function public.check_same_city() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and (select city from companions where id = new.companion_id) is distinct from (select city from customers where id = new.customer_id)
    then raise exception 'This companion is in another city. Change your city in Explore to book them.'; end if;
  return new;
end $$;
drop trigger if exists check_same_city on public.bookings;
create trigger check_same_city before insert on public.bookings for each row execute function public.check_same_city();
