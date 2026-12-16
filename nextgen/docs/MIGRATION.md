# Legacy → Next Generation Migration Register

This document tracks migration without assuming that legacy code is complete.

| Domain | Existing source/evidence | Next-generation target | Initial status |
|---|---|---|---|
| Login / account | `src/game/account.js`, Supabase integration | Auth adapter + account state machine | inspect and verify |
| Character | Existing player/profile and appearance data | Character domain + appearance schema | partial |
| World data | `public/world/sor279.bin` | Versioned world manifest and loader | preserve; validate |
| 3D assets | `public/models/CityKit.glb`, `public/assets/` | Asset registry and loading pipeline | preserve; validate |
| World builder | `blender/2_79/build_world_assets.py` | Reproducible Blender 2.79b build pipeline | preserve; inspect |
| World streaming | `src/game/view.js`, `src/game/worldGrid.js` (where present) | Spawn-first, background chunk scheduler | redesign and test |
| Movement / controls | `src/game/controls.js`, game runtime | Input abstraction + movement domain | partial |
| Combat | `src/game/combat.js`, `src/game/rules.js` | Server-validated combat domain | partial |
| Careers | `src/game/careers.js` | Career/quest contracts and server rewards | partial |
| Realtime | `src/game/net.js`, `server/worker.mjs`, `server/simulation.mjs` | Versioned authoritative protocol | inspect and verify |
| Admin / shop | `src/admin/`, `shop.html` | Protected admin and economy applications | partial |
| Weather / sound | `src/game/sound.js` and environment modules | Independent environment/audio services | inspect |

## Migration sequence

1. Inventory existing code, database schema, Worker bindings and asset manifests. Mark each feature implemented, partial, planned or verified.
2. Establish tests and protocol contracts before moving gameplay.
3. Build app shell and auth state machine. Keep login independent of 3D initialization.
4. Add 3D runtime and load the existing spawn cell; verify non-blocking world streaming.
5. Validate the 80×80 world, eight regions, road/ramp/rail/water connectivity and existing GLB references.
6. Move movement and character state behind domain interfaces.
7. Move combat, NPCs, careers, quests and vehicles to server-authoritative flows.
8. Move inventory, shops, bank and economy to idempotent server transactions.
9. Add admin, police/wanted, live events and observability.
10. Run mobile, browser, reconnect, performance and security acceptance tests.
11. Deploy a separate staging preview. Switch production only after explicit acceptance.

## Non-negotiable preservation checks

- No region removed from the 80×80 world.
- No replacement of the established game look with generic cinematic/GTA concept visuals.
- No loss of existing building/vehicle/character assets without an approved replacement.
- No client-authoritative money, inventory, PvP damage or quest rewards.
- No dependency on full-world loading before Login or spawn becomes usable.
