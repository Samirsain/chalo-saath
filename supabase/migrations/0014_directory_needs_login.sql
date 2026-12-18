-- Companions and their photos are for signed-in people only. Apply AFTER the app that loads them in the browser is deployed:
-- older builds read the directory on the server without a login and would stop working.
revoke select on public.companions from anon;
-- 0013 granted select column by column; a table-wide revoke also clears those, and this makes the intent testable.
revoke select on public.media from anon;
revoke select on public.questions, public.reports, public.sos_events, public.blocks, public.messages, public.emergency_contacts from anon;

-- Helpers behind the rules: callable by signed-in people (the policies need them), not by visitors.
revoke execute on function public.pair_blocked(text, text), public.chat_open(text), public.in_booking(text) from public, anon;
grant execute on function public.pair_blocked(text, text), public.chat_open(text), public.in_booking(text) to authenticated, service_role;
