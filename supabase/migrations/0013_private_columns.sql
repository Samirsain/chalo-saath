-- Apply AFTER the app that reads first_name is deployed: older builds use select('*') and would stop loading.
-- Until this runs, anyone can read a live companion's full name and date of birth, and a companion can read a customer's.
revoke select on public.companions from anon, authenticated;
grant select (id, user_id, first_name, gender, age_range, city, languages, activities, bio, bio_pending, rating, outings, response_mins, cancel_rate,
  police, tint, availability, online, min_outings, venue_ids, live, created_at, reviews, photo_url) on public.companions to anon, authenticated;

revoke select on public.customers from anon, authenticated;
grant select (id, user_id, first_name, city, verified, rating, outings, bio, photo_url, created_at) on public.customers to authenticated;
