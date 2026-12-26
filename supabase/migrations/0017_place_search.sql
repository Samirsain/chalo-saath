-- Our own place search, like the search box of a maps app: cafes, restaurants, parks, forts, temples, malls, hotels, stations and more.
-- The places come from Overture Maps and OpenStreetMap (open data) and are filled in by: npm run places -- --apply
-- Safe to repeat. Apply BEFORE deploying the matching app.

create extension if not exists pg_trgm with schema extensions;

/* How names and searches are compared: small letters, no accents, dots or apostrophes, and single spaces between words. */
create or replace function public.place_key(t text) returns text language sql immutable parallel safe
  as $$ select btrim(regexp_replace(regexp_replace(translate(lower(t), 'àáâãäåèéêëìíîïòóôõöùúûüçñ', 'aaaaaaeeeeiiiiooooouuuucn'), '[''’`.]', '', 'g'), '[][\s,;:&|()/\\_"“”!?+#@*%=<>~{}–—-]+', ' ', 'g')) $$;

create table if not exists public.places (
  id text primary key,
  city text not null,
  name text not null,
  kind text not null, -- the word shown under the name: Cafe, Park, Temple
  area text not null default '',
  lng double precision not null,
  lat double precision not null,
  score real not null, -- how sure we are that the place is there, 0 to 1; 2 for well-known ones
  also text not null default '', -- other words people type for this kind: chai, mandir, bazaar
  name_key text generated always as (public.place_key(name)) stored,
  more_key text generated always as (public.place_key(also || ' ' || area)) stored
);
create index if not exists places_city on public.places (city, lat);
alter table public.places enable row level security;
revoke all on public.places from anon, authenticated;
grant select on public.places to authenticated;
grant all on public.places to service_role;
drop policy if exists "signed-in people search places" on public.places;
create policy "signed-in people search places" on public.places for select to authenticated using (true);

/* Best matches first: the exact name, then names that start with the words, then any place where every word fits its name, kind or area,
   then likely spelling mistakes. Nearer and better-known places win a tie, and distance matters less for well-known ones. With no words: what is closest to the spot. */
-- ponytail: reads every place of one city, fine for tens of thousands; add trigram indexes if a city grows past 100,000.
create or replace function public.search_places(q text, in_city text, near_lng double precision, near_lat double precision, n int default 8)
returns table (name text, kind text, area text, lng double precision, lat double precision, km real)
language sql stable security invoker set search_path = public, extensions as $$
  with ask as (
    select k, array(select '% ' || w || '%' from regexp_split_to_table(k, ' ') w where w <> '') as words from (select place_key(left(coalesce(q, ''), 60)) as k) x
  ), near as (
    select p.*, sqrt(power((p.lat - near_lat) * 111.2, 2) + power((p.lng - near_lng) * 111.2 * cosd(near_lat), 2)) as km from places p where p.city = in_city
  ), sure as (
    select * from (select p.*, case
      when a.k = '' then 0
      when ' ' || p.also || ' ' like '% ' || a.k || ' %' then 60 -- they typed a kind of place, so distance decides
      when p.name_key = a.k then 90
      when p.name_key like a.k || '%' then 70
      when ' ' || p.name_key like all (a.words) then 55
      when ' ' || p.name_key || ' ' || p.more_key like all (a.words) then 35
    end as fit from near p, ask a) x where fit is not null
  ), guess as ( -- only when the words as typed find little
    select * from (select p.*, 45 * word_similarity(a.k, p.name_key) as fit from near p, ask a where char_length(a.k) >= 4 and (select count(*) from sure) < 3) x where fit >= 22
  )
  select s.name, s.kind, s.area, s.lng, s.lat, s.km::real
  from (select * from sure union all select * from guess g where not exists (select 1 from sure where sure.id = g.id)) s, ask a
  order by case when a.k = '' then -s.km else s.fit + 14 * s.score - 9 * ln(1 + s.km) / greatest(s.score, 1) - case when s.kind in ('Shop', 'Hotel') then 8 else 0 end end desc, s.id
  limit least(greatest(coalesce(n, 8), 1), 30)
$$;
revoke execute on function public.search_places(text, text, double precision, double precision, int) from public, anon;
grant execute on function public.search_places(text, text, double precision, double precision, int) to authenticated, service_role;

/* Hotels help people find their way on the map, but an outing never meets at one. This catches hotels whose name doesn't say so. */
create or replace function public.check_not_hotel() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.place_name is not null and exists (
    select 1 from places where kind = 'Hotel' and name_key = place_key(new.place_name) and abs(lat - new.place_lat) < 0.002 and abs(lng - new.place_lng) < 0.002)
    then raise exception 'Outings happen in public places, never hotels, homes or rooms. Please pick another place.'; end if;
  return new;
end $$;
drop trigger if exists check_not_hotel on public.bookings;
create trigger check_not_hotel before insert on public.bookings for each row execute function public.check_not_hotel();
