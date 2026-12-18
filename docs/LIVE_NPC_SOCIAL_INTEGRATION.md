# Live NPC Social Integration

## Wired into the active game
The active GitHub Pages entry point loads `src/game/main.js`, which imports the legacy 3D game loop in `src/game/play.js`. The social integration is wired there rather than into the separate React prototype entry point.

- NPCs in the existing civilian population can be approached with the E interaction prompt.
- The conversation dialog shows a 0–100 relationship meter, relationship tier, unlocked topics and exactly three response choices for the selected topic.
- Topic progression follows relationship thresholds: introduction/daily life/city news, school/hobbies, personal stories/shared plans, secrets, and promises.
- NPCs keep their normal ambient movement. They do not follow the player unless explicitly summoned.
- The Special menu contains phone contacts. Only classmate NPC slots 0 and 1 with at least Friend relationship can be called. Citizens cannot be summoned.
- A summoned classmate walks toward the player's current position, then stops after arriving.

## Supabase persistence and validation
Migration `npc_social_relationships` creates `public.character_npc_relationships`. RLS is enabled and direct anon/authenticated access is revoked. The authenticated `game-control` Edge Function owns reads and writes.

Actions:
- `npc_social_list`: load the current character's social records.
- `npc_social_start`: record first meeting/conversation and open starter topics.
- `npc_social_choice`: validate the topic and choice server-side, calculate relationship delta, and unlock topics.
- `npc_summon`: allow classmate summons only at Friend tier, with a cooldown.
- `npc_ally_assist`: server-side eligibility and cooldown check for trusted classmates.

## Still outstanding
- The Edge Function source in this branch must be deployed before the new actions are callable in production.
- The UI changes need a successful CI build and browser/device smoke test before merge or Pages deployment.
- The ally-assist eligibility action is not yet connected to the live combat AI/animation.
- Relationship-tier gifts are not yet granted through the server inventory ledger.
- The regional gathering module still needs 3D resource node placement, interaction prompts, authoritative harvesting/cooldowns, inventory and crafting UI, and server-validated item grants.
- No GitHub Pages deployment is included in this branch.
