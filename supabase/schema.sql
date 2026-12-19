-- CNNCT & KO Property Management: database schema with role-based access.
-- Paste this whole file into Supabase > SQL Editor > New query, then Run.
-- Safe to run once on a new project.
--
-- Roles (stored in public.profiles.role):
--   ceo       sees and changes everything, manages the team
--   employee  day-to-day operations: properties, short-lets, maintenance,
--             inspections, contractors. No landlords, leads, accounts,
--             fees, nightly rates or booking totals.
--   landlord  read-only view of their own properties, bookings, jobs,
--             inspections and statements. Can report a maintenance issue.
--   (empty)   signed in but not given access yet: sees nothing.
-- The first person to sign up becomes the CEO automatically.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.landlords (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text, company text, email text, phone text, address text,
  fee numeric, notes text,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text,
  role text check (role in ('ceo','employee','landlord')),
  landlord_id uuid references public.landlords on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  address text not null,
  postcode text, area text,
  landlord_id uuid references public.landlords on delete set null,
  service text not null,
  status text default 'Onboarding',
  kind text, beds numeric,
  visit_every numeric default 7,
  gas date, eicr date, epc date, insurance date,
  access text, notes text,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Money kept apart so employees can't read it.
create table public.property_money (
  property_id uuid primary key references public.properties on delete cascade,
  nightly numeric, monthly_fee numeric,
  updated_at timestamptz not null default now()
);

create table public.contractors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trade text, company text, phone text, email text,
  vetted text default 'Pending checks',
  insurance date, rate text, rating text, areas text, notes text,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties on delete cascade,
  guest text not null,
  channel text default 'Airbnb',
  check_in date not null, check_out date not null,
  guests numeric,
  status text default 'Confirmed',
  notes text,
  t_clean boolean not null default false,
  t_linen boolean not null default false,
  t_restock boolean not null default false,
  t_check boolean not null default false,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in)
);

create table public.booking_money (
  booking_id uuid primary key references public.bookings on delete cascade,
  total numeric,
  updated_at timestamptz not null default now()
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  property_id uuid not null references public.properties on delete cascade,
  contractor_id uuid references public.contractors on delete set null,
  category text,
  priority text default 'Normal',
  status text default 'Reported',
  reported date default current_date,
  due date, cost numeric, billing text, notes text,
  reported_by uuid references auth.users on delete set null default auth.uid(),
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inspections (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties on delete cascade,
  kind text default 'Vacant property visit',
  date date not null default current_date,
  inspector text,
  status text default 'Scheduled',
  outcome text, notes text,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text, type text, area text, service text,
  source text default 'Outreach email',
  stage text default 'New',
  email text, phone text, follow_up date, value numeric, notes text,
  landlord_id uuid references public.landlords on delete set null,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  kind text not null default 'Income',
  category text,
  amount numeric not null,
  property_id uuid references public.properties on delete set null,
  landlord_id uuid references public.landlords on delete set null,
  description text,
  status text default 'Paid',
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.properties (landlord_id);
create index on public.bookings (property_id);
create index on public.jobs (property_id);
create index on public.inspections (property_id);
create index on public.transactions (landlord_id);
create index on public.transactions (property_id);

-- ---------- helpers ----------
create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.app_landlord() returns uuid
language sql stable security definer set search_path = public as $$
  select landlord_id from public.profiles where id = auth.uid() and role = 'landlord'
$$;

create or replace function public.owns_property(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.properties p
    where p.id = pid and p.landlord_id is not null and p.landlord_id = public.app_landlord()
  )
$$;

create or replace function public.touch() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['landlords','profiles','properties','property_money','contractors','bookings','booking_money','jobs','inspections','leads','transactions'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch()', t);
  end loop;
end $$;

-- New sign-ups get a profile. The very first one becomes the CEO.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    case when exists (select 1 from public.profiles where role = 'ceo') then null else 'ceo' end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Only the CEO can change roles, even through the API.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.app_role() is distinct from 'ceo' and auth.uid() is not null then
    if new.role is distinct from old.role or new.landlord_id is distinct from old.landlord_id or new.email is distinct from old.email then
      raise exception 'Only the CEO can change access';
    end if;
  end if;
  if old.role = 'ceo' and new.role is distinct from 'ceo'
     and not exists (select 1 from public.profiles where role = 'ceo' and id <> old.id) then
    raise exception 'There must always be at least one CEO';
  end if;
  return new;
end $$;

create trigger guard_profile before update on public.profiles
for each row execute function public.guard_profile();

-- ---------- row level security ----------
alter table public.landlords      enable row level security;
alter table public.profiles       enable row level security;
alter table public.properties     enable row level security;
alter table public.property_money enable row level security;
alter table public.contractors    enable row level security;
alter table public.bookings       enable row level security;
alter table public.booking_money  enable row level security;
alter table public.jobs           enable row level security;
alter table public.inspections    enable row level security;
alter table public.leads          enable row level security;
alter table public.transactions   enable row level security;

-- CEO: everything, everywhere.
do $$ declare t text; begin
  foreach t in array array['landlords','profiles','properties','property_money','contractors','bookings','booking_money','jobs','inspections','leads','transactions'] loop
    execute format($f$create policy ceo_all on public.%I for all to authenticated using (public.app_role() = 'ceo') with check (public.app_role() = 'ceo')$f$, t);
  end loop;
end $$;

-- Employees: run operations (no deleting, no money tables, no landlords, leads or accounts).
do $$ declare t text; begin
  foreach t in array array['properties','contractors','bookings','jobs','inspections'] loop
    execute format($f$create policy emp_read on public.%I for select to authenticated using (public.app_role() = 'employee')$f$, t);
    execute format($f$create policy emp_add on public.%I for insert to authenticated with check (public.app_role() = 'employee')$f$, t);
    execute format($f$create policy emp_edit on public.%I for update to authenticated using (public.app_role() = 'employee') with check (public.app_role() = 'employee')$f$, t);
  end loop;
end $$;

-- Landlords: read only their own things.
create policy ll_self on public.landlords for select to authenticated
  using (id = public.app_landlord());
create policy ll_read on public.properties for select to authenticated
  using (landlord_id is not null and landlord_id = public.app_landlord());
create policy ll_read on public.property_money for select to authenticated
  using (public.owns_property(property_id));
create policy ll_read on public.bookings for select to authenticated
  using (public.owns_property(property_id));
create policy ll_read on public.booking_money for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id and public.owns_property(b.property_id)));
create policy ll_read on public.jobs for select to authenticated
  using (public.owns_property(property_id));
create policy ll_read on public.inspections for select to authenticated
  using (public.owns_property(property_id));
create policy ll_read on public.transactions for select to authenticated
  using (landlord_id = public.app_landlord() or public.owns_property(property_id));
create policy ll_read on public.contractors for select to authenticated
  using (exists (select 1 from public.jobs j where j.contractor_id = contractors.id and public.owns_property(j.property_id)));
-- ...and report a new issue on one of their properties.
create policy ll_report on public.jobs for insert to authenticated
  with check (
    public.app_role() = 'landlord' and public.owns_property(property_id)
    and status = 'Reported' and contractor_id is null and cost is null
  );

-- Everyone can see their own profile.
create policy self_read on public.profiles for select to authenticated
  using (id = auth.uid());
create policy self_name on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------- live updates ----------
alter publication supabase_realtime add table
  public.landlords, public.profiles, public.properties, public.property_money,
  public.contractors, public.bookings, public.booking_money, public.jobs,
  public.inspections, public.leads, public.transactions;

-- ---------- API access ----------
-- Signed-in people go through the rules above; signed-out visitors get nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- Helper functions: never callable by signed-out visitors; trigger functions not callable at all.
alter function public.touch() set search_path = public;
revoke execute on function public.touch(), public.handle_new_user(), public.guard_profile() from public, anon, authenticated;
revoke execute on function public.app_role(), public.app_landlord(), public.owns_property(uuid) from public, anon;
grant execute on function public.app_role(), public.app_landlord(), public.owns_property(uuid) to authenticated;
