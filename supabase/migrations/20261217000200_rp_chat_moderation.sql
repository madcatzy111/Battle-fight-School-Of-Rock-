-- Server-side RP chat moderation and command validation.
create or replace function private.validate_rp_chat()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  normalized text;
  blocked text[] := array[
    'เหี้ย','สัส','สัตว์','ควย','หี','เย็ด','มึง','กู','ไอ้ควาย','อีควาย',
    'fuck','fucker','fucking','shit','bitch','asshole','motherfucker','nigger'
  ];
  term text;
begin
  if new.body is null or char_length(btrim(new.body)) = 0 then
    raise exception 'ข้อความว่างไม่อนุญาต';
  end if;
  normalized := lower(btrim(new.body));
  foreach term in array blocked loop
    if position(term in normalized) > 0 then
      raise exception 'ข้อความมีคำไม่เหมาะสม กรุณาแก้ไขก่อนส่ง';
    end if;
  end loop;
  if left(normalized, 1) = '/' and new.command is null then
    raise exception 'คำสั่ง RP ไม่ถูกต้อง';
  end if;
  if new.command is not null and new.command not in ('me','do','ooc','try','roll','911','ad','tweet','report') then
    raise exception 'ไม่รองรับคำสั่งนี้';
  end if;
  return new;
end;
$$;
drop trigger if exists validate_rp_chat_before_insert on public.rp_chat_messages;
create trigger validate_rp_chat_before_insert
before insert on public.rp_chat_messages
for each row execute function private.validate_rp_chat();
