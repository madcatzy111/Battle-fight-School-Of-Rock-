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
from math import sin, cos, pi, cos, sin
from mathutils import Vector, Matrix, Euler

if bpy.app.version[:2] != (2, 79) or sys.version_info[:2] != (3, 5):
    raise RuntimeError("Use Blender 2.79b with its bundled Python 3.5")

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../..')) if os.path.basename(HERE)=='2_79' else os.path.join(HERE,'BattleFight120')
OUT = os.path.join(ROOT, 'blender', '2_79', 'output')
PUBLIC = os.path.join(ROOT, 'public', 'world')
os.makedirs(OUT, exist_ok=True)
os.makedirs(PUBLIC, exist_ok=True)
scene = bpy.data.scenes.new("School of Rock")
bpy.context.screen.scene = scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.world = bpy.data.worlds.new('Gulf')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .76, .98, 1)
C = Matrix.Rotation(pi / 2, 4, 'X')
IC = C.inverted()
mesh_bank, paints, prefabs, groups, materials = {}, {}, {}, {}, {}
data = dict(meshes={}, paints=paints, models=prefabs, tiles={}, zones=[], anchors={}, joints={})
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
        for polygon in me.polygons:
            polygon.use_smooth = True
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
    for name, count, steps in [('oval', 8, 16), ('head', 16, 32), ('bud', 9, 18), ('tuft', 8, 16)]:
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
    if not parent: bpy.context.scene.objects.link(ob)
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
    joint('face','trunk',0,.801,.018)
    part('head','skin',0,0,0,.731,.691,.648)
    for s in [-1,1]:
        orb('skin',s*.35,-.043,0,.125,.166,.096)
        orb('blush',s*.358,-.043,.035,.077,.103,.043)
        orb('brow',s*.134,-.016,.301,.144,.068,.036,0,.33*s,-s*.11)
        orb('chalk',s*.134,-.028,.307,.136,.063,.04,0,.32*s)
        orb('iris',s*.129,-.027,.322,.061,.063,.039)
        orb('brow',s*.129,-.028,.333,.039,.046,.021)
        orb('pearl',s*.129-.012,-.013,.344,.016,.015,.013)
        orb('brow',s*.143,.045,.301,.167,.024,.032,0,s*.34,s*.126)
        orb('blush',s*.199,-.118,.239,.086,.015,.016,0,s*.59)
        orb('skin',s*.031,-.117,.307,.057,.045,.061)
        orb('blush',s*.023,-.129,.331,.017,.012,.018)
    orb('skin',0,-.061,.317,.069,.167,.071,-.166)
    orb('skin',0,-.105,.338,.074,.066,.069)
    orb('blush',0,-.184,.267,.148,.037,.023)
    orb('brow',0,-.184,.279,.141,.011,.012)
    part('head','hair',0,.138,-.076,.797,.599,.718)
    for i in range(14):
        a = i*2*pi/14
        part('tuft','strand' if i%3==0 else 'hair',.303*cos(a),.196+.067*sin(a),
             -.02+.285*sin(a),.244,.479,.247,.25*cos(a),-a,2.56+.22*sin(a))
    for i in range(-3,4):
        part('tuft','hair' if i%2 else 'strand',i*.083,.394-.014*i*i,-.043,
             .186,.251,.294,.26,i*.154,.34-i*.208)
    for s,side in [(-1,'L'),(1,'R')]:
        joint('arm'+side,'trunk',s*.29,.481,0)
        part('jacket','shirt',s*.022,-.082,0,.212,.333,.234,0,0,s*.153)
        part('rim','lining',s*.042,-.21,0,.204,.048,.216,0,0,s*.153)
        trim('gold',s*.116,-.118,0,.034,.059,.081)
        orb('skin',s*.043,-.236,0,.14,.211,.151)
        joint('wrist'+side,'arm'+side,s*.044,-.282,0)
        orb('skin',0,-.101,.012,.136,.308,.142,-.09)
        part('rim','lining',0,-.196,.02,.136,.062,.132)
        orb('skin',0,-.26,.034,.122,.157,.126)
        for j in range(4):
            orb('skin',0,-.312+.009*abs(1-j),.034+.03*(j-1.5),.101,.083,.039,-.12)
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
    for z in [-5.5,0,5.5]:
        part('pad','silver',0,3.56,z,1.92,.26,2.86)
        for i in range(9):
            trim('steel',0,3.703,z-.96+i*.24,1.41,.033,.114)
    for end in [-1,1]:
        trim('black',0,2.85,8.164*end,1.77,.45,.045)
        trim('lamp',0,2.86,8.199*end,1.36,.13,.028)
        line('steel',(-.62,1.34,8.17*end),(.24,2.2,8.17*end),.048)
        for x in [-1,1]:
            for z in [-5,0,5]:
                trim('tube',x*1.439,3.22,z,.04,.034,4.87)
    model('track')
    trim('mortar',0,7.24,0,4.15,.735,32.02)
    part('rod','mortar',5.94,3.41,0,.97,6.884,1.15)
    trim('mortar',2.94,6.58,0,7.02,.67,1.1)
    for s in [-1,1]:
        line('mortar',(5.94,4.85,0),(s*1.68,6.71,0),.56)
        trim('steel',s*.84,7.704,0,.13,.226,32.02)
        trim('cream',s*2,7.82,0,.151,.606,32.02)
    model('platform')
    trim('mortar',-1.46,7.61,0,7.62,.514,23.8)
    trim('steel',-5.2,8.37,0,.09,1.05,23.8)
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


def campus_front():
    """Ceremonial entrance, school crest, open sliding gates and Thai tricolour."""
    model('portico')
    for side in (-1, 1):
        x=5.48*side
        trim('sandstone',x,2.38,0,.72,4.76,.8)
        for y,r,h,mat in [(.36,1.07,.72,'mortar'),(.79,.97,.16,'cream'),
                          (3.64,.98,.18,'cream'),(4.9,.91,.54,'pearl'),(5.23,1.03,.12,'ochre')]:
            trim(mat,x,y,0,r,h,r)
        trim('navy',x,2.27,.416,.48,2.41,.062)
        trim('gold',x,2.33,.463,.051,1.52,.041)
        part('rim','lamp',x,3.35,.505,.21,.18,.21,pi/2)
        for j in range(13):
            u=side*(5.96+.4*j)
            trim('steel',u,1.29,0,.077,2.28,.1)
            part('tuft','ochre',u,2.47,0,.131,.22,.131)
        for y in [.39,1.92,2.3]:
            trim('navy',side*8.36,y,0,5,.128,.168)
        trim('mortar',side*8.36,.122,0,5,.244,.321)
        trim('cream',side*11.02,1.38,0,.58,2.76,.61)
        trim('navy',side*11.02,2.8,0,.71,.142,.72)
        part('rod','steel',side*4.78,.443,.78,.145,.886,.145)
        part('rim','yellow',side*4.78,.683,.78,.158,.088,.158)
    trim('cream',0,4.31,0,11.1,1.56,.71)
    trim('navy',0,4.31,.389,10.25,1.39,.154)
    for y in [3.62,5.0]:
        trim('ochre',0,y,.473,10.25,.048,.066)
    for i in range(12):
        a=i*pi/6
        trim('ochre',-4.19+.493*cos(a),4.31+.493*sin(a),.497,.171,.112,.088,0,0,a)
    for m,rad,d in [('gold',1.008,.52),('china',.889,.581),('navy',.709,.624)]:
        part('rim',m,-4.19,4.31,d,rad,.079,rad,pi/2)
    for i in range(5):
        a=i*2*pi/5
        line('gold',(-4.19,4.31,.666),(-4.19+.29*cos(a),4.31+.29*sin(a),.666),.072)
    part('rod','silver',-6.73,4.22,.17,.098,8.4,.098)
    orb('gold',-6.73,8.5,.17,.192,.224,.192)
    for j in range(13):
        u=(j+.5)*.185
        for dy,h,mat in [(-.55,.22,'red'),(-.33,.22,'chalk'),(0,.44,'blue'),(.33,.22,'chalk'),(.55,.22,'red')]:
            part('slab',mat,-6.73+u,7.54+dy-.097*u+.072*sin(3*u),
                 .17+.174*sin(3.1*u),.222,h+.014,.05,0,-.5*cos(3.1*u),.181*cos(3*u)-.097)
    model('crossing')
    for j in range(11):
        part('slab','chalk',0,.044,(j-5)*.818,3.733,.012,.439)
    for s in (-1,1):
        part('slab','pearl',s*2.724,.043,s*2.236,.232,.011,4.063)
        for j in range(6):
            part('slab','ochre',0,.039,s*(5.42+j*.33),.721,.059,.313)
    model('skygarden')
    for a,h in [(-5.,27.),(4.6,40.)]:
        for x in [-4,4]:
            trim('cream',a+x,h/2,0,.37,h,7.96)
        for z in [-4,4]:
            trim('window',a,h/2,z,8.2,h,.18)
            for j in range(5):
                trim('silver',a-3.6+1.8*j,h/2,z*1.034,.108,h,.179)
        for j in range(int(h/3.2)+1):
            trim('pearl',a,j*3.2,0,8.713,.22,8.663)
        trim('cream',a,h,0,8.45,.51,8.35)
        trim('navy',a,h+1.22,0,5.53,2.01,4.74)
        part('rod','silver',a,h+4,0,.144,5.1,.144)
        orb('neon',a,h+6.61,0,.28,.38,.28)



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
    for i in range(23):
        a=2.398*i
        r=2.24-.047*i
        part('oval','fern' if i%3==0 else 'leaf',r*cos(a),3.66+.109*i,r*sin(a),.685,.237,.5,.15,a,.54)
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
    model('road')
    part('slab','asphalt',0,-.116,0,10,.205,54.014)
    for s in [-1,1]:
        for i in range(9):
            part('slab','pearl',s*2.36,.011,(i-4)*6,.105,.022,2.9)
        part('slab','pearl',s*4.626,.003,0,.127,.033,54)
        for i in range(18):
            part('slab','red' if i%2 else 'chalk',s*4.956,.06,(i-8.5)*3,.306,.176,3.01)
    for i in range(9):
        part('slab','yellow',0,.012,6*(i-4),.147,.034,3.34)
    model('junction')
    part('slab','asphalt',0,-.116,0,10.01,.205,10.01)
    for i in range(8):
        part('slab','pearl',(i-3.5)*1.051,.002,3.364,.54,.02,2.121)
    model('square')
    part('slab','mortar',0,-.174,0,54.012,.332,54.012)
    model('field')
    part('slab','grass',0,-.174,0,54.012,.332,54.012)
    model('riverwalk')
    for s in [-1,1]:
        part('slab','mortar',s*20.5,-.174,0,13.019,.332,54.013)
        trim('sandstone',s*14.151,-1.6,0,.315,3.213,54)
    model('canal')
    part('swell','water',0,-.895,0,28.17,.451,64.017)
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
    data['anchors'][name]=[width,depth,depth/2+.31,height-.78]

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
    model('atm_lobby')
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



TOWNS = ['Riverside City','Western City','Chinatown City','Riverside Airport','Green Bay','Arther View','Milonaland','Fishing Jerry']
SITES = [(39,38),(21,16),(57,16),(66,38),(12,38),(22,63),(56,63),(39,5)]
ISLANDS=[(39,38,13.5,12.5,.2),(21,16,11.7,8.5,1.05),(57,16,12,8.4,2.15),(66,38,9.6,8.1,3.05),
         (12,38,9.3,7.9,4.05),(22,63,10.6,9.8,5.1),(56,63,12.5,9.6,6.0),(39,5,3.53,3.87,6.9)]
WORLD_ROWS=WORLD_COLUMNS=120
WORLD_ZONE_SIZE=256
WORLD_ORIGIN_X=WORLD_ORIGIN_Z=-15360
WORLD_REVISION=9
RAIL_CITIES=tuple(range(8))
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
        'roadGrid': {'spacing':64,'offsetX':0,'offsetZ':0},
        'railCities': list(RAIL_CITIES),
        'islands': [{'id':i,'cell':[v[0]+20,v[1]+20],'radii':[v[2],v[3]],'phase':v[4]}
                    for i,v in enumerate(ISLANDS)],
    }
)


data.update(size=120,rail=[],spawns=[],gates=[],courses=[])
def variant(source,name,colors):
    model(name)
    for shape,mat,x,y,z,w,h,d,a,b,c,e in prefabs[source]:
        from mathutils import Quaternion
        part(shape,colors.get(mat,mat),x,y,z,w,h,d,quat=Quaternion((e,a,b,c)))


def wardrobe():
    model('glasses')
    for side in [-1,1]:
        for i in range(12):
            def point(k):
                a=k*pi/6
                return (side*.143+.119*cos(a),-.021+.088*sin(a),.381)
            line('black',point(i),point(i+1),.018)
        line('black',(side*.26,0,.38),(side*.367,.024,-.03),.021)
    trim('black',0,0,.383,.06,.021,.019)
    model('studs')
    for s in [-1,1]:
        orb('gold',s*.38,-.128,.03,.065,.075,.051)
    model('longHair')
    for j in range(13):
        a=pi*j/12
        part('tuft','hair',.333*cos(a),-.08,-.314*sin(a),.188,.87,.189,.19,-a,3.06)
    model('quiff')
    for j in range(9):
        part('tuft','hair',.041*(j-4),.47,.16,.21,.407,.298,-.75,.16*j,.46)
    model('chain')
    for i in range(13):
        a=pi*i/12
        orb('gold',.161*cos(a),.54-.19*sin(a),.214,.046,.045,.043)
    for name,shade in [('auraCore','tube'),('pulse','lamp'),('mist','mortar')]:
        model(name)
        orb(shade,0,0,0,.126,.134,.13)
    # Abstract fantasy game tokens for the player's equipment slot.
    for key,shade in [('relic','jade'),('nova','purple'),('comet','red')]:
        model(key)
        part('bodywork',shade,0,0,.136,.165,.171,.461)
        for z in [.03,.14,.25]:
            part('rim','tube',0,0,z,.184,.028,.187,pi/2)
        orb('lamp',0,0,.358,.101,.121,.102)
    model('bat')
    part('rod','bark',0,0,.225,.073,.85,.073,pi/2)
    part('rim','teal',0,0,-.082,.079,.234,.079,pi/2)
    model('crystal')
    part('tuft','glass',0,0,.371,.094,.826,.149,pi/2)
    trim('gold',0,0,.033,.264,.073,.053)
    model('bottle')
    part('rim','teal',0,0,.022,.108,.241,.108,pi/2)
    part('rim','teal',0,0,.176,.046,.12,.046,pi/2)
    model('stone')
    orb('mortar',0,0,0,.195,.121,.16)
    model('stool')
    part('rim','red',0,0,.246,.343,.063,.343)
    for s in [-1,1]:
        for j in [-1,1]:
            trim('steel',s*.11,-.17,.246+j*.11,.027,.34,.027)


def fleet():
    variant('scooter','moped',{'red':'blue'})
    trim('teal',0,.98,-.655,.64,.472,.568)
    trim('tube',0,1.04,-.945,.37,.12,.039)
    variant('scooter','racer',{'red':'purple','rubber':'navy'})
    orb('purple',0,.795,.078,.545,.369,.69)
    part('cabin','window',0,1.2,.519,.43,.264,.398,-.31)
    variant('scooter','runner',{'red':'teal'})
    for s in [-1,1]:
        part('bodywork','gold',s*.235,.543,-.246,.208,.517,.882)
        line('silver',(s*.18,.721,-.46),(s*.29,1.15,-.768),.073)
    for key,color in [('sport','red'),('patrol','navy')]:
        variant('taxi',key,{'yellow':color,'teal':color,'lamp':'window'})
        if key=='sport':
            for s in [-1,1]:
                trim('steel',s*.55,1.1,-1.75,.076,.277,.178)
            trim('black',0,1.25,-1.804,1.83,.101,.386)
        if key=='patrol':
            for s in [-1,1]:
                trim('neon' if s==1 else 'blue',s*.324,1.83,-.208,.62,.19,.286)
    model('pickup')
    wheels(False)
    part('pad','steel',0,.596,0,1.931,.626,4.57)
    part('bodywork','silver',0,1.024,1.275,1.978,.438,1.892)
    part('cabin','window',0,1.463,.433,1.926,1.05,2.442)
    part('pad','pearl',0,1.96,.426,1.524,.159,1.479)
    for s in [-1,1]:
        trim('silver',s*.902,1.126,-1.308,.138,.522,1.783)
        trim('tube',s*.59,.868,2.245,.395,.171,.093)
        trim('neon',s*.823,.926,-2.265,.121,.479,.12)
    trim('silver',0,1.11,-2.162,1.7,.531,.123)
    model('tuk')
    for x,z in [(0,1.05),(-.683,-.893),(.683,-.893)]:
        part('rim','rubber',x,.307,z,.615,.186,.615,0,0,pi/2)
        part('rim','gold',x,.307,z,.352,.219,.352,0,0,pi/2)
    part('pad','blue',0,.62,0,1.486,.357,2.17)
    part('pad','red',0,.946,-.708,1.35,.298,.606)
    part('pad','red',0,1.158,-1.048,1.385,.613,.166)
    part('pad','navy',0,1.984,-.14,1.691,.193,2.473)
    orb('yellow',0,.875,.949,.681,.667,.598)
    orb('tube',0,1.011,1.185,.322,.322,.163)
    for s in [-1,1]:
        for z in [-1,.771]:
            part('rod','silver',s*.713,1.33,z,.06,1.35,.06)
        for j in range(3):
            trim('gold',s*.718,.872+j*.147,-.729,.071,.061,.718)


def boulevard():
    global current
    model('teak_seat')
    for j in range(5):
        trim('wood',0,.47,.127*j-.254,2.12,.071,.113)
    for j in range(3):
        trim('wood',0,.64+.149*j,-.26-.025*j,2.12,.129,.065,-.15)
    for x in [-.86,.86]:
        line('steel',(x,0,-.13),(x,1,-.32),.071)
        line('steel',(x,0,.21),(x,.68,.16),.071)
        trim('silver',x,.68,-.05,.083,.069,.52)
        trim('steel',x,.41,0,.095,.066,.61)
    model('skyline')
    # A separate tower with curtain walls and staggered mechanical penthouse.
    for j in range(3):
        w=13-j*2
        y=j*15
        for a in [-1,1]:
            trim('glass',0,y+7.5,a*w*.5,w,15,.18)
            trim('glass',a*w*.5,y+7.5,0,.18,15,w)
        for i in range(5):
            trim('steelblue',0,y+3*i,0,w+.49,.36,w+.49)
        trim('cream',0,y+14.9,0,w+.5,.4,w+.5)
    trim('tube',0,45.27,0,8.72,.28,8.72)
    part('rod','silver',0,48,0,.16,6,.16)
    orb('neon',0,51,0,.32,.32,.32)
    for key in ['sedan','sport','sports_car','pickup','pickup_truck','taxi','patrol','thai_pickup']:
        current=key
        for side in [-1,1]:
            trim('steel',side*.974,.365,0,.077,.106,1.75)
            trim('silver',side*.977,.798,.28,.042,.062,.21)
            for z in [-1.28,1.28]:
                for j in range(5):
                    a=j*pi*.4
                    part('rim','gold',side*1.006,.368+.098*cos(a),z+.098*sin(a),.031,.024,.031,0,0,pi/2)
        if key in ['sport','taxi','patrol','sedan']:
            for i in range(5):
                trim('steel',0,.484+.046*i,2.303,1.13,.024,.055)
            trim('yellow',0,.485,-2.307,.435,.152,.06)
    for key in ['racer','runner','scooter','moped']:
        current=key
        for side in [-1,1]:
            line('steel',(side*.18,.32,-.82),(side*.25,.47,-.33),.122)
            orb('lamp',side*.234,.874,.406,.072,.071,.106)


def interiors():
    for i,color in enumerate(['jade','stucco','navy','china']):
        model('room{}'.format(i))
        part('slab','mortar' if i%2 else 'sandstone',0,-.12,0,12,.24,10)
        trim(color,0,2,-5,12,4,.225)
        for s in [-1,1]:
            trim(color,s*6,2,0,.194,4,10)
            trim('cream',s*3.54,1.72,4.98,4.89,3.43,.146)
            for x in [-3,0,3]:
                trim('bark',x,1.86,-4.79,.197,3.726,.211)
                trim('window',x+1.52,2.141,-4.83,2.592,1.623,.125)
                trim('tube',x,3.74,1.91*s,1.832,.098,.153)
            trim('bark',s*5.83,.163,0,.126,.311,9.84)
            for j in range(4):
                trim('cream',s*5.806,1.899,-3+j*2,.134,3.793,.154)
        for k in range(13):
            trim('bark' if i%2==0 else 'ochre',k*.908-5.46,.007,0,.023,.012,9.82)
        trim('ochre',0,.041,4.78,2.084,.076,.392)
        for s in [-1,1]:
            trim('bark',s*1.08,1.644,4.937,.151,3.286,.213)
    model('bed')
    part('pad','bark',0,.334,0,2.1,.558,3)
    part('pad','cream',0,.692,0,2.038,.32,2.921)
    part('pad','teal',0,.89,.476,2.053,.132,1.837)
    for s in [-1,1]:
        part('pad','pearl',s*.491,.94,-.938,.85,.215,.62)
    model('sofa')
    part('pad','red',0,.391,0,2.521,.729,.97)
    part('pad','china',0,.946,-.438,2.556,.804,.26)
    for s in [-1,1]:
        part('pad','ochre',s*.598,.778,0,1.106,.168,.763)
        part('pad','china',s*1.213,.755,0,.228,.567,1.033)
    model('till')
    trim('teal',0,.542,0,3,1.064,.82)
    trim('bark',0,1.111,0,3.22,.16,1)
    trim('steel',.7,1.41,0,.473,.486,.231)
    trim('glass',.7,1.465,.131,.417,.274,.04)
    model('rack')
    for j in range(4):
        trim('cream',0,.101+j*.53,0,2.852,.092,.668)
        for k in range(7):
            part('rim',['teal','yellow','red','blue'][(k+j)%4],(k-3)*.361,.342+j*.53,0,.225,.372,.228)
    for s in [-1,1]:
        trim('steel',s*1.392,1.063,0,.127,2.124,.704)
    model('punchbag')
    part('rim','black',0,.122,0,1.078,.244,1.078)
    part('rod','steel',0,.51,0,.219,.931,.219)
    part('rim','red',0,1.354,0,.717,1.492,.717)
    for h in [.83,1.83]:
        part('rim','navy',0,h,0,.729,.121,.729)
    model('atm')
    part('pad','teal',0,1.02,0,1.262,2.05,.911)
    trim('cream',0,1.45,.474,1.09,.95,.093)
    trim('window',0,1.544,.55,.819,.512,.096)
    trim('lamp',0,.89,.481,.613,.069,.075)
    model('pump')
    part('pad','silver',0,.68,0,.984,1.368,.56)
    part('pad','red',0,1.477,0,1.096,.731,.608)
    trim('window',0,1.492,.314,.84,.413,.047)
    for i in range(12):
        a=pi*2*i/12
        b=pi*2*(i+1)/12
        line('black',(.683+.153*cos(a),.914+.597*sin(a),0),(.683+.153*cos(b),.914+.597*sin(b),0),.055)
    model('hub')
    for s in [-1,1]:
        part('rod','navy',s*3.521,2.392,0,.33,4.784,.33)
        part('rim','gold',s*3.521,.422,0,.594,.844,.594)
        for j in range(3):
            trim('tube',s*3.521,2.38+j*.35,.181,.37,.079,.034)
    part('pad','navy',0,4.019,0,8.044,1.519,.423)
    trim('lamp',0,4.827,0,8.051,.113,.507)
    trim('red',0,3.217,0,7.883,.118,.459)
    model('ad')
    part('rod','steel',0,2,0,.26,4,.26)
    trim('navy',0,4.128,0,5.458,1.36,.226)
    trim('tube',0,4.836,0,5.491,.117,.261)
    model('barrier')
    for s in [-1,1]:
        part('pad','mortar',s*2.554,.492,0,4.778,.99,.607)
        for j in range(6):
            trim('red',s*(.52+j*.811),.624,.321,.351,.692,.056,0,0,.47)


def infrastructure():
    model('stair')
    for i in range(32):
        trim('mortar',0,(i+.5)*.246,5.81-i*.375,2.22,.263,.406)
    for s in [-1,1]:
        for level in [0,.93]:
            line('steel',(s*1.114,level,6),(s*1.114,7.868+level,-6),.102)
        for i in range(7):
            line('steel',(s*1.11,i*1.312,6-i*2),(s*1.11,i*1.312+.949,6-i*2),.072)
    model('carriage')
    trim('mortar',0,-.086,0,2.912,.169,15.636)
    trim('cream',0,3.21,0,2.912,.218,15.636)
    for s in [-1,1]:
        trim('pearl',0,1.537,s*7.801,2.901,3.093,.116)
        trim('window',0,1.865,s*7.719,1.709,1.293,.082)
        trim('tube',s*.789,3.053,0,.142,.081,14.35)
        for j in range(-3,4):
            z=j*2.146
            trim('silver',s*1.421,1.511,z,.105,3.082,.29)
            if j%2:
                trim('pearl',s*1.42,.568,z,.149,1.133,2.102)
                part('pad','blue',s*1.075,.521,z,.614,.218,1.98)
                part('pad','blue',s*1.307,.88,z,.189,.68,1.98)
            part('rod','silver',s*.834,1.547,z,.048,3.092,.048)
            part('rim','yellow',s*.944,2.333,z,.157,.191,.157)
    model('sea')
    part('swell','water',0,-.83,0,64.014,.442,64.014)
    model('viaduct')
    part('slab','asphalt',0,-.178,0,11.32,.35,64.1)
    for s in [-1,1]:
        trim('cream',s*5.437,.38,0,.401,.823,64)
        line('steel',(s*5.437,.982,-32),(s*5.437,.982,32),.12)
        for i in range(4):
            line('cream',(s*5.321,-4,(i-1.5)*16),(s*5.321,1,(i-1.5)*16),.336)
    for j in range(8):
        trim('yellow',0,.011,(j-3.5)*8,.153,.022,3.155)
    model('express')
    part('slab','asphalt',0,-.106,0,10,.193,54.03)
    for s in [-1,1]:
        for k in [1,4.663]:
            trim('cream' if k>1 else 'yellow',s*(.111 if k==1 else k),.01,0,.111,.027,54)
        for j in range(9):
            trim('pearl',s*2.476,.012,(j-4)*6,.128,.026,2.927)
    for name,w,f,color,accent,style in [('mart',11,1,'pearl','teal','store'),
              ('dojo',10,2,'navy','red','thai'),('loft',11,4,'jade','navy','tower'),
              ('arcade',11,3,'ochre','china','china'),('depot',11,1,'mortar','blue','garage')]:
        facade(name,w,f,color,accent,style)


def landmark_art():
    # Individual landmarks at the two official squares of each district.
    model('sala')
    part('pad','sandstone',0,.134,0,4.71,.266,4.42)
    for s in [-1,1]:
        for t in [-1,1]:
            part('rim','bark',s*1.77,1.81,t*1.56,.27,3.24,.27)
            part('rim','gold',s*1.77,.531,t*1.56,.353,.53,.353)
        trim('bark',s*1.76,.582,0,.591,.154,3)
        for i in range(9):
            trim('roof' if i%2 else 'tile',s*(.14+.28*i),4.571-1.55*sin(i*.154),0,.429,.165,4.762,0,0,-s*(.71-i*.046))
        line('gold',(s*2.32,3.14,-2.326),(s*2.73,3.631,-2.326),.123)
    part('rim','gold',0,4.754,0,.227,5.171,.227,pi/2)
    model('clock')
    for i in range(4):
        part('pad','sandstone',0,.218+i*.372,0,3.711-i*.512,.425,3.711-i*.512)
    part('rim','bark',0,4.313,0,1.81,6.067,1.81)
    for j in range(4):
        a=pi*j*.5
        part('rim','cream',sin(a)*.911,6.25,cos(a)*.911,1.541,.208,1.541,pi/2,a)
        line('navy',(sin(a)*1.03,6.25,cos(a)*1.03),(sin(a)*1.03,6.86,cos(a)*1.03),.071)
        line('navy',(sin(a)*1.03,6.25,cos(a)*1.03),(sin(a)*1.03+.41*cos(a),6.12,cos(a)*1.03-.41*sin(a)),.076)
    for i in range(6):
        part('rim','roof',0,7.421+i*.233,0,2.953-i*.459,.312,2.953-i*.459)
    model('gate')
    for s in [-1,1]:
        part('rim','china',s*2.851,2.7,0,.609,5.42,.609)
        for h in [.39,3.871,5.371]:
            part('rim','gold',s*2.851,h,0,.848,.327,.848)
        for i in range(6):
            trim('jade',s*(i+.5)*.741,5.613+.038*i*i,0,.853,.34,2.61,0,0,s*i*.088)
        for k in range(3):
            orb('neon',s*2.165,4.871-.578*k,0,.64,.555,.64)
    trim('china',0,5.22,0,7.501,.718,1)
    trim('gold',0,4.672,.51,3.275,.246,.227)
    model('observatory')
    part('rim','pearl',0,.911,0,4.83,1.81,4.83)
    part('rim','gold',0,1.837,0,4.969,.22,4.969)
    orb('glass',0,1.92,0,4.658,4.053,4.658)
    for i in range(20):
        a=i*pi/20
        line('silver',(2.351*cos(a),1.935+2.04*sin(a),0),
             (2.351*cos(a+pi/20),1.935+2.04*sin(a+pi/20),0),.094)
    model('windmill')
    for i in range(11):
        part('rim','cream' if i%2 else 'bark',0,.29+i*.56,0,2.877-i*.114,.58,2.877-i*.114)
    for j in range(4):
        a=j*pi/2+.48
        line('bark',(0,4.52,1.583),(3*cos(a),4.52+3*sin(a),1.583),.202)
        trim('pearl',1.992*cos(a),4.52+1.992*sin(a),1.715,.65,2.04,.072,0,0,a-pi/2)
    model('beacon')
    for j in range(8):
        part('rim','pearl' if j%2 else 'red',0,.556+j*1.091,0,3.332-.143*j,1.103,3.332-.143*j)
        part('rim','window',0,.563+j*1.091,1.654-.071*j,.512,.134,.512,pi/2)
    part('rim','black',0,8.848,0,3.56,.317,3.56)
    part('rim','lamp',0,9.88,0,1.557,1.871,1.557)
    part('rim','roof',0,10.914,0,2.991,.463,2.991)
    model('stage')
    trim('steel',0,.461,0,6.221,.921,4.574)
    for s in [-1,1]:
        for i in range(2):
            trim('navy',s*2.371,1.64+1.43*i,-.44,1.122,1.411,1.263)
            part('rim','black',s*2.371,1.64+1.43*i,.23,.968,.125,.968,pi/2)
            part('rim','silver',s*2.371,1.64+1.43*i,.31,.445,.067,.445,pi/2)
        line('steel',(s*2.961,.86,-1),(s*2.961,5.59,-1),.151)
    trim('steel',0,5.64,-1,6.165,.294,.281)
    for i in range(9):
        orb('tube' if i%2 else 'neon',.662*(i-4),5.34,-.88,.311,.311,.381)
    part('rim','red',0,1.72,-.319,1.513,1.049,1.513,pi/2)
    part('rim','pearl',0,1.72,.212,1.492,.062,1.492,pi/2)
    model('tanks')
    for i in range(3):
        x=1.801*(i-1)
        part('rim','steel',x,3.04,0,1.583,6.081,1.583)
        orb('silver',x,6,0,1.603,1.491,1.603)
        for y in [1.413,4.752,5.826]:
            part('rim','yellow',x,y,0,1.616,.213,1.616)
        line('silver',(x,1,.891),(x,4,.891),.211)
    model('dining')
    part('rim','bark',0,.886,0,1.561,.113,1.561)
    part('rim','steel',0,.43,0,.141,.869,.141)
    part('rim','steel',0,.08,0,.636,.14,.636)
    for i in range(4):
        a=pi*i*.5
        part('rim','red',1.137*cos(a),.527,1.137*sin(a),.54,.123,.54)
        part('rod','steel',1.137*cos(a),.26,1.137*sin(a),.172,.512,.172)
        part('rim','pearl',.45*cos(a),.98,.45*sin(a),.365,.061,.365)
        orb('ochre',.45*cos(a),1.027,.45*sin(a),.219,.125,.216)
    model('boutique')
    for s in [-1,1]:
        part('rod','steel',s*1.27,1,0,.107,2,.107)
        part('rim','silver',s*1.27,.051,0,.421,.092,.421)
    line('silver',(-1.33,2,0),(1.33,2,0),.083)
    for i in range(7):
        x=.35*(i-3)
        line('gold',(x,2,0),(x,1.76,0),.039)
        part('jacket',['teal','navy','red','jade','pink','purple','yellow'][i],x,1.361,0,.181,.852,.595,0,-.23)
    model('cooler')
    part('pad','pearl',0,1.193,0,2.739,2.37,.784)
    for i in range(3):
        x=.854*(i-1)
        trim('window',x,1.207,.398,.796,2.065,.054)
        for j in range(5):
            trim('tube',x,.326+.389*j,.447,.787,.028,.086)
            for k in range(3):
                part('rim',['teal','red','yellow'][(k+j+i)%3],x+.227*(k-1),.477+.389*j,.466,.166,.252,.161)
        trim('steel',x+.373,1.305,.594,.04,.381,.075)
    model('headset')
    for s in [-1,1]:
        part('rim','navy',s*.406,-.032,0,.247,.129,.247,0,0,pi/2)
        part('rim','teal',s*.472,-.032,0,.16,.052,.16,0,0,pi/2)
    for j in range(12):
        a=j*pi/12
        line('navy',(.433*cos(a),.48*sin(a),0),(.433*cos(a+pi/12),.48*sin(a+pi/12),0),.056)


LANDMARKS=['sala','clock','gate','observatory','windmill','beacon','stage','tanks']


def district(x,z):
    for city,(cx,cz,rx,rz,phase) in enumerate(ISLANDS):
        dx=(x-cx)/rx
        dz=(z-cz)/rz
        a=math.atan2(dz,dx)
        coast=1.0 + .075*math.sin(3*a+phase) + .042*math.sin(7*a-phase*.7) + .022*math.cos(11*a+phase)
        if city in (0,5):
            coast -= .06*math.exp(-((a-1.1)**2)/.18)
        if city in (2,7):
            coast += .045*math.sin(2*a+phase)
        if math.sqrt(dx*dx+dz*dz) <= coast:
            return city
    # Outer districts with causeways to the existing eight centres.
    for n,cx,cz,rx,rz in [(4,-7,38,12,9),(3,85,38,12,11),(7,39,-9,8,9),(5,22,84,9,12),(6,56,84,12,12)]:
        if ((x-cx)/rx)**2+((z-cz)/rz)**2<=1: return n
    return -1


def tile_group(name):
    groups[name]=bpy.data.groups.new(name)
    data['tiles'][name]=[]
    def add(key,x,z,r=0,s=1,sign='',solid=0):
        data['tiles'][name].append([key,x,z,r,s,sign,solid])
        instance(key,name,x,0,z,r,s)
    return add


def coast(name,bridge):
    add=tile_group(name)
    for ix in [-128,-64,0,64]:
        for iz in [-128,-64,0,64]:
            add('sea',ix,iz)
        if bridge&1:
            add('viaduct',ix,-32,pi/2)
        if bridge&2:
            add('viaduct',-32,ix)


def tile(name,town,center=False,rural=False,variation=0,river=False):
    add=tile_group(name)
    canal=(center and town in (0,5)) or river
    market=[('mart','7-ELEVEN'),('dojo','ยิม • IRON'),('arcade','คลังอุปกรณ์'),
            ('garage','อู่ช่างกล'),('inn','ครัวบ้านเรา'),('loft','ห้องพัก'),
            ('depot','โชว์รูม'),('hall','ร้านทอง'),('mini','แฟชั่น'),('dojo','สกิล'),
            ('loft','บ้าน'),('hall','ธนาคาร'),('garage','รับซื้อรถ'),('arcade','ห้าง')]
    more=['ร้านอุปกรณ์ตกปลา','ร้านขายยา','ร้านเฟอร์นิเจอร์','ร้านอาหารหรู','ร้านเกม','ตลาดสด','ร้านตัดผม','ร้านเสื้อผ้า','ร้านอุปกรณ์','คาเฟ่','ห้องเช่า','ร้านซ่อมรถ']
    for iz in range(-2,2):
        for ix in range(-2,2):
            x,z=ix*64,iz*64
            for side in (-1,1):
                add('footpath',x+24.5*side,z,0 if side<0 else pi)
                if not (canal and ix==0): add('footpath',x,z+24.5*side,pi/2 if side>0 else -pi/2)
            if not center and not river:
                if rural and ix!=0:
                    add('rural_wood_house' if iz%2 else 'suburban_villa',x+11,z+9,pi/2,.77,'บ้าน')
                    add('arcade120_'+str(town),x-15,z-9,-pi/2,.86,more[(ix+iz+variation)%12])
                elif (ix+iz+variation)%4==0 and (ix*3+iz+variation+town)%4!=1 and (ix,iz)!=(1,-2):
                    add('parklet',x,z,0,1)
                    add('cat' if ix%2 else 'dog',x+2,z+2)
                elif not rural and (ix*3+iz+variation+town)%4!=1 and (ix,iz)!=(1,-2):
                    add('arcade120_'+str(town),x,z+16,0,1,more[(ix*4+iz+variation+town)%12])
            open_square=center and iz==0 and ix==0
            water=canal and ix==0
            add('junction',x-32,z-32)
            add('road' if ix else 'express',x-32,z)
            add('road' if iz else 'express',x,z-32,pi/2)
            add('riverwalk' if water else 'field' if rural else 'square',x,z)
            if water:
                add('canal',x,z)
                for j in [-5,-4,-2,-1,0,1,3,4,5]:
                    add('quay',x-14.43,z+4*j,0,1,'',.24)
                if town==5:
                    add('boat',x+6,z-10,0,.89)
            if not rural or open_square:
                add('firebox',x-25.85,z+5,0,1,'',.17)
                if (ix+iz)%3==0: add('signal',x+25.8,z-25.8,pi)
                add('utility',x-26.41,z-21,0,1,'',.22)
                add('lamp',x-25.87,z-8,0,1,'ซอย  {}'.format(11+iz+ix*4),.18)
            if center and ix==-1 and iz==0:
                add('college',x+17,z,pi/2,1,LABELS[town%4])
                add('portico',x+25.36,z,pi/2,1,'วิทยาลัยเทคนิค ริเวอร์ไซด์' if town==0 else LABELS[town%4])
                add('crossing',x+32,z,pi/2)
                add('skygarden',x-15,z-10,pi/2,.83+town*.043)
                add('tree',x+21.7,z+12.16,0,.83,'',.71)
                add('tree',x+21.7,z-12.16,0,.94,'',.71)
                add('dojo',x+18,z-19,pi/2,1,'ยิม • IRON')
                add('mart',x+18,z+19,pi/2,1,'7-ELEVEN')
            elif not water and not open_square and (not rural or ix==0):
                start=(variation*3+town*3+ix*5+iz*2)%len(market)
                if center:
                    start={(-1,-1):2,(-1,1):6,(0,1):10,(0,-1):8,(-2,0):10}.get((ix,iz),start)
                if ix==1 and iz==-2 and not center:
                    add(LANDMARKS[town],x+6,z-5,pi/2,1.512,'',4.013)
                    add('tree',x-9,z+5,0,1.1,'',.82)
                    continue
                for j in range(4):
                    k,sign=market[(start+j)%len(market)]
                    if center and ix==1 and iz==-1:
                        sign=['ร้านตัดผม','ร้านเกม','ร้านเพชร','สวนชุมชน'][j]
                    if center and ix==-2 and iz==-2 and j<2:
                        sign=['เรือนจำ','ค่ายทหาร'][j]
                        k=['remand','army_post'][j]
                    if not center and j==2:
                        sign='กาแฟสด' if variation==1 else sign
                        k=['riverside_market','western_campus','chinatown_shophouse','industrial_warehouse','rural_wood_house','riverside_stilt_house','suburban_villa','fishing_harbor_hall'][town]
                    width=data['anchors'][k][0]
                    add(k,x+18,z+(j-1.5)*12.46,pi/2,min(1 if center else rand.uniform(.89,1.06),12.2/width),sign)
                if not rural:
                    add(['hall','garage','inn','loft','arcade','tower','dojo','depot'][town],x-16,z-9,-pi/2,1,'ครัวบ้านเรา')
                    add('loft' if town%2 else 'mini',x-16,z+11,-pi/2,1,'แฟชั่น')
            elif water:
                for j in range(-1,2):
                    add(['hall','mini','inn'][j+1],x+20,z+j*15,-pi/2,.9,['ร้านทอง','แฟชั่น','ครัวบ้านเรา'][j+1])
            for j in range(3 if not rural else 6):
                tx=(-16 if water or open_square else -24) if not rural else rand.uniform(-18,15)
                add('tree',x+tx,z-21+j*(16 if not rural else 8),rand.random()*pi,.81+.33*rand.random(),'',.72)
            if not rural and not center and not water and (ix*3+iz+variation+town)%4==1:
                add('skyline',x,z+4,0,.71+rand.random()*.57,'',7)
            if open_square:
                add('gacha_machine',-17,12,-pi/2,.78,'กาชาปอง',.5)
                add('slot_machine',-17,14,-pi/2,.78,'อาร์เคด',.5)
                add('cat',-18,5)
                add('dog',-20,10)
                add('teak_seat',-15.8,7.3,-pi/2,1,'ม้านั่งริมน้ำ')
                add(LANDMARKS[town],-20,-21,0,1,'',2.61)
                add('mascot',-17,-10,0,.76,'',.38)
                add('staff_kiosk',-23,16,pi/2,.54,'WELCOME')
                add('spawn_garage',-21,24,pi/2,.5,'GARAGE')
                add('post',-24,6,pi/2,.9,'',.29)
                add('phone',-24,9,pi/2,.91,'',.5)
                add('signal',-25.6,-24,0,.94,'',.18)
                add('hub',-20,-11,0,1,'BATTLE FIGHT  •  SCHOOL OF ROCK')
                add('ad',-25,14,pi/2,1,'ยินดีต้อนรับ • '+TOWNS[town],.26)
                add('cart',-24.63,-4,pi/2,1,'',.91)
                add('atm',-16.82,1,-pi/2,1,'ATM',.49)
                add('pump',-25,17,pi/2,1,'ปั๊มน้ำมัน',.48)
                add('pump',-25,21,pi/2,1,'ดีเซล',.48)
                add('barrier',-18,17,pi/2,1,'',.41)
            elif center and ix==-1 and iz==1:
                add('bus_stop',x+23,z-4,pi/2,.7,'ป้ายรถโดยสาร')
            elif not rural and iz%2==0:
                add('cart',x-23,z-14,pi/2,.95,'',.94)
            if ix==1 and iz==1:
                add('skywalk',x-32,z)
            if center and ix==1 and iz==0:
                add('police_hq',x+2,z-12,-pi/2,.75,'สถานีตำรวจ')
                add('clinic',x+2,z+6,-pi/2,.68,'โรงพยาบาล')
                add('ad',x+5,z+18,-pi/2,1,'RIVERSIDE BANK • ธนาคารริมน้ำ')
            if rural and ix==1 and town==5:
                add('cliff',x,z,0,1.64,'',8)


def train_routes():
    # Routes share track pieces. Every node uses world coordinates at rail centre.
    segments=set()
    data['legs']=[]
    data['stairsOffset']=7.2
    data['lines']=[]
    for n,(x,z) in enumerate(data['sites']):
        a,b=x-12,z-4
        # Cross-town and south-west branch, all bends above junctions.
        bend=96+64*(n%3)
        stops=[[a,b],[a,b-512],[a+512,b-512],[a+512,b],[a-256,b+256],[a-512,b+128]]
        data['rail'].append(stops)
        data['spawns'].append([[x,z],[x+512,z],[x,z-512]])
        data['lines'].append([[0,1,2,3],[0,4,5]])
        legs=[]
        paths=[[stops[0],stops[1]],
               [stops[1],[a,b-512-bend],[a+512,b-512-bend],stops[2]],
               [stops[2],stops[3]],
               [stops[0],[a,b+bend],[a-256,b+bend],stops[4]],
               [stops[4],[a-256,b+352],[a-512,b+352],stops[5]]]
        for linepath in paths:
            legs.append(linepath)
            for left,right in zip(linepath,linepath[1:]):
                count=int((abs(right[0]-left[0])+abs(right[1]-left[1]))/32)
                for j in range(count):
                    segments.add((int(left[0]+(right[0]-left[0])*(j+.5)/count),
                                  int(left[1]+(right[1]-left[1])*(j+.5)/count),left[1]==right[1]))
        data['legs'].append(legs)
    data['express']=[]
    for n in range(7):
        a,b=data['rail'][n][0]
        c,d=data['rail'][n+1][0]
        if b==d:
            path=[[a,b],[a,b-32],[c,b-32],[c,d]]
        elif a==c:
            path=[[a,b],[c,d]]
        else:
            path=[[a,b],[a,d-32],[c,d-32],[c,d]]
        data['express'].append(path)
        for start,end in zip(path,path[1:]):
            length=int((abs(end[0]-start[0])+abs(end[1]-start[1]))/32)
            for j in range(length):
                segments.add((int(start[0]+(end[0]-start[0])*(j+.5)/length),
                              int(start[1]+(end[1]-start[1])*(j+.5)/length),start[1]==end[1]))
    data['tracks']=[list(v) for v in sorted(segments)]


def theme_park_tile(name):
    groups[name] = bpy.data.groups.new(name)
    placements = []
    data['tiles'][name] = placements
    def place(key,x,z,r=0,scale=1,sign='',solid=0):
        placements.append([key,x,z,r,scale,sign,solid])
        instance(key,name,x,0,z,r,scale)
    place('field',-32,-32,0,4.745,'',0)
    place('road',-32,0,0,1,'',0)
    place('road',32,0,pi/2,1,'',0)
    place('park_gate',0,-82,0,1,'WONDER ISLAND • สวนสนุก',.2)
    place('ferris_wheel',-62,-5,0,1,'ชิงช้าสวรรค์',.1)
    place('roller_coaster',55,-12,0,1,'รถไฟเหาะ',.1)
    place('kart',-23,42,0,1,'โกคาร์ท',.1)
    place('carousel',0,70,0,1,'ม้าหมุน',.1)
    place('park_board',0,-42,0,1,'แผนที่สวนสนุก',.1)
    for x in (-105,-70,-35,35,70,105):
        place('park_lamp',x,50,0,1,'',0)
    return name

def city80_assets():
    model('toll')
    for side in [-1,1]:
        x=side*4.68
        part('pad','sandstone',x,.226,0,1.33,.451,6.657)
        part('pad','signblue',x,1.351,0,1.15,2.531,2.841)
        for z in [-.68,.68]:
            trim('glasslit',x-side*.575,1.851,z,.06,.818,1.165)
        part('rod','silver',x,2.204,0,.274,4.363,.274)
        trim('lamp',side*2.81,4.187,0,1.889,.13,.431)
    trim('navy',0,4.691,0,11.97,.873,5.349)
    for s in [-1,1]:
        trim('sevenorange',0,4.332,s*2.68,11.98,.144,.121)
    model('watch')
    part('rim','steel',0,-.193,.024,.15,.077,.153)
    part('rim','gold',0,-.186,.106,.089,.033,.092,pi/2)
    orb('navy',0,-.186,.127,.073,.072,.023)
    model('phone')
    part('pad','sevenred',0,.104,0,1.243,.204,1.122)
    for s in [-1,1]:
        trim('sevenred',s*.573,1.231,0,.118,2.444,1.096)
        trim('glass',s*.638,1.45,0,.03,1.36,.754)
    trim('steel',0,1.12,-.541,1.217,2.23,.124)
    part('pad','navy',0,1.481,-.372,.628,.834,.27)
    trim('tube',0,1.614,-.212,.322,.211,.032)
    part('pad','red',0,2.449,0,1.331,.31,1.27)
    model('post')
    part('rim','red',0,.73,0,.704,1.472,.705)
    part('rim','navy',0,.114,0,.797,.221,.794)
    part('rim','red',0,1.526,0,.817,.127,.817)
    trim('black',0,1.267,.353,.371,.073,.071)
    model('signal')
    part('rod','steel',0,1.898,0,.116,3.8,.116)
    part('pad','black',0,3.616,0,.497,1.334,.437)
    for i,col in enumerate(['teal','lamp','neon']):
        part('rim',col,0,3.205+i*.395,.227,.33,.065,.33,pi/2)
    model('skywalk')
    for s in [-1,1]:
        part('rod','concrete',s*6.912,2.4,0,.534,4.8,.547)
        for j in range(24):
            trim('mortar',s*6.912,.197*(j+1),s*(8.931-j*.346),2.517,.225,.368)
        for v in [-1,1]:
            line('steel',(s*6.912+v*1.226,.948,s*9.026),(s*6.912+v*1.226,5.608,s*.812),.088)
        for i in range(13):
            trim('steel',1.31*(i-6),5.199,s*1.013,.083,1.126,.082)
        trim('steel',0,5.652,s*1.013,15.867,.102,.102)
    trim('concrete',0,4.652,0,16.161,.273,2.206)
    model('sport_park')
    part('pad','grass',0,.037,0,49,.128,49)
    for i in range(11):
        trim('green' if i%2 else 'moss',(i-5)*3.841,.134,0,3.84,.033,25.612)
    trim('pearl',0,.164,0,.142,.041,25.6)
    for s in [-1,1]:
        trim('chalk',0,.15,12.8*s,42,.053,.152)
        trim('chalk',21*s,.15,0,.166,.043,25.6)
        for d in [-1,1]:
            part('rod','pearl',21*s,1.39,d*3,.151,2.62,.151)
        trim('pearl',21*s,2.684,0,.156,.136,6.157)
    model('aircraft')
    part('head','pearl',0,2.23,0,3.1,3.15,24.21)
    for s in [-1,1]:
        part('bodywork','pearl',s*5.81,1.921,-.901,11.234,.411,3.346,0,s*.309,0)
        part('rim','blue',s*4.521,1.021,-.116,1.441,3.762,1.435,pi/2)
        part('rim','black',s*4.521,1.02,1.77,1.032,.131,1.032,pi/2)
        for j in range(11):
            orb('window',s*(1.512-abs(j-5)*.043),2.452,(j-5)*1.271,.249,.41,.317)
    part('tuft','teal',0,4.42,-9.169,.451,6.041,3.453,-.41)
    model('jetski')
    part('bodywork','teal',0,.063,0,.993,.416,2.931)
    part('cabin','yellow',0,.313,.316,.844,.415,1.944)
    part('pad','rubber',0,.46,-.431,.512,.231,1.27)
    line('silver',(0,.416,.42),(0,.835,.298),.093)
    trim('black',0,.852,.31,.852,.079,.104)
    model('mascot')
    part('jacket','navy',0,1.053,0,.961,1.025,.61)
    orb('ochre',0,1.983,0,1.512,1.231,1.24)
    for s in [-1,1]:
        part('tuft','ochre',s*.508,2.505,.03,.447,.64,.522,0,0,-.453*s)
        orb('chalk',s*.281,2.03,.547,.41,.486,.145)
        orb('black',s*.291,2.021,.606,.291,.294,.101)
        orb('cream',s*.17,1.808,.621,.38,.319,.121)
        orb('navy',s*.593,1.252,.038,.38,.881,.41,0,0,s*.63)
        orb('ochre',s*.831,1.586,.051,.42,.42,.42)
        part('rim','denim',s*.236,.42,0,.401,.634,.427)
        part('pad','pearl',s*.236,.191,.081,.471,.333,.621)
    orb('brow',0,1.884,.695,.153,.111,.066)


def civic_tile(name,key,sign):
    add=tile_group(name)
    for ix in range(-2,2):
        for iz in range(-2,2):
            x,z=ix*64,iz*64
            add('junction',x-32,z-32)
            add('express',x-32,z)
            add('road',x,z-32,pi/2)
            add('field',x,z)
            if ix==iz==0:
                add(key,x,z,0,1,sign)
            elif key=='aircraft' and ix==0:
                add('aircraft',x,z,0,.74)
            else:
                for j in [-1,1]:
                    add('tree',x+15*j,z+11*j,j,1.4,'',.74)


def corridors():
    segments={}
    def run(a,b,axis):
        x,z=a
        dx,dz=b
        while True:
            segments[(x,z)]=segments.get((x,z),0)|axis
            if (x,z)==b:
                break
            x+=int(dx>x)-int(dx<x)
            z+=int(dz>z)-int(dz<z)
    for z,lo,hi in [(16,21,57),(38,-7,85),(63,22,56)]:
        run((lo,z),(hi,z),1)
    for x,lo,hi in [(39,-9,63),(31,16,38),(21,16,38),(57,16,38),(22,38,84),(56,38,84)]:
        run((x,lo),(x,hi),2)
    # Build inter-island toll entries from island/sea boundaries. One gate per crossing.
    for (gx,gz),axis in sorted(segments.items()):
        if district(gx,gz)>=0:
            continue
        for d in [1,2]:
            if not axis&d:
                continue
            a,b=int(d==1),int(d==2)
            ends=[]
            for step in [-1,1]:
                for j in range(1,81):
                    k=(gx+a*j*step,gz+b*j*step)
                    if k not in segments:
                        break
                    city=district(*k)
                    if city>=0:
                        ends.append((city,j))
                        break
            if len(ends)==2 and ends[0][0]!=ends[1][0] and ends[1][1]==1 and ends[0][1]>=1:
                data['gates'].append([(gx-40)*256+128,(gz-40)*256+128,d,max(ends[0][0],ends[1][0])])
    return segments


def nightline():
    global current
    # Open cabins. Window openings, pillars and roof rails replace opaque inserts.
    for key in ('taxi','sport','patrol','sedan','pickup'):
        current=key
        for ob in list(groups[key].objects):
            if ob.data==mesh_bank['cabin']:
                groups[key].objects.unlink(ob)
        prefabs[key][:]=[p for p in prefabs[key] if p[0]!='cabin']
        high=key=='pickup'
        top=1.9 if high else 1.59
        dz=.42 if high else -.12
        color={'sport':'red','patrol':'navy','taxi':'yellow','sedan':'steelblue','pickup':'silver'}[key]
        if key in ('sedan','pickup'):
            trim(color,0,top,dz,1.51,.11,1.79)
        for s in [-1,1]:
            for front in [-1,1]:
                line(color,(s*.88,.94,dz+front*(1.13 if high else 1.45)),(s*.68,top,dz+front*.83),.088)
                trim('silver',s*.94,.88,dz+front*.43,.045,.043,.22)
            line('black',(s*.87,.89,dz-.19),(s*.69,top,dz-.19),.097)
            trim('steel',s*.88,.94,dz,.074,.066,2.36)
            trim('rubber',s*.71,top-.03,dz,.061,.066,1.75)
            trim('neon',s*.62,.77,-2.21,.43,.055,.08)
        trim('black',0,1.01,dz+.76,1.53,.14,.29)
    # Every stream tile can use the same inexpensive linked street furniture.
    facade('clinic',19,4,'tilewhite','teal','tower')
    trim('gymred',0,12.4,5.7,3,.91,.18)
    trim('gymred',0,12.4,5.69,.91,3,.18)
    facade('remand',12,2,'mortar','navy','garage')
    for j in range(-9,10):
        trim('steel',j*.54,5.38,5.08,.071,2.29,.09)
    model('cell_gate')
    for j in range(-14,15):
        trim('steel',j*.32,2,0,.075,4,.08)
    for y in (.16,1.42,3.88):
        trim('silver',0,y,0,9.36,.11,.13)
    model('kart')
    part('pad','red',0,.26,0,1.13,.16,1.86)
    part('pad','rubber',0,.47,-.27,.61,.51,.36,-.31)
    part('bodywork','yellow',0,.38,.63,1.02,.27,.72)
    line('steel',(0,.3,.49),(0,.74,.23),.051)
    part('rim','black',0,.75,.22,.31,.07,.31,1.17)
    for a in [-1,1]:
        for b in [-1,1]:
            part('rim','rubber',a*.56,.19,b*.61,.38,.23,.38,0,0,pi/2)
            part('rim','silver',a*.56,.19,b*.61,.18,.25,.18,0,0,pi/2)
    model('underpass')
    for s in (-1,1):
        trim('mortar',s*5.13,2.75,0,.38,5.5,49)
        trim('yellow',s*4.90,.75,0,.05,.17,49)
        for j in range(-3,4):
            trim('tube',s*3.4,5.18,j*7,.21,.11,4)
            trim('steel',s*4.86,2.76,j*7,.18,5.5,.56)
    trim('mortar',0,5.56,0,10.73,.56,49)
    for rise in (0,1,-1):
        model('deck'+str(rise))
        def deck(mat,x,y,z,w,h,d):
            part('slab',mat,x,y+rise*z/8,z,w,h,d*math.sqrt(1+(rise/8)**2),-math.atan(rise/8))
        deck('asphalt',0,-.21,0,10,.42,64.04)
        for s in [-1,1]:
            deck('cream',s*4.92,.28,0,.18,.56,64)
            deck('yellow',s*.08,.03,0,.064,.022,64)
            for j in range(8):
                deck('pearl',s*2.49,.025,j*8-28,.12,.022,3.6)
        if not rise:
            for s in (-1,1):
                trim('mortar',s*4.82,-4,13,.37,8,.89)
                trim('tube',s*4.78,-.42,0,.09,.11,62)
    model('ring_corner')
    trim('asphalt',0,-.21,0,10,.42,10)
    model('garden_spire')
    for j in range(6):
        w=10-.83*j
        for s in [-1,1]:
            trim('glass',s*w/2,j*7+3.5,0,.12,7,w)
            trim('glass',0,j*7+3.5,s*w/2,w,7,.12)
            trim('gold',s*w/2,j*7+3.5,s*w/2,.23,7,.23)
        trim('cream',0,j*7+6.9,0,w+1,.27,w+1)
        trim('tube' if j%2 else 'neon',0,j*7+6.63,0,w+.27,.09,w+.27)
        for i in range(3):
            orb('moss',-w*.36+i*w*.36,j*7+7.11,w*.49,1.3,.74,.77)
    part('rod','silver',0,45,0,.17,6,.17)
    orb('neon',0,48,0,.29,.29,.29)
    current='train'
    for s in [-1,1]:
        for z in (-5.8,-.95,3.9):
            trim('yellow',s*1.469,.35,z,.053,.078,1.51)
        for z in (-6.4,-5.2,5.2,6.4):
            part('rim','steel',s*.91,.09,z,.57,.21,.57,0,0,pi/2)
        trim('blue',s*1.446,2.91,0,.046,.085,15.45)
        trim('tube',s*1.431,3.25,0,.061,.046,15.3)


def urban_assets():
    global current
    model('footpath')
    part('slab','concrete',0,-.036,0,4.9,.13,54)
    for j in range(18):
        trim('pearl' if j%2 else 'red',-2.32,.075,3*j-25.5,.23,.15,2.99)
        trim('steel',0,.032,3*j-27,4.51,.008,.025)
    for z in (-18,18):
        trim('black',-1.9,.038,z,.5,.026,.98)
        for n in range(9):
            trim('steel',-1.9,.058,z+n*.1-.4,.47,.032,.038)
    model('firebox')
    part('rod','red',0,.54,0,.32,1.06,.32)
    orb('red',0,1.058,0,.32,.18,.32)
    trim('steel',0,1.19,0,.27,.1,.105)
    trim('cream',0,.62,.156,.18,.22,.021)
    line('black',(.13,1.1,0),(.21,.26,0),.051)
    model('parklet')
    part('slab','grass',0,.05,0,9,.15,17)
    for z in (-6,6):
        trim('wood',0,.48,z,4,.13,.61)
        for x in (-1.7,1.7):
            trim('steel',x,.25,z,.1,.5,.43)
            orb('fern',x,.81,z*.65,2.15,1.6,1.97)
    for animal in ('cat','dog'):
        model(animal)
        cat=animal=='cat'
        coat='ochre' if cat else 'wood'
        orb(coat,0,.35,0,.31,.34,.69)
        orb(coat,0,.56,.32,.34,.35,.34)
        orb('cream',0,.515,.477,.21,.15,.14 if cat else .24)
        line(coat,(0,.37,-.26),(0,.69,-.52),.053)
        for side in (-1,1):
            orb('black',side*.069,.603,.469,.04,.05,.042)
            part('tuft',coat,side*.12,.72 if cat else .54,.318,.105,.215,.115)
            for leg in (-1,1):
                part('rod',coat,side*.102,.16,leg*.21,.081,.31,.094)
    for i in range(4):
        model('fish'+str(i))
        col=['gold','teal','red','silver'][i]
        orb(col,0,0,0,.16,.24,.53)
        orb(col,0,0,-.28,.06,.31,.135)
        for side in (-1,1):
            orb('black',.055*side,.04,.15,.042,.042,.042)
    for key,color,kind in [('rescue120','red',0),('waste120','jade',1),('cargo120','navy',2),('tow120','yellow',3),('medic120','pearl',4),('army120','moss',5)]:
        variant('pickup',key,{'steelblue':color,'blue':color,'yellow':color,'silver':color})
        if kind!=3:
            trim(color,0,1.55,-1.24,1.92,1.34,1.98)
            for k in (-1,1):
                trim('tube',k*.966,1.25,-1.24,.032,.105,1.96)
                for j in range(4):
                    trim('steel',k*.97,1.65,-1.95+j*.461,.042,1.06,.06)
                if kind==4:
                    trim('red',k*.996,1.74,-1.2,.05,.61,.21)
                    trim('red',k*.996,1.74,-1.2,.055,.21,.61)
            if kind==0:
                for k in (-1,1): trim('silver',k*.33,2.32,-.6,.075,.11,3.35)
                for j in range(9): trim('silver',0,2.32,-2+j*.35,.68,.061,.05)
        else:
            line('steel',(0,.71,-.42),(0,2.24,-2.23),.204)
            line('black',(0,2.24,-2.23),(0,.66,-2.23),.053)
        if kind in (0,3,4):
            trim('lamp',0,2,1,1.16,.15,.21)
    for i in range(8):
        col=['teal','wood','china','steelblue','jade','ochre','purple','navy'][i]
        w=8.6+.43*i
        storefront('arcade120_'+str(i),'tilewhite',col,w,5.55+i%3,8.4)
        for k in (-1,1):
            for j in range(5):
                trim(col,k*(1.55+j*.51),2.02,4.25,.06,3.81,.2)
            trim('gold',k*1.1,1.32,4.41,.07,.8,.06)
            trim('wood',k*2.51,.45,4.54,2,.77,.53)
            for j in range(4): orb('fern',k*(1.8+j*.48),.91,4.54,.59,.63,.48)
        for j in range(12):
            trim('pearl' if j%2 else col,(j-5.5)*w/12,3.85,4.69,w/12,.12,1.42,.21)
        trim('neon',0,3.65,5.34,w,.075,.06)
        for k in range(2):
            trim('steel',k*1.8-1,6.01+i%3,-1.1,1.5,.93,1.23)
    for i in range(3):
        model('pulse_prop'+str(i))
        col=['navy','china','teal'][i]
        d=.42+i*.18
        part('pad',col,0,0,d*.32,.135,.16,d)
        trim('rubber',0,-.132,0,.092,.216,.124,-.2)
        trim('steel',0,.102,d*.26,.112,.042,d*.7)
        for k in (-1,1):
            trim('neon',k*.069,0,d*.42,.014,.039,d*.52)
            for j in range(3+i):
                trim('silver',k*.072,.023,j*.04,.014,.093,.014,.23)
        orb('tube',0,0,d*.82,.091,.096,.06)
    model('uniform_skirt')
    for j in range(20):
        a=j*pi/10
        trim('navy',.192*sin(a),-.16,.147*cos(a),.077,.355,.033,-.19,a,0)
    model('timber_bundle')
    for j in range(3):
        part('rod','wood',0,.09 if j==2 else 0,0 if j==2 else j*.14-.07,.14,1.15,.14,0,0,pi/2)
    for j in (-.33,.33): trim('gold',j,.034,0,.046,.275,.31)
    for i in range(4):
        current='room'+str(i)
        trim('cream',0,4.1,0,12.24,.24,10.14)
        trim('navy',0,3.61,4.94,12,.81,.18)
        trim('tube',0,3.05,4.79,1.84,.09,.085)
    model('slip')
    for mat,x,y,w,h in [('asphalt',0,-.21,7,.42),('yellow',0,.01,.09,.02),('pearl',3.39,.23,.22,.49),('pearl',-3.39,.23,.22,.49)]:
        part('slab',mat,x,y,0,w,h,64.5,-math.atan(.125))
    model('merge')
    trim('asphalt',0,-.212,0,8,.423,37)
    for k in (-1,1):
        trim('yellow',3.54*k,.011,0,.12,.023,32)
    model('cap120')
    trim('asphalt',0,-.212,0,9,.423,9)
    current='deck0'
    for k in (-1,1):
        trim('mortar',k*5.83,-8,13,.64,16,.84)
        trim('mortar',0,-.82,13,12.1,.79,.94)


def ring_road():
    data['ring']=[]
    x,z=data['rail'][0][0]
    z-=32
    data['ringCenter']=[x,z]
    def put(key,u,y,v,r=0):
        data['ring'].append([key,x+u,y,z+v,r])
        instance(key,None,x+u,y,z+v,r)
    for side in (-1,1):
        for j in range(-5,5):
            u=(j+.5)*64
            put('deck0',u,16.06,side*320,pi/2)
            put('deck0',side*320,16.06,u)
        for s in (-1,1): put('ring_corner',side*320,16.06,320*s)
        # A dedicated pair of slip roads. Both start at a city street.
        for j in range(2):
            put('slip',side*(32+j*64),4.06+j*8,side*352,side*pi/2)
        put('cap120',side*128,16.06,side*352)
        put('merge',side*128,16.06,side*336)
    put('underpass',128,0,96)


def reserve(name,x,z):
    # Strip only ground lots in the two access lanes, retaining the street grid.
    rx,rz=data['ringCenter']
    def lane(a,b):
        return any(-10<(a+x-rx)*side<139 and abs(b+z-rz-side*352)<10 for side in (-1,1))
    if not lane(0,0) and not any(lane(a,b) for k,a,b,*_ in data['tiles'][name]): return name
    key='approach_{}_{}'.format(x,z)
    put=tile_group(key)
    for row in data['tiles'][name]:
        if row[0] in ('square','road','express','junction','field','footpath','canal','riverwalk') or not lane(row[1],row[2]):
            put(*row)
    return key


def world():
    print('Building 120x120 zones',flush=True)
    for i,(gx,gz) in enumerate(SITES):
        data['sites'].append([(gx-40)*256+140,(gz-40)*256+164])
        tile('main{}'.format(i),i,True)
        for v in range(3):
            tile('zone{}v{}'.format(i,v),i,False,i in (4,5),v,False)
        if i in range(8):
            tile('river{}v0'.format(i),i,False,False,0,True)
    for n,j in [('water',0),('bridgeX',1),('bridgeZ',2),('bridgeCross',3)]:
        coast(n,j)
    train_routes()
    for ob in list(scene.objects):
        scene.objects.unlink(ob)
    ring_road()
    segments=corridors()
    for j,g in enumerate(data['gates']):
        instance('toll',None,g[0],0,g[1],pi/2 if g[2]==1 else 0)
    special={}
    for idx in (0,3,6):
        x,z=SITES[idx]
        theme_park_tile('themepark{}'.format(idx))
        special[x+1,z+1]='themepark{}'.format(idx)
    for label,key,title in [('sports','sport_park','สนามกีฬา'),('airport','aircraft','สนามบินริเวอร์ไซด์')]:
        civic_tile(label,key,title)
    special[40,37]='sports'
    special[66,37]='airport'
    # 900 linked districts of sixteen cells each.
    data['world'].update(districtColumns=30,districtRows=30,cellsPerAxis=4)
    data['districts']=[]
    for j in range(900):
        key='D{:02d}_{:02d}'.format(j%30,j//30)
        groups[key]=bpy.data.groups.new(key)
        data['districts'].append(dict(name=key,cells=[]))
    data['infill']={}
    for gz in range(-20,100):
        if gz%10==0: print('Row',gz+20,flush=True)
        for gx in range(-20,100):
            site=district(gx,gz)
            x,z=(gx-40)*256+160,(gz-40)*256+160
            if site<0:
                site=min(range(8),key=lambda n:(gx-SITES[n][0])**2+(gz-SITES[n][1])**2)
                name=['water','bridgeX','bridgeZ','bridgeCross'][segments.get((gx,gz),0)]
            else:
                sx,sz=SITES[site]
                name='main{}'.format(site) if (gx-sx,gz-sz) in [(0,0),(2,0),(0,-2)] else 'zone{}v{}'.format(site,(gx*7+gz*11)%3)
                if (gx==sx and site in (0,5) or gx-sx in (-3,3)) and not name.startswith('main'):
                    name='river{}v0'.format(site)
                if gx==39 and 35<=gz<38:
                    name='main{}'.format(38-gz)
                name=special.get((gx,gz),name)
            name=reserve(name,x,z)
            block=data['districts'][((gz+20)//4)*30+(gx+20)//4]
            block['cells'].append(len(data['zones']))
            instance(name,block['name'],x,0,z)
            if name.startswith('zone'):
                rng=random.Random(279+(gz+20)*120+gx+20)
                options=[(a,b) for a in range(-2,2) for b in range(-2,2)
                         if (a,b)!=(1,-2) and not any(k=='skyline' and dx==64*a and dz==64*b+4 for k,dx,dz,*rest in data['tiles'][name])]
                items=[]
                for a,b in rng.sample(options,3):
                    key=rng.choice(['garden_spire','skyline']) if site not in (4,5) and not any(k in ('parklet','arcade120_'+str(site)) and dx==64*a and abs(dz-64*b)<24 for k,dx,dz,*_ in data['tiles'][name]) else 'tree'
                    dx,dz=a*64+rng.randint(-2,2),b*64+rng.randint(-14,14)
                    scale=round(rng.uniform(.58,1.18),3)
                    items.append([key,dx,dz,0,scale,'',.8 if key=='tree' else 7])
                    instance(key,block['name'],x+dx,0,z+dz,0,scale)
                data['infill'][str(len(data['zones']))]=items
            data['zones'].append([name,x,z,site])

    # Only the initial district is visible by default. The others are editable linked groups.
    for j in [14*30+14,14*30+15,15*30+14,15*30+15]:
        ob=bpy.data.objects.new('Central District',None)
        ob.dupli_type='GROUP'
        ob.dupli_group=groups[data['districts'][j]['name']]
        scene.objects.link(ob)
    groups['Metro']=bpy.data.groups.new('Metro')
    for a,b,horizontal in data['tracks']:
        instance('track','Metro',a,0,b,pi/2 if horizontal else 0)
    instance('Metro',None,0,0,0)
    for i,stops in enumerate(data['rail']):
        for a,b in stops:
            instance('platform',None,a-4,0,b)
            instance('stair',None,a-7.2,0,b+17.8)
    for i in range(4):
        x,z=data['sites'][0]
        data['courses'].append([x-19,z-4-i*256])

    x,z = data['sites'][0]
    for key,dx,dz,y in [('taxi',-9,-3,0),('scooter',-3,1,0),('train',-12,-9,7.82)]:
        instance(key,None,x+dx,y,z+dz)
    def pose(parent,offset):
        for name,(key,a,b,c) in data['joints'].items():
            if key==parent:
                p = Vector((a,b,c))+offset
                instance(name,None,p.x,p.y,p.z,0,.51 if name=='face' else 1)
                pose(name,p)
    pose('',Vector((x,0,z)))
    sun = bpy.data.lamps.new('Morning sun','SUN')
    sun.use_nodes=True
    sun.node_tree.nodes['Emission'].inputs[1].default_value=4.2
    obj('Sun',sun,Matrix.Rotation(.62,4,'Z') * Matrix.Rotation(-1.22,4,'X'))
    cam = bpy.data.cameras.new('Riverside')
    cam.lens=37
    cam.clip_end=500
    ob = bpy.data.objects.new('Riverside',cam)
    bpy.context.scene.objects.link(ob)
    ob.location=C*Vector((x+5,6,z+8))
    ob.rotation_euler=(C*Vector((-6,-5,-10))).to_track_quat('-Z','Y').to_euler()
    scene.camera=ob
    # A separate linked library scene preserves named accessories for editing.
    library = bpy.data.scenes.new('Wardrobe')
    library.render.engine = 'CYCLES'
    for key in ['cap','satchel']:
        for ob in groups[key].objects:
            library.objects.link(ob)
    print('Write scene',flush=True)
    bpy.data.libraries.write(os.path.join(OUT,'SchoolOfRock279.blend'),
                             set([scene,library,bpy.context.screen,bpy.context.window_manager]+list(groups.values())),fake_user=True,compress=True)



def export_citykit():
    """Self-contained glTF 2.0 binary, PBR materials, UVs and mineral grain texture."""
    import struct
    import zlib
    pack=struct.pack
    target=os.path.join(ROOT,'public','models')
    os.makedirs(target,exist_ok=True)
    blob=bytearray()
    doc=dict(asset=dict(version='2.0',generator='School Of Rock 2.79'),scene=0,scenes=[dict(nodes=[])],
             nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[])
    def store_bytes(block):
        blob.extend(bytes((-len(blob))%4))
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=len(block)))
        blob.extend(block)
        return len(doc['bufferViews'])-1
    def access(values,width,coord=False):
        kind='I' if width==1 else 'f'
        slot=store_bytes(pack('<{}{}'.format(len(values),kind),*values))
        a=dict(bufferView=slot,componentType=5125 if width==1 else 5126,count=len(values)//width,
               type=['','SCALAR','VEC2','VEC3'][width])
        if coord:
            a.update(min=[min(values[i::3]) for i in range(3)],max=[max(values[i::3]) for i in range(3)])
        doc['accessors'].append(a)
        return len(doc['accessors'])-1
    def chunk(label,block):
        return pack('>I',len(block))+label+block+pack('>I',zlib.crc32(label+block)&0xffffffff)
    pattern=bytearray()
    noise=random.Random(123)
    for y in range(128):
        pattern.append(0)
        for x in range(128):
            shade=noise.randint(208,255) if y%32!=0 and (x+32*(y//32))%64!=0 else 174
            pattern.extend([shade,shade,shade])
    png=bytes([137,80,78,71,13,10,26,10])+chunk(b'IHDR',pack('>IIBBBBB',128,128,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(bytes(pattern)))+chunk(b'IEND',b'')
    doc.update(images=[dict(bufferView=store_bytes(png),mimeType='image/png')],textures=[dict(source=0)])
    mesh_ids,mat_ids,shapes={},{},{}
    for key in ['rescue120','waste120','cargo120','tow120','medic120','army120','slip','merge','firebox','cat','dog','footpath','arcade120_0','kart','clinic','remand','cell_gate','garden_spire','underpass','train','taxi','racer','pickup','sedan','deck0','deck1','deck-1','mart','dojo','arcade','depot','loft','ad','cart','tree','atm','viaduct','track','hub','stair','college','phone','post','skywalk','signal','aircraft','toll','mascot','thai_bus','bus_stop','park_gate','carousel','riverside_market','chinatown_temple','police_hq','bank','industrial_warehouse','fishing_harbor_hall','western_campus','sport_park','road','express','junction']+LANDMARKS:
        children=[]
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=key,children=children,translation=[len(doc['scenes'][0]['nodes'])*36,0,0]))
        for shape,mat,x,y,z,w,h,d,a,b,c,e in prefabs[key]:
            if shape not in shapes:
                points,normals,ix=data['meshes'][shape]
                uv=[points[i]+.5 for i in range(len(points)) if i%3<2]
                shapes[shape]=[dict(POSITION=access(points,3,True),NORMAL=access(normals,3),TEXCOORD_0=access(uv,2)),access(ix,1)]
            if mat not in mat_ids:
                mat_ids[mat]=len(doc['materials'])
                code,r,m,glow=paints[mat]
                rgb=[(int(code[i:i+2],16)/255.)**2.2 for i in [0,2,4]]
                pbr=dict(baseColorFactor=rgb+[1.],metallicFactor=m,roughnessFactor=r)
                if mat in ('mortar','cream','jade','stucco','bark','china','sandstone'):
                    pbr['baseColorTexture']=dict(index=0)
                doc['materials'].append(dict(name=mat,pbrMetallicRoughness=pbr,emissiveFactor=[min(1.,v*glow) for v in rgb]))
            if (shape,mat) not in mesh_ids:
                attr,idx=shapes[shape]
                mesh_ids[(shape,mat)]=len(doc['meshes'])
                doc['meshes'].append(dict(primitives=[dict(attributes=attr,indices=idx,material=mat_ids[mat])]))
            children.append(len(doc['nodes']))
            doc['nodes'].append(dict(mesh=mesh_ids[(shape,mat)],translation=[x,y,z],rotation=[a,b,c,e],scale=[w,h,d]))
    blob.extend(bytes((-len(blob))%4))
    doc['buffers']=[dict(byteLength=len(blob))]
    desc=json.dumps(doc,separators=(',',':'),sort_keys=True).encode('utf8')
    desc+=b' '*((-len(desc))%4)
    with open(os.path.join(target,'CityKit.glb'),'wb') as f:
        f.write(pack('<4sIIII',b'glTF',2,28+len(desc)+len(blob),len(desc),0x4e4f534a))
        f.write(desc)
        f.write(pack('<II',len(blob),0x004e4942))
        f.write(blob)



def main():
    forms()
    student()
    transit()
    street()
    wardrobe()
    fleet()
    interiors()
    infrastructure()
    landmark_art()
    high_detail_buildings()
    city_service_props()
    city80_assets()
    campus_front()
    boulevard()
    nightline()
    urban_assets()
    export_citykit()
    world()
    assert len(data['zones'])==14400
    assert len(data['districts'])==900 and all(len(b['cells'])==16 for b in data['districts'])
    assert all(len(k[2])%3==0 for k in data['meshes'].values())
    raw = json.dumps(data,separators=(',',':'),sort_keys=True,allow_nan=False).encode('utf8')
    with open(os.path.join(PUBLIC,'sor279.bin'),'wb') as f:
        with gzip.GzipFile(filename='',mode='wb',fileobj=f,compresslevel=6,mtime=0) as bundle:
            bundle.write(raw)
    print('Models {} • meshes {} • zones {}'.format(len(prefabs),len(mesh_bank),len(data['zones'])),flush=True)


if __name__=='__main__':
    try:
        main()
    except Exception:
        import traceback
        traceback.print_exc()
        with open(os.path.join(OUT,'error.log'),'w') as failure: failure.write(traceback.format_exc())
        raise
