# -*- coding: utf-8 -*-
"""Battle Fight Blender 2.79 Building Editor.

Run this file from Blender 2.79b after opening the generated
SchoolOfRock279.blend. It adds a compact 3D View tool shelf for placing,
duplicating, rotating and exporting existing high-detail prefab groups.
"""
import bpy
import os
import json
import math
from bpy.props import EnumProperty, StringProperty
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
OVERRIDE_FILE = os.path.join(ROOT, 'blender', '2_79', 'output', 'building_overrides.json')


def group_items(self, context):
    items = []
    for name in sorted(bpy.data.groups.keys()):
        items.append((name, name.replace('_', ' ').title(), 'Place ' + name))
    if not items:
        items.append(('NONE', 'No prefab groups', 'Build the world first'))
    return items


class SOR_OT_place_prefab(bpy.types.Operator):
    bl_idname = 'sor.place_prefab'
    bl_label = 'Place Prefab'
    bl_options = {'REGISTER', 'UNDO'}

    prefab = EnumProperty(name='Prefab', items=group_items)

    def execute(self, context):
        group = bpy.data.groups.get(self.prefab)
        if group is None:
            self.report({'ERROR'}, 'Prefab group not found')
            return {'CANCELLED'}
        ob = bpy.data.objects.new('BF_' + self.prefab, None)
        bpy.context.scene.objects.link(ob)
        ob.empty_draw_type = 'PLAIN_AXES'
        ob.empty_draw_size = 2.0
        ob.dupli_type = 'GROUP'
        ob.dupli_group = group
        ob.location = context.scene.cursor_location.copy()
        ob['sor_prefab'] = self.prefab
        for item in context.selected_objects:
            item.select = False
        ob.select = True
        context.scene.objects.active = ob
        return {'FINISHED'}


class SOR_OT_duplicate_prefab(bpy.types.Operator):
    bl_idname = 'sor.duplicate_prefab'
    bl_label = 'Duplicate Prefab'
    bl_options = {'REGISTER', 'UNDO'}

    def execute(self, context):
        source = next(iter(context.selected_objects), None)
        if source is None or not source.get('sor_prefab'):
            self.report({'WARNING'}, 'Select a placed prefab first')
            return {'CANCELLED'}
        ob = source.copy()
        bpy.context.scene.objects.link(ob)
        ob.location = source.location + Vector((6.0, 0.0, 0.0))
        ob['sor_prefab'] = source['sor_prefab']
        for item in context.selected_objects:
            item.select = False
        ob.select = True
        context.scene.objects.active = ob
        return {'FINISHED'}


class SOR_OT_rotate_90(bpy.types.Operator):
    bl_idname = 'sor.rotate_90'
    bl_label = 'Rotate 90 Degrees'
    bl_options = {'REGISTER', 'UNDO'}

    def execute(self, context):
        for ob in context.selected_objects:
            ob.rotation_euler.z += math.pi * .5
        return {'FINISHED'}


class SOR_OT_snap_grid(bpy.types.Operator):
    bl_idname = 'sor.snap_grid'
    bl_label = 'Snap to 2m Grid'
    bl_options = {'REGISTER', 'UNDO'}

    def execute(self, context):
        for ob in context.selected_objects:
            ob.location.x = round(ob.location.x / 2.0) * 2.0
            ob.location.y = round(ob.location.y / 2.0) * 2.0
        return {'FINISHED'}


class SOR_OT_delete_prefab(bpy.types.Operator):
    bl_idname = 'sor.delete_prefab'
    bl_label = 'Delete Selected Prefabs'
    bl_options = {'REGISTER', 'UNDO'}

    def execute(self, context):
        targets = [ob for ob in context.selected_objects if ob.get('sor_prefab')]
        for ob in targets:
            context.scene.objects.unlink(ob)
            bpy.data.objects.remove(ob)
        return {'FINISHED'}


class SOR_OT_export_placements(bpy.types.Operator):
    bl_idname = 'sor.export_placements'
    bl_label = 'Export City Placements'
    bl_options = {'REGISTER'}

    filepath = StringProperty(name='Output', default=OVERRIDE_FILE, subtype='FILE_PATH')

    def execute(self, context):
        # The world builder maps Blender's Z-up scene transforms back to its
        # game-local Y-up coordinates before writing the JSON override file.
        c = Matrix.Rotation(math.pi / 2.0, 4, 'X')
        ic = c.inverted()
        placements = []
        for ob in context.scene.objects:
            prefab = ob.get('sor_prefab')
            if not prefab:
                continue
            game_matrix = ic * ob.matrix_world * c
            location, rotation, scale = game_matrix.decompose()
            placements.append({
                'prefab': str(prefab),
                'position': [float(location.x), float(location.y), float(location.z)],
                'yaw': float(rotation.to_euler().y),
                'scale': float((scale.x + scale.y + scale.z) / 3.0),
                'name': ob.name
            })
        folder = os.path.dirname(os.path.abspath(self.filepath))
        if not os.path.isdir(folder):
            os.makedirs(folder)
        with open(self.filepath, 'w') as handle:
            json.dump(placements, handle, indent=2, sort_keys=True)
        self.report({'INFO'}, 'Exported %d city objects' % len(placements))
        return {'FINISHED'}


class SOR_PT_building_editor(bpy.types.Panel):
    bl_label = 'BATTLE FIGHT • BUILDING EDITOR'
    bl_idname = 'SOR_PT_building_editor'
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'TOOLS'
    bl_category = 'B. Fight'

    def draw(self, context):
        layout = self.layout
        layout.label(text='High-detail city prefabs')
        row = layout.row(align=True)
        row.operator('sor.place_prefab', text='Place')
        row.operator('sor.duplicate_prefab', text='Copy')
        row = layout.row(align=True)
        row.operator('sor.rotate_90', text='Rotate 90')
        row.operator('sor.snap_grid', text='Snap 2m')
        layout.operator('sor.delete_prefab', text='Delete Selected')
        layout.separator()
        layout.operator('sor.export_placements', text='Export to Game JSON')
        layout.label(text='Output: building_overrides.json')


def register():
    for cls in (
        SOR_OT_place_prefab, SOR_OT_duplicate_prefab, SOR_OT_rotate_90,
        SOR_OT_snap_grid, SOR_OT_delete_prefab, SOR_OT_export_placements,
        SOR_PT_building_editor
    ):
        bpy.utils.register_class(cls)


def unregister():
    for cls in reversed((
        SOR_OT_place_prefab, SOR_OT_duplicate_prefab, SOR_OT_rotate_90,
        SOR_OT_snap_grid, SOR_OT_delete_prefab, SOR_OT_export_placements,
        SOR_PT_building_editor
    )):
        bpy.utils.unregister_class(cls)


if __name__ == '__main__':
    register()
