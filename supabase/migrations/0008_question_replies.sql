-- Pre-booking questions get a reply from the companion; the customer sees it on the profile.
alter table public.questions add column if not exists reply text check (char_length(reply) <= 300);
revoke update on public.questions from anon, authenticated;
grant update (reply) on public.questions to authenticated;
create policy "companions reply to their questions" on public.questions for update
  using (companion_id = my_companion_id()) with check (companion_id = my_companion_id());
alter publication supabase_realtime add table public.questions;
