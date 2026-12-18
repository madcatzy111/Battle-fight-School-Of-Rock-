# MMO RPG World Progression

This branch adds a reusable rules layer for a broader MMO RPG progression loop.

## Regional journey

- Riverside City: starter hub, beginner gathering, mechanic and delivery work.
- Fishing Jerry (level 3): fishing, shell gathering, boat deliveries and seafood trade.
- Country Tree (level 4): woodcutting, fruit farms, herbs and livestock work.
- Western City (level 7): salvage yard, mechanics, deliveries and crafting.
- Quarry Ridge (level 9): iron/copper mining, smelting and stonecutting.
- Chinatown (level 11): herbs, spice trade and specialty crafting.
- Boyaland (level 14): industrial salvage, rare alloys and higher-risk combat contracts.

Every region is gated by both a suggested level and a named introductory quest. The intended flow is to discover a new district through NPC dialogue, complete its introduction, then unlock repeatable work and resource nodes.

## Gameplay loops

1. Discover local points of interest and gather resources.
2. Spend stamina and wait for a node's respawn timer.
3. Gain character XP and profession skill XP.
4. Sell raw materials or use recipes to craft useful goods.
5. Take regional jobs and unlock further regions.

## Integration and security notes

The source module is a pure rules layer. Its reward functions are suitable for the authoritative server, not as a trusted client-side economy. This branch adds the rules and unit tests; it does not yet wire gathering prompts, 3D node props, NPC quest dialogue, persistent Supabase storage, or server RPCs into the live game. Those integrations must be completed before deployment. Keep resource grants and unlock validation server-authoritative to prevent inventory and currency spoofing.
