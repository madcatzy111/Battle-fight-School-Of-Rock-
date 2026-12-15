# Battle Fight: School Of Rock — Realistic World Prototype 0.3

Web-based 3D open-world foundation using React, Three.js and React Three Fiber.

## Run
```bash
npm install
npm run dev
```

## World
- 9×16 zones (144 zones), each 256m.
- World footprint 2,304m × 4,096m.
- Thai-style road grid with raised sidewalk strips and a deep canal cross-section.
- Animated water shader and canal bed/banks.
- Hybrid isometric and third-person camera; WASD movement.

## Real asset pipeline
The project now has a GLB model registry and a safe GLB loader. Put licensed binary models in `public/assets/models/` using the exact filenames listed in `src/world/assets/assetManifest.ts`. PBR texture folder conventions are documented in `public/assets/README.md`.

Recommended CC0 sources:
- Poly Haven: https://polyhaven.com/models
- ambientCG: https://ambientcg.com/

**Important:** the repository currently contains the loader, registry, canal geometry and world integration, but not the third-party binary GLB files or downloaded PBR texture maps yet. Missing GLBs use a wireframe fallback rather than pretending that a placeholder is a finished asset. The current city buildings and vegetation still include greybox meshes and need replacement by licensed, optimized GLB assets.

## Performance requirements for the full 144-zone world
- GLB + embedded PBR maps; target 1K/2K textures.
- Meshopt/Draco compression, instancing and LOD for repeated props.
- Stream assets by nearby zone; unload distant zone assets.
- Keep unique landmark buildings and use facade/prop variants for ordinary blocks.
- Swim collision/underwater controller and multiplayer synchronization are separate gameplay modules.


## Live preview
A Cloudflare Pages preview deployment is configured from the `preview` branch. Gameplay features and external asset integration remain under active development.

Preview build trigger: 2026-12-15T02:16:28.733Z
