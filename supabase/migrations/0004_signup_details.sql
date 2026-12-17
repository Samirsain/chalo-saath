-- Sign-up details: customers keep their city; a new companion creates their own profile, hidden until a person approves it.
alter table public.customers add column if not exists city text;
create policy "new companions create their own hidden profile" on public.companions for insert
  with check (user_id = auth.uid() and live = false);
