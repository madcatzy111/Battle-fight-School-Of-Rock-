# Battle Fight: School Of Rock — Thai Open World

A React Three Fiber / Three.js third-person world prototype. The environment is being expanded into a 20 × 20-zone Thai city map.

## World scale

- 20 columns × 20 rows = 400 zones.
- Each zone is 256 m × 256 m.
- Total playable footprint: 5,120 m × 5,120 m (about 26.2 km²).
- The central 4 × 4 zone district is reserved for the School Of Rock vocational college.
- City districts include Western City, Riverside City, Chinatown City, an industrial district, Boyaland, Country Tree and Fishing Jerry.
- The existing canal and player movement/camera/collision systems remain part of the runtime.

## Blender 2.79 asset authoring

The scene and GLB authoring script is:

`blender/2_79/build_world_assets.py`

This script is specifically written for the Blender 2.79 Python API. It builds:
- the 20 × 20 world terrain, asphalt road grid and raised sidewalks;
- a deep 5.5 m canal with animated reflective water, sloped concrete banks, a submerged bed and instanced access ladders for entering and exiting the water;
- a large vocational campus with separate administration, classroom, engineering, mechanical, computer, canteen and automotive buildings;
- football field, basketball court, campus roads, parking bays, gate and guardhouse;
- convenience store, Thai local shop, gas station, shophouses, apartments, mechanic workshop, market stall and bus stop;
- tropical trees, palms, bushes, street lamps and electric poles;
- GLB export targets for the runtime asset registry.

Run it from the repository root using Blender 2.79:

```bash
blender -b --python blender/2_79/build_world_assets.py
```

The script saves the editable scene to `blender/2_79/output/BattleFightWorld20x20.blend`.

The build script also renders two real Blender 2.79 Cycles previews after saving the scene: `blender/2_79/output/BattleFight_Campus_Preview.png` (1280×720, campus camera) and `blender/2_79/output/BattleFight_City20x20_Overview.png` (1600×900, orthographic city overview framed to the 5.12km map), each at 16 samples. Both camera objects are retained in the saved `.blend` project; the campus camera is left active.` and attempts to export the GLB models to `public/assets/models/`.

**Blender compatibility:** use Blender 2.79 and a glTF 2.0 exporter addon compatible with that Blender version. The script has not been validated in a live Blender 2.79 session yet. The Blender-to-glTF axis conversion is accounted for in the school entrance spawn and collision footprints.

## Real-world asset and PBR texture requirements

The procedural builder creates detailed mesh-based starter assets. For photorealistic production quality, supply licensed, high-quality PBR texture maps and replace hero assets with licensed production GLBs as appropriate. The script generates deterministic 256×256 tiling starter PBR maps for asphalt, grass, concrete and brick when artist-supplied maps are absent. It also creates UVs on box-based meshes before GLB export. These generated maps are procedural starter materials, not photographic scans. For final photorealistic quality, replace them with licensed scanned PBR textures. The script can also read artist-supplied source textures from:

`assets_src/textures/`

Expected source names include `asphalt_basecolor.jpg`, `asphalt_normal.jpg`, `asphalt_roughness.jpg`, and corresponding `grass_*`, `concrete_*`, `brick_*`, `glass_*` and `metal_*` maps. Check each third-party asset licence before committing it.

Recommended sources for properly licensed materials and models:
- https://polyhaven.com/
- https://ambientcg.com/

## Runtime

```bash
npm install
npm run dev
```

The temporary prototype HUD/menu overlays have been removed. The Canvas, player controller, third-person camera, world streaming and canal remain. The new combat/MMO HUD is intentionally deferred until the city layout and assets are established.

## Asset status

The repository contains the GLB loader and the asset manifest. The generated binary GLB files and real downloaded PBR images are not checked in by this change. Run the Blender script and provide the optional licensed texture maps before expecting the detailed models to appear in the browser.
