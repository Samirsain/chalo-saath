-- Customers choose where to meet: one of the suggested venues, or any public place they put on the map, with a note on where exactly to meet.
-- Additive and safe to repeat: apply BEFORE deploying the matching app. The app that is live now keeps working with it.

-- 1. The place on the booking. Only the two people in it can read it (the same row rules as the rest of the booking).
alter table public.bookings
  add column if not exists place_name text,
  add column if not exists place_area text,
  add column if not exists place_lng double precision,
  add column if not exists place_lat double precision,
  add column if not exists place_note text;
alter table public.bookings alter column venue_id drop not null;
alter table public.bookings drop constraint if exists booking_has_a_place;
alter table public.bookings add constraint booking_has_a_place check (
  (venue_id is not null or (place_name is not null and place_lng is not null and place_lat is not null))
  and char_length(place_name) <= 80 and char_length(place_area) <= 120 and char_length(place_note) <= 300);
grant select (place_name, place_area, place_lng, place_lat, place_note) on public.bookings to authenticated;

-- 2. Three more open-air places to suggest in Jaipur.
insert into public.venues (id, city, name, kind, area, open_hour, close_hour) values
  ('v-hawa', 'jaipur', 'Hawa Mahal', 'Monument', 'Badi Choupad', 9, 17),
  ('v-jalmahal', 'jaipur', 'Jal Mahal lakefront', 'Monument', 'Amer Road', 8, 19),
  ('v-sisodia', 'jaipur', 'Sisodia Rani Garden', 'Park', 'Agra Road', 8, 17)
on conflict (id) do nothing;

-- 3. The booking rules from 0012, now with the customer's own place. The messages are shown to the customer as they are.
create or replace function public.check_request() returns trigger language plpgsql security definer set search_path = public as $$
declare c companions; v venues; mid double precision[]; h numeric := extract(hour from new.start_at at time zone 'Asia/Kolkata') + extract(minute from new.start_at at time zone 'Asia/Kolkata') / 60;
begin
  if auth.uid() is null then return new; end if;
  select * into c from companions where id = new.companion_id;
  if c.live is not true then raise exception 'This companion isn’t taking bookings.'; end if;
  if not c.online then raise exception 'This companion has paused bookings for now.'; end if;
  if c.user_id = auth.uid() then raise exception 'You can’t book yourself.'; end if;
  if pair_blocked(new.customer_id, new.companion_id) then raise exception 'You can’t book this companion.'; end if;
  if (c.activities ->> new.activity)::int is distinct from new.rate then raise exception 'The price has changed. Reload the page and try again.'; end if;
  if new.venue_id is not null then
    select * into v from venues where id = new.venue_id;
    if v.approved is not true or v.city <> c.city or (c.venue_ids is not null and not v.id = any (c.venue_ids)) then raise exception 'Choose another venue for this companion.'; end if;
    new.place_name := null; new.place_area := null; new.place_lng := null; new.place_lat := null; -- the venue says where it is
  else
    if c.venue_ids is not null then raise exception 'This companion only meets at the places they chose. Pick one of those.'; end if;
    if char_length(btrim(coalesce(new.place_name, ''))) < 3 then raise exception 'Give the meeting place a name.'; end if;
    -- The same list as PRIVATE_PLACE in lib/rules.ts.
    if new.place_name ~* '\m(hotels?|motels?|lodge|oyo|hostels?|guest\s?house|apartments?|farm\s?house|(my|mera|mere|your|his|her)\s+(home|house|flat|room|place|ghar|kamra)|(house|flat|room|plot)\s*(no\.?|number|#)?\s*\d+)\M'
      then raise exception 'Outings happen in public places, never hotels, homes or rooms. Please pick another place.'; end if;
    mid := case c.city when 'jaipur' then '{75.818,26.905}' when 'hanumangarh' then '{74.312,29.594}' when 'jodhpur' then '{73.024,26.291}' when 'udaipur' then '{73.69,24.58}' when 'chandigarh' then '{76.78,30.735}' end::double precision[];
    -- Flat distance is accurate enough across one city; coalesce refuses a place without a position.
    if coalesce(sqrt(power((new.place_lat - mid[2]) * 111.2, 2) + power((new.place_lng - mid[1]) * 111.2 * cosd(mid[2]), 2)) > 35.5, true)
      then raise exception 'Pick a place in the companion’s city.'; end if;
  end if;
  if concat_ws(' ', new.place_name, new.place_note) ~ '(\d[\s\-.()]*){10,}' then raise exception 'Phone numbers can’t be shared. You can chat here once the companion accepts.'; end if;
  if new.start_at <= now() or new.start_at > now() + interval '31 days' then raise exception 'Pick a time in the next 30 days.'; end if;
  if h < 8 or h + new.hours > 22 or (new.hours > 4 and new.activity <> 'event') then raise exception 'Outings run between 8am and 10pm, for up to 4 hours.'; end if;
  if (select outings from customers where id = new.customer_id) < c.min_outings then raise exception 'This companion accepts customers with at least % completed outings.', c.min_outings; end if;
  new.created_at := now();
  return new;
end $$;
