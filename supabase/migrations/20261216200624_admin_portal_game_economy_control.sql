alter table public.characters
  add column if not exists premium_currency bigint not null default 0 check (premium_currency >= 0),
  add column if not exists bank_balance bigint not null default 0 check (bank_balance >= 0);

alter table public.player_sessions
  add column if not exists last_seen_at timestamptz not null default now(),
  add column if not exists platform text not null default 'web';

alter table public.store_products
  add column if not exists product_type text not null default 'item'
    check (product_type in ('item','weapon','vehicle','gems','bundle')),
  add column if not exists created_at timestamptz not null default now();

alter table public.purchases
  add column if not exists fulfilled_at timestamptz,
  add column if not exists payment_metadata jsonb not null default '{}'::jsonb;

create table if not exists public.player_bans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 500),
  banned_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  lifted_at timestamptz,
  lifted_by uuid references auth.users(id),
  check (expires_at is null or expires_at > created_at),
  check ((lifted_at is null and lifted_by is null) or (lifted_at is not null and lifted_by is not null))
);
create unique index if not exists player_bans_one_unlifted_per_user
  on public.player_bans(user_id) where lifted_at is null;
create index if not exists player_bans_active_lookup
  on public.player_bans(user_id, expires_at) where lifted_at is null;

create table if not exists public.admin_commands (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('kick','warn','teleport','inventory_refresh','stats_refresh','announcement')),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','delivered','completed','failed','cancelled')),
  requested_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  completed_at timestamptz,
  result jsonb not null default '{}'::jsonb
);
create index if not exists admin_commands_target_pending on public.admin_commands(target_user_id, status, created_at);

create table if not exists public.game_events (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in ('player_join','player_leave','player_kill','player_death','suicide','drowning','vehicle_collision','warning','announcement','job_complete','purchase','system')),
  actor_user_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  actor_name text,
  target_name text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists game_events_recent on public.game_events(created_at desc);

create table if not exists public.game_announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) between 1 and 240),
  channel text not null default 'global' check (channel in ('global','system','department')),
  active boolean not null default true,
  created_by uuid not null references auth.users(id),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists game_announcements_active on public.game_announcements(active, starts_at, ends_at);

create table if not exists public.economy_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  currency text not null check (currency in ('cash','gems','bank')),
  delta bigint not null check (delta <> 0),
  balance_after bigint not null check (balance_after >= 0),
  reason text not null check (char_length(reason) between 3 and 240),
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists economy_ledger_player_recent on public.economy_ledger(user_id, created_at desc);

create table if not exists public.game_servers (
  server_id text primary key,
  name text not null,
  status text not null default 'unknown' check (status in ('online','offline','maintenance','unknown')),
  current_players integer not null default 0 check (current_players >= 0),
  max_players integer not null default 100 check (max_players > 0),
  last_heartbeat timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.player_bans enable row level security;
alter table public.admin_commands enable row level security;
alter table public.game_events enable row level security;
alter table public.game_announcements enable row level security;
alter table public.economy_ledger enable row level security;
alter table public.game_servers enable row level security;
revoke all on public.player_bans, public.admin_commands, public.game_events, public.game_announcements, public.economy_ledger, public.game_servers from anon, authenticated;
grant all on public.player_bans, public.admin_commands, public.game_events, public.game_announcements, public.economy_ledger, public.game_servers to service_role;
grant usage, select on all sequences in schema public to service_role;

create or replace function private.protect_character_economy()
returns trigger language plpgsql security definer set search_path = ''
as $function$
begin
  if (select auth.uid()) is not null then
    if tg_op = 'INSERT' then
      new.level := 1;
      new.experience := 0;
      new.currency := 0;
      new.premium_currency := 0;
      new.bank_balance := 0;
    else
      new.level := old.level;
      new.experience := old.experience;
      new.currency := old.currency;
      new.premium_currency := old.premium_currency;
      new.bank_balance := old.bank_balance;
    end if;
    new.outfit := coalesce(new.outfit, '{}'::jsonb) || jsonb_build_object(
      'level', new.level, 'xp', new.experience, 'money', new.currency,
      'credits', new.premium_currency, 'bank', new.bank_balance
    );
  end if;
  return new;
end;
$function$;
drop trigger if exists protect_character_economy on public.characters;
create trigger protect_character_economy before insert or update on public.characters
for each row execute function private.protect_character_economy();
revoke all on function private.protect_character_economy() from public, anon, authenticated;
