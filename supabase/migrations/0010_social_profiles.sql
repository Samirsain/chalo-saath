-- Social profiles: a profile picture and captioned posts, each checked by a person before anyone else sees it,
-- plus a short bio for customers. Also closes a gap: people may change only the columns that are theirs to change.

alter table public.media add column if not exists kind text not null default 'post' check (kind in ('post', 'avatar'));
alter table public.media add column if not exists caption text check (char_length(caption) <= 200);
alter table public.customers add column if not exists bio text check (char_length(bio) <= 160);
alter table public.companions add column if not exists photo_url text;
create index if not exists media_owner_status on public.media (owner_kind, owner_id, status);

-- Approving a profile picture makes it the person's photo; rejecting or deleting it clears the photo if it was in use.
create or replace function public.media_avatar() returns trigger language plpgsql security definer set search_path = public as $$
declare r media := coalesce(new, old);
begin
  if r.kind <> 'avatar' then return r; end if;
  if tg_op = 'UPDATE' and new.status = 'approved' then
    if r.owner_kind = 'customer' then update customers set photo_url = r.url where id = r.owner_id;
    else update companions set photo_url = r.url where id = r.owner_id; end if;
  elsif tg_op = 'DELETE' or new.status = 'rejected' then
    update customers set photo_url = null where id = r.owner_id and photo_url = r.url;
    update companions set photo_url = null where id = r.owner_id and photo_url = r.url;
  end if;
  return r;
end $$;
drop trigger if exists media_avatar on public.media;
create trigger media_avatar after update of status or delete on public.media for each row execute function public.media_avatar();

-- Column limits. Before this, "edit your own row" let a companion set live, rating or police, and a customer set verified.
revoke insert, update on public.customers from anon, authenticated;
grant insert (user_id, name, city, dob, gender) on public.customers to authenticated;
grant update (name, bio, emergency_name, emergency_phone) on public.customers to authenticated;

revoke insert, update on public.companions from anon, authenticated;
grant insert (user_id, name, city, dob, gender, live) on public.companions to authenticated;
grant update (bio, bio_pending, activities, availability, min_outings, online, venue_ids) on public.companions to authenticated;

revoke insert, update on public.media from anon, authenticated;
grant insert (owner_kind, owner_id, url, kind, caption, status) on public.media to authenticated;
grant update (status) on public.media to authenticated; -- the policy still lets only admins use it
