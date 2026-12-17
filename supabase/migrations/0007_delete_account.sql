-- "Delete my account": cancels open bookings, removes the person's name and photo, hides a companion profile,
-- then deletes the login. Bookings, chats, reports and SOS records stay for the 180-day safety window.
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, auth as $$
declare cid text := my_customer_id(); pid text := my_companion_id();
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  update bookings set status = 'cancelled_customer' where customer_id = cid and status in ('requested', 'accepted');
  update bookings set status = 'cancelled_companion' where companion_id = pid and status in ('requested', 'accepted');
  update customers set name = 'Deleted user', photo_url = null, emergency_name = null, emergency_phone = null, dob = null where id = cid;
  update companions set name = 'Deleted user', live = false, bio = '', dob = null where id = pid;
  delete from media where (owner_kind = 'customer' and owner_id = cid) or (owner_kind = 'companion' and owner_id = pid);
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;
