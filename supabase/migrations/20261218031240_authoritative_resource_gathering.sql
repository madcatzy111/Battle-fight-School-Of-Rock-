create or replace function public.inventory_gather_resource(
 p_user_id uuid,p_character_id uuid,p_node_id text,p_request_id uuid
) returns jsonb language plpgsql security definer set search_path=public as $$
declare
 v_character public.characters%rowtype;
 v_node public.world_resource_nodes%rowtype;
 v_old public.inventory_action_receipts%rowtype;
 v_distance double precision;
 v_yield integer;
 v_result jsonb;
begin
 if p_request_id is null or p_node_id is null then raise exception 'Invalid gather request'; end if;
 select * into v_character from public.characters where id=p_character_id and user_id=p_user_id for update;
 if not found then raise exception 'Character not found'; end if;
 select * into v_old from public.inventory_action_receipts where request_id=p_request_id;
 if found then
  if v_old.user_id<>p_user_id or v_old.character_id<>p_character_id then raise exception 'Request ID already used'; end if;
  return v_old.result;
 end if;
 select * into v_node from public.world_resource_nodes where node_id=p_node_id and active for update;
 if not found then raise exception 'Resource node unavailable'; end if;
 if v_node.respawn_at is not null and v_node.respawn_at>now() then raise exception 'จุดทรัพยากรกำลังฟื้นฟู'; end if;
 v_distance:=sqrt(
  power(coalesce((v_character.position->>'x')::double precision,0)-v_node.x,2)+
  power(coalesce((v_character.position->>'z')::double precision,0)-v_node.z,2)
 );
 if v_distance>6 then raise exception 'เข้าใกล้จุดทรัพยากรก่อน'; end if;
 v_yield:=floor(random()*(v_node.yield_max-v_node.yield_min+1))+v_node.yield_min;
 insert into public.character_inventory_items(user_id,character_id,item_id,quantity)
  values(p_user_id,p_character_id,v_node.item_id,v_yield)
  on conflict(character_id,item_id) do update
   set quantity=least(9999,public.character_inventory_items.quantity+excluded.quantity),updated_at=now();
 update public.world_resource_nodes set respawn_at=now()+make_interval(secs=>respawn_seconds),updated_at=now()
  where node_id=p_node_id;
 v_result:=jsonb_build_object('ok',true,'node_id',p_node_id,'item_id',v_node.item_id,'quantity',v_yield,
  'respawn_seconds',v_node.respawn_seconds);
 insert into public.inventory_action_receipts(request_id,user_id,character_id,action,result)
  values(p_request_id,p_user_id,p_character_id,'gather',v_result);
 return v_result;
end; $$;
revoke all on function public.inventory_gather_resource(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.inventory_gather_resource(uuid,uuid,text,uuid) to service_role;
