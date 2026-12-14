# Battle Fight world assets

The runtime expects real GLB models and PBR texture sets in these folders. Binary models are deliberately not replaced by primitive box art.

## GLB model filenames
Place optimized, licensed models in `models/` using the filenames in `src/world/assets/assetManifest.ts`:
- thai-shop-01.glb, thai-shophouse-01.glb, apartment-block-01.glb
- mechanic-workshop-01.glb, vocational-school-01.glb, market-stall-01.glb
- palm-tree-01.glb, tropical-tree-01.glb, tropical-bush-01.glb
- thai-street-lamp-01.glb, thai-bus-stop-01.glb
- scooter-01.glb, pickup-truck-01.glb, canal-bridge-01.glb

## PBR texture folders
Each folder should contain basecolor/color, normal, roughness and ambient-occlusion maps (and displacement where useful):
- textures/asphalt/
- textures/sidewalk-concrete/
- textures/tropical-grass/
- textures/canal-concrete/
- textures/terracotta-roof/

## Recommended CC0 sources
- Poly Haven models and HDRIs: https://polyhaven.com/models and https://polyhaven.com/hdris
- ambientCG PBR materials: https://ambientcg.com/
- Verify the licence on each source page before committing any third-party binary.

## Performance rules
- Prefer GLB with embedded textures, 1K/2K maps, mesh compression where supported.
- Use LODs for trees/buildings and instancing for repeated props.
- Keep unique hero buildings; use several facade variants rather than repeating the same whole building.
- Do not commit 4K textures for every repeated prop; stream high-resolution maps only near the player.
