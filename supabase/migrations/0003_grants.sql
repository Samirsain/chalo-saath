-- Table access for Supabase's API roles. Row Level Security still decides which rows each person sees.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
