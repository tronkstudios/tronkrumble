"""Build the three Blender arenas and export one batched GLB per arena."""
import json
from math import cos, pi, sin, tau
from pathlib import Path
import random
import sys

import bpy
from mathutils import Vector
import numpy as np

root = Path(__file__).resolve().parents[1]
args = sys.argv[sys.argv.index('--') + 1:]
layouts = json.loads(Path(args[0]).read_text())


def material(name, color, metal=0, rough=.78, glow=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    node = mat.node_tree.nodes.get('Principled BSDF')
    for key, value in [('Base Color', (*color, 1)), ('Metallic', metal), ('Roughness', rough),
                       ('Emission Color', (*color, 1)), ('Emission Strength', glow)]:
        node.inputs[key].default_value = value
    return mat


def textured(name, color, seams, seed, metal):
    mat = material(name, color, metal)
    size = 512
    axis = np.arange(size) / size
    x, y = np.meshgrid(axis, axis)
    rng = np.random.default_rng(seed)
    grain = sum(np.sin(tau * (k * x + j * y) + rng.random() * tau) * gain
                for k, j, gain in [(2, 1, .07), (5, -4, .037), (9, 7, .019), (18, 11, .012), (39, -25, .011)])
    row = np.floor(y * 4)
    u = (x + (row % 2) / 8) * 4 % 1
    v = y * 4 % 1
    rim = np.clip(np.minimum(np.minimum(u, 1-u), np.minimum(v, 1-v)) * 37, 0, 1)
    blocks = 1 + .058 * np.sin((np.floor((x + (row % 2) / 8) * 4) + row * 4) * 3.41)
    height = (rim * seams + grain * .22) * .065
    shade = (.92 + grain + rng.normal(0, .016, x.shape)) * blocks - (1 - rim) * seams * .4
    rgb = np.clip(shade[:, :, None] * np.array(color)[None, None, :], .001, 1) ** (1 / 2.2)
    normal = np.stack(((np.roll(height, -1, 1) - np.roll(height, 1, 1)) * -18,
                       (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * -18, np.ones_like(height)), axis=-1)
    normal = normal / np.linalg.norm(normal, axis=-1, keepdims=True) * .5 + .5
    tree = mat.node_tree
    for label, pixels in [('Color', rgb), ('Relieve', normal)]:
        image = bpy.data.images.new(name + ' · ' + label, width=size, height=size)
        if label == 'Relieve':
            image.colorspace_settings.name = 'Non-Color'
        combined = np.concatenate([pixels, np.ones((size, size, 1))], axis=-1)
        image.pixels.foreach_set(np.asarray(combined, dtype=np.float32).ravel())
        image.pack()
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = image
        if label == 'Color':
            tree.links.new(tex.outputs['Color'], tree.nodes.get('Principled BSDF').inputs['Base Color'])
        else:
            bump = tree.nodes.new('ShaderNodeNormalMap')
            bump.inputs['Strength'].default_value = .54
            tree.links.new(tex.outputs['Color'], bump.inputs['Color'])
            tree.links.new(bump.outputs['Normal'], tree.nodes.get('Principled BSDF').inputs['Normal'])
    return mat


def assign(obj, name, mat):
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def mesh(name, verts, faces, mat, uv=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    if uv:
        layer = data.uv_layers.new(name='Superficie')
        for polygon in data.polygons:
            for i in polygon.loop_indices:
                x, y, z = verts[data.loops[i].vertex_index]
                layer.data[i].uv = (x / 8.0, y / 8.0)
    return assign(obj, name, mat)


def beam(a, b, width, material, depth=None, name='Traviesa'):
    a, b = Vector(a), Vector(b)
    obj = cube(name, (a+b)/2, (width, depth or width, (b-a).length), material)
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = (b-a).to_track_quat('Z', 'Y')
    return obj


def cube(name, pos, dimensions, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.scale = dimensions
    return assign(obj, name, mat)


def cylinder(name, pos, radius, depth, mat, vertices=16, top=None):
    if top is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=pos)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=top, depth=depth, location=pos)
    return assign(bpy.context.object, name, mat)


def tube(name, a, b, radius, mat, sides=12, top=None):
    a, b = Vector(a), Vector(b)
    obj = cylinder(name, (a+b)/2, radius, (b-a).length, mat, sides, top)
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = (b-a).to_track_quat('Z', 'Y')
    return obj


def ring(name, center, radius, width, mat, normal=(0, 0, 1), sides=64, start=0, span=tau):
    turn = Vector(normal).to_track_quat('Z', 'Y')
    verts = []
    for i in range(sides+1):
        a = start + i / sides * span
        for r in (radius-width, radius):
            verts.append(Vector(center) + turn @ Vector((r*cos(a), r*sin(a), 0)))
    return mesh(name, verts, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(sides)], mat)


def strip(name, a, b, width, mat, at=.013):
    dx, dy = b[0]-a[0], b[1]-a[1]
    length = max(.001, (dx*dx+dy*dy)**.5)
    ux, uy = -dy/length*width/2, dx/length*width/2
    return mesh(name, [(a[0]-ux,a[1]-uy,at),(b[0]-ux,b[1]-uy,at),
                       (b[0]+ux,b[1]+uy,at),(a[0]+ux,a[1]+uy,at)], [(0,1,2,3)], mat)


def polygon(vertices):
    return [(x, -z) for x, z in reversed(vertices)]


def sidewall(name, perimeter, levels, mat, cavity=False):
    n = len(perimeter)
    verts = [(x*scale, y*scale, h) for h, scale in levels for x,y in perimeter]
    faces = []
    for layer in range(len(levels)-1):
        for i in range(n):
            a = layer*n+i
            b = layer*n+(i+1)%n
            face = (a,b,b+n,a+n)
            faces.append(face[::-1] if cavity else face)
    return mesh(name, verts, faces, mat)


def deck(layout, surface, wall, edge, accent):
    outer = polygon(layout['outline'])
    for floor in layout['floors']:
        top = [(x,y,0) for x,y in polygon(floor)]
        mesh('Piso jugable', top, [tuple(range(len(top)))], surface, True)
    sidewall('Cornisa exterior', outer, [(0,1),(-.22,1),(-.37,.987)], edge)
    sidewall('Base de la plataforma', outer, [(-.37,.987),(-1.06,.985),(-1.54,.945)], wall)
    for boundary, inward in [(outer, .986), (polygon(layout['hole']), 1.05)] if 'hole' in layout else [(outer,.986)]:
        if inward > 1:
            sidewall('Boca del eclipse', boundary, [(0,1),(-.85,1),(-1.54,1.05)], wall, cavity=True)
        for i,(ax,ay) in enumerate(boundary):
            bx,by = boundary[(i+1)%len(boundary)]
            strip('Canto de seguridad', (ax*inward,ay*inward), (bx*inward,by*inward), .065, accent)
            number = max(3, int(((ax-bx)**2+(ay-by)**2)**.5/.81))
            for j in range(1,number):
                f = j/number
                px,py = (ax+(bx-ax)*f)*inward, (ay+(by-ay)*f)*inward
                strip('Señal de borde', (px,py), (px*inward,py*inward), .115, accent)


def edging(outline, outer, inner, base, tile):
    outline = polygon(outline)
    for i, a in enumerate(outline):
        b = outline[(i+1) % len(outline)]
        length = (Vector(a) - Vector(b)).length
        verts = [(x*scale,y*scale,.017) for x,y,scale in
                 [(*a,outer),(*b,outer),(*b,inner),(*a,inner)]]
        mesh('Orla de la cubierta', verts, [(0,1,2,3)], base)
        count = max(3, round(length/.81))
        for j in range(1, count):
            step = 1/count
            tip = [((a[0]+(b[0]-a[0])*f)*scale,(a[1]+(b[1]-a[1])*f)*scale,.020)
                   for f,scale in [(j*step-step*.34,(outer+inner)/2),
                                   (j*step,outer*.95+inner*.05),
                                   (j*step+step*.34,(outer+inner)/2),
                                   (j*step,inner*.95+outer*.05)]]
            mesh('Pieza de inlay', tip, [(0,1,2,3)], tile)


def rocks(rng, coords, mats, radius=(1.4,4.0)):
    for i,(x,y,z) in enumerate(coords):
        scale = rng.uniform(*radius)
        sides = 6
        verts = []
        for level, radial in [(-.60, .98), (-.3,1), (.58,.56)]:
            for n in range(sides):
                a = n/sides * tau + i * .22
                jitter = rng.uniform(.72, 1.23)
                verts.append((x+cos(a)*scale*radial*jitter, y+sin(a)*scale*radial*jitter, z+(level+rng.uniform(-.13,.14))*scale))
        faces = [(j, (j+1)%sides, (j+1)%sides+sides, j+sides) for j in range(sides)]
        faces += [tuple(index+sides for index in f) for f in faces] + [tuple(range(2*sides,3*sides))]
        mesh('Roca estratificada', verts, faces, mats[i%len(mats)])


def caldera(layout, rng):
    steel = material('Hierro al rojo', (.115,.054,.047), .49)
    obsidian = material('Basalto rojo', (.073,.035,.045))
    copper = material('Cobre templado', (.35,.15,.084), .47)
    bright = material('Bronce encendido', (.96,.31,.043), .25, glow=.52)
    magma = material('Veta incandescente', (1,.116,.016), glow=2.1)
    deck(layout, textured('Placas de escoria', (.081,.059,.059), .62, 11, .19), obsidian, copper, bright)
    edging(layout['outline'], .965,.885,steel,bright)
    for n in range(-2,3):
        y = n*3.4
        strip('Canal de dilatación', (-13.9 if abs(n)<2 else -12.1,y), (13.7 if abs(n)<2 else 11.9,y), .09, steel)
    for r in (2.65, 3.06, 3.53):
        ring('Sello de la fundición', (0,0,.026), r,.10, bright, sides=16)
    for i in range(8):
        a = i*tau/8
        strip('Rayos del sello', (cos(a)*1.25,sin(a)*1.25), (cos(a)*2.65,sin(a)*2.65), .12, copper,.027)
    for x,y,h in [(-11.9,14.4,6.1), (12.8,14.8,7.5), (1.3,20,10.4)]:
        cylinder('Peana de fundición', (x,y,-2.0),2.79,4.2,obsidian,10,2.38)
        cylinder('Horno de reverbero', (x,y,h*.32),2.55,h*.94,steel,14,1.72)
        for z,r in [(.53,2.64),(2.35,2.48),(h*.72,2.0)]:
            cylinder('Aro de la cámara', (x,y,z),r,.25,copper,14)
        tube('Conducto de respiración', (x,y,h*.74), (x+.5,y+.2,h+1.6),.61,steel,14,.69)
        cylinder('Collar del respiradero', (x+.5,y+.2,h+1.7),.76,.22,copper,14)
        tube('Boca fundente', (x,y-1.6,.68), (x,y-2.69,.55),.83,magma,12)
        tube('Caño cerámico', (x,y-2.65,.5),(x*.95,y-3.1,-3.9),.33,bright,10)
        for i in range(9):
            a=i*tau/9
            tube('Nervio remachado', (x+2.49*cos(a),y+2.49*sin(a),-.2), (x+1.67*cos(a),y+1.67*sin(a),h*.78),.11,copper,6)
        for a in range(-2,3):
            tube('Ranura radiante', (x+.25*a,y-2.35,1.4), (x+.25*a,y-2.22,2.65), .066,magma,6)
    for side in (-1,1):
        for y in (-7.5,-1.7,4.4,10.7):
            x = side*(15.8 if abs(y)<5 else 13.6)
            tube('Contrafuerte de hierro', (x*.66,y,-6.8),(x,y,-.55), .51,steel,8)
    coords=[(s*rng.uniform(17,35),rng.uniform(-20,27),rng.uniform(-6.5,-2.0)) for s in (-1,1) for i in range(18)]
    coords += [(rng.uniform(-34,34),rng.uniform(23,39),rng.uniform(-5,-1)) for i in range(22)]
    rocks(rng,coords,[obsidian,steel,copper])


def awning(name, x, y, high, width, colors):
    for band in range(7):
        verts=[]
        for step in (band,band+1):
            for i in range(9):
                u=i/8
                verts.append((x+width*(step/7-.5),y-2.35*u,high-.65*u-.31*sin(pi*u)+.13*sin(step*2.7)*u*u))
        mesh(name,verts,[(i,i+1,i+10,i+9) for i in range(8)],colors[band%2])


def market(layout, rng):
    stucco = material('Tabique de adobe', (.44,.207,.10))
    sandstone = material('Piedra de albero', (.54,.352,.19))
    wood = material('Cedro curtido', (.175,.079,.049))
    gold = material('Latón del bazar', (.87,.48,.12), .28, glow=.19)
    shade = material('Celosía azul', (.049,.28,.291))
    red = material('Lona terracota', (.62,.084,.043))
    linen = material('Lona azafrán', (.84,.483,.141))
    clay = material('Cerámica vidriada', (.37,.115,.084))
    deck(layout, textured('Losas de travertino', (.33,.205,.117), .49, 27, 0), stucco, wood, gold)
    edging(layout['outline'], .950,.863,shade,linen)
    edging(layout['outline'], .851,.833,red,red)
    for size,mat in [(4.16,wood),(3.8,shade),(2.9,gold),(1.8,shade)]:
        ring('Rosetón de azulejo', (0,0,.018), size,.16,mat,sides=8)
    for i in range(8):
        a=i*tau/8
        verts=[(cos(a)*r-sin(a)*w,sin(a)*r+cos(a)*w,.020) for r,w in [(1.2,0),(2.9,-.6),(3.8,0),(2.9,.6)]]
        mesh('Puntas de azulejo', verts, [(0,1,2,3)], shade if i%2 else red)
    for x,y,width,h in [(-13,15,6,6),(-6.5,17,5.1,7.8),(1.5,19,6.5,8.2),(8.2,16.3,5.0,5.2),(14.6,13,5.8,6.4)]:
        cube('Casa del bazar', (x,y,h/2-2.2), (width,4.7,h),stucco)
        cube('Cornisa de adobe', (x,y,h-2.08),(width+.48,4.98,.31),sandstone)
        for j in (-1,0,1):
            xx=x+j*width*.275
            cube('Hueco de la celosía',(xx,y-2.368,h-3.26),(.64,.06,1.17),wood)
            cylinder('Arco de ventana',(xx,y-2.40,h-2.70),.322,.055,shade,16).rotation_euler.x=pi/2
            for u in (-.18,0,.18):
                cube('Lamas de la celosía',(xx+u,y-2.405,h-3.28),(.069,.065,.98),shade)
        awning('Toldo ondulado', x,y-2.54,h-3.95,width*.93,[red,linen] if x<4 else [shade,linen])
        for side in (-1,1):
            xx=x+side*(width/2-.28)
            beam((xx,y-4.91,-2.3),(xx,y-4.91,h-4.4),.15,wood)
        for i in range(4):
            xx=x+(i/3-.5)*width*.86
            cylinder('Vasija con pie', (xx,y-4.0,-1.74),rng.uniform(.24,.43),.64,clay,10,.48)
            cylinder('Borde vidriado', (xx,y-4.0,-1.4),.46,.11,shade,10)
    for x,y in [(-17,5),(16,6),(-16,10),(16,13)]:
        cube('Torre de mirador', (x,y,-2.7),(3.4,3.8,6.8),sandstone)
        cylinder('Torreón biselado', (x,y,1.2),1.85,1.15,stucco,8,2.06)
        cylinder('Tejado de cobre', (x,y,2.1),2.1,.8,shade,8,.35)
        cylinder('Farol del mirador', (x,y,2.78),.25,.63,gold,8,.15)
    for start,end in [((-15,13,5.4),(0,15,7.1)),((0,15,7.1),(16,12,5.6))]:
        def line(t):
            return tuple(a+(b-a)*t for a,b in zip(start,end))
        for i in range(18):
            a,b=line(i/18),line((i+1)/18)
            a=a[:2]+(a[2]-sin(pi*i/18)*1.1,)
            b=b[:2]+(b[2]-sin(pi*(i+1)/18)*1.1,)
            tube('Cordel de la fiesta',a,b,.027,wood,5)
            p=tuple((u+v)/2 for u,v in zip(a,b))
            mesh('Banderín de tela',[a,b,(p[0],p[1]-.12,p[2]-.53)],[(0,1,2)],[shade,red,linen][i%3])
    for i in range(31):
        x,y,h=rng.uniform(-42,42),rng.uniform(24,46),rng.uniform(1,8)
        cube('Barrio escalonado', (x,y,-5+h/2), (rng.uniform(2,5),rng.uniform(2.2,6),h), [stucco,sandstone,wood][i%3])


def observatory(layout, rng):
    indigo = material('Pizarra del eclipse', (.064,.086,.173), .24)
    basalt = material('Andesita suspendida', (.145,.12,.19))
    bronze = material('Bronce astronómico', (.64,.31,.096), .56)
    mark = material('Grabado en oro', (.93,.57,.214), .29, glow=.26)
    violet = material('Cristal astral', (.32,.33,.79), .42, glow=.43)
    dark = material('Pátina del telescopio', (.09,.115,.23), .59)
    deck(layout,textured('Losas astronómicas',(.062,.088,.192),.30,42,.15),indigo,bronze,mark)
    for radius in (5.45,5.7,10.9,11.24,13.65):
        ring('Graduación astronómica',(0,0,.017),radius,.08,mark,sides=72)
    for i in range(40):
        a=i*tau/40
        r=12.92 if i%5==0 else 13.33
        strip('Grados del anillo',(cos(a)*r,sin(a)*r),(cos(a)*13.65,sin(a)*13.65), .11 if i%5==0 else .058,mark)
    for i in range(8):
        a=i*tau/8+pi/8
        points=[(cos(a-.09)*7.4,sin(a-.09)*7.4),(cos(a+.022)*8.55,sin(a+.022)*8.55),
                (cos(a+.10)*9.25,sin(a+.10)*9.25),(cos(a-.07)*10.15,sin(a-.07)*10.15)]
        for p,q in zip(points,points[1:]):
            strip('Carta de constelaciones',p,q,.055,violet,.019)
        for x,y in points:
            ring('Estrella grabada',(x,y,.020),.155,.10,mark,sides=5)
    for x,y,h in [(-12,16,5.2),(12,17,6.6)]:
        cylinder('Rotonda del observador',(x,y,-1.35),3.12,3.3,basalt,12,2.8)
        cylinder('Cúpula segmentada',(x,y,.78),2.95,1.18,dark,16,2.54)
        cylinder('Ático de meridianos',(x,y,1.61),2.54,.54,indigo,16,1.18)
        for i in range(8):
            a=i*tau/8
            xx,yy=x+2.62*cos(a),y+2.62*sin(a)
            tube('Pilastra de gabinete',(xx,yy,-1.85),(xx,yy,.65),.23,bronze,6)
        a=(x,y,1.9); b=(x*.77,y-.88,h)
        tube('Telescopio refractor',a,b,.55,dark,16,.91)
        direction=(Vector(b)-Vector(a)).normalized()
        for t in (.23,.47,.86,1):
            at=Vector(a).lerp(Vector(b),t)
            tube('Aro de latón',at-direction*.11,at+direction*.10,.62+t*.31,bronze,16)
        tube('Cristal del objetivo',Vector(b)+direction*.11,Vector(b)+direction*.15,.78,violet,20)
    center=(0,18,6.6)
    for normal in [(1,0,.42),(-.73,.8,.24),(.2,1,-.56),(0,0,1)]:
        ring('Esfera armilar',center,3.3,.22,bronze,normal)
    cylinder('Pedestal armilar',(0,18,.1),2.35,5.4,dark,12,1.48)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1.48,location=center)
    assign(bpy.context.object,'Astro de cristal',violet)
    for i in range(8):
        a=i*tau/8+pi/8
        x,y=cos(a),sin(a)
        tube('Viga de sustentación',(11*x,11*y,-.9),(5.4*x,5.4*y,-7),.38,bronze,8)
    rocks(rng,[(s*rng.uniform(19,38),rng.uniform(-16,36),rng.uniform(-7,-3.4))
                for s in (-1,1) for _ in range(15)],[indigo,basalt,dark],(1.3,3.6))


def export(key, build):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system='METRIC'
    build(layouts[key],random.Random(11012))
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_distance = 43
            area.spaces.active.shading.color_type = 'MATERIAL'
    source=root/'art/arenas'/f'{key}.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
    groups={}
    for obj in bpy.context.scene.objects:
        groups.setdefault(obj.data.materials[0].name, []).append(obj)
    for name,group in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for obj in group:
            obj.select_set(True)
        bpy.context.view_layer.objects.active=group[0]
        bpy.ops.object.join()
        bpy.context.object.name=name
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.export_scene.gltf(filepath=str(root/'public/arenas'/f'{key}.glb'),export_format='GLB',export_animations=False)


builders={'caldera': caldera, 'market': market, 'observatory': observatory}
for key in (args[1:] or builders):
    export(key, builders[key])
