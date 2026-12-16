# Next Generation — Technical Architecture

## 1. Runtime boundaries

### Client application
React + Vite shell for boot, login, character selection, game HUD, menus and mobile input. The application must mount a responsive shell immediately; network requests and world loading run as independent tasks with timeouts, retries and visible recoverable errors.

### 3D runtime
A dedicated runtime owns renderer, scene, camera, input, asset loading, physics/collision and world streaming. UI must not own renderer lifecycle. Renderer failure must not freeze account screens.

### World runtime
Loads the existing 80×80 world data and preserves all eight regions and existing assets. Streaming pipeline:
1. Validate manifest and world-pack version.
2. Load spawn cell and essential collision/navigation data.
3. Signal playable readiness once spawn requirements are met.
4. Stream neighboring chunks in a bounded background queue.
5. Prioritize visible/nearby assets and cancel obsolete work.
6. Recover from individual asset failures without blocking the whole map.

Roads, sidewalks, ramps, elevated expressways, rail bridges, stations, waterways and pedestrian routes must use explicit connectivity data and validation. Do not solve performance by deleting regions, buildings or world detail.

### Game domain
Independent modules: account, character, movement, combat, weapons, NPC/AI, careers, school/training, quests, vehicles/transit, inventory, equipment, shops, economy, police/wanted, admin and live operations.

### Realtime service
Cloudflare Worker routes authenticated WebSocket sessions to Durable Object game rooms. The server validates input, simulates authoritative state, broadcasts snapshots/events and persists durable outcomes through trusted server paths.

### Persistence
Supabase Auth provides identity. RLS protects player-owned records. Sensitive mutations must go through trusted server-side validation. Client must never write authoritative balance, item ownership, combat rewards or role assignments directly.

## 2. Network protocol

All messages are versioned and schema-validated. Required envelope fields:
- protocolVersion
- messageId
- sessionId
- type
- sentAt
- payload

Client messages are input intents, not final state. Server messages include authoritative snapshots, accepted/rejected actions, combat events, inventory/economy outcomes and reconnect state. Enforce payload limits, rate limits, sequence checks and server-side movement/combat validation.

## 3. Reliability requirements

- Login and character selection remain usable when world services are unavailable.
- World boot has a timeout and retry path; no infinite loading screen.
- Spawn readiness is distinct from full-world readiness.
- WebSocket reconnect uses bounded exponential backoff and session resumption.
- Duplicate purchase/reward requests are idempotent.
- Asset failures are isolated and logged with asset path and cell coordinates.
- Loading progress reflects real milestones, not a fake percentage.

## 4. Performance requirements

- No synchronous full-world decode on the main UI thread.
- Chunk streaming uses bounded concurrency and prioritization.
- Reuse shared geometry/materials where safe; use instancing for repeated props.
- Dispose stale GPU resources and listeners on scene teardown.
- Mobile quality profiles adjust render scale, shadows and effects without removing world content.
- Profile Android devices before selecting default budgets.

## 5. Security

- Verify Supabase JWT on the server.
- Validate all client payloads against schemas.
- Server-authoritative movement, combat, inventory, money, quests and vehicle ownership.
- Apply rate limits and replay protection.
- Keep service-role keys and Worker secrets out of client bundles.
- Audit privileged admin actions.

## 6. Testing layers

- Unit: domain rules and deterministic simulation.
- Contract: client/server message schemas.
- Integration: Supabase auth/RLS and Worker room lifecycle.
- World validation: manifest, cell connectivity, asset existence, collision and route continuity.
- E2E: login, character select, spawn, reconnect and mobile input.
- Performance: initial playable time, chunk queue, frame time, memory and network payloads.

## 7. Acceptance gates

A phase cannot be marked complete until its tests pass and it has been exercised on the target deployment. A successful build alone does not prove the game is playable.
