# Battle Fight School of Rock — verified development status

Checked 17 December 2026 against GitHub main.

## Current source
- package.json identifies version 0.5.0, using React 19, Three.js and react-three-fiber.
- src/world/WorldMap.tsx repeats a small set of building and tree assets across zones. More art direction and variation are required.
- server/relay.mjs is an optional localhost WebSocket relay (127.0.0.1:9011), limited to eight connections, with roles set via local console. It is not a publicly deployed, authenticated MMO service.
- Earlier 0.7/0.8 downloadable builds discussed in chat have not been verified as merged into this repository.

## Required before public launch
1. Import and review the newer offline gameplay sources and tests.
2. Build authenticated, server-authoritative multiplayer with persistence, combat, inventory, economy and anti-cheat.
3. Verify owner identity through authentication before granting any administrative privileges. Never grant roles from a character name or unverified email.
4. Produce original/licensed high-detail vehicle, character, weapon and interior assets; add animation blending, traffic and NPC routines.
5. Implement distinct city blocks, streaming/LOD/instancing and mobile FPS benchmarks; avoid claiming that a 20 km map can render every detailed mesh simultaneously.
6. Integrate quests, heists, businesses, interactions and user interface into the actual React game.
7. Run unit, integration, load, mobile and deployment tests before publishing a production build.

This document is a verified status and delivery checklist, not a claim that these features are implemented.
## Source integration note
The supplied V0.8.2 archive contains a more advanced relay with missions and Google identity verification than the older GitHub main. Avoid overwriting the newer archive with the earlier branch's relay. Merge the archive in a dedicated integration change and rerun tests before deployment.
