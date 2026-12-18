create table if not exists public.character_npc_relationships (
  character_id uuid not null references public.characters(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  npc_id text not null check (npc_id ~ '^npc_[0-7]_[0-4]$'),
  npc_kind text not null check (npc_kind in ('classmate','citizen')),
  relationship smallint not null default 0 check (relationship between 0 and 100),
  met boolean not null default false,
  conversation_count integer not null default 0 check (conversation_count >= 0),
  unlocked_topics text[] not null default array['introduction']::text[],
  claimed_gifts text[] not null default '{}'::text[],
  last_conversation_at timestamptz,
  last_summoned_at timestamptz,
  last_help_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (character_id, npc_id)
);

create index if not exists character_npc_relationships_user
  on public.character_npc_relationships(user_id, character_id);

alter table public.character_npc_relationships enable row level security;
revoke all on public.character_npc_relationships from anon, authenticated;
grant all on public.character_npc_relationships to service_role;
