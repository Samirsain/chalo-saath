-- The 12 sample companions from the prototype are fictional: hide them from Explore before real users arrive.
-- They are the only companions without a login; real companions sign up and start hidden until approved.
update public.companions set live = false where user_id is null;
