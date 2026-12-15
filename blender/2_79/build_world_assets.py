# -*- coding: utf-8 -*-
# Battle Fight: School Of Rock
# Blender 2.79 ONLY - procedural high-detail Thai open-world asset builder.
#
# Run from the repository root:
#   blender -b --python blender/2_79/build_world_assets.py
#
# Outputs:
#   public/assets/models/*.glb  (when the Blender 2.79 glTF 2.0 exporter is enabled)
#   blender/2_79/output/BattleFightWorld20x20.blend
#
# PBR source maps are optional but strongly recommended:
#   assets_src/textures/{asphalt,grass,concrete,brick,metal,glass,roof}_basecolor.jpg
#   assets_src/textures/{same}_normal.jpg / _roughness.jpg
#
# The script uses Blender 2.79 scene groups, lamps, and the legacy object API.
# It intentionally does not use Blender 2.80+ collections or APIs.

import bpy
import os
import math
import shutil
from array import array
from mathutils import Vector

VERSION = "2.79"
ZONE_SIZE = 256.0
ZONE_COUNT = 20
WORLD_SIZE = ZONE_SIZE * ZONE_COUNT
WORLD_HALF = WORLD_SIZE * 0.5
CAMPUS_HALF = 500.0
ROAD_WIDTH = 14.0
SIDEWALK_WIDTH = 3.6

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
MODEL_DIR = os.path.join(REPO_ROOT, "public", "assets", "models")
TEXTURE_DIR = os.path.join(REPO_ROOT, "assets_src", "textures")
OUTPUT_DIR = os.path.join(SCRIPT_DIR, "output")
BLEND_OUTPUT = os.path.join(OUTPUT_DIR, "BattleFightWorld20x20.blend")

for directory in (MODEL_DIR, OUTPUT_DIR):
    if not os.path.isdir(directory):
        os.makedirs(directory)

GROUPS = {}
MATERIALS = {}


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for group in list(bpy.data.groups):
        bpy.data.groups.remove(group)
    for material in list(bpy.data.materials):
        if material.users == 0:
            bpy.data.materials.remove(material)


def new_group(name):
    group = bpy.data.groups.new(name)
    GROUPS[name] = group
    return group


def register(obj, group):
    if group is not None:
        try:
            group.objects.link(obj)
        except Exception:
            pass
    return obj


def _texture_noise(x, y, seed):
    value = math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453
    return (value - math.floor(value)) - 0.5


def generate_procedural_pbr_maps():
    """
    Create deterministic starter PBR maps when artist-supplied scans are absent.
    These are procedural tiling materials, not photographic scans; replace them
    with licensed scanned textures for final photorealistic quality.
    """
    if not os.path.isdir(TEXTURE_DIR):
        os.makedirs(TEXTURE_DIR)

    profiles = {
        "asphalt": ((0.19, 0.20, 0.205), 0.12, 0.90, 1),
        "grass": ((0.16, 0.29, 0.105), 0.22, 0.98, 2),
        "concrete": ((0.46, 0.465, 0.44), 0.10, 0.92, 3),
        "brick": ((0.39, 0.255, 0.17), 0.15, 0.88, 4)
    }
    size = 256

    for key, profile in profiles.items():
        base, variation, rough_value, seed = profile
        paths = {
            "basecolor": os.path.join(TEXTURE_DIR, key + "_basecolor.jpg"),
            "normal": os.path.join(TEXTURE_DIR, key + "_normal.jpg"),
            "roughness": os.path.join(TEXTURE_DIR, key + "_roughness.jpg")
        }
        if all(os.path.isfile(path) for path in paths.values()):
            continue

        color_pixels = array("f")
        normal_pixels = array("f")
        rough_pixels = array("f")

        def height_at(px, py):
            fine = _texture_noise(px, py, seed)
            broad = math.sin(px * 0.045 + seed) * math.cos(py * 0.037 + seed * 2)
            if key == "grass":
                blades = math.sin(px * 0.23 + math.sin(py * 0.07) * 2.0)
                return fine * 0.20 + broad * 0.12 + blades * 0.10
            if key == "asphalt":
                aggregate = math.sin(px * 0.31 + py * 0.17) * math.cos(py * 0.27)
                return fine * 0.26 + aggregate * 0.08 + broad * 0.05
            if key == "concrete":
                return fine * 0.16 + broad * 0.10
            mortar = 1.0 if (px % 48 < 3 or py % 24 < 3) else 0.0
            return fine * 0.12 + broad * 0.08 - mortar * 0.30

        heights = []
        for y in range(size):
            row = []
            for x in range(size):
                noise = _texture_noise(x, y, seed)
                broad = math.sin(x * 0.045 + seed) * math.cos(y * 0.037 + seed)
                if key == "grass":
                    detail = math.sin(x * 0.23 + math.sin(y * 0.07) * 2.0) * 0.55
                elif key == "asphalt":
                    detail = math.sin(x * 0.31 + y * 0.17) * math.cos(y * 0.27) * 0.35
                elif key == "brick":
                    detail = -0.22 if (x % 48 < 3 or y % 24 < 3) else 0.0
                else:
                    detail = 0.0
                h = noise * variation + broad * variation * 0.35 + detail * variation * 0.35
                row.append(h)
                if not os.path.isfile(paths["basecolor"]):
                    for channel in range(3):
                        value = base[channel] + h
                        if key == "grass" and channel == 1:
                            value += max(0.0, detail) * 0.09
                        if key == "brick" and channel == 0:
                            value += max(0.0, detail) * 0.05
                        color_pixels.append(max(0.0, min(1.0, value)))
                    color_pixels.append(1.0)
                if not os.path.isfile(paths["roughness"]):
                    rough = rough_value + noise * 0.10
                    rough_pixels.extend((rough, rough, rough, 1.0))
            heights.append(row)

        if not os.path.isfile(paths["normal"]):
            for y in range(size):
                for x in range(size):
                    left = heights[y][(x - 1) % size]
                    right = heights[y][(x + 1) % size]
                    down = heights[(y - 1) % size][x]
                    up = heights[(y + 1) % size][x]
                    nx = (left - right) * 1.8
                    ny = (down - up) * 1.8
                    nz = 1.0
                    length = math.sqrt(nx * nx + ny * ny + nz * nz)
                    normal_pixels.extend((
                        max(0.0, min(1.0, nx / length * 0.5 + 0.5)),
                        max(0.0, min(1.0, ny / length * 0.5 + 0.5)),
                        max(0.0, min(1.0, nz / length * 0.5 + 0.5)),
                        1.0
                    ))

        for map_name, pixels in (("basecolor", color_pixels), ("normal", normal_pixels), ("roughness", rough_pixels)):
            path = paths[map_name]
            if os.path.isfile(path):
                continue
            image = bpy.data.images.new(key + "_" + map_name, width=size, height=size, alpha=True)
            image.pixels[:] = pixels
            image.filepath_raw = path
            image.file_format = "JPEG"
            image.save()
            bpy.data.images.remove(image)
            print("Generated procedural PBR map: " + path)


def make_material(name, color, roughness=0.85, texture_key=None, metalness=0.0, emission=0.0):
    if name in MATERIALS:
        return MATERIALS[name]
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (color[0], color[1], color[2])
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    shader = nodes.get("Principled BSDF")
    if shader is None:
        shader = nodes.new("ShaderNodeBsdfPrincipled")
    shader.inputs["Base Color"].default_value = (color[0], color[1], color[2], 1.0)
    shader.inputs["Roughness"].default_value = roughness
    if "Metallic" in shader.inputs:
        shader.inputs["Metallic"].default_value = metalness
    if emission > 0.0 and "Emission" in shader.inputs:
        shader.inputs["Emission"].default_value = (color[0], color[1], color[2], 1.0)
        if "Emission Strength" in shader.inputs:
            shader.inputs["Emission Strength"].default_value = emission
    output = nodes.get("Material Output")
    if output is None:
        output = nodes.new("ShaderNodeOutputMaterial")
    if not any(link.to_node == output for link in links):
        links.new(shader.outputs["BSDF"], output.inputs["Surface"])

    if texture_key:
        base_path = os.path.join(TEXTURE_DIR, texture_key + "_basecolor.jpg")
        normal_path = os.path.join(TEXTURE_DIR, texture_key + "_normal.jpg")
        rough_path = os.path.join(TEXTURE_DIR, texture_key + "_roughness.jpg")
        if os.path.isfile(base_path):
            image = bpy.data.images.load(base_path, check_existing=True)
            image.pack()
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = image
            tex.label = texture_key + " base color"
            links.new(tex.outputs["Color"], shader.inputs["Base Color"])
        if os.path.isfile(rough_path):
            image = bpy.data.images.load(rough_path, check_existing=True)
            image.pack()
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = image
            tex.label = texture_key + " roughness"
            links.new(tex.outputs["Color"], shader.inputs["Roughness"])
        if os.path.isfile(normal_path):
            image = bpy.data.images.load(normal_path, check_existing=True)
            image.pack()
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = image
            tex.label = texture_key + " normal"
            normal = nodes.new("ShaderNodeNormalMap")
            links.new(tex.outputs["Color"], normal.inputs["Color"])
            links.new(normal.outputs["Normal"], shader.inputs["Normal"])
    MATERIALS[name] = mat
    return mat


def assign_material(obj, mat):
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def make_box(name, location, dimensions, material, group, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign_material(obj, material)
    if bevel > 0.0:
        mod = obj.modifiers.new("Rounded hard-surface edges", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
        bpy.context.scene.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    # Explicit UVs are required for reliable GLB PBR texture rendering in Three.js.
    bpy.context.scene.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=1.0, correct_aspect=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    register(obj, group)
    return obj


def make_cylinder(name, location, radius, depth, material, group, vertices=32, radius_top=None):
    if radius_top is None:
        radius_top = radius
    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices, radius1=radius, radius2=radius_top,
        depth=depth, location=location
    )
    obj = bpy.context.object
    obj.name = name
    assign_material(obj, material)
    for polygon in obj.data.polygons:
        if len(polygon.vertices) < 5:
            polygon.use_smooth = True
    register(obj, group)
    return obj


def make_sphere(name, location, radius, material, group, subdivisions=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, size=1.0, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = (radius, radius, radius)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign_material(obj, material)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    register(obj, group)
    return obj


def make_text(name, body, location, size, material, group):
    curve = bpy.data.curves.new(name, type="FONT")
    curve.body = body
    curve.size = size
    curve.extrude = 0.015
    curve.align_x = "CENTER"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    assign_material(obj, material)
    # Convert typography into a mesh so the Blender 2.79 GLB exporter can include it.
    bpy.ops.object.select_all(action="DESELECT")
    obj.select = True
    bpy.context.scene.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    obj.name = name
    obj.select = False
    register(obj, group)
    return obj


def add_rect_mesh(name, rects, z, material, group):
    verts = []
    faces = []
    for x1, y1, x2, y2 in rects:
        start = len(verts)
        verts.extend([(x1, y1, z), (x2, y1, z), (x2, y2, z), (x1, y2, z)])
        faces.append((start, start + 1, start + 2, start + 3))
    mesh = bpy.data.meshes.new(name + "Mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.objects.link(obj)
    assign_material(obj, material)
    register(obj, group)
    return obj


def add_line_between(name, start, end, radius, material, group, vertices=16):
    a = Vector(start)
    b = Vector(end)
    direction = b - a
    obj = make_cylinder(name, (a + b) * 0.5, radius, direction.length, material, group, vertices)
    obj.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    return obj


def create_world_base():
    group = new_group("WORLD_BASE_20X20")
    grass = make_material("PBR_Tropical_Grass", (0.20, 0.31, 0.16), 1.0, "grass")
    asphalt = make_material("PBR_Worn_Asphalt", (0.17, 0.18, 0.18), 0.94, "asphalt")
    concrete = make_material("PBR_Sidewalk_Concrete", (0.45, 0.46, 0.43), 0.9, "concrete")
    curb = make_material("Curb_Stone", (0.36, 0.37, 0.35), 0.92, "concrete")
    paint = make_material("Road_Marking", (0.88, 0.84, 0.67), 0.55)
    make_box("20x20_World_Grass_Terrain", (0, 0, -0.28), (WORLD_SIZE, WORLD_SIZE, 0.5), grass, group)

    road_centers = [-WORLD_HALF + ZONE_SIZE * (i + 0.5) for i in range(ZONE_COUNT)]
    for center in road_centers:
        # Roads outside the central 4x4 campus footprint. The campus GLB supplies its own internal roads.
        if abs(center) > CAMPUS_HALF:
            make_box("Road_EastWest", (0, center, 0.02), (WORLD_SIZE, ROAD_WIDTH, 0.22), asphalt, group)
            make_box("Road_NorthSouth", (center, 0, 0.02), (ROAD_WIDTH, WORLD_SIZE, 0.22), asphalt, group)
        else:
            for start, end in [(-WORLD_HALF, -CAMPUS_HALF), (CAMPUS_HALF, WORLD_HALF)]:
                length = end - start
                if length <= 0:
                    continue
                middle = (start + end) * 0.5
                make_box("Road_EastWest_Segment", (middle, center, 0.02), (length, ROAD_WIDTH, 0.22), asphalt, group)
                make_box("Road_NorthSouth_Segment", (center, middle, 0.02), (ROAD_WIDTH, length, 0.22), asphalt, group)

    # Raised sidewalks and curbs follow the road grid, outside the vocational campus.
    for center in road_centers:
        if abs(center) <= CAMPUS_HALF:
            spans = [(-WORLD_HALF, -CAMPUS_HALF), (CAMPUS_HALF, WORLD_HALF)]
        else:
            spans = [(-WORLD_HALF, WORLD_HALF)]
        for start, end in spans:
            length = end - start
            if length <= 0:
                continue
            middle = (start + end) * 0.5
            for side in (-1, 1):
                offset = ROAD_WIDTH * 0.5 + SIDEWALK_WIDTH * 0.5
                make_box("Raised_Footpath", (middle, center + side * offset, 0.20),
                         (length, SIDEWALK_WIDTH, 0.36), concrete, group, 0.08)
                make_box("Raised_Footpath", (center + side * offset, middle, 0.20),
                         (SIDEWALK_WIDTH, length, 0.36), concrete, group, 0.08)

    # Combine thousands of dashed lane markings into one mesh instead of thousands of objects.
    dashes = []
    for center in road_centers:
        for start, end in [(-WORLD_HALF, -CAMPUS_HALF), (CAMPUS_HALF, WORLD_HALF)]:
            if abs(center) <= CAMPUS_HALF:
                cursor = start + 8.0
                while cursor < end - 4.0:
                    dashes.append((cursor, center - 0.12, cursor + 4.0, center + 0.12))
                    dashes.append((center - 0.12, cursor, center + 0.12, cursor + 4.0))
                    cursor += 18.0
        if abs(center) > CAMPUS_HALF:
            cursor = -WORLD_HALF + 8.0
            while cursor < WORLD_HALF - 4.0:
                dashes.append((cursor, center - 0.12, cursor + 4.0, center + 0.12))
                dashes.append((center - 0.12, cursor, center + 0.12, cursor + 4.0))
                cursor += 18.0
    add_rect_mesh("Combined_Lane_Markings", dashes, 0.145, paint, group)
    return group


def create_building(group, name, x, y, width, depth, floors, facade, sign_text):
    concrete = MATERIALS["Building_Concrete"]
    glass = MATERIALS["Facade_Glass"]
    trim = MATERIALS["Facade_Trim"]
    dark = MATERIALS["Door_Metal"]
    floor_h = 3.65
    height = floors * floor_h
    make_box(name + "_Main_Structure", (x, y, height * 0.5), (width, depth, height), facade, group, 0.12)
    make_box(name + "_Roof_Slab", (x, y, height + 0.18), (width + 1.2, depth + 1.2, 0.36), trim, group, 0.08)
    # Roof parapet and roof utility details.
    for side in (-1, 1):
        make_box(name + "_Roof_Parapet", (x, y + side * (depth * 0.5), height + 0.72),
                 (width + 1.0, 0.28, 0.9), facade, group, 0.05)
        make_box(name + "_Roof_Parapet", (x + side * (width * 0.5), y, height + 0.72),
                 (0.28, depth + 1.0, 0.9), facade, group, 0.05)
    # Front facade: framed glazing, mullions, concrete sunshades and balcony rails.
    window_count = max(4, int(width / 5.0))
    for floor in range(floors):
        base_z = 0.55 + floor * floor_h
        for index in range(window_count):
            wx = x - width * 0.5 + (index + 0.5) * width / float(window_count)
            window_material = MATERIALS["Window_Warm_Lit"] if (floor + index + len(name)) % 5 == 0 else glass
            make_box(name + "_Window", (wx, y - depth * 0.5 - 0.08, base_z + 1.30),
                     (width / window_count * 0.60, 1.0, 1.65), window_material, group, 0.035)
            make_box(name + "_Window_Frame", (wx, y - depth * 0.5 - 0.14, base_z + 1.30),
                     (width / window_count * 0.68, 0.18, 1.82), trim, group, 0.025)
            make_box(name + "_Sunshade", (wx, y - depth * 0.5 - 0.35, base_z + 2.26),
                     (width / window_count * 0.78, 0.68, 0.15), concrete, group, 0.025)
        make_box(name + "_Floor_Band", (x, y - depth * 0.5 - 0.12, base_z + 2.55),
                 (width + 0.4, 0.24, 0.22), trim, group, 0.02)
    # Ground-floor entrance, columns and sign panel.
    make_box(name + "_Entrance", (x, y - depth * 0.5 - 0.13, 1.25),
             (min(4.8, width * 0.22), 0.30, 2.5), dark, group, 0.04)
    for side in (-1, 1):
        make_box(name + "_Entrance_Column", (x + side * (width * 0.5 - 1.0), y - depth * 0.5 - 0.25, 1.75),
                 (0.55, 0.55, 3.5), concrete, group, 0.05)
    make_box(name + "_Sign_Board", (x, y - depth * 0.5 - 0.24, height + 0.15),
             (width * 0.62, 0.35, 1.15), dark, group, 0.05)
    make_text(name + "_Sign", sign_text, (x, y - depth * 0.5 - 0.46, height - 0.14),
              min(1.05, width / max(18.0, len(sign_text) * 0.75)), paint, group)
    # Side-service details: air conditioners and vertical fins.
    for floor in range(floors):
        z = 1.4 + floor * floor_h
        make_box(name + "_AC_Unit", (x + width * 0.5 + 0.45, y, z),
                 (0.85, 1.2, 0.72), dark, group, 0.08)
    for side in (-1, 1):
        make_box(name + "_Facade_Fin", (x + side * (width * 0.5 - 0.6), y - depth * 0.5 - 0.24, height * 0.5),
                 (0.35, 0.34, height), trim, group, 0.03)


def add_tree(group, x, y, scale=1.0, palm=False):
    trunk = MATERIALS["Tree_Trunk"]
    leaf_a = MATERIALS["Tree_Leaf_A"]
    leaf_b = MATERIALS["Tree_Leaf_B"]
    height = 9.5 * scale
    make_cylinder("Tree_Trunk", (x, y, height * 0.38), 0.42 * scale, height * 0.76, trunk, group, 24, 0.22 * scale)
    if palm:
        for index in range(12):
            angle = math.pi * 2.0 * index / 12.0
            start = (x, y, height * 0.78)
            end = (x + math.cos(angle) * 5.4 * scale, y + math.sin(angle) * 5.4 * scale, height * 0.90 - (index % 3) * 0.3 * scale)
            add_line_between("Palm_Frond_Rib", start, end, 0.10 * scale, leaf_a, group, 12)
            for leaf_index in range(1, 8):
                t = leaf_index / 8.0
                px = start[0] + (end[0] - start[0]) * t
                py = start[1] + (end[1] - start[1]) * t
                pz = start[2] + (end[2] - start[2]) * t
                side = (-1 if leaf_index % 2 else 1)
                tip = (px - math.sin(angle) * side * 1.15 * scale,
                       py + math.cos(angle) * side * 1.15 * scale,
                       pz - 0.36 * scale)
                add_line_between("Palm_Leaf", (px, py, pz), tip, 0.035 * scale, leaf_b, group, 8)
    else:
        for branch in range(6):
            angle = math.pi * 2.0 * branch / 6.0
            start = (x, y, height * (0.47 + (branch % 2) * 0.06))
            end = (x + math.cos(angle) * 2.2 * scale, y + math.sin(angle) * 2.2 * scale, height * 0.82)
            add_line_between("Tree_Branch", start, end, 0.13 * scale, trunk, group, 12)
        clusters = [
            (-1.9, -0.3, 7.3, 2.5), (1.8, 0.2, 7.5, 2.7),
            (-0.5, 1.8, 8.0, 2.7), (0.7, -1.7, 8.3, 2.8),
            (0.0, 0.0, 9.5, 2.4), (-1.0, 0.5, 10.4, 1.8)
        ]
        for index, cluster in enumerate(clusters):
            make_sphere("High_Detail_Foliage", (x + cluster[0] * scale, y + cluster[1] * scale, cluster[2] * scale),
                        cluster[3] * scale, leaf_a if index % 2 else leaf_b, group, 3)


def create_school_campus():
    group = new_group("VOCATIONAL_SCHOOL_CAMPUS")
    grass = MATERIALS["PBR_Tropical_Grass"]
    concrete = MATERIALS["PBR_Sidewalk_Concrete"]
    asphalt = MATERIALS["PBR_Worn_Asphalt"]
    white = MATERIALS["Road_Marking"]
    dark = MATERIALS["Door_Metal"]
    make_box("Campus_Ground", (0, 0, -0.12), (1000, 1000, 0.28), grass, group)
    # Perimeter drive and internal campus circulation roads.
    for y in (-455, 455):
        make_box("Campus_Perimeter_Road", (0, y, 0.05), (900, 10, 0.22), asphalt, group)
    for x in (-455, 455):
        make_box("Campus_Perimeter_Road", (x, 0, 0.05), (10, 900, 0.22), asphalt, group)
    make_box("Campus_Main_Avenue", (0, -60, 0.06), (12, 720, 0.24), asphalt, group)
    make_box("Campus_Cross_Road", (20, 90, 0.06), (670, 9, 0.24), asphalt, group)
    make_box("Campus_Walkway", (-20, 0, 0.12), (50, 730, 0.24), concrete, group)
    make_box("Campus_Walkway", (20, -60, 0.12), (690, 36, 0.24), concrete, group)

    facade = MATERIALS["Building_Concrete"]
    facade_alt = MATERIALS["Building_Warm"]
    # Multiple academic buildings and technical workshops.
    create_building(group, "A_Administration", -285, 300, 150, 82, 4, facade_alt, "ADMINISTRATION")
    create_building(group, "B_Classroom_Block", -70, 305, 172, 86, 5, facade, "CLASSROOM BLOCK")
    create_building(group, "C_Engineering_Workshop", 245, 285, 184, 112, 2, facade_alt, "ENGINEERING WORKSHOP")
    create_building(group, "D_Mechanical_Lab", -285, 95, 158, 105, 2, facade, "MECHANICAL LAB")
    create_building(group, "E_Computer_Building", -55, 95, 150, 86, 3, facade_alt, "COMPUTER BUILDING")
    create_building(group, "F_Cafeteria", 260, 45, 170, 90, 1, facade, "SCHOOL CANTEEN")
    create_building(group, "G_Automotive_Training", 260, -125, 174, 96, 2, facade_alt, "AUTOMOTIVE TRAINING")

    # Large football field, detailed markings and goals.
    field = MATERIALS["Field_Grass"]
    make_box("Football_Field", (35, -285, 0.10), (118, 76, 0.18), field, group)
    for x in (-23, 93):
        make_box("Football_Field_Side_Line", (x, -285, 0.22), (0.16, 76, 0.035), white, group)
    for y in (-323, -247):
        make_box("Football_Field_End_Line", (35, y, 0.22), (118, 0.16, 0.035), white, group)
    make_box("Football_Field_Halfway", (35, -285, 0.23), (0.14, 76, 0.035), white, group)
    make_box("Football_Field_Penalty_Box", (-11, -285, 0.23), (0.12, 30, 0.035), white, group)
    make_box("Football_Field_Penalty_Box", (81, -285, 0.23), (0.12, 30, 0.035), white, group)
    # Center circle mesh.
    circle_verts = []
    circle_faces = []
    for i in range(48):
        a = math.pi * 2.0 * i / 48.0
        circle_verts.append((35 + math.cos(a) * 9.15, -285 + math.sin(a) * 9.15, 0.24))
    for i in range(48):
        circle_faces.append((i, (i + 1) % 48))
    # Thin line segments approximate the painted circle.
    for i in range(48):
        a = math.pi * 2.0 * i / 48.0
        b = math.pi * 2.0 * (i + 1) / 48.0
        add_line_between("Football_Center_Circle", (35 + math.cos(a)*9.15, -285 + math.sin(a)*9.15, 0.24),
                         (35 + math.cos(b)*9.15, -285 + math.sin(b)*9.15, 0.24), 0.055, white, group, 8)
    for x in (-23, 93):
        for side in (-1, 1):
            make_box("Goal_Post", (x, -285 + side * 3.2, 2.0), (0.16, 0.16, 4.0), white, group)
        make_box("Goal_Crossbar", (x, -285, 4.0), (0.16, 6.5, 0.16), white, group)

    # Full-size basketball court and backboards.
    court = MATERIALS["Court_Surface"]
    make_box("Basketball_Court", (-300, -275, 0.12), (34, 21, 0.22), court, group)
    for x in (-317, -283):
        make_box("Basketball_Sideline", (x, -275, 0.25), (0.14, 21, 0.035), white, group)
    for y in (-285.5, -264.5):
        make_box("Basketball_Endline", (-300, y, 0.25), (34, 0.14, 0.035), white, group)
    make_box("Basketball_Center_Line", (-300, -275, 0.25), (0.14, 21, 0.035), white, group)
    for x in (-315, -285):
        make_box("Basketball_Key", (x, -275, 0.25), (5.5, 11, 0.035), white, group)
        make_cylinder("Hoop_Pole", (x, -275, 3.2), 0.12, 6.2, dark, group, 24)
        make_box("Hoop_Backboard", (x, -275, 5.7), (0.22, 2.1, 1.35), white, group, 0.04)
        make_cylinder("Hoop_Rim", (x + (0.7 if x < -300 else -0.7), -275, 5.0), 0.38, 0.07, MATERIALS["Safety_Orange"], group, 32)

    # Parking lot with 36 individually marked vehicle bays.
    make_box("Student_Parking_Asphalt", (300, -300, 0.08), (150, 96, 0.20), asphalt, group)
    parking_rects = []
    for row in range(2):
        for bay in range(18):
            px = 230 + bay * 8.0
            py = -326 + row * 48.0
            make_box("Parking_Bay_Line", (px, py, 0.22), (0.13, 18, 0.035), white, group)
            parking_rects.append((px, py))
    make_box("Parking_Aisle_Mark", (300, -302, 0.22), (145, 0.13, 0.035), white, group)

    # Main gate, guard booth, school sign and entrance barrier.
    for x in (-140, 140):
        make_box("Main_Gate_Pillar", (x, -468, 4.0), (5.0, 5.0, 8.0), facade_alt, group, 0.18)
        make_box("Gate_Pillar_Cap", (x, -468, 8.2), (6.0, 6.0, 0.5), concrete, group, 0.08)
    make_box("Gate_Header", (0, -468, 7.0), (280, 5.0, 1.4), dark, group, 0.12)
    make_text("School_Entrance_Sign", "SCHOOL OF ROCK  /  VOCATIONAL COLLEGE",
              (0, -471.0, 6.7), 3.5, white, group)
    make_box("Guard_House", (185, -420, 2.2), (20, 16, 4.4), facade, group, 0.10)
    make_box("Guard_House_Glass", (185, -428.2, 2.5), (12, 0.2, 2.0), MATERIALS["Facade_Glass"], group)
    make_box("Entry_Barrier", (0, -440, 1.1), (24, 0.5, 0.22), MATERIALS["Safety_Orange"], group)

    # Cafeteria outdoor dining canopy and tables.
    make_box("Canteen_Canopy", (330, -15, 5.0), (92, 30, 0.55), MATERIALS["Roof_Metal"], group, 0.10)
    for x in (290, 330, 370):
        for y in (-25, -5):
            make_box("Canteen_Table", (x, y, 1.0), (9, 5, 0.35), MATERIALS["Furniture_Wood"], group, 0.06)
            for dx in (-3.5, 3.5):
                for dy in (-1.7, 1.7):
                    make_box("Canteen_Table_Leg", (x + dx, y + dy, 0.48), (0.22, 0.22, 1.0), dark, group)

    # Campus landscaped trees, low garden walls and lights.
    for index in range(26):
        angle = math.pi * 2.0 * index / 26.0
        radius = 420.0
        add_tree(group, math.cos(angle) * radius, math.sin(angle) * radius, 0.74 + (index % 4) * 0.08, palm=(index % 3 == 0))
    for x in (-420, -320, -220, -120, 0, 120, 240, 360, 440):
        make_box("Campus_Low_Garden_Wall", (x, 210, 0.8), (8, 2.0, 1.6), concrete, group, 0.08)
    for x in (-420, -150, 150, 420):
        add_street_lamp(group, x, -405, 1.0)
    return group


def add_street_lamp(group, x, y, scale=1.0):
    pole = MATERIALS["Lamp_Metal"]
    glow = MATERIALS["Lamp_Emissive"]
    make_cylinder("Street_Lamp_Pole", (x, y, 4.0 * scale), 0.12 * scale, 8.0 * scale, pole, group, 20, 0.09 * scale)
    make_box("Lamp_Arm", (x + 0.72 * scale, y, 7.85 * scale), (1.6 * scale, 0.12 * scale, 0.12 * scale), pole, group, 0.03)
    make_box("LED_Lamp_Housing", (x + 1.42 * scale, y, 7.65 * scale), (0.8 * scale, 0.44 * scale, 0.22 * scale), pole, group, 0.08)
    make_box("LED_Light_Diffuser", (x + 1.42 * scale, y, 7.51 * scale), (0.66 * scale, 0.32 * scale, 0.045 * scale), glow, group, 0.02)
    # Warm point light gives the lamp an actual pool of illumination, not only an emissive surface.
    light_data = bpy.data.lamps.new("Street_LED_Point", type="POINT")
    light_data.energy = 190.0
    light_data.distance = 24.0 * scale
    light_data.color = (1.0, 0.78, 0.48)
    light_obj = bpy.data.objects.new("Street_LED_Point", light_data)
    bpy.context.scene.objects.link(light_obj)
    light_obj.location = (x + 1.42 * scale, y, 7.42 * scale)
    register(light_obj, group)


def create_convenience_store():
    group = new_group("CONVENIENCE_STORE")
    wall = MATERIALS["Building_Warm"]
    glass = MATERIALS["Facade_Glass"]
    dark = MATERIALS["Door_Metal"]
    orange = MATERIALS["Safety_Orange"]
    green = MATERIALS["Tree_Leaf_A"]
    red = MATERIALS["Sign_Red"]
    make_box("Store_Foundation", (0, 0, 0.28), (28, 22, 0.56), MATERIALS["PBR_Sidewalk_Concrete"], group, 0.12)
    make_box("Store_Body", (0, 0, 3.6), (26, 20, 6.6), wall, group, 0.10)
    make_box("Store_Front_Glazing", (0, -10.15, 3.25), (17, 0.28, 4.5), glass, group)
    make_box("Store_Entrance_Door", (-9.0, -10.3, 2.5), (2.0, 0.32, 4.6), dark, group)
    make_box("Store_Display_Window_Left", (-5.0, -10.32, 3.1), (5.3, 0.24, 3.5), glass, group)
    make_box("Store_Display_Window_Right", (4.5, -10.32, 3.1), (7.3, 0.24, 3.5), glass, group)
    make_box("Store_Sign_Band_Red", (0, -10.45, 6.0), (25.8, 0.55, 0.62), red, group)
    make_box("Store_Sign_Band_Orange", (0, -10.47, 6.48), (25.8, 0.55, 0.32), orange, group)
    make_box("Store_Sign_Band_Green", (0, -10.49, 6.82), (25.8, 0.55, 0.32), green, group)
    make_text("Store_Sign", "24H MINI MART", (0, -10.82, 5.87), 2.4, MATERIALS["Road_Marking"], group)
    make_box("Store_Canopy", (0, -12.0, 5.5), (29, 4.2, 0.38), MATERIALS["Roof_Metal"], group, 0.06)
    for x in (-12, 12):
        make_box("Store_Canopy_Support", (x, -12.0, 2.8), (0.35, 0.35, 5.4), dark, group)
    for x in (-7, -2, 3, 8):
        make_box("Store_Shelf", (x, -4.0, 1.2), (1.4, 9.0, 2.4), MATERIALS["Furniture_Wood"], group, 0.05)
    make_box("Store_Roof_Parapet", (0, 0, 7.1), (27, 21, 0.55), wall, group)
    return group


def create_thai_shop():
    group = new_group("THAI_SHOP")
    create_building(group, "Thai_Local_Shop", 0, 0, 18, 20, 2,
                    MATERIALS["Building_Warm"], "LOCAL THAI SHOP")
    make_box("Thai_Shop_Awning", (0, -11.3, 4.2), (19, 3.0, 0.35),
             MATERIALS["Safety_Orange"], group, 0.05)
    make_box("Thai_Shop_Rolling_Shutter", (-5.2, -10.18, 2.0), (7.5, 0.3, 3.8),
             MATERIALS["Door_Metal"], group, 0.04)
    make_box("Thai_Shop_Display_Glass", (5.0, -10.2, 2.0), (7.0, 0.25, 3.8),
             MATERIALS["Facade_Glass"], group, 0.04)
    return group


def create_gas_station():
    group = new_group("GAS_STATION")
    concrete = MATERIALS["PBR_Sidewalk_Concrete"]
    roof = MATERIALS["Roof_Metal"]
    dark = MATERIALS["Door_Metal"]
    accent = MATERIALS["Safety_Orange"]
    make_box("Fuel_Station_Forecourt", (0, 0, 0.1), (92, 78, 0.2), concrete, group)
    make_box("Fuel_Canopy", (0, 4, 9.0), (62, 42, 1.2), roof, group, 0.18)
    make_box("Fuel_Canopy_Fascia", (0, -17.5, 8.3), (63, 1.1, 1.4), accent, group, 0.08)
    make_text("Fuel_Canopy_Sign", "FUEL STATION", (0, -18.2, 8.0), 2.4, MATERIALS["Road_Marking"], group)
    for x in (-25, -8, 8, 25):
        for y in (-11, 19):
            make_box("Fuel_Canopy_Column", (x, y, 4.5), (0.85, 0.85, 9.0), dark, group, 0.08)
    for x in (-21, -7, 7, 21):
        make_box("Fuel_Pump_Base", (x, 2, 1.0), (4.0, 3.4, 2.0), dark, group, 0.12)
        make_box("Fuel_Pump_Display", (x, 0.18, 2.35), (2.5, 0.25, 1.25), MATERIALS["Facade_Glass"], group, 0.04)
        make_box("Fuel_Pump_Hose", (x + 1.55, 1.2, 1.8), (0.16, 1.5, 1.8), dark, group, 0.06)
        make_box("Fuel_Pump_Nozzle", (x + 1.65, 0.55, 0.9), (0.24, 0.22, 0.75), accent, group, 0.04)
    create_building(group, "Fuel_Station_Mart", -32, 44, 24, 17, 1, MATERIALS["Building_Warm"], "STATION MART")
    # Price pylon and planted roadside edge.
    make_box("Fuel_Price_Sign", (38, 28, 8), (4.5, 1.2, 16), dark, group, 0.1)
    make_text("Fuel_Price_Header", "FUEL", (38, 27.2, 11.0), 1.4, MATERIALS["Road_Marking"], group)
    for z in (7.8, 5.4, 3.0):
        make_box("Fuel_Price_Digit_Panel", (38, 27.15, z), (3.5, 0.18, 1.8), MATERIALS["Lamp_Emissive"], group, 0.04)
    return group


def create_shophouse():
    group = new_group("THAI_SHOPHOUSE")
    create_building(group, "Thai_Shophouse", 0, 0, 14, 18, 4, MATERIALS["Building_Warm"], "LOCAL BUSINESS")
    for floor in range(1, 4):
        make_box("Shophouse_Balcony_Slab", (0, -9.9, 1.0 + floor * 3.65),
                 (13.8, 2.2, 0.28), MATERIALS["PBR_Sidewalk_Concrete"], group, 0.04)
        make_box("Shophouse_Balcony_Rail", (0, -10.9, 2.0 + floor * 3.65),
                 (13.8, 0.12, 1.1), MATERIALS["Lamp_Metal"], group, 0.03)
    return group


def create_apartment():
    group = new_group("APARTMENT_BLOCK")
    create_building(group, "Apartment_Block", 0, 0, 36, 28, 8, MATERIALS["Building_Concrete"], "RESIDENCE")
    for side in (-1, 1):
        for floor in range(8):
            z = 1.6 + floor * 3.65
            make_box("Apartment_Balcony", (side * 18.3, 0, z), (1.2, 12, 0.22), MATERIALS["PBR_Sidewalk_Concrete"], group, 0.04)
    for x in (-12, 0, 12):
        make_box("Apartment_Roof_Water_Tank", (x, 6, 30.5), (5, 5, 3.5), MATERIALS["Door_Metal"], group, 0.18)
    return group


def create_workshop():
    group = new_group("MECHANIC_WORKSHOP")
    wall = MATERIALS["Building_Warm"]
    dark = MATERIALS["Door_Metal"]
    make_box("Workshop_Floor", (0, 0, 0.16), (40, 30, 0.32), MATERIALS["PBR_Sidewalk_Concrete"], group)
    make_box("Workshop_Body", (0, 0, 5.0), (38, 28, 9.4), wall, group, 0.12)
    make_box("Workshop_Roller_Shutter", (0, -14.2, 3.5), (16, 0.32, 6.7), dark, group, 0.06)
    for x in (-10, 10):
        make_box("Workshop_Pillar", (x, -14.45, 4.5), (0.7, 0.65, 9), MATERIALS["PBR_Sidewalk_Concrete"], group)
    make_box("Workshop_Sign_Board", (0, -14.5, 9.1), (28, 0.45, 1.2), dark, group, 0.04)
    make_text("Workshop_Sign", "MECHANIC WORKSHOP", (0, -14.8, 8.8), 1.7, MATERIALS["Road_Marking"], group)
    for x in (-14, 14):
        make_box("Workshop_Windows", (x, -14.18, 5.8), (3.2, 0.24, 2.4), MATERIALS["Facade_Glass"], group)
    make_box("Workshop_Roof_Vent", (0, 4, 10.0), (8, 5, 1.4), dark, group, 0.08)
    return group


def create_tropical_bush():
    group = new_group("TROPICAL_BUSH")
    for index in range(18):
        angle = math.pi * 2.0 * index / 18.0
        radius = 1.15 + (index % 3) * 0.28
        z = 0.75 + (index % 4) * 0.26
        make_sphere("Tropical_Bush_Leaf_Cluster",
                    (math.cos(angle) * radius, math.sin(angle) * radius, z),
                    1.0 + (index % 3) * 0.12,
                    MATERIALS["Tree_Leaf_A"] if index % 2 else MATERIALS["Tree_Leaf_B"],
                    group, 3)
    return group


def create_electric_pole():
    group = new_group("THAI_ELECTRIC_POLE")
    concrete = MATERIALS["PBR_Sidewalk_Concrete"]
    metal = MATERIALS["Lamp_Metal"]
    make_cylinder("Concrete_Utility_Pole", (0, 0, 7.5), 0.34, 15.0, concrete, group, 24, 0.25)
    make_box("Pole_Crossarm", (0, 0, 13.4), (5.4, 0.28, 0.35), metal, group, 0.04)
    for x in (-2.2, 0, 2.2):
        make_cylinder("Ceramic_Insulator", (x, 0, 14.0), 0.24, 0.85, MATERIALS["Facade_Glass"], group, 16)
    make_box("Transformer", (0.75, -0.55, 11.3), (1.8, 1.3, 2.1), metal, group, 0.14)
    make_cylinder("Cable_Roll", (-0.8, 0, 12.0), 0.72, 0.18, metal, group, 32)
    return group


def create_market_stall():
    group = new_group("THAI_MARKET_STALL")
    roof = MATERIALS["Roof_Metal"]
    wood = MATERIALS["Furniture_Wood"]
    make_box("Market_Counter", (0, 0, 1.0), (9, 4, 2.0), wood, group, 0.08)
    make_box("Market_Canopy", (0, 0, 4.1), (11, 6.5, 0.35), roof, group, 0.1)
    for x in (-4.7, 4.7):
        for y in (-2.5, 2.5):
            make_cylinder("Market_Support", (x, y, 2.1), 0.12, 4.2, MATERIALS["Lamp_Metal"], group, 16)
    for index in range(10):
        x = -3.8 + index * 0.85
        make_sphere("Market_Produce", (x, -0.9, 2.25), 0.42, MATERIALS["Safety_Orange"] if index % 2 else MATERIALS["Tree_Leaf_A"], group, 2)
    return group


def create_canal_bridge():
    group = new_group("CANAL_BRIDGE")
    asphalt = MATERIALS["PBR_Worn_Asphalt"]
    concrete = MATERIALS["PBR_Sidewalk_Concrete"]
    metal = MATERIALS["Lamp_Metal"]
    paint = MATERIALS["Road_Marking"]
    # Bridge deck spans the canal; the local forward axis runs along the canal.
    make_box("Bridge_Deck", (0, 0, 1.2), (44, 20, 1.0), asphalt, group, 0.12)
    make_box("Bridge_Approach_West", (-28, 0, 0.55), (16, 20, 0.7), concrete, group, 0.10)
    make_box("Bridge_Approach_East", (28, 0, 0.55), (16, 20, 0.7), concrete, group, 0.10)
    make_box("Bridge_Center_Line", (0, 0, 1.73), (40, 0.16, 0.035), paint, group)
    for side in (-1, 1):
        make_box("Bridge_Sidewalk", (0, side * 8.6, 1.9), (44, 2.3, 0.45), concrete, group, 0.06)
        make_box("Bridge_Parapet_Base", (0, side * 10.0, 2.35), (44, 0.45, 0.9), concrete, group, 0.08)
        for index in range(23):
            x = -21 + index * 1.9
            make_box("Bridge_Railing_Post", (x, side * 10.0, 3.5), (0.18, 0.18, 2.3), metal, group, 0.03)
        make_box("Bridge_Railing_Top", (0, side * 10.0, 4.6), (44, 0.22, 0.22), metal, group, 0.06)
    for x in (-13, 13):
        make_box("Bridge_Pier", (x, 0, -2.3), (2.8, 3.2, 7.0), concrete, group, 0.12)
    return group


def create_scooter():
    group = new_group("SCOOTER")
    rubber = MATERIALS["Tyre_Rubber"]
    metal = MATERIALS["Lamp_Metal"]
    body = MATERIALS["Safety_Orange"]
    glass = MATERIALS["Facade_Glass"]
    # Scooter points along local -Y.
    for y in (-1.25, 1.25):
        wheel = make_cylinder("Scooter_Tyre", (0, y, 0.48), 0.43, 0.20, rubber, group, 40)
        wheel.rotation_euler[1] = math.pi * 0.5
        rim = make_cylinder("Scooter_Rim", (0, y, 0.48), 0.22, 0.23, metal, group, 32)
        rim.rotation_euler[1] = math.pi * 0.5
    make_box("Scooter_Lower_Frame", (0, 0, 0.95), (0.42, 2.1, 0.35), metal, group, 0.10)
    make_box("Scooter_Footboard", (0, 0.05, 0.82), (0.68, 1.55, 0.18), body, group, 0.08)
    make_box("Scooter_Seat", (0, 0.65, 1.55), (0.82, 1.15, 0.32), MATERIALS["Furniture_Wood"], group, 0.12)
    make_box("Scooter_Front_Cowl", (0, -0.95, 1.45), (0.82, 0.62, 1.45), body, group, 0.20)
    make_box("Scooter_Headlight", (0, -1.28, 1.78), (0.42, 0.12, 0.30), MATERIALS["Lamp_Emissive"], group, 0.06)
    add_line_between("Scooter_Front_Fork", (0, -1.25, 0.55), (0, -0.95, 1.70), 0.07, metal, group, 16)
    add_line_between("Scooter_Handlebar", (-0.62, -0.98, 2.15), (0.62, -0.98, 2.15), 0.06, metal, group, 16)
    for x in (-0.74, 0.74):
        add_line_between("Scooter_Mirror_Stem", (x * 0.6, -0.9, 2.12), (x, -0.9, 2.62), 0.035, metal, group, 10)
        make_sphere("Scooter_Mirror", (x, -0.9, 2.67), 0.16, glass, group, 2)
    return group


def create_bus_stop():
    group = new_group("THAI_BUS_STOP")
    dark = MATERIALS["Lamp_Metal"]
    make_box("Bus_Stop_Platform", (0, 0, 0.2), (16, 5, 0.4), MATERIALS["PBR_Sidewalk_Concrete"], group, 0.05)
    for x in (-7, 7):
        make_box("Bus_Stop_Pillar", (x, 0, 2.1), (0.28, 0.28, 4.2), dark, group)
    make_box("Bus_Stop_Roof", (0, 0, 4.25), (16, 5.5, 0.35), MATERIALS["Roof_Metal"], group, 0.08)
    make_box("Bus_Stop_Back_Panel", (0, 2.25, 2.0), (13.5, 0.16, 3.5), MATERIALS["Facade_Glass"], group)
    make_box("Bus_Stop_Bench", (0, 0.8, 1.0), (7.5, 0.9, 0.3), MATERIALS["Furniture_Wood"], group)
    make_text("Bus_Stop_Sign", "BUS STOP", (0, -2.85, 3.2), 1.1, MATERIALS["Road_Marking"], group)
    return group


def stage_non_world_assets():
    # GLBs are exported before staging. This keeps the editable .blend tidy:
    # the full 20x20 map and school stay at the origin; reusable props sit on a staging apron.
    stage_group = new_group("ASSET_PREVIEW_STAGE")
    make_box("Asset_Staging_Apron", (3850, 3600, -0.12), (1500, 1500, 0.22),
             MATERIALS["PBR_Sidewalk_Concrete"], stage_group)
    index = 0
    for group_name in list(GROUPS.keys()):
        if group_name in ("WORLD_BASE_20X20", "VOCATIONAL_SCHOOL_CAMPUS", "ASSET_PREVIEW_STAGE"):
            continue
        col = index % 4
        row = index // 4
        offset_x = 3300 + col * 150
        offset_y = 3000 + row * 150
        for obj in GROUPS[group_name].objects:
            obj.location.x += offset_x
            obj.location.y += offset_y
        index += 1


def create_preview_camera():
    scene = bpy.context.scene
    camera_data = bpy.data.cameras.new("Campus_Preview_Camera")
    camera = bpy.data.objects.new("Campus_Preview_Camera", camera_data)
    scene.objects.link(camera)
    camera.location = (1250, -1550, 1450)
    direction = Vector((0, 0, 0)) - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = 1450
    camera_data.clip_start = 1.0
    camera_data.clip_end = 10000.0
    scene.camera = camera


def add_studio_lighting():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.world.color = (0.22, 0.22, 0.22)
    sun_data = bpy.data.lamps.new("World_Sun", type="SUN")
    sun_data.energy = 1.4
    sun_obj = bpy.data.objects.new("World_Sun", sun_data)
    scene.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(28), math.radians(-20), math.radians(-25))
    area_data = bpy.data.lamps.new("Large_Soft_Fill", type="AREA")
    area_data.energy = 1800
    area_data.size = 180
    area_obj = bpy.data.objects.new("Large_Soft_Fill", area_data)
    scene.objects.link(area_obj)
    area_obj.location = (0, -160, 300)
    area_obj.rotation_euler = (math.radians(18), 0, 0)



def render_city_overview_preview():
    """Render a real Blender 2.79 overview of the complete 20x20 city."""
    scene = bpy.context.scene
    camera_data = bpy.data.cameras.new("City_Overview_Preview_Camera")
    camera = bpy.data.objects.new("City_Overview_Preview_Camera", camera_data)
    scene.objects.link(camera)
    camera.location = (5900, -7200, 8800)
    direction = Vector((0, 0, 0)) - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = 7600
    camera_data.clip_start = 1.0
    camera_data.clip_end = 20000.0
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = os.path.join(OUTPUT_DIR, "BattleFight_City20x20_Overview.png")
    scene.render.use_file_extension = True
    scene.view_settings.view_transform = "Filmic"
    scene.view_settings.look = "Medium High Contrast"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0
    print("Rendering complete 20x20 city overview: " + scene.render.filepath)
    bpy.ops.render.render(write_still=True)
    print("Rendered city overview: " + scene.render.filepath)
    # Keep the campus camera active in the saved project while retaining both cameras.
    campus_camera = bpy.data.objects.get("Campus_Preview_Camera")
    if campus_camera is not None:
        scene.camera = campus_camera


def render_campus_preview():
    """Render a real Blender 2.79 camera preview of the vocational campus."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = os.path.join(OUTPUT_DIR, "BattleFight_Campus_Preview.png")
    scene.render.use_file_extension = True
    scene.camera.data.lens = 48
    scene.camera.data.clip_start = 1.0
    scene.camera.data.clip_end = 10000.0
    # Blender 2.79 color management: keep highlights natural and materials readable.
    scene.view_settings.view_transform = "Filmic"
    scene.view_settings.look = "Medium High Contrast"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0
    print("Rendering campus preview: " + scene.render.filepath)
    bpy.ops.render.render(write_still=True)
    print("Rendered campus preview: " + scene.render.filepath)


def export_group_glb(group, filename):
    output_path = os.path.join(MODEL_DIR, filename)
    if not hasattr(bpy.ops, "export_scene") or not hasattr(bpy.ops.export_scene, "gltf"):
        print("GLB exporter not installed; kept asset group in .blend: " + group.name)
        return False
    bpy.ops.object.select_all(action="DESELECT")
    selected = []
    for obj in group.objects:
        obj.select = True
        selected.append(obj)
    if not selected:
        print("Skipping empty group: " + group.name)
        return False
    bpy.context.scene.objects.active = selected[0]
    try:
        bpy.ops.export_scene.gltf(filepath=output_path, export_format="GLB", export_selected=True)
        print("Exported: " + output_path)
        return True
    except Exception as error:
        print("GLB export failed for {0}: {1}".format(group.name, error))
        return False
    finally:
        bpy.ops.object.select_all(action="DESELECT")


def copy_runtime_texture_sets():
    # Copies supplied PBR maps to the exact runtime folders used by PBRMaterial.tsx.
    mapping = {
        "asphalt": "asphalt",
        "grass": "tropical-grass",
        "concrete": "sidewalk-concrete",
        "brick": "canal-concrete"
    }
    for source_key, target_folder in mapping.items():
        target_dir = os.path.join(REPO_ROOT, "public", "assets", "textures", target_folder)
        if not os.path.isdir(target_dir):
            os.makedirs(target_dir)
        for source_suffix, target_name in [
            ("basecolor", "color.jpg"),
            ("normal", "normal.jpg"),
            ("roughness", "roughness.jpg")
        ]:
            source = os.path.join(TEXTURE_DIR, source_key + "_" + source_suffix + ".jpg")
            target = os.path.join(target_dir, target_name)
            if os.path.isfile(source):
                shutil.copyfile(source, target)


def build_material_library():
    make_material("PBR_Tropical_Grass", (0.19, 0.32, 0.15), 1.0, "grass")
    make_material("PBR_Worn_Asphalt", (0.16, 0.17, 0.17), 0.96, "asphalt")
    make_material("PBR_Sidewalk_Concrete", (0.46, 0.47, 0.44), 0.92, "concrete")
    make_material("Building_Concrete", (0.59, 0.59, 0.54), 0.86, "concrete")
    make_material("Building_Warm", (0.70, 0.58, 0.43), 0.88, "brick")
    make_material("Facade_Glass", (0.10, 0.22, 0.27), 0.2, "glass", 0.28)
    make_material("Window_Warm_Lit", (1.0, 0.67, 0.32), 0.36, None, 0.0, 1.6)
    make_material("Facade_Trim", (0.78, 0.75, 0.66), 0.68, "concrete")
    make_material("Door_Metal", (0.12, 0.15, 0.16), 0.56, "metal", 0.45)
    make_material("Roof_Metal", (0.22, 0.27, 0.27), 0.5, "metal", 0.6)
    make_material("Road_Marking", (0.92, 0.87, 0.67), 0.48)
    make_material("Tree_Trunk", (0.20, 0.105, 0.055), 0.96, "brick")
    make_material("Tree_Leaf_A", (0.075, 0.25, 0.09), 0.94, "grass")
    make_material("Tree_Leaf_B", (0.12, 0.34, 0.12), 0.92, "grass")
    make_material("Field_Grass", (0.055, 0.28, 0.08), 0.94, "grass")
    make_material("Court_Surface", (0.13, 0.27, 0.32), 0.82)
    make_material("Safety_Orange", (0.9, 0.22, 0.035), 0.55)
    make_material("Sign_Red", (0.66, 0.035, 0.025), 0.5)
    make_material("Lamp_Metal", (0.11, 0.13, 0.14), 0.48, "metal", 0.72)
    make_material("Lamp_Emissive", (1.0, 0.77, 0.42), 0.28, None, 0.0, 3.0)
    make_material("Tyre_Rubber", (0.025, 0.028, 0.03), 0.96)
    make_material("Furniture_Wood", (0.25, 0.13, 0.065), 0.8, "brick")


def main():
    actual_version = bpy.app.version[:2]
    if actual_version != (2, 79):
        raise RuntimeError("This generator requires Blender 2.79 exactly; detected {0}.{1}".format(
            actual_version[0], actual_version[1]))
    print("Building Battle Fight 20x20 world assets with Blender " + VERSION)
    clear_scene()
    generate_procedural_pbr_maps()
    build_material_library()
    create_world_base()
    create_school_campus()
    create_convenience_store()
    create_thai_shop()
    create_gas_station()
    create_shophouse()
    create_apartment()
    create_workshop()
    create_electric_pole()
    create_market_stall()
    create_bus_stop()
    create_canal_bridge()
    create_scooter()

    # Copy available source maps to the web runtime's expected texture paths.
    copy_runtime_texture_sets()

    # Standalone reusable environment props.
    tree_group = new_group("TROPICAL_TREE")
    add_tree(tree_group, 0, 0, 1.0, False)
    palm_group = new_group("PALM_TREE")
    add_tree(palm_group, 0, 0, 1.0, True)
    create_tropical_bush()
    lamp_group = new_group("THAI_STREET_LAMP")
    add_street_lamp(lamp_group, 0, 0, 1.0)

    # Repeated campus lighting is included in the campus GLB; individual prop GLBs are also exported.
    add_studio_lighting()
    try:
        bpy.ops.wm.addon_enable(module="io_scene_gltf2")
    except Exception:
        pass

    export_list = [
        ("WORLD_BASE_20X20", "world-base-20x20.glb"),
        ("VOCATIONAL_SCHOOL_CAMPUS", "vocational-school-01.glb"),
        ("CONVENIENCE_STORE", "convenience-store-01.glb"),
        ("THAI_SHOP", "thai-shop-01.glb"),
        ("GAS_STATION", "gas-station-01.glb"),
        ("THAI_SHOPHOUSE", "thai-shophouse-01.glb"),
        ("APARTMENT_BLOCK", "apartment-block-01.glb"),
        ("MECHANIC_WORKSHOP", "mechanic-workshop-01.glb"),
        ("THAI_ELECTRIC_POLE", "thai-electric-pole-01.glb"),
        ("THAI_MARKET_STALL", "market-stall-01.glb"),
        ("THAI_BUS_STOP", "thai-bus-stop-01.glb"),
        ("CANAL_BRIDGE", "canal-bridge-01.glb"),
        ("SCOOTER", "scooter-01.glb"),
        ("TROPICAL_TREE", "tropical-tree-01.glb"),
        ("PALM_TREE", "palm-tree-01.glb"),
        ("TROPICAL_BUSH", "tropical-bush-01.glb"),
        ("THAI_STREET_LAMP", "thai-street-lamp-01.glb")
    ]
    exported = 0
    for group_name, filename in export_list:
        if export_group_glb(GROUPS[group_name], filename):
            exported += 1

    stage_non_world_assets()
    create_preview_camera()
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUTPUT)
    print("Saved Blender project: " + BLEND_OUTPUT)
    render_campus_preview()
    render_city_overview_preview()
    # Save both preview cameras and final render settings into the native project.
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUTPUT)
    print("Saved Blender project with both preview cameras: " + BLEND_OUTPUT)
    print("GLB files exported: {0}/{1}".format(exported, len(export_list)))
    print("World dimensions: {0}m x {0}m ({1}x{1} zones at {2}m each)".format(
        int(WORLD_SIZE), ZONE_COUNT, int(ZONE_SIZE)))
    print("PBR source folder: " + TEXTURE_DIR)
    print("If GLB export did not run, enable a Blender 2.79-compatible glTF 2.0 exporter and rerun.")


if __name__ == "__main__":
    main()
