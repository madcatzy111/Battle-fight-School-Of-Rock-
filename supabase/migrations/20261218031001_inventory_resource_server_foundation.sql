-- Inventory/resource server schema and atomic crafting/gift actions.
create table if not exists public.character_inventory_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  item_id text not null check (item_id ~ '^[a-z0-9_:-]{2,64}$'),
  quantity integer not null default 0 check (quantity >= 0 and quantity <= 9999),
  updated_at timestamptz not null default now(),
  unique (character_id, item_id)
);
create table if not exists public.world_resource_nodes (
  node_id text primary key check (node_id ~ '^[a-z0-9_-]{3,80}$'),
  resource_type text not null check (resource_type in ('tree','ore','fish','fruit','crop')),
  zone_id text not null, x double precision not null, z double precision not null,
  item_id text not null, yield_min integer not null default 1 check (yield_min between 1 and 99),
  yield_max integer not null default 2 check (yield_max between yield_min and 99),
  respawn_seconds integer not null default 300 check (respawn_seconds between 10 and 86400),
  active boolean not null default true, respawn_at timestamptz, updated_at timestamptz not null default now()
);
create table if not exists public.character_craft_jobs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  recipe_id text not null, quantity integer not null check (quantity between 1 and 50),
  status text not null default 'queued' check (status in ('queued','completed','cancelled')),
  created_at timestamptz not null default now(), completed_at timestamptz
);
create table if not exists public.character_career_state (
  character_id uuid primary key references public.characters(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id text, job_xp integer not null default 0 check (job_xp >= 0),
  level integer not null default 1 check (level between 1 and 100), updated_at timestamptz not null default now()
);
create table if not exists public.inventory_action_receipts (
  request_id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  action text not null, result jsonb not null, created_at timestamptz not null default now()
);
create table if not exists public.character_gift_transactions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade, npc_id text not null,
  item_id text not null, quantity integer not null check (quantity between 1 and 10),
  relationship_delta integer not null, created_at timestamptz not null default now()
);
create index if not exists character_inventory_user_character_idx on public.character_inventory_items(user_id, character_id);
create index if not exists world_resource_zone_idx on public.world_resource_nodes(zone_id, active);
create index if not exists character_craft_jobs_character_idx on public.character_craft_jobs(character_id, created_at desc);
create index if not exists inventory_receipts_character_idx on public.inventory_action_receipts(character_id, created_at desc);
alter table public.character_inventory_items enable row level security;
alter table public.world_resource_nodes enable row level security;
alter table public.character_craft_jobs enable row level security;
alter table public.character_career_state enable row level security;
alter table public.inventory_action_receipts enable row level security;
alter table public.character_gift_transactions enable row level security;
revoke all on public.character_inventory_items, public.world_resource_nodes, public.character_craft_jobs,
 public.character_career_state, public.inventory_action_receipts, public.character_gift_transactions from anon, authenticated;
grant select on public.world_resource_nodes to authenticated;
insert into public.world_resource_nodes(node_id,resource_type,zone_id,x,z,item_id,yield_min,yield_max,respawn_seconds) values
('forest_tree_001','tree','country_tree',120,180,'wood_log',2,4,240),
('forest_tree_002','tree','country_tree',138,194,'wood_log',2,4,240),
('mine_ore_001','ore','western_city_mine',-220,310,'iron_ore',1,3,360),
('mine_ore_002','ore','western_city_mine',-238,326,'copper_ore',1,2,420),
('harbor_fish_001','fish','fishing_jerry',480,-120,'fresh_fish',1,3,180),
('harbor_fish_002','fish','fishing_jerry',496,-136,'sea_fish',1,2,300)
on conflict(node_id) do nothing;

