# Battle Fight engine portability and asset pipeline

## Current runtime

The live browser game is a Three.js/WebGL runtime. Keep it playable while extracting engine-neutral gameplay and content contracts. Do not attempt a one-shot rewrite of the live game.

## Target architecture

- **Game domain:** player profile, inventory, economy, quests, jobs, combat events, vehicle ownership and moderation commands. This layer must not import Three.js, DOM, PeerJS or a specific engine.
- **World/content contract:** stable IDs for zones, spawn points, roads, buildings, interiors, navigation, collision, weather regions and streaming cells.
- **Asset pipeline:** Blender source -> glTF 2.0 / GLB -> validated manifest -> compressed textures (KTX2/Basis) and meshopt where supported -> platform-specific bundles.
- **Engine adapters:** Web Three.js first; Godot 4 (GDScript/C#) or Unity (C#) as candidate native clients. A future Unreal client can consume the same GLB/content IDs but needs a separate importer and runtime adapter.
- **Backend:** Supabase Auth + Postgres + Edge Functions for canonical identity, economy, purchases, moderation audit and authoritative game APIs. The browser client never receives service-role credentials.

## Portability rules

1. Use stable content IDs, never runtime mesh names, as save-game references.
2. Store world coordinates, rotations, collision bounds and interaction IDs in the world manifest.
3. Keep gameplay formulas and progression rules in engine-neutral modules.
4. Keep render materials, shaders, particles, animation rigs and input mapping inside engine adapters.
5. Every network command is versioned, validated and idempotent.
6. Every purchase is fulfilled only after a verified payment webhook; pending orders do not mint gems.
7. Treat client-side positions, cash, damage, inventory and kill events as untrusted until validated by an authoritative server.

## 1.5-2.3 GB content budget (target, not current build size)

| Bundle | Target |
|---|---:|
| Core runtime, UI, audio and shared shaders | 180-250 MB |
| Riverside + shared city kit | 420-580 MB |
| Other cities and rural regions | 380-560 MB |
| Characters, NPCs, monsters and animations | 160-220 MB |
| Vehicles, weapons and equipment | 110-160 MB |
| Audio, radio and voice assets | 100-150 MB |
| Optional high-resolution texture/4K packs | 150-250 MB |
| **Total target** | **1.50-2.17 GB** |

Use a small initial web download (target 150-250 MB), then stream zone packs and optional HD texture packs. Legacy devices should receive low-resolution textures, fewer particles, reduced shadows, capped draw distance and simplified post-processing. Do not force a 4K texture pack onto phones or old PCs.

## Build phases

1. Stabilize the browser game and preserve current save IDs.
2. Move rules, inventory, quests, jobs, combat definitions and world IDs into engine-neutral modules with tests.
3. Standardize GLB + manifest exports from Blender; add validation and LOD/texture budgets.
4. Build a second client prototype (Godot 4 is the recommended open-source native candidate; Unity is an alternative if its ecosystem is preferred).
5. Connect both clients to the same versioned backend APIs and authoritative session server.
6. Run compatibility/performance tests on low-end Android, iOS and desktop before switching any production entry point.

## Current scope

This phase introduces the versioned adapter/manifest contract and runtime weather effects. It does not claim that native Android/iOS/PC clients, authoritative dedicated servers, 4K assets or a 2 GB production package already exist.
