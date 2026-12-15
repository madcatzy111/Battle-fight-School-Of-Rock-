# Blender 2.79b City Authoring

## Rebuild the game world

Run the existing builder in Blender 2.79b:

```bash
blender -b --factory-startup --python-exit-code 1 -P blender/2_79/build_world_assets.py
```

The builder keeps the existing detailed building, vehicle, character and material prefabs, then generates the 80x80 island world, shoreline promenade tiles, road/rail bridges, metro stations and game data pack.

## Edit buildings

1. Open `blender/2_79/output/SchoolOfRock279.blend` in Blender 2.79b.
2. In the Text Editor, open `blender/2_79/building_editor.py` and press Alt+P.
3. In the 3D View, open the `B. Fight` tool shelf tab.
4. Choose a prefab and press Place. Use G to move, R to rotate, and Shift+D or the Copy button to duplicate.
5. Press Export to Game JSON. This writes `blender/2_79/output/building_overrides.json`.
6. Run `build_world_assets.py` again. Valid prefab placements are merged into the scene and the streamed `public/world/sor279.bin` pack.

The editor stores only prefab name, world position, yaw and uniform scale. It never deletes or overwrites source prefab geometry.
