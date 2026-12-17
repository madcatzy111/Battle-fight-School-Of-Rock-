import os, bpy
path=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../blender/2_79/output/SchoolOfRock279.blend')
with bpy.data.libraries.load(path, link=False) as (a,b):
    assert 'School of Rock' in a.scenes
    b.groups=[k for k in a.groups if k in ('clinic','cell_gate','train','garden_spire','remand','deck1','kart')]
    b.meshes=list(a.meshes)
    print(len(a.groups),len(a.objects),flush=True)
assert len(b.groups)==7
for g in b.groups:
    assert len(g.objects)>5
for m in b.meshes:
    assert m.use_auto_smooth and all(x.use_smooth and x.normal.length>.92 for x in m.polygons)
print('Verified',len(b.meshes),'base meshes',flush=True)
