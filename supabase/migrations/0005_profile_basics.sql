-- Basic profile at sign-up: date of birth (must be 18+) and an optional gender.
alter table public.customers add column if not exists dob date;
alter table public.customers add column if not exists gender text;
alter table public.companions add column if not exists dob date;
alter table public.customers add constraint customers_adult check (dob is null or dob <= current_date - interval '18 years');
alter table public.companions add constraint companions_adult check (dob is null or dob <= current_date - interval '18 years');
