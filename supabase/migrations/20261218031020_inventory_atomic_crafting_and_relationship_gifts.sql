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
