# Battle Fight: School Of Rock — World Prototype 0.2

A first web-based 3D world scaffold using React, Three.js and React Three Fiber.

## Requirements
- Node.js 20.19+ or 22.12+
- npm

## Run
```bash
npm install
npm run dev
```

## Current prototype
- 9×16 zone layout (144 zones), 256m per zone.
- Approximate world footprint: 2,304m × 4,096m (9 columns × 16 rows).
- Placeholder procedural terrain, roads, buildings, trees and eastern coastline.
- Basic placeholder player controlled with WASD / arrow keys.
- Isometric orbit camera and third-person follow camera toggle.
- Zone coordinate HUD and optional 9×16 grid overlay.

## Important limitations
This is a technical greybox, not the final art pass. Buildings, trees and the player are procedural placeholders. City boundaries, detailed Thai architecture, actual character models, mobile analog controls, collision, vehicle systems, networking, quests and persistence are not implemented yet.

## Suggested next modules
1. Zone streaming and city/zone metadata.
2. Road graph and intersections.
3. Thai building kits and landmark placement.
4. Player controller, collision and mobile analog.
5. GLB asset pipeline and animation controller.
6. Multiplayer server and persistence.
