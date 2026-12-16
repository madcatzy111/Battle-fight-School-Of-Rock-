-- Battle Fight: School Of Rock — secure MMO foundation
-- Apply only after reviewing in a Supabase staging project.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'Player' check (role in ('Owner','Admin','Moderator','Player')),
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id)
);
alter table public.user_roles enable row level security;

create or replace function private.has_staff_role(required_roles text[] default array['Owner','Admin'])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role = any(required_roles)
  );
$$;
revoke all on function private.has_staff_role(text[]) from public, anon;
grant execute on function private.has_staff_role(text[]) to authenticated;

create or replace function private.assign_creator_owner()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.email,'')) = 'madcatzy111@gmail.com'
     and new.email_confirmed_at is not null then
    insert into public.user_roles(user_id, role)
    values (new.id, 'Owner')
    on conflict (user_id) do update set role = 'Owner';
  end if;
  return new;
end;
$$;
revoke all on function private.assign_creator_owner() from public, anon, authenticated;
drop trigger if exists battle_fight_creator_owner on auth.users;
create trigger battle_fight_creator_owner
after insert or update of email, email_confirmed_at on auth.users
for each row execute function private.assign_creator_owner();

-- Promote the creator account if it already exists and its email is verified.
insert into public.user_roles(user_id, role)
select id, 'Owner' from auth.users
where lower(email) = 'madcatzy111@gmail.com' and email_confirmed_at is not null
on conflict (user_id) do update set role = 'Owner';

create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player' check (char_length(display_name) between 1 and 32),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.player_profiles enable row level security;

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  character_name text not null check (char_length(character_name) between 2 and 32),
  gender text not null check (gender in ('male','female')),
  institution text not null default 'Riverside',
  outfit jsonb not null default '{}'::jsonb,
  level integer not null default 1 check (level between 1 and 1000),
  experience bigint not null default 0 check (experience >= 0),
  currency bigint not null default 0 check (currency >= 0),
  position jsonb not null default '{"district":"Riverside City","x":0,"y":0,"z":0}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists characters_user_id_idx on public.characters(user_id);
alter table public.characters enable row level security;

create table if not exists public.player_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  connected_at timestamptz not null default now(),
  disconnected_at timestamptz,
  device_label text,
  app_version text
);
create index if not exists player_sessions_user_connected_idx on public.player_sessions(user_id, connected_at desc);
alter table public.player_sessions enable row level security;

create table if not exists public.rp_chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  channel text not null default 'local' check (channel in ('local','global','ooc','department','advertisement','radio')),
  command text check (command is null or command in ('me','do','ooc','try','roll','911','ad','tweet','report')),
  body text not null check (char_length(body) between 1 and 240),
  created_at timestamptz not null default now()
);
create index if not exists rp_chat_created_idx on public.rp_chat_messages(created_at desc);
alter table public.rp_chat_messages enable row level security;

create table if not exists public.store_products (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  title text not null,
  description text not null default '',
  price_minor bigint not null check (price_minor >= 0),
  currency text not null default 'THB',
  item_payload jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.store_products enable row level security;

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.store_products(id),
  provider text not null,
  provider_reference text unique,
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null default 'THB',
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists purchases_user_created_idx on public.purchases(user_id, created_at desc);
alter table public.purchases enable row level security;

create table if not exists public.player_inventory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  sku text not null,
  quantity integer not null default 1 check (quantity between 1 and 100000),
  source text not null check (source in ('purchase','admin_grant','quest','loot')),
  source_reference text,
  created_at timestamptz not null default now()
);
create index if not exists inventory_character_idx on public.player_inventory(character_id);
alter table public.player_inventory enable row level security;

create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_audit_log enable row level security;

-- Network/device data is separated from public profile data and only visible to staff.
create table if not exists public.private_player_telemetry (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  ip_address inet,
  country_code text,
  province_estimate text,
  device_label text,
  user_agent text,
  notice_accepted_at timestamptz not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);
create index if not exists telemetry_user_created_idx on public.private_player_telemetry(user_id, created_at desc);
create index if not exists telemetry_expiry_idx on public.private_player_telemetry(expires_at);
alter table public.private_player_telemetry enable row level security;

-- Client-readable data is restricted to the signed-in user's own records.
drop policy if exists roles_read_self_or_staff on public.user_roles;
create policy roles_read_self_or_staff on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or private.has_staff_role(array['Owner','Admin']));
drop policy if exists profile_read_self_or_staff on public.player_profiles;
create policy profile_read_self_or_staff on public.player_profiles for select to authenticated
using (user_id = (select auth.uid()) or private.has_staff_role(array['Owner','Admin','Moderator']));
drop policy if exists profile_insert_self on public.player_profiles;
create policy profile_insert_self on public.player_profiles for insert to authenticated
with check (user_id = (select auth.uid()));
drop policy if exists profile_update_self on public.player_profiles;
create policy profile_update_self on public.player_profiles for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists characters_read_self_or_staff on public.characters;
create policy characters_read_self_or_staff on public.characters for select to authenticated
using (user_id = (select auth.uid()) or private.has_staff_role(array['Owner','Admin','Moderator']));
drop policy if exists characters_insert_self on public.characters;
create policy characters_insert_self on public.characters for insert to authenticated
with check (user_id = (select auth.uid()));
drop policy if exists characters_update_self on public.characters;
create policy characters_update_self on public.characters for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists sessions_read_self_or_staff on public.player_sessions;
create policy sessions_read_self_or_staff on public.player_sessions for select to authenticated
using (user_id = (select auth.uid()) or private.has_staff_role(array['Owner','Admin','Moderator']));
drop policy if exists sessions_insert_self on public.player_sessions;
create policy sessions_insert_self on public.player_sessions for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists chat_read_authenticated on public.rp_chat_messages;
create policy chat_read_authenticated on public.rp_chat_messages for select to authenticated using (true);
drop policy if exists chat_insert_self on public.rp_chat_messages;
create policy chat_insert_self on public.rp_chat_messages for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists products_read_active on public.store_products;
create policy products_read_active on public.store_products for select to authenticated using (active = true);
drop policy if exists purchases_read_self_or_staff on public.purchases;
create policy purchases_read_self_or_staff on public.purchases for select to authenticated
using (user_id = (select auth.uid()) or private.has_staff_role(array['Owner','Admin']));
drop policy if exists purchases_create_self on public.purchases;
create policy purchases_create_self on public.purchases for insert to authenticated
with check (user_id = (select auth.uid()) and status = 'pending' and paid_at is null);

drop policy if exists inventory_read_self_or_staff on public.player_inventory;
create policy inventory_read_self_or_staff on public.player_inventory for select to authenticated
using (user_id = (select auth.uid()) or private.has_staff_role(array['Owner','Admin','Moderator']));
drop policy if exists audit_read_staff on public.admin_audit_log;
create policy audit_read_staff on public.admin_audit_log for select to authenticated
using (private.has_staff_role(array['Owner','Admin']));
drop policy if exists telemetry_read_staff on public.private_player_telemetry;
create policy telemetry_read_staff on public.private_player_telemetry for select to authenticated
using (private.has_staff_role(array['Owner','Admin']));

-- No client-side writes to roles, purchases status, inventory, audit logs or telemetry.
revoke insert, update, delete on public.user_roles, public.player_inventory, public.admin_audit_log,
  public.private_player_telemetry from anon, authenticated;
revoke update, delete on public.purchases from anon, authenticated;
revoke update, delete on public.store_products from anon, authenticated;
