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

create or replace function public.inventory_process_action(
 p_action text,p_user_id uuid,p_character_id uuid,p_request_id uuid,
 p_npc_id text default null,p_recipe_id text default null
) returns jsonb language plpgsql security definer set search_path=public as $$
declare
 v_old public.inventory_action_receipts%rowtype; v_character uuid; v_recipe jsonb; v_need jsonb;
 v_output text; v_output_qty integer; v_item text; v_qty integer;
 v_row public.character_npc_relationships%rowtype; v_tier text; v_gift_item text;
 v_claimed text[]; v_relationship integer; v_result jsonb;
begin
 if p_request_id is null or p_action not in ('craft','claim_gift') then raise exception 'Invalid inventory action'; end if;
 select id into v_character from public.characters where id=p_character_id and user_id=p_user_id;
 if v_character is null then raise exception 'Character not found'; end if;
 select * into v_old from public.inventory_action_receipts where request_id=p_request_id;
 if found then
  if v_old.user_id<>p_user_id or v_old.character_id<>p_character_id then raise exception 'Request ID already used'; end if;
  return v_old.result;
 end if;
 if p_action='craft' then
  v_recipe:=case p_recipe_id
   when 'wood_plank' then '{"needs":{"wood_log":2},"output":"wood_plank","quantity":1}'::jsonb
   when 'iron_ingot' then '{"needs":{"iron_ore":3},"output":"iron_ingot","quantity":1}'::jsonb
   when 'fishing_rod' then '{"needs":{"wood_plank":2,"iron_ingot":1},"output":"fishing_rod","quantity":1}'::jsonb
   when 'repair_kit' then '{"needs":{"wood_plank":1,"iron_ingot":1},"output":"repair_kit","quantity":1}'::jsonb
   else null end;
  if v_recipe is null then raise exception 'Recipe unavailable'; end if;
  v_need:=v_recipe->'needs';
  for v_item,v_qty in select key,value::text::integer from jsonb_each(v_need) loop
   update public.character_inventory_items set quantity=quantity-v_qty,updated_at=now()
    where character_id=p_character_id and user_id=p_user_id and item_id=v_item and quantity>=v_qty;
   if not found then raise exception 'Insufficient materials: %',v_item; end if;
  end loop;
  v_output:=v_recipe->>'output'; v_output_qty:=(v_recipe->>'quantity')::integer;
  insert into public.character_inventory_items(user_id,character_id,item_id,quantity)
   values(p_user_id,p_character_id,v_output,v_output_qty)
   on conflict(character_id,item_id) do update set quantity=public.character_inventory_items.quantity+excluded.quantity,updated_at=now();
  v_result:=jsonb_build_object('ok',true,'recipe_id',p_recipe_id,'item_id',v_output,'quantity',v_output_qty);
 else
  if p_npc_id !~ '^npc_[0-7]_[0-4]$' then raise exception 'Invalid NPC'; end if;
  select * into v_row from public.character_npc_relationships
   where character_id=p_character_id and user_id=p_user_id and npc_id=p_npc_id for update;
  if not found or not v_row.met then raise exception 'Meet this NPC first'; end if;
  v_relationship:=greatest(0,least(100,coalesce(v_row.relationship,0)));
  v_tier:=case when v_relationship>=90 then 'trusted' when v_relationship>=70 then 'close_friend'
   when v_relationship>=45 then 'friend' when v_relationship>=20 then 'acquaintance' else 'stranger' end;
  v_gift_item:=case v_tier when 'trusted' then 'personal_keepsake' when 'close_friend' then 'rare_material_bundle'
   when 'friend' then 'first_aid_kit' when 'acquaintance' then 'local_snack' else null end;
  if v_gift_item is null then raise exception 'Relationship too low'; end if;
  v_claimed:=coalesce(v_row.claimed_gifts,ARRAY[]::text[]);
  if v_tier=any(v_claimed) then raise exception 'Gift tier already claimed'; end if;
  update public.character_npc_relationships set claimed_gifts=array_append(v_claimed,v_tier),updated_at=now()
   where character_id=p_character_id and user_id=p_user_id and npc_id=p_npc_id;
  insert into public.character_inventory_items(user_id,character_id,item_id,quantity) values(p_user_id,p_character_id,v_gift_item,1)
   on conflict(character_id,item_id) do update set quantity=public.character_inventory_items.quantity+1,updated_at=now();
  insert into public.character_gift_transactions(user_id,character_id,npc_id,item_id,quantity,relationship_delta)
   values(p_user_id,p_character_id,p_npc_id,v_gift_item,1,0);
  v_result:=jsonb_build_object('ok',true,'npc_id',p_npc_id,'item_id',v_gift_item,'quantity',1,'tier',v_tier);
 end if;
 insert into public.inventory_action_receipts(request_id,user_id,character_id,action,result)
  values(p_request_id,p_user_id,p_character_id,p_action,v_result);
 return v_result;
end; $$;
revoke all on function public.inventory_process_action(text,uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.inventory_process_action(text,uuid,uuid,uuid,text,text) to service_role;
