# -*- coding: utf-8 -*-
"""Run in Blender 2.79b. Local modelling axes: x east, y up, z south.
All authored geometry and placements, including joint pivots, originate here.
"""
import bpy
import bmesh
import os
import json
import gzip
import math
import random
import sys
from math import pi, cos, sin
from mathutils import Vector, Matrix, Euler

if bpy.app.version[:2] != (2, 79) or sys.version_info[:2] != (3, 5):
    raise RuntimeError("Use Blender 2.79b with its bundled Python 3.5")

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
OUT = os.path.join(ROOT, 'blender', '2_79', 'output')
PUBLIC = os.path.join(ROOT, 'public', 'world')
os.makedirs(OUT, exist_ok=True)
os.makedirs(PUBLIC, exist_ok=True)
scene = bpy.context.scene
scene.name = "School of Rock"
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.world = bpy.data.worlds.new('Gulf')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .76, .98, 1)
C = Matrix.Rotation(pi / 2, 4, 'X')
IC = C.inverted()
mesh_bank, paints, prefabs, groups, materials = {}, {}, {}, {}, {}
data = dict(meshes={},paints=paints,models=prefabs,tiles={},zones=[],anchors={},joints={},interiors={},jobSites={})
rand = random.Random(279)


def paint(name, code, rough=.64, metal=0., glow=0.):
    color = tuple((int(code[i:i+2], 16) / 255.) ** 2.2 for i in (0, 2, 4))
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = color
    t = m.node_tree
    t.nodes.clear()
    def node(kind, x, y=0):
        n = t.nodes.new('ShaderNode' + kind)
        n.location = (x, y)
        return n
    p = node('BsdfPrincipled', -100)
    p.inputs['Base Color'].default_value = color + (1.,)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    noise, bump = node('TexNoise', -650), node('Bump', -390)
    noise.inputs['Scale'].default_value = 14 if name == 'water' else 95
    noise.inputs['Detail'].default_value = 4
    bump.inputs['Strength'].default_value = .35 if name in ('asphalt', 'water', 'bark') else .08
    bump.inputs['Distance'].default_value = .025
    t.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    t.links.new(bump.outputs[0], p.inputs['Normal'])
    shader = p.outputs[0]
    if glow:
        light = node('Emission', -60, 260)
        light.inputs['Color'].default_value = color + (1.,)
        light.inputs['Strength'].default_value = glow
        add = node('AddShader', 240)
        t.links.new(shader, add.inputs[0])
        t.links.new(light.outputs[0], add.inputs[1])
        shader = add.outputs[0]
    t.links.new(shader, node('OutputMaterial', 480).inputs['Surface'])
    paints[name] = [code, rough, metal, glow]
    materials[name] = m


for pair in ('cream:ffe5bb pearl:f8f1df stucco:e3b285 jade:64baa1 china:be3833 ochre:e19b48 '
             'roof:b4462a tile:e16c37 darkroof:643235 blue:1649a1 navy:163350 sandstone:cfaa85 '
             'mortar:bdb5a6 bark:633a2a moss:48793c leaf:629f44 fern:91bf4d grass:97ae62 '
             'skin:f3ad79 blush:d48358 hair:382332 strand:67322a brow:271b28 iris:613923 '
             'shirt:2063a8 lining:102946 denim:27374c rubber:181a29 red:dc3035 teal:007c71 '
             'yellow:ffbd26 purple:935ab0 black:121b2a pink:fa6682 chalk:fcf7dc').split():
    paint(*pair.split(':'))
paint('asphalt', '545363', .24)
paint('silver', 'b6c6cf', .27, .85)
paint('steel', '475665', .34, .85)
paint('gold', 'ffb84a', .24, .85)
paint('glass', '367189', .13, .33)
paint('window', '1d3e53', .17, .35)
paint('water', '209d9f', .16, .2)
paint('lamp', 'ffce7d', .26, .05, 1.6)
paint('neon', 'ff4037', .3, .1, 1.4)
paint('tube', 'fff2dd', .25, .1, 1.2)


def surface(name, rings, steps=24, edge=.008, cuts=1, wave=False):
    """Build an elliptical loft with optional translated cross sections."""
    bm = bmesh.new()
    print("shape", name, flush=True)
    try:
        levels = []
        for j, (y, width, depth, x0, z0) in enumerate(rings):
            loop = []
            for i in range(steps):
                a = i * 2 * pi / steps
                u, v = (cos(a), sin(a)) if steps != 4 else ((1, 1), (-1, 1), (-1, -1), (1, -1))[i]
                loop.append(bm.verts.new(C * Vector((x0 + width*u, y, z0 + depth*v))))
            levels.append(loop)
            if j:
                prev = levels[-2]
                for i in range(steps):
                    bm.faces.new((prev[i-1], prev[i], loop[i], loop[i-1]))
        bm.faces.new(levels[0])
        bm.faces.new(levels[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.normal_update()
        rim = [e for e in bm.edges if e.calc_face_angle(0) > .55]
        if not rim:
            rim = [e for e in bm.edges if e.verts[0] in levels[0] and e.verts[1] in levels[0]]
        bmesh.ops.bevel(bm, geom=rim + list(set(v for e in rim for v in e.verts)), offset=edge, segments=3, profile=.5, clamp_overlap=True)
        selected = [e for e in bm.edges if wave or e.calc_length() > .62]
        if not selected:
            selected = [e for e in bm.edges if e.calc_length() > .12]
        bmesh.ops.subdivide_edges(bm, edges=selected, cuts=cuts, use_grid_fill=True)
        if wave:
            for v in bm.verts:
                x, y, z = v.co
                v.co.z += .0025*sin(23*x+16*y) + .002*sin(49*y-5*x)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
        for face in bm.faces:
            face.smooth = True
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        me.use_auto_smooth = True
        me.auto_smooth_angle = .86
        me.update()
        me.calc_normals_split()
        me.materials.append(materials['cream'])
        mesh_bank[name] = me
        ids, positions, normals, indices = {}, [], [], []
        for loop in me.loops:
            n = tuple(IC * loop.normal)
            key = (loop.vertex_index, n)
            if key not in ids:
                ids[key] = len(ids)
                positions.extend(IC * me.vertices[loop.vertex_index].co)
                normals.extend(n)
            indices.append(ids[key])
        assert len(indices) and all(p.use_smooth for p in me.polygons)
        data['meshes'][name] = [positions, normals, indices]
        if name=='slab':
            data['signUV'] = [positions[i]+.5 for i in range(len(positions)) if i%3<2]
    finally:
        bm.free()


def forms():
    for kind, steps, r in [('trim', 4, .055), ('pad', 4, .18), ('rod', 18, .06),
                           ('rim', 32, .095), ('slab', 4, .004)]:
        surface(kind, [(-.5,.5,.5,0,0), (.5,.5,.5,0,0)], steps, r)
    surface('swell', [(-.5,.5,.5,0,0), (.5,.5,.5,0,0)], 4, .002, 6, True)
    for name, count, steps in [('oval', 8, 16), ('head', 16, 32), ('bud', 6, 12), ('tuft', 8, 16)]:
        levels = []
        for j in range(count + 1):
            a = (j / count - .5) * 3.04
            k = .5*cos(a)
            if name == 'tuft':
                k *= 1-.72*sin(a)
            if name == 'head' and a < 0:
                k *= 1+.19*sin(a)
            levels.append((.5*sin(a), k, k, .16*sin(a) if name=='tuft' else 0, 0))
        surface(name, levels, steps, .001)
    surface('jacket', [(-.5,.47,.46,0,0),(-.38,.5,.5,0,0),(-.12,.43,.44,0,0),
                       (.3,.5,.49,0,0),(.4,.46,.44,0,0),(.5,.23,.28,0,0)], 24)
    surface('bodywork', [(-.5,.43,.43,0,0),(-.39,.48,.48,0,0),(.14,.5,.5,0,0),
                         (.36,.47,.47,0,0),(.5,.41,.4,0,0)], 28)
    surface('cabin', [(-.5,.5,.5,0,0), (.32,.405,.315,0,-.02),(.5,.34,.26,0,-.03)], 32)


def model(name):
    global current
    current = name
    groups[name] = bpy.data.groups.new(name)
    prefabs[name] = []


def obj(name, me, matrix, parent=None):
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.objects.link(ob)
    ob.matrix_world = C * matrix * IC
    if parent:
        groups[parent].objects.link(ob)
    return ob


def part(shape, mat, x, y, z, w, h, d, rx=0, ry=0, rz=0, quat=None):
    r = Euler((rx,ry,rz)).to_quaternion() if quat is None else quat
    tr = Matrix.Translation((x,y,z)) * r.to_matrix().to_4x4() * Matrix(((w,0,0,0),(0,h,0,0),(0,0,d,0),(0,0,0,1)))
    ob = obj(current + '.' + mat, mesh_bank[shape], tr, current)
    ob.material_slots[0].link = 'OBJECT'
    ob.material_slots[0].material = materials[mat]
    prefabs[current].append([shape,mat,x,y,z,w,h,d,r.x,r.y,r.z,r.w])


def trim(*a):
    part('trim', *a)


def orb(*a):
    part('oval', *a)


def line(mat, start, end, diameter):
    a,b = Vector(start),Vector(end)
    center = (a+b)*.5
    part('rod',mat,center.x,center.y,center.z,diameter,(b-a).length,diameter,
         quat=(b-a).to_track_quat('Y','Z'))


def instance(name, parent, x, y, z, angle=0, scale=1):
    tr = Matrix.Translation((x,y,z)) * Matrix.Rotation(angle,4,'Y') * Matrix.Scale(scale,4)
    ob = obj(name, None, tr, parent)
    ob.dupli_type = 'GROUP'
    ob.dupli_group = groups[name]
    ob.empty_draw_size = .12
    return ob


def joint(name, parent, x, y, z):
    data['joints'][name] = [parent, x, y, z]
    model(name)


def student():
    # +Z is the face direction. Pivots at the actual joints.
    joint('trunk', '', 0,.81,0)
    orb('denim',0,.025,0,.46,.24,.31)
    part('jacket','shirt',0,.305,0,.59,.61,.37)
    part('jacket','lining',0,.07,0,.56,.092,.357)
    trim('cream',0,.375,.172,.075,.43,.026)
    for s in [-1,1]:
        trim('shirt',s*.073,.34,.178,.115,.477,.035,0,0,-s*.088)
        trim('lining',s*.084,.549,.147,.109,.18,.062,-.2,0,-s*.48)
        part('pad','lining',s*.174,.35,.15,.12,.115,.04,0,s*.38)
        trim('gold',s*.174,.385,.17,.106,.014,.021,0,s*.38)
        trim('lining',s*.152,.37,-.159,.275,.026,.025,0,-s*.22,-s*.22)
    for i in range(4):
        part('bud','gold',0,.13+i*.089,.202,.026,.026,.02)
    part('rim','skin',0,.61,0,.208,.195,.2)
    joint('face','trunk',0,.876,.018)
    part('head','skin',0,0,0,.731,.691,.648)
    for s in [-1,1]:
        orb('skin',s*.35,-.043,0,.125,.166,.096)
        orb('blush',s*.358,-.043,.035,.077,.103,.043)
        orb('brow',s*.139,-.022,.296,.162,.198,.054,0,.3*s,-s*.1)
        orb('chalk',s*.14,-.035,.31,.149,.162,.059,0,.3*s)
        orb('iris',s*.131,-.037,.327,.109,.145,.068)
        orb('brow',s*.131,-.036,.345,.078,.125,.048)
        orb('pearl',s*.131-.016,.001,.371,.041,.049,.024)
        orb('chalk',s*.131+.026,-.075,.358,.021,.021,.013)
        orb('brow',s*.137,.094,.307,.155,.031,.025,0,s*.3,s*.17)
        orb('blush',s*.204,-.134,.229,.081,.024,.025,0,s*.55)
    orb('skin',0,-.104,.314,.064,.061,.046)
    orb('brow',0,-.188,.265,.089,.013,.015)
    part('head','hair',0,.138,-.076,.797,.599,.718)
    for i in range(14):
        a = i*2*pi/14
        part('tuft','strand' if i%3==0 else 'hair',.303*cos(a),.196+.067*sin(a),
             -.02+.285*sin(a),.244,.479,.247,.25*cos(a),-a,2.56+.22*sin(a))
    for i in range(-3,4):
        part('tuft','hair' if i%2 else 'strand',i*.083,.394-.014*i*i,-.043,
             .186,.319,.294,.26,i*.154,.34-i*.208)
    for s,side in [(-1,'L'),(1,'R')]:
        joint('arm'+side,'trunk',s*.29,.481,0)
        part('jacket','shirt',s*.022,-.082,0,.212,.333,.234,0,0,s*.153)
        part('rim','lining',s*.042,-.21,0,.204,.048,.216,0,0,s*.153)
        trim('gold',s*.116,-.118,0,.034,.059,.081)
        orb('skin',s*.043,-.236,0,.14,.211,.151)
        joint('wrist'+side,'arm'+side,s*.044,-.282,0)
        orb('skin',0,-.101,.012,.136,.308,.142,-.09)
        part('rim','lining',0,-.196,.02,.136,.062,.132)
        orb('skin',0,-.27,.034,.166,.181,.165)
        orb('skin',-s*.068,-.255,.073,.068,.103,.062)
        joint('thigh'+side,'trunk',s*.132,0,0)
        part('jacket','denim',0,-.148,0,.243,.426,.277)
        part('pad','lining',s*.105,-.174,.021,.054,.147,.188)
        joint('shin'+side,'thigh'+side,0,-.352,.004)
        part('jacket','denim',0,-.136,0,.204,.367,.231)
        part('rim','lining',0,-.274,0,.207,.071,.236)
        part('bodywork','rubber',0,-.356,.036,.226,.196,.372)
        part('bodywork','cream',0,-.415,.052,.242,.075,.391)
        for j in range(3):
            trim('pearl',0,-.28-.016*j,.067+.039*j,.115,.014,.018)
    model('cap')
    orb('red',0,.325,0,.849,.393,.852)
    orb('navy',0,.23,.382,.641,.064,.508)
    model('satchel')
    part('pad','ochre',0,.32,-.248,.46,.477,.226)
    part('pad','bark',0,.257,-.367,.38,.192,.093)
    trim('cream',0,.314,-.419,.205,.028,.02)


def wheels(scooter):
    for z in ([-.628,.628] if scooter else [-1.28,1.28]):
        for x in ([0] if scooter else [-.88,.88]):
            r = .275 if scooter else .368
            for d, w, mat in [(2,.19,'rubber'),(1.37,.208,'silver'),(1.08,.219,'steel'),(.53,.23,'silver')]:
                part('rim',mat,x,r,z,r*d,w,r*d,0,0,pi/2)
            for j in range(5):
                a=j*pi/5
                trim('silver',x,r,z,.225,.046,r*1.16,a)
            if scooter:
                for s in [-1,1]:
                    line('steel',(s*.119,r,z),(s*.103,.74,z*.69),.052)


def vehicle_interior(width=1.42, length=2.4):
    # Two front seats with cushions, backrests and headrests.
    for x in (-width*.28,width*.28):
        trim('black',x,.82,-.56,width*.30,.18,.52)
        trim('navy',x,1.02,-.70,width*.28,.42,.18)
        trim('black',x,1.28,-.84,width*.28,.36,.18)
        trim('steel',x,.70,-.54,.055,.56,.055)
    # Dashboard, instrument binnacle, steering wheel, gear lever and pedals.
    trim('black',0,1.04,length*.32,width*.91,.20,.30)
    trim('steel',0,1.17,length*.32,width*.80,.045,.08)
    trim('window',0,1.18,length*.33,.62,.12,.04)
    line('steel',(-width*.31,1.04,length*.27),(-width*.31,1.29,length*.43),.065)
    orb('black',-width*.31,1.32,length*.45,.29,.06,.29,pi/2)
    for side in (-1,1):
        line('silver',(-width*.31,1.32,length*.45),(-width*.31+side*.20,1.32,length*.45),.035)
    line('steel',(width*.18,.75,.12),(width*.18,1.08,.21),.07)
    orb('black',width*.18,1.12,.22,.12,.11,.12)
    for j in range(3):
        line('steel',(-width*.30+j*.13,.36,length*.32),(-width*.30+j*.13,.55,length*.36),.045)
    trim('black',0,.70,-length*.41,width*.86,.18,.13)


def transit():
    # Register all trim, lamp and vehicle-finish materials before creating the expanded fleet.
    detail_materials()
    model('scooter')
    wheels(True)
    part('bodywork','red',0,.575,-.372,.568,.373,.824)
    part('pad','rubber',0,.789,-.312,.514,.141,.836)
    part('pad','steel',0,.31,.015,.459,.113,.907)
    part('bodywork','red',0,.665,.455,.571,.683,.291,-.22)
    part('bodywork','rubber',0,.73,.379,.438,.529,.202,-.22)
    orb('red',0,.496,.644,.262,.141,.535)
    trim('neon',0,.622,-.777,.351,.093,.069)
    line('silver',(-.405,1.071,.349),(.405,1.071,.349),.066)
    orb('red',0,1.055,.389,.49,.29,.343)
    orb('tube',0,1.065,.516,.267,.197,.133)
    for s in [-1,1]:
        line('steel',(s*.28,1.09,.35),(s*.399,1.337,.41),.023)
        orb('silver',s*.399,1.337,.41,.172,.121,.069)
    model('taxi')
    wheels(False)
    part('bodywork','teal',0,.663,0,1.978,.802,4.642)
    part('cabin','yellow',0,1.229,-.15,1.851,.896,3.32)
    part('cabin','window',0,1.236,-.15,1.868,.771,3.407)
    part('pad','yellow',0,1.623,-.23,1.413,.139,1.919)
    part('pad','lamp',0,1.773,-.21,.645,.234,.331)
    part('pad','black',0,.548,2.201,.88,.228,.185)
    for j in [-1,1]:
        trim('yellow',j*.886,.898,-.13,.061,.11,2.931)
        trim('yellow',j*.833,1.235,-.23,.059,.763,.11,0,0,j*.226)
        orb('yellow',j*.995,1.063,.891,.297,.181,.201)
        for s in [-1,1]:
            part('pad','tube' if s==1 else 'neon',j*.564,.758,s*1.913,.532,.186,.193,0,.77*j*s)
            trim('silver',j*.93,.78,s*.474,.053,.041,.232)
    vehicle_interior(1.42,2.45)
    model('sedan')
    wheels(False)
    part('bodywork','steelblue',0,.65,0,1.96,.72,4.82)
    part('bodywork','silver',0,.79,1.37,1.84,.42,1.88)
    part('cabin','teal',0,1.17,-.08,1.62,.83,2.75)
    part('cabin','window',0,1.19,-.08,1.66,.78,2.79)
    trim('black',0,.48,2.08,1.35,.17,.42)
    trim('silver',0,.57,2.31,1.05,.18,.12)
    for side in [-1,1]:
        trim('lamp',side*.72,.96,2.29,.43,.24,.12)
        trim('red',side*.72,.91,-2.38,.38,.21,.11)
        trim('silver',side*1.002,.83,0,.045,.095,2.42)
        trim('black',side*.85,1.46,-.05,.26,.12,.36)
    vehicle_interior(1.34,2.35)
    model('sports_car')
    wheels(False)
    part('bodywork','red',0,.57,0,1.98,.62,4.9)
    part('bodywork','red',0,.67,1.48,1.82,.33,1.55)
    part('cabin','black',0,.99,-.13,1.48,.65,2.15)
    part('cabin','window',0,1.0,-.13,1.5,.61,2.16)
    trim('black',0,.36,2.27,1.52,.16,.32)
    trim('silver',0,.42,2.42,.86,.13,.09)
    for side in [-1,1]:
        trim('lamp',side*.73,.79,2.36,.38,.17,.09)
        trim('red',side*.73,.74,-2.43,.35,.17,.08)
        trim('black',side*.98,.66,0,.065,.28,2.2)
        trim('silver',side*.99,1.06,.45,.08,.16,.3)
    vehicle_interior(1.2,2.08)
    model('pickup_truck')
    wheels(False)
    part('bodywork','teal',0,.77,0,2.03,.89,5.12)
    part('bodywork','yellow',0,1.0,1.68,1.97,.42,1.45)
    part('cabin','teal',0,1.31,-.72,1.78,1.0,2.18)
    part('cabin','window',0,1.33,-.72,1.81,.91,2.2)
    trim('black',0,.61,-1.82,1.72,.25,1.23)
    for side in [-1,1]:
        trim('steel',side*.91,1.25,-1.12,.09,.91,.09)
        trim('steel',side*.91,1.25,-2.35,.09,.91,.09)
        trim('silver',side*1.04,1.43,-.59,.19,.13,.32)
        trim('lamp',side*.73,1.03,2.43,.41,.24,.09)
        trim('red',side*.76,.91,-2.58,.34,.22,.09)
    vehicle_interior(1.42,1.9)
    model('train')
    part('pad','pearl',0,1.77,0,2.78,3.432,15.938)
    for s in [-1,1]:
        trim('navy',s*1.37,.671,0,.109,.912,15.662)
        trim('red',s*1.38,3.07,0,.096,.187,15.569)
        for i in range(9):
            z=(i-4)*1.627
            door=i in [1,4,7]
            if door:
                trim('silver',s*1.399,1.611,z,.109,2.521,1.547)
            part('pad','window',s*1.424,2.103,z,.092,1.124,1.396)
            if door:
                trim('black',s*1.48,1.611,z,.062,2.55,.064)
        part('pad','red',0,1.83,7.858*s,2.76,3.18,.403)
        part('pad','window',0,2.012,8.037*s,2.411,2.45,.225)
        for x in [-.879,.879]:
            trim('tube',x,1.135,8.167*s,.446,.127,.05,0,0,x*.411)
    model('track')
    trim('mortar',0,7.24,0,4.15,.735,32.02)
    part('rod','mortar',0,3.41,0,1.365,6.884,1.45)
    for s in [-1,1]:
        line('mortar',(0,5,0),(s*1.68,7,0),.605)
        trim('steel',s*.84,7.704,0,.13,.226,32.02)
        trim('cream',s*2,7.82,0,.151,.606,32.02)
    model('platform')
    trim('mortar',0,7.61,0,4.7,.514,23.8)
    trim('yellow',2.03,7.898,0,.31,.05,23.76)
    for side in [-1,1]:
        for j in [-9,-3,3,9]:
            line('silver',(-.48,10,j),(side*2.8,11.95,j),.149)
            if side==1:
                part('rod','pearl',-.48,9.73,j,.396,3.87,.396)
        for k in range(4):
            trim('navy',side*(.81+k*1.38),12.68-.091*k*k,0,1.512,.16,24,0,0,-side*k*.127)
        trim('tube',side*1.504,12.224,0,.12,.085,23.884)
    # Wide, continuous elevated station access stairs on both platform ends.
    # These stairs are placed 14m away from the road centreline by tile().
    model('station_stairs')
    for direction in (-1,1):
        for step in range(12):
            y = 7.28 - step*.59
            z = direction*(11.45 + step*.79)
            trim('mortar',0,y,z,2.72,.28,.94)
            trim('yellow',0,y+.155,z,2.72,.035,.94)
        line('steel',(-1.18,7.55,direction*10.9),(-1.18,.44,direction*20.8),.105)
        line('steel',(1.18,7.55,direction*10.9),(1.18,.44,direction*20.8),.105)
        for j in range(5):
            z = direction*(12.2+j*1.72)
            y = 6.95-j*1.18
            line('steel',(-1.18,y,z),(-1.18,y+.38,z),.075)
            line('steel',(1.18,y,z),(1.18,y+.38,z),.075)
        trim('mortar',0,.18,direction*21.45,3.4,.36,1.6)
        trim('yellow',0,.39,direction*21.45,3.1,.08,1.42)
    # Dedicated high-detail elevated railway viaduct for island-to-island links.
    model('rail_bridge')
    trim('mortar',0,7.18,0,5.35,.64,256.0)
    trim('steel',-.84,7.65,0,.16,.22,256.0)
    trim('steel',.84,7.65,0,.16,.22,256.0)
    trim('cream',-2.0,7.78,0,.16,.60,256.0)
    trim('cream',2.0,7.78,0,.16,.60,256.0)
    for z in (-104,-52,0,52,104):
        trim('steel',0,3.55,z,1.55,7.1,1.55)
        trim('mortar',0,6.92,z,6.05,.44,5.9)
        for side in (-1,1):
            line('steel',(side*2.2,7.02,z-2.8),(side*2.2,7.02,z+2.8),.11)
        for side in (-1,1):
            line('mortar',(0,5.0,z),(side*2.25,7.0,z),.38)

    # Four-lane elevated expressway. Its piers, barriers, lamps and lane
    # markings are modelled here in Blender 2.79, not assembled in the browser.
    model('expressway')
    trim('asphalt',0,13.45,0,18.2,.48,256)
    trim('silver',0,13.72,0,.18,.12,256)
    for side in (-1,1):
        trim('steel',side*8.75,14.08,0,.34,1.2,256)
        trim('cream',side*8.5,14.66,0,.18,.12,256)
        trim('yellow',side*7.8,13.72,0,.11,.08,256)
        for z in (-112,-80,-48,-16,16,48,80,112):
            trim('lamp',side*8.25,15.02,z,.36,.24,.36)
        for z in (-96,-32,32,96):
            trim('steelblue',side*6.4,6.8,z,.7,13.6,.7)
            trim('mortar',side*6.4,13.12,z,2.0,.36,2.0)
            line('mortar',(side*6.4,7.4,z),(side*8.4,13.1,z),.32)
    for z in range(-112,113,16):
        trim('pearl',0,13.72,z,.14,.035,5.3)
    model('expressway_bridge')
    # Deeper piers for the water crossings, retaining the same deck and rails.
    instance('expressway', 'expressway_bridge', 0, 0, 0)
    prefabs['expressway_bridge'] = [list(part) for part in prefabs['expressway']]
    for z in (-112,-56,0,56,112):
        trim('steelblue',0,6.2,z,1.3,12.4,1.3)
        trim('mortar',0,13.08,z,2.4,.48,2.4)
    model('expressway_ramp')
    # Long, shallow 8% approach between street height and the elevated deck.
    part('slab','asphalt',0,7.0,0,13.5,.42,176,.16)
    for side in (-1,1):
        line('steel',(side*6.6,.45,-87),(side*6.6,13.6,87),.34)
        trim('yellow',side*6.2,7.1,0,.12,.08,174,.16)
    for z in (-64,-32,0,32,64):
        trim('steelblue',0,3.3,z,1.3,6.6,1.3)

    # Metro curve and station access concourse are reusable island-level prefabs.
    model('station_concourse')
    part('slab','concrete',0,.14,0,8,.28,26)
    for side in (-1,1):
        trim('steel',side*3.8,1.35,0,.16,2.7,26)
        trim('glass',side*3.66,1.4,0,.08,2.3,25)
    trim('tube',0,2.84,0,7.8,.13,25)


def facade(name, width, floors, wall, accent, kind):
    model(name)
    # Thin individual wall leaves, inset glazed bays and stacked cornices
    h = 3.56 * floors
    trim(wall,0,h/2,-4.82,width,h,.31)
    for s in [-1,1]:
        trim(wall,s*(width/2-.159),h/2,0,.32,h,9.87)
    bays = 5 if kind=='school' else 3
    b = width/bays
    for i in range(floors):
        y=i*3.56
        part('slab','cream',0,y+.103,0,width+.29,.218,10.36)
        trim(wall,0,y+.642,4.796,width,1.27 if i else .22,.311)
        trim(wall,0,y+3.128,4.773,width,.806,.364)
        for j in range(bays+1):
            x=b*j-width/2
            trim('pearl',x,y+1.79,4.92,.293,3.57,.467)
            if j==bays:
                break
            for k in [-1,1]:
                trim('glass' if (i+j)%3 else 'window',x+b*(.5+k*.24),y+(1.997 if i else 1.43),4.843,
                     b*.492,1.985 if i else 2.785,.129)
            trim('steel',x+b*.5,y+1.611,4.971,.082,2.832,.1)
        trim(accent,0,y+3.37,5.139,width+.468,.185,.778)
        if i:
            trim('pearl',0,y+1.098,5.111,width+.339,.172,.665)
    part('slab',wall,0,h,0,width+.471,.36,10.42)
    if kind in ('thai','school','china'):
        for s in [-1,1]:
            for row in range(4):
                z=(row+.5)*1.51
                trim(('tile' if row%2 else 'roof') if kind!='china' else 'teal',
                     0,h+2.53-z*.391,s*z,width+1.6,.242,1.866,s*.371)
            for j in range(7):
                x=(j-3)*(width+1.36)/6
                line('ochre' if kind=='school' else 'darkroof',(x,h+2.72,0),(x,h+.405,s*6.18),.149)
            if kind!='school':
                part('rim','gold',s*(width/2+.702),h+2.858,0,.2,1.09,.2,0,0,-s*.36)
        line('ochre',(-width/2-.91,h+2.62,0),(width/2+.91,h+2.62,0),.345)
    if kind=='school':
        for s in [-1,1]:
            for j in range(3):
                x=s*(3.23+3.75*j)
                part('rod','pearl',x,2.114,6.581,.49,4.228,.49)
                trim('ochre',x,.358,6.581,.731,.716,.731)
            trim('red',s*6.8,5.64,5.555,.629,3.275,.114)
            for j in range(3):
                trim('sandstone',0,.082+j*.123,6.484-j*.376,6.218-j*.25,.164,2.698-j*.395)
        trim('navy',0,4.11,6.196,width+.37,.947,2.783)
        part('rim','gold',0,6.282,5.174,1.921,.313,1.921,pi/2)
        part('rim','navy',0,6.282,5.359,1.64,.163,1.64,pi/2)
        for i in range(8):
            a=i*pi*.25
            trim('gold',.583*cos(a),6.282+.583*sin(a),5.467,.36,.126,.12,0,0,a)
    else:
        trim(accent,0,3.066,5.341,width+.112,.869,.398)
        if kind=='store':
            for i,t in enumerate(['teal','tube','red','yellow']):
                trim(t,0,3.654+i*.162,5.382,width+.105,.164,.436)
        if kind!='tower':
            for i in range(10):
                x=width*((i+.5)/10-.5)
                trim(accent if i%2 else 'cream',x,2.52,5.79,width*.102,.111,1.54,.278)
        if kind=='china':
            for x in [-3,-1.5,0,1.5,3]:
                orb('neon',x,2.04,6.536,.461,.618,.461)
                part('rim','gold',x,1.671,6.536,.13,.235,.13)
    data['anchors'][name] = [width,10, 7.62 if kind=='school' else 5.565,
                             4.12 if kind=='school' else 3.1]


def street():
    for row in [('college',24,3,'cream','ochre','school'),('mini',11,2,'pearl','teal','store'),
                ('inn',10,2,'stucco','red','thai'),('hall',11,3,'china','gold','china'),
                ('garage',12,2,'jade','navy','garage'),('tower',16,6,'mortar','navy','tower')]:
        facade(*row)
    model('sign')
    part('slab','blue',0,0,0,5.12,.83,.026)
    model('drop')
    part('rim','gold',0,.22,0,.48,.093,.48,pi/2)
    trim('lamp',0,.22,.062,.061,.315,.035)
    trim('lamp',0,.22,.062,.315,.061,.035)
    model('tree')
    part('rod','bark',0,1.51,0,.389,3.038,.404,0,0,.048)
    part('rim','sandstone',0,.32,0,1.43,.64,1.43)
    part('rim','cream',0,.631,0,1.538,.116,1.538)
    part('rim','bark',0,.699,0,1.379,.086,1.379)
    for i in range(7):
        a=i*2.4
        line('bark',(0,1.738+i*.147,0),(cos(a),3.495+i*.162,sin(a)),.137)
    for i in range(30):
        a=i*2.4
        k=(1-i/32.)**.5
        x,z=k*1.802*cos(a),k*1.727*sin(a)
        h=3.32+i*.091+rand.random()*.54
        part('bud',['moss','leaf','fern'][min(2,int(i/13+rand.random()*.7))],
             x,h,z,1.324+rand.random()*.51,1.416,1.42,.371,a,.23)
    for i in range(8):
        a=i*2.4
        part('tuft','leaf' if i%2 else 'fern',.392*cos(a),.806,.392*sin(a),.495,.439,.479,0,a,.68)
        orb('pink' if i%3 else 'cream',.376*cos(a),1,.376*sin(a),.194,.184,.197)
    model('cart')
    trim('teal',0,.687,0,1.907,.611,.943)
    trim('silver',0,1.025,0,2.034,.122,1.084)
    for s in [-1,1]:
        for t in [-1,1]:
            part('rim','rubber',s*.718,.273,t*.443,.571,.123,.571,pi/2)
            part('rim','silver',s*.718,.273,t*.469,.373,.154,.373,pi/2)
    part('rod','silver',0,1.782,0,.06,1.702,.06)
    for j in range(12):
        a=j*pi/6
        orb('red' if j%2 else 'cream',.66*sin(a),2.282,.66*cos(a),.776,.175,1.614,.297,a)
    orb('cream',0,2.523,0,.485,.183,.487)
    for i in range(15):
        x=(i%5-2)*.354
        part('bud',['ochre','red','yellow'][i%3],x,1.233,(i//5-1)*.307,.286,.277,.296)
    model('lamp')
    part('rod','steel',0,2.47,0,.141,4.94,.141)
    part('rim','steel',0,.341,0,.312,.688,.312)
    line('steel',(0,4.91,0),(-.941,5.37,0),.134)
    orb('steel',-1.188,5.346,0,.911,.222,.44)
    orb('lamp',-1.188,5.253,0,.812,.183,.422)
    trim('blue',0,2.826,0,.128,.673,1.994)
    model('utility')
    part('rod','mortar',0,4.85,0,.303,9.7,.303)
    for i in range(2):
        trim('steel',0,8.53+i*.817,0,2.112,.122,.143)
        for s in [-1,1]:
            x=s*(.927-.338*i)
            for j in range(5):
                def cable(k):
                    return (x,8.544+i*.815-.836*sin(k*pi/5),6.4*k)
                line('black',cable(j),cable(j+1),.042)
    model('quay')
    trim('sandstone',0,.13,0,.382,.263,4.074)
    trim('stucco',0,.564,-1.99,.407,1.131,.407)
    trim('cream',0,1.136,-1.99,.504,.156,.502)
    for y in [.53,.976]:
        line('steel',(0,y,-2),(0,y,2),.074)
    model('boulevard')
    part('slab','asphalt',0,-.116,0,16,.205,54.014)
    for side in (-1,1):
        part('slab','pearl',side*7.45,.003,0,.13,.033,54)
        trim('yellow',side*1.0,.015,0,.16,.038,54)
    trim('grass',0,.015,0,1.3,.045,54)
    for z in (-22,-8,8,22):
        trim('lamp',-6.2,5.2,z,.25,.25,.25)
        trim('lamp',6.2,5.2,z,.25,.25,.25)
    model('road')
    part('slab','asphalt',0,-.116,0,10,.205,54.014)
    for s in [-1,1]:
        part('slab','pearl',s*4.626,.003,0,.127,.033,54)
        for i in range(18):
            part('slab','red' if i%2 else 'chalk',s*4.956,.06,(i-8.5)*3,.306,.176,3.01)
    for i in range(9):
        part('slab','yellow',0,.012,6*(i-4),.147,.034,3.34)
    model('junction')
    part('slab','asphalt',0,-.116,0,10.01,.205,10.01)
    for i in range(8):
        part('slab','pearl',(i-3.5)*1.051,.002,3.364,.54,.02,2.121)
    model('roundabout')
    for j in range(12):
        a=j*2*pi/12
        x=16*cos(a);z=16*sin(a)
        part('slab','asphalt',x,-.12,z,13,.22,20,0,0,a+pi/2)
    part('slab','grass',0,-.02,0,15,.24,15)
    for j in range(8):
        a=j*pi/4
        orb('leaf',6*cos(a),1.3,6*sin(a),1.2,1.8,1.2)
    orb('lamp',0,2.2,0,1.15,2.2,1.15)
    model('square')
    part('slab','mortar',0,-.174,0,54.012,.332,54.012)
    model('field')
    part('slab','grass',0,-.174,0,54.012,.332,54.012)
    model('riverwalk')
    for s in [-1,1]:
        part('slab','mortar',s*27.5,-.174,0,16.019,.332,64.013)
        trim('sandstone',s*19.45,-1.6,0,.315,3.213,64)
        trim('steel',s*20.4,.22,0,.12,.44,64)
        for z in (-28,-14,0,14,28):
            orb('lamp',s*20.4,1.1,z,.14,.14,.14)
    model('canal')
    part('swell','water',0,-.895,0,38.2,.451,64.017)
    model('beach_strip')
    part('slab','sandstone',0,-.14,0,28,.28,256)
    part('slab','sandstone',0,-.285,0,26,.06,254)
    trim('steel',12.6,.44,0,.18,.88,256)
    trim('cream',12.25,.94,0,.18,.12,256)
    for z in (-112,-80,-48,-16,16,48,80,112):
        trim('lamp',-10.2,5.2,z,.22,.22,.22)
        trim('steel',-12.5,.18,z,.1,.36,.1)
    model('road_approach')
    part('slab','asphalt',0,-.14,0,10.8,.34,27)
    model('bridge')
    part('slab','asphalt',0,-.14,0,10.8,.34,256)
    for side in [-1,1]:
        trim('sandstone',side*5.25,.08,0,.46,.42,256)
        trim('steel',side*5.04,1.04,0,.18,1.72,256)
        for z in [-112,112]:
            part('rod','mortar',side*5.25,1.48,z,.62,2.96,.62)
            orb('gold',side*5.25,3.04,z,.78,.38,.78)
        for z in [-110,110]:
            part('slab','red',0,2.18,z,10.3,.22,.68)
            for j in range(8):
                x=(j-3.5)*1.18
                trim('cream',x,2.18,z-.03,.48,.24,.78,0,0,.12 if j%2 else -.12)
        for z in [-104,-78,-52,-26,0,26,52,78,104]:
            orb('lamp',side*5.08,1.36,z,.19,.19,.19)
    model('cliff')
    for j in range(16):
        x=rand.uniform(-5,5)
        orb('steel' if j%3 else 'moss',x,rand.uniform(0,4),rand.uniform(-3,3),
            rand.uniform(3,8),rand.uniform(6,16),rand.uniform(4,8),.21,j,.14)
    model('boat')
    part('bodywork','bark',0,.17,0,1.75,.86,4.5)
    part('bodywork','ochre',0,.537,0,1.769,.213,4.517)
    part('bodywork','darkroof',0,.611,0,1.511,.117,4.097)
    for z in [-.97,0,.97]:
        trim('stucco',0,.728,z,1.491,.146,.346)

    model('water_scooter')
    part('bodywork','red',0,-.05,0,.92,.36,2.8)
    part('bodywork','teal',0,.18,-.22,.72,.38,1.58)
    part('pad','black',0,.38,-.08,.54,.16,1.12)
    part('pad','yellow',0,.22,.92,.48,.16,.86)
    trim('silver',0,.54,.92,.1,.08,.52)
    line('steel',(-.54,.53,.78),(-.54,.9,.93),.07)
    line('steel',(.54,.53,.78),(.54,.9,.93),.07)
    orb('lamp',0,.21,1.34,.24,.18,.16)
    for side in (-1,1):
        trim('silver',side*.36,.12,-.8,.12,.12,.65)
    model('speedboat')
    part('bodywork','navy',0,.12,0,2.6,.62,6.8)
    part('bodywork','pearl',0,.48,.05,2.42,.32,5.7)
    part('bodywork','teal',0,.73,-.35,1.72,.66,2.65)
    part('cabin','window',0,.85,-.35,1.75,.52,2.6)
    trim('black',0,1.17,-1.15,1.78,.13,1.05)
    trim('silver',0,.91,2.8,1.12,.18,.16)
    for side in (-1,1):
        trim('red',side*1.16,.35,-2.25,.18,.19,.4)
        trim('lamp',side*.84,.52,2.92,.32,.2,.12)

    def fish_model(name,body,fin):
        model(name)
        orb(body,0,-.64,0,1.32,.42,.66,0,0,.12)
        part('bodywork',fin,.93,-.64,-.01,.54,.11,.18,0,0,.28)
        part('bodywork',fin,-.83,-.64,0,.38,.09,.68,0,0,.1)
        orb('black',-.35,-.49,.51,.11,.11,.08)
        line('pearl',(.25,-.53,.45),(.57,-.55,.4),.035)
    fish_model('fish_tilapia','silver','teal')
    fish_model('fish_catfish','navy','gold')
    fish_model('fish_snakehead','green','yellow')
    fish_model('fish_carp','gold','red')
    fish_model('fish_gourami','teal','pink')


# High-detail, separately editable Thai city assets. Blender 2.79b / Python 3.5.
def detail_materials():
    specs=('tilewhite:f4f0e7 wood:80502f woodlight:b98252 concrete:858b8c '
    'sevenred:e5262f sevenorange:f28b22 signblue:164d8e food:ce8a43 '
    'bottle:36a58b paper:f0dfbd weaponmetal:596b7a fabric:9a425d fabricblue:315d9a '
    'fabricblack:252934 gymred:bd3434 petrol:247f9a warning:edc33d '
    'glasslit:8dc7d1 plantpot:9c5435 signblue:164d8e signwhite:f8f1df '
    'steelblue:385b70 green:32834c').split()
    for spec in specs:
        name,code=spec.split(':')
        if name not in materials:
            paint(name,code,.46,.12 if name=='weaponmetal' else 0)

def storefront(name, wall, accent, width=13, height=7.5, depth=11):
    model(name)
    part('slab','concrete',0,.12,0,width,.24,depth)
    trim(wall,0,height/2,-depth/2,width,height,.32)
    for side in (-1,1):
        trim(wall,side*width/2,height/2,0,.32,height,depth)
        trim('steel',side*width*.39,2.45,depth/2-.08,.11,4.55,.16)
    trim(wall,0,height-.16,0,width,.32,depth)
    trim(accent,0,height-.78,depth/2+.08,width*.92,.88,.34)
    trim('tube',0,height-1.23,depth/2+.27,width*.82,.075,.08)
    for x in (-width*.27,width*.27):
        trim('glass',x,2.48,depth/2-.10,width*.21,4.38,.09)
    trim('silver',0,2.3,depth/2-.2,.13,4.7,.18)
    for x in (-4.2,-2.1,0,2.1,4.2):
        trim('silver',x,height-.38,-.5,.065,.065,depth-1.2)
        orb('lamp',x,height-.51,-.5,.12,.12,.12)
    data['anchors'][name]=[width,height,depth/2,1.5]

def detail_shelf(x,z,material='wood'):
    trim(material,x,1.05,z,3.65,.18,.72)
    for row in range(1,4):
        trim(material,x,1.05+row*.93,z,3.65,.12,.72)
    for side in (-1,1):
        trim('steel',x+side*1.72,2.0,z,.12,2.2,.78)
    palette=['food','bottle','yellow','red','paper','teal']
    for row in range(4):
        for col in range(4):
            px=x+(col-1.5)*.78
            py=1.27+row*.91
            trim(palette[(row*4+col+int(abs(x)*3))%len(palette)],px,py,z-.015,.37,.47,.43)
            if row%2==0:
                trim('tilewhite',px,py+.25,z-.015,.39,.045,.45)

def detail_counter(x,z,material='wood'):
    trim(material,x,1.02,z,4.1,1.05,.95)
    trim('woodlight',x,1.57,z,4.12,.12,.99)
    trim('black',x,1.62,z-.02,3.9,.045,.82)
    trim('glass',x-.6,1.79,z-.14,.72,.24,.48)

def interior_floor(name,width,depth):
    # The real exterior supplies the floor and shell; this group holds only furnishings.
    model(name)


def high_detail_interiors():
    detail_materials()
    interior_floor('seven_eleven',13.5,11.5)
    for x in (-4.4,-1.5,1.5,4.4):
        detail_shelf(x,-1.35,'tilewhite')
    detail_counter(0,3.65,'tilewhite')
    for x in (-5.35,5.35):
        trim('glass',x,2.25,-4.15,1.65,3.85,.36)
        for y in (1.0,1.9,2.8,3.7):
            trim('silver',x,y,-3.92,1.68,.08,.3)
    interior_floor('restaurant_interior',14,12)
    for x in (-4.5,0,4.5):
        trim('wood',x,1.02,-1.8,2.3,.16,1.25)
        for j in range(4):
            orb('food',x-.5+(j%2)*.85,1.16,-1.8-.34*(j//2),.28,.12,.28)
    detail_counter(0,4.1,'wood')
    interior_floor('weapon_shop',13,11)
    for x in (-4.5,4.5):
        detail_shelf(x,-1.8,'steel')
    detail_counter(0,3.8,'steel')
    for x in (-4.5,4.5):
        for row in range(3):
            for col in range(3):
                trim('weaponmetal',x+(col-1)*.78,1.45+row*.88,-1.31,.48,.18,.15,0,0,.1*(col-1))
    interior_floor('clothing_shop',13,11)
    for x in (-4.2,0,4.2):
        trim('steel',x,3.5,-2.2,3,.12,.12)
        for j,mat in enumerate(('fabric','fabricblue','fabricblack','red','purple')):
            px=x+(j-2)*.5
            line('steel',(px,3.42,-2.2),(px,2.9,-2.2),.035)
            trim(mat,px,2.45,-2.2,.42,.91,.16)
    detail_counter(0,3.9,'wood')
    interior_floor('skill_shop',12,10.5)
    for x in (-3.7,0,3.7):
        trim('purple',x,2.7,-2.3,1.7,3.8,.35)
        for j,mat in enumerate(('neon','tube','gold')):
            orb(mat,x,2.1+j*.9,-2.06,.58,.58,.15)
    detail_counter(0,3.7,'steel')
    interior_floor('gym_interior',17,14)
    for x in (-4.8,-1.6,1.6,4.8):
        line('steel',(x,7.3,-.3),(x,5.9,-.3),.055)
        part('oval','rubber',x,4.75,-.3,.82,2.45,.82)
        for y in (4.0,4.8,5.6):
            trim('gymred',x,y,-.3,.85,.09,.85)
    for x in (-6.2,6.2):
        trim('steel',x,.95,3.2,3,.18,.6)
        for j in range(6):
            px=x-1.2+j*.48
            line('silver',(px-.2,1.35,3.2),(px+.2,1.35,3.2),.1)
            for side in (-1,1):
                orb('steel',px+side*.21,1.35,3.2,.2,.32,.32)
    interior_floor('bank_interior',14,11)
    for x in (-4.1,0,4.1):
        trim('steel',x,2,-2.5,2.4,2.8,.38)
        trim('glass',x,2.2,-2.27,2.18,2.2,.12)
    for x in (-4.4,0,4.4):
        trim('steel',x,1.25,3,1.5,2.1,.6)
        trim('black',x,1.25,2.67,1.25,1.65,.08)
        trim('green',x,2.22,2.59,.55,.2,.08)
    detail_counter(0,4.05,'wood')
    interior_floor('gas_station',12,9)
    for x in (-3.8,3.8):
        trim('petrol',x,1.5,-1.8,1,2.7,.55)
        trim('glasslit',x,2.25,-1.48,.72,.8,.08)
        for side in (-1,1):
            line('black',(x+side*.25,.42,-1.8),(x+side*.25,2.1,-1.8),.06)
    interior_floor('garage_interior',16,15)
    for x in (-4.7,4.7):
        trim('steel',x,2.5,-3,.28,4.7,.28)
    for z in (-3.5,0,3.5):
        trim('warning',0,.42,z,12,.12,.5)
    interior_floor('police_station',17,14)
    detail_counter(0,4.5,'steel')
    interior_floor('army_checkpoint',16,12)
    for x in (-5.2,5.2):
        trim('warning',x,2,-2.5,.3,3.6,.3)
    interior_floor('school_guard',11,9)
    detail_counter(0,3.5,'wood')

def high_detail_buildings():
    high_detail_interiors()
    styles=[
      ('seven_store','tilewhite','sevenred',14,2,'store'),
      ('thai_restaurant','stucco','china',15,2,'thai'),
      ('weapon_store','mortar','weaponmetal',13,2,'garage'),
      ('clothing_store','cream','fabric',13,2,'store'),
      ('skill_academy','navy','purple',14,3,'tower'),
      ('bank','cream','signblue',16,3,'tower'),
      ('petrol_pump','tilewhite','petrol',14,1,'store'),
      ('auto_garage','steelblue','yellow',18,2,'garage'),
      ('police_hq','cream','signblue',18,3,'tower'),
      ('army_post','mortar','warning',17,2,'garage'),
      ('school_guard_post','cream','navy',12,1,'school'),
      ('apartment_block','stucco','teal',17,6,'tower'),
      ('riverside_market','jade','ochre',16,2,'thai'),
      ('chinatown_shophouse','china','gold',12,3,'china'),
      ('riverside_stilt_house','jade','ochre',13,2,'thai'),
      ('western_campus','cream','navy',19,4,'school'),
      ('chinatown_temple','china','gold',18,3,'china'),
      ('suburban_villa','stucco','teal',14,2,'thai'),
      ('rural_wood_house','wood','woodlight',11,1,'store'),
      ('fishing_harbor_hall','jade','ochre',16,2,'thai'),
      ('school_main_building','cream','navy',22,4,'school'),
      ('industrial_warehouse','mortar','warning',21,2,'garage'),
      ('city_train_station','steelblue','yellow',20,2,'tower')]
    for key,wall,accent,width,floors,kind in styles:
        facade(key,width,floors,wall,accent,kind)
        model(key+'_details')
        h=3.56*floors
        for floor in range(floors):
            y=1.2+floor*3.56
            for x in (-width*.36,width*.36):
                trim('concrete',x,y,5.45,.95,.15,.92)
                trim('steel',x,y+.52,5.85,.08,.92,.08)
                for j in range(4):
                    trim('silver',x-.36+j*.24,y+.25,5.85,.045,.48,.045)
                trim('steel',x*1.22,y+.75,-4.96,.85,.56,.5)
                orb('silver',x*1.22,y+.75,-4.68,.24,.24,.12)
            trim('steel',-width*.47,y+.25,-4.98,.11,.5,.11)
        for x in (-width*.48,width*.48):
            trim('gold',x,h+.42,4.1,.2,.84,.2)
        if floors>=3:
            trim('steel',0,h+.68,-3.8,2.4,.82,1.7)
            trim('silver',0,h+1.15,-3.8,1.8,.16,1.2)
    model('atm')
    trim('steelblue',0,1.4,0,1.25,2.8,.62)
    trim('black',0,2,.34,.88,.62,.08)
    trim('glasslit',0,2.52,.34,.88,.3,.08)
    for i in range(12):
        trim('silver',-.27+(i%3)*.27,.84+(i//3)*.15,.36,.13,.08,.06)
    model('bus_stop')
    trim('steel',0,1.65,0,4.8,.18,.18)
    for x in (-2.3,2.3):
        trim('steel',x,1.25,0,.16,2.5,.16)
    trim('glass',0,1.35,0,4.4,2.2,.08)
    trim('silver',0,.58,.25,3.7,.3,.65)
    model('official_spawn')
    trim('navy',0,1.25,0,4.6,2.5,.7)
    trim('gold',0,2.62,.1,4.5,.16,.78)
    trim('neon',0,3.1,.1,4.1,.5,.22)
    trim('signwhite',0,3.8,.1,4.6,.72,.3)
    model('mission_board')
    trim('steel',0,1.65,0,2.6,3.3,.32)
    trim('signblue',0,2.2,.2,2.35,1.9,.12)
    for j in range(3):
        trim('yellow',0,1.35-j*.48,.28,2.1,.08,.08)
    model('gang_war_marker')
    for j in range(3):
        orb(('red','purple','gold')[j],0,1.5+j*.42,0,1.25-j*.19,.16,1.25-j*.19)
    model('thai_bus')
    part('bodywork','cream',0,1.55,0,2.42,2.8,8.4)
    part('cabin','glass',0,2,-.15,2.28,1.35,6.8)
    for side in (-1,1):
        trim('red',side*1.19,1.1,0,.12,.42,8.1)
        for z in (-2.8,2.8):
            part('rim','rubber',side*.95,.47,z,.82,.82,.82,0,0,pi/2)
    model('thai_pickup')
    part('bodywork','teal',0,.83,0,1.9,1.4,4.8)
    part('cabin','glass',0,1.65,-.4,1.72,1,2.1)
    trim('steel',0,.92,1.4,1.65,.75,1.5)
    for side in (-1,1):
        for z in (-1.5,1.5):
            part('rim','rubber',side*.95,.48,z,.78,.78,.78,0,0,pi/2)
    model('thai_motorbike')
    part('bodywork','red',0,.8,0,.52,.66,1.4)
    for z in (-.9,.9):
        part('rim','rubber',0,.42,z,.7,.7,.7,0,0,pi/2)
    line('steel',(0,.9,.1),(0,1.8,.65),.08)
    trim('silver',0,1.8,.65,.8,.09,.12)

def city_service_props():
    model('road_bridge_small')
    part('slab','asphalt',0,-.12,0,10.7,.28,64)
    for side in [-1,1]:
        trim('sandstone',side*5.1,.02,0,.3,.28,64)
        trim('steel',side*4.96,.78,0,.12,1.36,64)
        for z in range(-28,29,8):
            trim('steel',side*4.96,.8,z,.17,1.42,.18)
            orb('lamp',side*4.96,1.6,z,.12,.12,.12)
    for j in range(-4,5):
        trim('yellow',0,.025,j*6,.14,.025,3.1)

    model('spawn_hub')
    part('slab','concrete',0,.12,0,34,.24,25)
    for side in [-1,1]:
        trim('steelblue',side*15,5.15,-10.5,.45,10.3,.45)
        trim('gold',side*15,10.4,-10.5,.7,.38,.7)
        trim('steelblue',side*15,5.15,10.5,.45,10.3,.45)
        trim('gold',side*15,10.4,10.5,.7,.38,.7)
    trim('navy',0,10.35,0,31,.48,23)
    trim('gold',0,10.65,0,29,.12,21)
    trim('glass',0,5.0,-10.7,27,8.1,.18)
    trim('glass',0,5.0,10.7,27,8.1,.18)
    trim('black',0,1.6,0,26,.3,19)
    trim('neon',0,11.0,0,22,.12,.16)
    for x in (-9,-3,3,9):
        trim('silver',x,2.1,0,.08,3.7,.08)
    for x in (-10,0,10):
        orb('lamp',x,9.65,0,.28,.22,.28)

    model('spawn_garage')
    part('slab','concrete',0,.12,0,31,.24,25)
    trim('steelblue',0,8.2,-11.7,32,.4,.55)
    trim('gold',0,8.48,-11.5,30,.12,.5)
    for x in (-14,14):
        trim('steel',x,4.0,0,.48,8,.48)
        trim('yellow',x,7.8,0,.68,.18,.68)
    for z in (-8,0,8):
        trim('warning',0,.28,z,24,.12,.32)
        for x in (-11,-5,5,11):
            orb('lamp',x,7.9,z,.13,.13,.13)
    trim('silver',0,1.2,11.6,27,.2,.3)

    model('topup_counter')
    part('slab','concrete',0,.12,0,12,.24,8)
    trim('navy',0,1.35,0,10,2.4,1.25)
    trim('glass',0,2.02,.64,8.4,1.0,.06)
    trim('silver',0,2.64,.65,9.4,.12,.13)
    trim('neon',0,2.79,.67,7.6,.11,.12)
    for x in (-3.2,0,3.2):
        trim('black',x,1.77,.73,1.15,.82,.12)
        trim('lamp',x,2.02,.82,.67,.34,.08)

    model('advertising_board')
    for x in (-5.6,5.6):
        trim('steel',x,3.15,0,.22,6.3,.22)
        trim('yellow',x,6.15,0,.38,.22,.38)
    trim('navy',0,5.0,0,12,5.1,.45)
    trim('gold',0,5.0,.27,11.4,4.55,.08)
    trim('neon',0,7.1,.35,9.2,.12,.07)
    trim('glass',0,4.8,.34,10.3,2.7,.06)

    model('staff_kiosk')
    part('slab','concrete',0,.12,0,9,.24,7)
    trim('navy',0,1.85,-2.8,8,3.4,.22)
    trim('navy',-4,1.85,0,.22,3.4,5.6)
    trim('navy',4,1.85,0,.22,3.4,5.6)
    trim('gold',0,3.55,0,9,.28,7)
    trim('glass',0,2.0,2.82,5.9,1.9,.08)
    trim('steel',0,1.2,2.9,6.5,.12,.08)

    model('gacha_machine')
    trim('navy',0,1.08,0,1.45,2.16,.92)
    trim('silver',0,2.2,0,1.52,.16,.99)
    trim('glass',0,1.48,.48,1.1,1.0,.08)
    trim('gold',0,.53,.53,1.15,.16,.12)
    trim('neon',0,2.28,.1,1.26,.07,.08)
    for j,mat in enumerate(('red','yellow','purple','teal','cream')):
        orb(mat,-.42+(j%3)*.42,1.63-(j//3)*.32,.49,.17,.17,.17)

    model('slot_machine')
    trim('black',0,1.12,0,1.35,2.24,.91)
    trim('silver',0,2.25,0,1.48,.14,.98)
    trim('purple',0,1.76,.49,1.12,.72,.08)
    trim('glass',0,1.75,.55,.98,.54,.06)
    for j in range(3):
        trim('gold',-.32+j*.32,1.75,.61,.22,.37,.04)
        orb(('red','yellow','teal')[j],-.32+j*.32,1.76,.65,.12,.12,.035)
    trim('neon',0,2.35,.12,1.18,.08,.08)

    model('ferris_wheel')
    for side in [-1,1]:
        line('steel',(side*3.5,.35,-1.0),(0,12.5,0),.72)
        line('silver',(side*3.5,.35,1.0),(0,12.5,0),.5)
    orb('gold',0,12.5,0,1.05,1.05,1.05)
    radius=10.2
    for j in range(24):
        a=j*2*pi/24
        b=(j+1)*2*pi/24
        p1=(radius*cos(a),12.5+radius*sin(a),0)
        p2=(radius*cos(b),12.5+radius*sin(b),0)
        line('neon',p1,p2,.18)
        line('steel',(0,12.5,0),p1,.11)
        gx=radius*cos(a);gy=12.5+radius*sin(a)-1.0
        trim('yellow' if j%3 else 'red',gx,gy,0,1.1,.92,.92)
        trim('glass',gx,gy+.22,.47,.84,.42,.06)
        line('steel',(gx,gy+.5,0),(gx,12.5+radius*sin(a),0),.07)
    trim('steel',0,.26,0,9,.42,5)
    trim('gold',0,.52,0,8,.12,4)

    model('roller_coaster')
    path=[(-22,.8,-20),(-17,4,-14),(-11,12,-8),(-2,17,-1),
          (8,13,7),(16,5,14),(22,1,20),(15,1.2,25),(1,1.6,27),(-15,1,-18)]
    for i in range(len(path)-1):
        a=path[i];b=path[i+1]
        for side in [-1,1]:
            line('steel',(a[0]+side*1.18,a[1],a[2]),(b[0]+side*1.18,b[1],b[2]),.18)
        for frac in (0,.5,1):
            x=a[0]*(1-frac)+b[0]*frac
            y=a[1]*(1-frac)+b[1]*frac
            z=a[2]*(1-frac)+b[2]*frac
            line('mortar',(x-1.18,y,z),(x-1.18,.4,z),.28)
            line('mortar',(x+1.18,y,z),(x+1.18,.4,z),.28)
    for j in range(7):
        x=-12+j*4
        trim('red' if j%2 else 'yellow',x,1.3,-18,.95,.65,1.32)

    model('carousel')
    trim('steel',0,.25,0,12,.5,12)
    trim('gold',0,.55,0,11,.12,11)
    for j in range(12):
        a=j*2*pi/12
        x=4.4*cos(a);z=4.4*sin(a)
        line('steel',(x,.6,z),(x,5.1,z),.13)
        orb('yellow',x,1.62,z,.58,.48,.64)
        trim('red' if j%2 else 'teal',x,3.0,z,.68,.23,.18)
    trim('navy',0,5.3,0,11,.32,11)
    trim('neon',0,5.5,0,10.4,.1,10.4)
    orb('gold',0,5.8,0,.7,.5,.7)

    model('park_gate')
    for x in (-9,9):
        trim('steelblue',x,4.6,0,.8,9.2,.8)
        orb('neon',x,9.4,0,.9,.4,.9)
    trim('navy',0,9.1,0,19,.8,2.2)
    trim('gold',0,8.7,1.1,17,.14,.08)
    trim('tube',0,8.2,1.2,15,.12,.1)
    trim('neon',0,9.7,0,15,.12,.12)

    model('park_lamp')
    trim('steel',0,3.0,0,.16,6,.16)
    line('steel',(0,5.9,0),(1.3,6.25,0),.12)
    orb('lamp',1.42,6.17,0,.58,.3,.48)

    model('park_board')
    trim('navy',0,2.8,0,8,5.6,.4)
    trim('gold',0,2.8,.22,7.6,5.2,.07)
    trim('neon',0,5.1,.32,6.4,.12,.07)
    trim('glass',0,2.5,.3,6.8,3.3,.06)

    model('weapon_pistol')
    part('bodywork','steel',0,0,0,.16,.17,.54)
    part('bodywork','black',0,-.11,-.08,.16,.31,.2,.14)
    trim('silver',0,.045,.21,.125,.065,.12)
    trim('steel',0,.09,-.17,.19,.055,.12)
    model('weapon_revolver')
    part('bodywork','steel',0,.01,0,.18,.17,.52)
    part('rim','black',0,-.1,-.04,.18,.18,.2)
    orb('steel',0,-.01,.1,.16,.15,.13)
    trim('silver',0,.11,.21,.17,.06,.1)
    model('weapon_smg')
    part('bodywork','black',0,0,0,.18,.18,.72)
    part('bodywork','steel',0,.015,.23,.2,.2,.18)
    trim('black',0,-.14,-.1,.16,.36,.18)
    trim('silver',0,.03,-.31,.09,.17,.24)
    trim('steel',0,.12,.28,.08,.12,.22)
    model('weapon_rifle')
    part('bodywork','black',0,0,0,.19,.2,1.12)
    part('bodywork','steel',0,.025,.45,.17,.15,.38)
    trim('silver',0,.12,.38,.09,.1,.62)
    trim('black',0,-.18,-.17,.16,.43,.24)
    trim('black',0,-.12,.22,.15,.37,.16)
    trim('steel',0,.15,-.42,.09,.08,.2)
    orb('silver',0,.03,.58,.13,.1,.09)
    model('weapon_shotgun')
    part('bodywork','black',0,0,0,.21,.2,1.22)
    trim('steel',0,.035,.49,.15,.15,.34)
    trim('black',0,-.14,-.27,.19,.37,.22)
    trim('silver',0,.09,.56,.15,.06,.2)
    model('weapon_sniper')
    part('bodywork','navy',0,0,0,.19,.19,1.4)
    trim('steel',0,.18,.1,.2,.14,.48)
    trim('black',0,.09,.45,.08,.16,.29)
    trim('silver',0,.035,.63,.11,.1,.26)
    orb('black',0,.18,.12,.24,.1,.24)
    model('weapon_bat')
    part('rod','wood',0,0,0,.12,.12,1.12)
    orb('woodlight',0,.02,.51,.16,.12,.21)
    trim('black',0,-.02,-.4,.13,.14,.29)
    model('weapon_knife')
    part('bodywork','silver',0,.02,.18,.07,.075,.48)
    part('bodywork','black',0,-.03,-.17,.13,.13,.22)
    model('weapon_grenade')
    orb('green',0,0,0,.22,.3,.22)
    trim('steel',0,.27,0,.12,.19,.12)
    line('steel',(0,.36,0),(.2,.52,0),.045)


def item_prefabs():
    """Reusable high-detail floor pickups and inventory showcase models."""
    model('item_food')
    orb('cream',0,.08,0,.92,.12,.72)
    orb('yellow',-.12,.22,-.06,.48,.15,.43)
    orb('green',.21,.31,.03,.2,.09,.25)
    orb('red',-.06,.32,.22,.16,.08,.14)
    orb('ochre',.12,.29,-.19,.2,.08,.16)
    model('item_medkit')
    trim('cream',0,.44,0,1.05,.82,.72)
    trim('red',0,.44,.38,.26,.78,.08)
    trim('red',0,.44,.38,.8,.24,.08)
    trim('silver',0,.88,0,1.08,.08,.74)
    model('item_bottle')
    part('bodywork','teal',0,.32,0,.38,.62,.38)
    part('bodywork','glass',0,.67,0,.27,.18,.27)
    trim('silver',0,.79,0,.2,.09,.2)
    trim('yellow',0,.82,0,.22,.06,.22)
    model('item_chair')
    trim('red',0,.67,0,.8,.16,.78)
    trim('red',0,1.12,-.31,.8,.96,.16)
    for x in (-.31,.31):
        for z in (-.29,.29):
            line('steel',(x,.08,z),(x,.6,z),.09)
    model('item_stone')
    orb('mortar',0,.26,0,.74,.48,.6,.12,.2,.18)
    orb('silver',-.22,.42,.08,.22,.11,.18,.1,.1,.3)
    model('item_golden_crate')
    trim('gold',0,.48,0,1.0,.96,1.0)
    for x in (-.32,.32):
        trim('yellow',x,.48,.51,.12,.88,.06)
        trim('yellow',x,.48,-.51,.12,.88,.06)
    for z in (-.32,.32):
        trim('yellow',.51,.48,z,.06,.88,.12)
        trim('yellow',-.51,.48,z,.06,.88,.12)
    orb('lamp',0,1.08,0,.25,.16,.25)


def place_district_specials(place,town,x,z):
    specials={
    0:[('seven_store','seven_eleven',-17,-13),('thai_restaurant','restaurant_interior',18,-13),('bank','bank_interior',-17,15),('petrol_pump','gas_station',18,15)],
    1:[('clothing_store','clothing_shop',-17,-13),('auto_garage','garage_interior',18,-13),('school_guard_post','school_guard',-17,15),('police_hq','police_station',18,15)],
    2:[('chinatown_shophouse','restaurant_interior',-17,-13),('weapon_store','weapon_shop',18,-13),('skill_academy','skill_shop',-17,15),('bank','bank_interior',18,15)],
    3:[('seven_store','seven_eleven',-17,-13),('apartment_block','bank_interior',18,-13),('petrol_pump','gas_station',-17,15),('thai_restaurant','restaurant_interior',18,15)],
    4:[('riverside_market','restaurant_interior',-17,-13),('seven_store','seven_eleven',18,-13),('thai_restaurant','restaurant_interior',-17,15)],
    5:[('riverside_market','restaurant_interior',-17,-13),('petrol_pump','gas_station',18,-13),('weapon_store','weapon_shop',-17,15)],
    6:[('skill_academy','gym_interior',-17,-13),('school_guard_post','school_guard',18,-13),('police_hq','police_station',-17,15),('apartment_block','bank_interior',18,15)],
    7:[('auto_garage','garage_interior',-17,-13),('weapon_store','weapon_shop',18,-13),('army_post','army_checkpoint',-17,15),('petrol_pump','gas_station',18,15)]}
    unique = [
        ('riverside_stilt_house',-27,0),
        ('western_campus',-27,0),
        ('chinatown_temple',-27,0),
        ('suburban_villa',-27,0),
        ('rural_wood_house',-27,0),
        ('fishing_harbor_hall',-27,0),
        ('school_main_building',-27,0),
        ('industrial_warehouse',-27,0),
    ]
    specials[town].append((unique[town][0], '', unique[town][1], unique[town][2]))
    specials[town].append(('city_train_station', '', 27, 0))
    for building,interior,dx,dz in specials[town]:
        place(building,x+dx,z+dz,0,1,building.replace('_',' ').upper(),.98)
        if interior:
            data['interiors'][building] = interior
            # Furniture-only interior prefab sits behind the real shop windows;
            # the exterior facade remains a single authored shell.
            place(interior,x+dx,z+dz,0,1,'',0)
    # Each island has its own official Battle Fight server plaza and public services.
    place('spawn_hub',x,z+48,0,1,'BATTLE FIGHT • OFFICIAL SPAWN',.9)
    place('spawn_garage',x+58,z+48,0,1,'GARAGE • เรียกรถส่วนตัว',.95)
    place('topup_counter',x-49,z+48,0,1,'TOP UP • เติมเงินเซิร์ฟเวอร์',.85)
    place('advertising_board',x,z-48,0,1,'ประกาศ • กิจกรรมเซิร์ฟเวอร์',.4)
    place('gacha_machine',x+48,z-48,0,1,'ตู้กาชาปอง • แลกรางวัล',.3)
    place('slot_machine',x-48,z-48,0,1,'ตู้แลกรางวัล • เล่นกิจกรรม',.3)
    place('staff_kiosk',x+49,z,0,1,'STAFF • ทีมงานดูแล',.8)
    place('official_spawn',x-2,z+27,0,1,'OFFICIAL SPAWN',.95)
    place('mission_board',x+8,z+27,0,1,'MISSIONS',.2)
    place('gang_war_marker',x-10,z-28,0,1,'GANG WAR',.1)

TOWNS = ['Riverside City','Western City','Chinatown City','Boyaland',
         'Country Tree','Fishing Jerry','School Of Rock','Industrial District']
WORLD_COLUMNS = 80
WORLD_ROWS = 80
WORLD_ZONE_SIZE = 256
WORLD_ORIGIN_X = -6400
WORLD_ORIGIN_Z = -6400
WORLD_REVISION = 4
SITES = [(10,16),(30,16),(50,16),(70,16),
         (10,64),(30,64),(50,64),(70,64)]
# Eight differently scaled island landmasses, arranged as a scattered GTA-style
# archipelago instead of eight identical rectangles. Existing school/city hubs
# keep their original logical IDs and coordinates.
ISLANDS = [
    (10,16,8.8,13.4,.15),(30,16,9.6,12.2,1.05),
    (50,16,8.1,10.6,2.15),(70,16,9.0,13.3,3.05),
    (10,64,8.0,10.2,4.05),(30,64,9.8,9.4,5.10),
    (50,64,9.1,11.7,6.00),(70,64,7.6,9.2,6.90),
]
RIVER_COLUMNS = {0:16,5:24}
RAIL_CITIES = tuple(range(8))
RAIL_BRIDGE_COLUMNS = (10,30,50,70)
LABELS = ['ช่างกลริมน้ำ','เทคนิคตะวันตก','ช่างศิลป์เยาวราช','บูรพายานยนต์']
data.update(
    towns=TOWNS, sites=[], schools=LABELS, unit=WORLD_ZONE_SIZE,
    world={
        'columns': WORLD_COLUMNS, 'rows': WORLD_ROWS,
        'zoneSize': WORLD_ZONE_SIZE, 'originX': WORLD_ORIGIN_X, 'originZ': WORLD_ORIGIN_Z,
        'minX': WORLD_ORIGIN_X, 'minZ': WORLD_ORIGIN_Z,
        'maxX': WORLD_ORIGIN_X + WORLD_COLUMNS * WORLD_ZONE_SIZE,
        'maxZ': WORLD_ORIGIN_Z + WORLD_ROWS * WORLD_ZONE_SIZE,
        'revision': WORLD_REVISION,
        'roadGrid': {'spacing':64,'offsetX':32,'offsetZ':32},
        'railCities': list(RAIL_CITIES),
        'islands': [{'id':i,'cell':[v[0],v[1]],'radii':[v[2],v[3]],'phase':v[4]}
                    for i,v in enumerate(ISLANDS)],
    }
)


def district(x,z):
    for city,(cx,cz,rx,rz,phase) in enumerate(ISLANDS):
        dx=(x-cx)/rx
        dz=(z-cz)/rz
        a=math.atan2(dz,dx)
        coast=1.0 + .105*math.sin(3*a+phase) + .061*math.sin(7*a-phase*.7) + .034*math.cos(11*a+phase)
        # Different bay and headland profiles give each island its own coastline.
        coast += .038*math.sin(2*a+phase*.8) + .018*math.cos(5*a-phase)
        if city in (0,5):
            coast -= .10*math.exp(-((a-1.1)**2)/.18)
        if city in (2,7):
            coast += .065*math.sin(2*a+phase)
        if city in (1,6):
            coast -= .045*math.exp(-((a+2.2)**2)/.12)
        if math.sqrt(dx*dx+dz*dz) <= coast:
            return city
    return -1


SUBDISTRICTS = [
    ['ริมน้ำเก่า','ตลาดกลาง','ย่านสำนักงาน','ชุมชนท่าเรือ'],
    ['ย่านธุรกิจ','หมู่บ้านตะวันตก','เขตมหาวิทยาลัย','ย่านสถานี'],
    ['เยาวราชเก่า','ตลาดกลางคืน','ย่านอาหาร','เขตวัฒนธรรม'],
    ['หมู่บ้านจัดสรร','ศูนย์การค้า','โซนพักอาศัย','ย่านสถานี'],
    ['หมู่บ้านชนบท','ตลาดเกษตร','เขตสวน','ชุมชนริมนา'],
    ['ท่าเรือประมง','ตลาดปลา','ชุมชนชายฝั่ง','ย่านอาหารทะเล'],
    ['เขตโรงเรียน','สนามกีฬา','หอพักนักเรียน','ย่านฝึกซ้อม'],
    ['เขตโรงงาน','คลังสินค้า','ย่านซ่อมรถ','ท่าเทียบสินค้า']
]


def subdistrict(gx,gz,town):
    sx,sz=SITES[town]
    dx=gx-sx
    dz=gz-sz
    if abs(dx)>4:
        index=0 if dx<0 else 2
    elif abs(dz)>4:
        index=1 if dz<0 else 3
    else:
        index=(abs(dx)+abs(dz))%4
    return SUBDISTRICTS[town][index]


def bridge_axis(x,z):
    # Three-span arterial bridges join neighbouring islands; lit elevated railways
    # connect the north/south chains on four separate corridors.
    if z in (16,64) and x in (19,20,21,39,40,41,59,60,61):
        return pi/2
    if x in (10,30,50,70) and 29 <= z <= 51:
        return 0
    return None

def tile(name, town, center=False, rural=False, variant=0, river=False):
    groups[name] = bpy.data.groups.new(name)
    placements = []
    data['tiles'][name] = placements
    local_rand = random.Random(279 + town*4099 + variant*173 + (10000 if river else 0))
    def place(key,x,z,r=0,scale=1,sign='',solid=0):
        placements.append([key,x,z,r,scale,sign,solid])
        instance(key,name,x,0,z,r,scale)
    buildings = [
        ('riverside_market','riverside_stilt_house','thai_restaurant','seven_store','bank'),
        ('western_campus','apartment_block','clothing_store','auto_garage','skill_academy'),
        ('chinatown_shophouse','chinatown_temple','thai_restaurant','weapon_store','bank'),
        ('suburban_villa','seven_store','petrol_pump','apartment_block','bank'),
        ('rural_wood_house','riverside_stilt_house','riverside_market','rural_wood_house','rural_wood_house'),
        ('fishing_harbor_hall','riverside_market','thai_restaurant','petrol_pump','seven_store'),
        ('school_main_building','school_guard_post','skill_academy','apartment_block','western_campus'),
        ('industrial_warehouse','auto_garage','weapon_store','petrol_pump','apartment_block')
    ]
    captions = [
        ['ตลาดริมน้ำ','เรือนไทย','ร้านอาหาร','มินิมาร์ท','ธนาคาร'],
        ['อาคารสำนักงาน','อพาร์ตเมนต์','ร้านเสื้อผ้า','อู่รถ','สถาบัน'],
        ['ตึกแถวเยาวราช','ศาลเจ้า','ร้านอาหารจีน','ร้านอุปกรณ์','ธนาคาร'],
        ['บ้านจัดสรร','มินิมาร์ท','ปั๊มน้ำมัน','อาคารพักอาศัย','ธนาคาร'],
        ['บ้านไม้ชนบท','บ้านสวน','ตลาดชุมชน','บ้านริมนา','กระท่อม'],
        ['อาคารท่าเรือ','ตลาดปลา','ร้านอาหารทะเล','ปั๊มน้ำมัน','ร้านสะดวกซื้อ'],
        ['อาคารเรียน','ป้อม รปภ.','สถาบันฝึก','หอพัก','อาคารเรียน'],
        ['โกดังสินค้า','ศูนย์ซ่อม','ร้านอุปกรณ์ช่าง','คลังน้ำมัน','อาคารอุตสาหกรรม']
    ]
    keys=buildings[town]
    for iz in range(-2,2):
        for ix in range(-2,2):
            x,z=ix*64,iz*64
            square=center and not(ix or iz)
            water=river and ix==0
            place('junction',x-32,z-32)
            avenue = (not rural and (ix == 0 or iz == 0))
            place('boulevard' if avenue else 'road',x-32,z)
            if water:
                # A separate raised cross-road carries traffic over the canal.
                place('road_bridge_small',x,z-32,pi/2,1,'',0)
                place('riverwalk',x,z)
                place('canal',x,z)
                for j in range(-5,6):
                    if j not in (2,-3):
                        place('quay',x-21.0,z+4*j,0,1,'',.24)
                        place('quay',x+21.0,z+4*j,0,1,'',.24)
                species=['fish_tilapia','fish_catfish','fish_snakehead','fish_carp','fish_gourami']
                for j in range(5):
                    place(species[(j+town+variant)%len(species)],
                          x-10+j*5,z-21+(j%2)*13,(j*.7)%pi,.82+.12*(j%3),'',0)
                if town==5:
                    place('boat',x+7,z-12,0,.89)
                    if variant%2==0:
                        place('water_scooter',x-7,z+14,0,.92,'สกูตเตอร์น้ำ • JETSKI',0)
                        place('speedboat',x+7,z+22,0,.85,'เรือเร็ว • BOAT',0)
            else:
                place('boulevard' if avenue else 'road',x,z-32,pi/2)
                place('field' if rural else 'square',x,z)
            if square and not rural:
                place('roundabout',x,z,0,1,'วงเวียน '+TOWNS[town],0)
            if not rural and town in RAIL_CITIES:
                # A cross-island metro grid. Both track axes sit clear of road lanes.
                if ix == 0:
                    for dz in [-16,16]:
                        place('track',x-46,z+dz,0,1,'',0)
                if iz == 0:
                    for dx in [-16,16]:
                        place('track',x+dx,z-46,pi/2,1,'',0)
                if square:
                    place('platform',x-46,z,0,1,'สถานี '+TOWNS[town])
                    place('station_stairs',x-46,z,0,1,'ทางขึ้นสถานีรถไฟฟ้า')
                    place('station_concourse',x-68,z+31,0,1,'ทางเข้าสถานี',0)
            if square and center and not rural:
                # Elevated expressway flyover above the main boulevard.
                place('expressway',x-32,z,0,1,'ทางด่วน '+TOWNS[town],0)
                place('expressway',x,z-32,pi/2,1,'',0)
                place('expressway_ramp',x-32,z+216,0,1,'ทางลงทางด่วน',0)
                place('expressway_ramp',x-32,z-216,pi,1,'ทางขึ้นทางด่วน',0)
            if not rural and local_rand.random()<.78:
                for dz in [-24,8]:
                    place('utility',x-26.41,z+dz,0,1,'',.22)
                place('lamp',x-25.87,z-8,0,1,'ถนน '+str(11+iz+ix*4),.18)
            if not water:
                if ix==-1 and center and iz==0 and town<4:
                    place('college',x+17,z,pi/2,1,LABELS[town])
                else:
                    index=(ix*3+iz+variant)%len(keys)
                    primary=keys[index]
                    if square:
                        primary=keys[(variant+1)%len(keys)]
                    if rural:
                        primary='rural_wood_house' if local_rand.random()<.65 else 'riverside_stilt_house'
                    label=captions[town][keys.index(primary)] if primary in keys else 'บ้านไม้'
                    place(primary,x+18,z+15,pi/2,1,label,.82)
                    if not square and not rural and (ix+iz+variant)%3:
                        secondary=keys[(index+2)%len(keys)]
                        place(secondary,x-18,z-15,-pi/2,1,captions[town][keys.index(secondary)],.78)
            for j in range(2 if not rural else 5):
                tx=local_rand.uniform(-24,24)
                tz=local_rand.uniform(-25,25)
                if abs(tx)<9 and abs(tz)<9:
                    tx += 13 if tx>=0 else -13
                place('tree',x+tx,z+tz,0,.86+.22*local_rand.random(),' ',.54)
            if square or ((ix+iz+variant)%3==0 and not rural):
                place('cart',x-18,z+22,pi/2,.95,'',.56)
            if rural and town==4 and (ix+iz)%2==0:
                place('cliff',x,z,0,1.35,'',4)
    if name.startswith('main'):
        place_district_specials(place,town,0,0)
    return name


def theme_park_tile(name):
    groups[name] = bpy.data.groups.new(name)
    placements = []
    data['tiles'][name] = placements
    def place(key,x,z,r=0,scale=1,sign='',solid=0):
        placements.append([key,x,z,r,scale,sign,solid])
        instance(key,name,x,0,z,r,scale)
    place('field',0,0,0,4,'',0)
    place('road',-32,0,0,1,'',0)
    place('road',32,0,pi/2,1,'',0)
    place('park_gate',0,-82,0,1,'WONDER ISLAND • สวนสนุก',.2)
    place('ferris_wheel',-62,-5,0,1,'ชิงช้าสวรรค์',.1)
    place('roller_coaster',55,-12,0,1,'รถไฟเหาะ',.1)
    place('carousel',0,70,0,1,'ม้าหมุน',.1)
    place('park_board',0,-42,0,1,'แผนที่สวนสนุก',.1)
    for x in (-105,-70,-35,35,70,105):
        place('park_lamp',x,50,0,1,'',0)
    return name

def world():
    high_detail_buildings()
    city_service_props()
    for i,(gx,gz) in enumerate(SITES):
        x=WORLD_ORIGIN_X+gx*WORLD_ZONE_SIZE+WORLD_ZONE_SIZE*.5
        z=WORLD_ORIGIN_Z+gz*WORLD_ZONE_SIZE+WORLD_ZONE_SIZE*.5
        data['sites'].append([x,z])
        data['jobSites'][str(i)] = {
            'foodPickup':[x+18,z-13],
            'pizzaPickup':[x-17,z-13],
            'parcelPickup':[x+18,z+15],
            'wood':[x-27,z+48],
            'farm':[x+27,z+48],
            'art':[x-27,z-48],
            'transport':[x+27,z-48],
            'garage':[x+58,z+48],
            'jobBoard':[x+8,z+27],
            'restaurantPoints':[
                [x+18,z-13],[x-17,z-13],[x-17,z+15],[x+18,z+15]
            ],
            'deliveryPoints':[
                [x-190,z-150],[x+192,z-144],[x-184,z+176],[x+190,z+182]
            ],
        }
        tile('main{}'.format(i),i,True,i==4,0,False)
        for variant in range(4):
            tile('zone{}v{}'.format(i,variant),i,False,i==4,variant,False)
        if i in RIVER_COLUMNS:
            for variant in range(4):
                tile('river{}v{}'.format(i,variant),i,False,False,variant,True)
    theme_park_tile('themepark3')

    data['tiles']['water']=[['canal',offset,0,0,4.25,'',0] for offset in (-110,-55,0,55,110)]
    shore_offsets = {
        1: (-118,0,0), 2: (118,0,0), 4: (0,-118,pi/2), 8: (0,118,pi/2)
    }
    for mask in range(1,16):
        shore = [list(part) for part in data['tiles']['water']]
        for bit,(dx,dz,angle) in shore_offsets.items():
            if mask & bit:
                shore.append(['beach_strip',dx,dz,angle,1,'',0])
        data['tiles']['shoreline{}'.format(mask)] = shore
    base_z=[['bridge',-32,0,0,1,'สะพานข้ามเกาะ',0],
            ['expressway_bridge',-32,0,0,1,'',0]]
    rail_z=base_z+[['rail_bridge',-46,0,0,1,'',0]]
    data['tiles']['bridgeZ']=rail_z
    data['tiles']['bridgeZRoad']=base_z
    data['tiles']['bridgeZNorthApproach']=rail_z+[
        ['junction',-32,-160,0,1,'',0],['road_approach',-32,-141.5,0,1,'',0],
        ['track',-46,-144,0,1,'',0]]
    data['tiles']['bridgeZSouthApproach']=rail_z+[
        ['junction',-32,160,0,1,'',0],['road_approach',-32,141.5,0,1,'',0],
        ['track',-46,144,0,1,'',0]]
    data['tiles']['bridgeZRoadNorthApproach']=base_z+[
        ['junction',-32,-160,0,1,'',0],['road_approach',-32,-141.5,0,1,'',0]]
    data['tiles']['bridgeZRoadSouthApproach']=base_z+[
        ['junction',-32,160,0,1,'',0],['road_approach',-32,141.5,0,1,'',0]]
    base_x=[['bridge',0,-32,pi/2,1,'สะพานข้ามเกาะ',0],
            ['rail_bridge',0,-46,pi/2,1,'',0],
            ['expressway_bridge',0,-32,pi/2,1,'',0]]
    data['tiles']['bridgeX']=base_x
    data['tiles']['bridgeXWestApproach']=base_x+[
        ['junction',-160,-32,pi/2,1,'',0],['road_approach',-141.5,-32,pi/2,1,'',0],
        ['track',-144,-46,pi/2,1,'',0]]
    data['tiles']['bridgeXEastApproach']=base_x+[
        ['junction',160,-32,pi/2,1,'',0],['road_approach',141.5,-32,pi/2,1,'',0],
        ['track',144,-46,pi/2,1,'',0]]

    for ob in list(scene.objects):
        scene.objects.unlink(ob)
    for gz in range(WORLD_ROWS):
        for gx in range(WORLD_COLUMNS):
            town=district(gx,gz)
            x=WORLD_ORIGIN_X+gx*WORLD_ZONE_SIZE+WORLD_ZONE_SIZE*.5
            z=WORLD_ORIGIN_Z+gz*WORLD_ZONE_SIZE+WORLD_ZONE_SIZE*.5
            if town<0:
                angle=bridge_axis(gx,gz)
                name='water'
                if angle is not None:
                    if angle==0:
                        north=district(gx,gz-1)>=0
                        south=district(gx,gz+1)>=0
                        rail=gx in RAIL_BRIDGE_COLUMNS
                        if north:
                            name='bridgeZNorthApproach' if rail else 'bridgeZRoadNorthApproach'
                        elif south:
                            name='bridgeZSouthApproach' if rail else 'bridgeZRoadSouthApproach'
                        else:
                            name='bridgeZ' if rail else 'bridgeZRoad'
                    else:
                        west=district(gx-1,gz)>=0
                        east=district(gx+1,gz)>=0
                        if west:
                            name='bridgeXWestApproach'
                        elif east:
                            name='bridgeXEastApproach'
                        else:
                            name='bridgeX'
                    for key,dx,dz,rotation,scale,sign,solid in data['tiles'][name]:
                        instance(key,None,x+dx,0,z+dz,rotation,scale)
                else:
                    mask=0
                    if district(gx-1,gz)>=0: mask|=1
                    if district(gx+1,gz)>=0: mask|=2
                    if district(gx,gz-1)>=0: mask|=4
                    if district(gx,gz+1)>=0: mask|=8
                    name='shoreline{}'.format(mask) if mask else 'water'
                    for key,dx,dz,rotation,scale,sign,solid in data['tiles'][name]:
                        instance(key,None,x+dx,0,z+dz,rotation,scale)
                data['zones'].append([name,x,z,0,'ocean'])
                continue
            if town==3 and gx==SITES[3][0]+3 and gz==SITES[3][1]:
                name='themepark3'
            elif RIVER_COLUMNS.get(town)==gx:
                variant=(gx*31+gz*17+town*13)%4
                name='river{}v{}'.format(town,variant)
            elif (gx,gz)==SITES[town]:
                name='main{}'.format(town)
            else:
                variant=(gx*31+gz*17+town*13)%4
                name='zone{}v{}'.format(town,variant)
            instance(name,None,x,0,z)
            # Aerial road bridges join the centre of each island to its cross-island network.
            sx,sz=SITES[town]
            if gx==sx:
                instance('expressway',None,x-32,0,z,0)
            if gz==sz:
                instance('expressway',None,x,0,z-32,pi/2)
            data['zones'].append([name,x,z,town,subdistrict(gx,gz,town)])
    x,z=data['sites'][0]
    for key,dx,dz,y in [('taxi',-9,-3,0),('scooter',-3,1,0),('train',-12,-9,7.82)]:
        instance(key,None,x+dx,y,z+dz)
    def pose(parent,offset):
        for name,(key,a,b,c) in data['joints'].items():
            if key==parent:
                p=Vector((a,b,c))+offset
                instance(name,None,p.x,p.y,p.z)
                pose(name,p)
    pose('',Vector((x,0,z)))
    apply_editor_overrides()
    sun=bpy.data.lamps.new('Morning sun','SUN')
    sun.use_nodes=True
    sun.node_tree.nodes['Emission'].inputs[1].default_value=4.2
    obj('Sun',sun,Matrix.Rotation(.62,4,'Z')*Matrix.Rotation(-1.22,4,'X'))
    cam=bpy.data.cameras.new('Riverside')
    cam.lens=37
    cam.clip_end=500
    ob=bpy.data.objects.new('Riverside',cam)
    bpy.context.scene.objects.link(ob)
    ob.location=C*Vector((x+5,6,z+8))
    ob.rotation_euler=(C*Vector((-6,-5,-10))).to_track_quat('-Z','Y').to_euler()
    scene.camera=ob
    library=bpy.data.scenes.new('Wardrobe')
    library.render.engine='CYCLES'
    for key in ['cap','satchel']:
        for accessory in groups[key].objects:
            library.objects.link(accessory)
    bpy.data.libraries.write(os.path.join(OUT,'SchoolOfRock279.blend'),
                             set([scene,library]+list(groups.values())),fake_user=True,compress=True)

def apply_editor_overrides():
    """Merge Blender Building Editor placements into the streamed world pack."""
    path = os.path.join(OUT, 'building_overrides.json')
    applied = []
    if not os.path.isfile(path):
        data['editorPlacements'] = applied
        return
    with open(path, 'r') as handle:
        records = json.load(handle)
    for record in records:
        prefab = record.get('prefab')
        if prefab not in prefabs:
            print('Building Editor: unknown prefab {}'.format(prefab))
            continue
        position = record.get('position', [])
        if len(position) != 3:
            continue
        x,y,z = [float(v) for v in position]
        if not all(math.isfinite(v) for v in (x,y,z)):
            continue
        gx = int(math.floor((x-WORLD_ORIGIN_X)/WORLD_ZONE_SIZE))
        gz = int(math.floor((z-WORLD_ORIGIN_Z)/WORLD_ZONE_SIZE))
        if gx < 0 or gx >= WORLD_COLUMNS or gz < 0 or gz >= WORLD_ROWS:
            print('Building Editor: object outside world {}'.format(record.get('name','')))
            continue
        index = gz*WORLD_COLUMNS+gx
        zone = data['zones'][index][0]
        if zone not in data['tiles']:
            continue
        cx = WORLD_ORIGIN_X+gx*WORLD_ZONE_SIZE+WORLD_ZONE_SIZE*.5
        cz = WORLD_ORIGIN_Z+gz*WORLD_ZONE_SIZE+WORLD_ZONE_SIZE*.5
        yaw = float(record.get('yaw',0.0))
        scale = max(.1,min(8.0,float(record.get('scale',1.0))))
        sign = str(record.get('sign',''))
        entry = [prefab,x-cx,z-cz,yaw,scale,sign,0]
        data['tiles'][zone].append(entry)
        instance(prefab,None,x,y,z,yaw,scale)
        applied.append({
            'prefab':prefab,'position':[x,y,z],'yaw':yaw,
            'scale':scale,'zone':[gx,gz],'name':record.get('name','')
        })
    data['editorPlacements'] = applied
    print('Building Editor: merged {} placements'.format(len(applied)),flush=True)


def main():
    import traceback
    stages = [('forms',forms),('student',student),('transit',transit),
              ('street',street),('items',item_prefabs),('world',world)]
    for stage_name, stage_fn in stages:
        print('BUILD STAGE START: {}'.format(stage_name), flush=True)
        try:
            stage_fn()
        except BaseException:
            print('BUILD STAGE FAILED: {}'.format(stage_name), flush=True)
            traceback.print_exc(file=sys.stderr)
            raise
        print('BUILD STAGE COMPLETE: {}'.format(stage_name), flush=True)
    assert len(data['zones']) == WORLD_COLUMNS * WORLD_ROWS
    assert len(data['zones']) == 6400
    assert len(data['sites']) == 8
    assert sum(1 for zone in data['zones'] if zone[0] in ('bridgeX','bridgeZ')) > 0
    assert sum(1 for zone in data['zones'] if zone[0] == 'bridgeZ') > 0
    assert sum(1 for zone in data['zones'] if zone[0] == 'water') > 0
    assert 'rail_bridge' in prefabs and 'station_stairs' in prefabs and 'road_approach' in prefabs
    for key in ('spawn_hub','spawn_garage','topup_counter','advertising_board','staff_kiosk',
                'gacha_machine','slot_machine','ferris_wheel','roller_coaster','carousel',
                'park_gate','park_lamp','park_board','road_bridge_small','sedan','sports_car',
                'pickup_truck','weapon_pistol','weapon_revolver','weapon_smg','weapon_rifle',
                'weapon_shotgun','weapon_sniper','weapon_bat','weapon_knife','weapon_grenade',
                'item_food','item_medkit','item_bottle','item_chair','item_stone','item_golden_crate'):
        assert key in prefabs
    assert 'themepark3' in data['tiles']
    assert all(len(k[2])%3==0 for k in data['meshes'].values())
    raw = json.dumps(data,separators=(',',':'),sort_keys=True,allow_nan=False).encode('utf8')
    with open(os.path.join(PUBLIC,'sor279.bin'),'wb') as f:
        f.write(gzip.compress(raw,6))
    print('Models {} • meshes {} • zones {} ({}x{}) • islands {} • bridges {}'.format(
        len(prefabs), len(mesh_bank), len(data['zones']), WORLD_COLUMNS, WORLD_ROWS,
        len(ISLANDS), sum(1 for zone in data['zones'] if zone[0] in ('bridgeX','bridgeZ'))),
        flush=True)


if __name__=='__main__':
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        raise
