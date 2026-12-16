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
      new.updated_at := now();
    else
      new.level := old.level;
      new.experience := old.experience;
      new.currency := old.currency;
      new.premium_currency := old.premium_currency;
      new.bank_balance := old.bank_balance;
      new.updated_at := old.updated_at;
    end if;
    new.outfit := coalesce(new.outfit, '{}'::jsonb) || jsonb_build_object(
      'level', new.level, 'xp', new.experience, 'money', new.currency,
      'credits', new.premium_currency, 'bank', new.bank_balance
    );
  end if;
  return new;
end;
$function$;
revoke all on function private.protect_character_economy() from public, anon, authenticated;
