"""Author the harbor deck and environment as a local Blender source and a textured game GLB."""
import json
import math
from pathlib import Path
import random
import sys
import bpy
from mathutils import Vector

layout_path, source_path, export_path = (Path(arg).resolve() for arg in sys.argv[sys.argv.index("--") + 1:])
layout = json.loads(layout_path.read_text())
assets = source_path.parent / "textures"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
randomizer = random.Random(1837)
scale = layout["bridge"]["width"] / 7.2
material_groups = {}

def mat(name, color, metal=0, rough=.76, glow=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    pbr = m.node_tree.nodes.get("Principled BSDF")
    pbr.inputs["Base Color"].default_value = (*color, 1)
    pbr.inputs["Roughness"].default_value = rough
    pbr.inputs["Metallic"].default_value = metal
    if glow:
        pbr.inputs["Emission Color"].default_value = (*color, 1)
        pbr.inputs["Emission Strength"].default_value = glow
    return m

wood = mat("Roble salino · Poly Haven", (.33, .21, .12))
pbr = wood.node_tree.nodes.get("Principled BSDF")
links = wood.node_tree.links
for name, filename in (("Color", "darsena-wood.jpg"), ("Normal", "darsena-wood-normal.jpg")):
    image = wood.node_tree.nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(assets / filename))
    image.image.pack()
    if name == "Color":
        links.new(image.outputs["Color"], pbr.inputs["Base Color"])
    else:
        image.image.colorspace_settings.name = "Non-Color"
        normal = wood.node_tree.nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = .58
        links.new(image.outputs["Color"], normal.inputs["Color"])
        links.new(normal.outputs["Normal"], pbr.inputs["Normal"])

oak = mat("Vigas · raíz de roble", (.133, .078, .058))
rust = mat("Hierro pintado de azul", (.075, .093, .13), .38)
bronze = mat("Bronce salino", (.40, .224, .104), .55)
trim = mat("Balizas · esmalte miel", (.96, .54, .17), .26, .49, .21)
glass = mat("Vidrio · cobre incandescente", (.96, .43, .082), .10, .45, 1.15)
coral = mat("Casco · granate", (.39, .106, .064), .11)
sailcloth = mat("Vela de lino", (.69, .43, .23), 0, .92)
roof = mat("Teja · arcilla azul", (.083, .105, .17), .06)
stone = [mat("Acantilado " + str(i), c) for i, c in enumerate(
    [(.079, .091, .137), (.117, .109, .159), (.148, .127, .172), (.092, .112, .155)])]
rope = mat("Cáñamo", (.27, .16, .073))

def register(obj, material):
    obj.data.materials.append(material)
    material_groups.setdefault(material.name, []).append(obj)
    return obj

def mesh(name, vs, faces, material, tex=False, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vs, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    if tex:
        layer = data.uv_layers.new(name="Guía madera")
        for face in data.polygons:
            for loop_index in face.loop_indices:
                a = data.vertices[data.loops[loop_index].vertex_index].co
                if abs(face.normal.z) > .6:
                    uv = (a.x / 3.2, a.y / 3.3)
                elif abs(face.normal.x) > .6:
                    uv = (a.y / 3.2, a.z / 3.3)
                else:
                    uv = (a.x / 3.2, a.z / 3.3)
                layer.data[loop_index].uv = uv
    if smooth:
        for face in data.polygons:
            face.use_smooth = True
    return register(obj, material)

def cube(name, center, size, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return register(obj, material)

def spar(a, b, width, material, depth=None):
    a, b = Vector(a), Vector(b)
    obj = cube("Viga", (a+b)/2, (width, depth or width, (b-a).length), material)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (b-a).to_track_quat("Z", "Y")
    return obj

def rod(a, b, radius, material, sides=8):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=radius, depth=(b-a).length, location=(a+b)/2)
    obj = bpy.context.object
    obj.name = "Pasador"
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (b-a).to_track_quat("Z", "Y")
    return register(obj, material)

def slab(x, width, depth, material, texture=True):
    inset = .045
    border = [(-width/2+inset,-depth/2), (width/2-inset,-depth/2), (width/2,-depth/2+inset),
              (width/2,depth/2-inset), (width/2-inset,depth/2), (-width/2+inset,depth/2),
              (-width/2,depth/2-inset), (-width/2,-depth/2+inset)]
    vertices = [(x+dx,y,z) for z in (-.11, 0) for dx,y in border]
    faces = [tuple(reversed(range(8))), tuple(range(8,16))]
    faces += [(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)]
    mesh("Madera de cubierta", vertices, faces, material, texture)

for n, floor in enumerate([*layout["wings"], layout["bridge"]]):
    x, w, d = (floor[k] for k in ("x", "width", "depth"))
    slab(x,w,d,wood)
    cube("Bastidor bajo cubierta", (x,0,-.52), (w-.012,d-.028,.81), oak)
    for y in (-d/2+.065,d/2-.065):
        cube("Fleje reforzado", (x,y,-.20), (w,.145,.20), bronze)
        cube("Cenefa del borde", (x,y,.011), (w-.03,.048,.022), bronze)
        for i in range(int(w/.72)):
            at = x - w/2 + .34 + i*.72
            indicator = cube("Marca de borde", (at,y*.94,.013), (.19,.10,.018), trim)
            indicator.rotation_euler.z = math.radians(26)
    for i in range(int(w/1.1)):
        at = x - w/2 + .34 + i*1.1
        cube("Cabecero de la cubierta", (at,0,-.93), (.20,d+.15,.25), rust)
    if n < 2:
        for y in (-d/2+.86, d/2-.86):
            piles = [x-w/2+.75, x+w/2-.75]
            for at in piles:
                spar((at,y,-8.4),(at,y,-.83),.54,oak)
                cube("Abrazadera del pilote", (at,y,-1.62), (.65,.64,.19), bronze)
            spar((piles[0],y,-5.7),(piles[1],y,-1.7),.24,oak)
            spar((piles[1],y,-5.7),(piles[0],y,-1.7),.24,oak)

def lantern(x,y,z,s=1):
    cube("Farol · base", (x,y,z-.43*s), (.58*s,.58*s,.12*s), rust)
    cube("Farol · cuerpo", (x,y,z-.16*s), (.36*s,.36*s,.49*s), glass)
    for dx in (-.24,.24):
        for dy in (-.24,.24):
            spar((x+dx*s,y+dy*s,z-.43*s),(x+dx*.75*s,y+dy*.75*s,z+.20*s),.052*s,rust)
    bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.44*s,radius2=.22*s,depth=.31*s,location=(x,y,z+.23*s))
    cap = bpy.context.object
    cap.rotation_euler.z = math.pi/4
    register(cap,bronze)
    rod((x,y,z+.32*s),(x,y,z+.52*s),.09*s,bronze)

for direction in (-1,1):
    for y in (-2.47*scale,2.47*scale):
        lantern(direction*4.05*scale, y, -.12, .68)
    cx, cy = direction*11.05*scale, 7.84*scale
    # Tapered bridge crane, with a triangular jib and bracing on all four sides.
    for dx in (-1.10,1.10):
        for dy in (-1.45,1.45):
            spar((cx+dx*1.35,cy+dy*1.27,-8.1),(cx+dx,cy+dy,6.6),.42,oak)
            cube("Pie de grúa", (cx+dx*1.35,cy+dy*1.27,-4.8),(.74,.74,.28),rust)
    for dz in (-2.8,.80,3.8,6.20):
        for dx in (-1.1,1.1):
            spar((cx+dx,cy-1.6,dz),(cx+dx,cy+1.6,dz),.27,rust)
        for dy in (-1.45,1.45):
            spar((cx-1.3,cy+dy,dz),(cx+1.3,cy+dy,dz),.27,rust)
    for y in (cy-1.45,cy+1.45):
        spar((cx-1.2,y,-2.8),(cx+1.1,y,3.8),.18,oak)
        spar((cx+1.2,y,-2.8),(cx-1.1,y,3.8),.18,oak)
        jib = cx-direction*5.2
        spar((cx+direction*.9,y,6.9),(jib,y,5.75),.36,oak)
        spar((cx+direction*.86,y,8.2),(jib,y,5.75),.29,rust)
        for t in (0,.25,.5,.75):
            x1 = cx+direction*.9+(jib-cx-direction*.9)*t
            spar((x1,y,6.9-1.15*t),(x1-direction*1.25,y,7.95-2.2*t),.10,rust)
    winch = cx+direction*.66
    rod((winch,cy-1.88,5.4),(winch,cy-1.46,5.4),.84,rust,14)
    rod((winch,cy-1.96,5.4),(winch,cy-1.64,5.4),.23,bronze,10)
    for i in range(12):
        angle = math.tau*i/12
        block = cube("Dentado de cabrestante",(winch+math.cos(angle)*.85,cy-1.68,5.4+math.sin(angle)*.85),(.19,.42,.23),bronze)
        block.rotation_euler.y = -angle
    for z in (4.8,3.8):
        spar((jib,cy-.28,z+1),(jib,cy-.28,z),.063,rope)
    lantern(jib,cy-.28,3.54,1.18)

def loft_rock(x,y,z,width,height,index):
    n = 8
    outline = [randomizer.uniform(.69,1.25) for _ in range(n)]
    vs = []
    for layer,zoff in enumerate((0,.28,.70,1.0)):
        radius = (1.07,1.0,.76,.26)[layer]
        for j in range(n):
            angle = j * math.tau / n + .15*layer
            r = width*radius*outline[j]
            vs.append((x+r*math.cos(angle)+layer*.17,y+r*math.sin(angle)*.73,
                z+height*(zoff+(0 if layer==0 else .09*math.sin(j*2.7+index)))))
    fs = [tuple(reversed(range(n))),tuple(range(3*n,4*n))]
    fs += [(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(3) for j in range(n)]
    mesh("Roca estratificada",vs,fs,stone[index%len(stone)])

for index in range(35):
    x = (index-17)*2.95
    y = 24 + 3.9*math.sin(index*.43) + randomizer.uniform(-2,3)
    loft_rock(x,y,-8.2,3.2+randomizer.random()*2,4.0+randomizer.random()*5.4,index)
for index in range(15):
    x=(index-7)*4.45
    y=28+3.1*math.sin(index*.74)
    z=-2.7+(index*7%13)*.29
    w=2.2+(index%3)*.51
    d=2.75
    cube("Almacén", (x,y,z-1.16),(w,d,2.35),stone[(index+1)%4])
    vertices=[(x-w*.65,y-d*.64,z),(x+w*.65,y-d*.64,z),(x+w*.65,y+d*.64,z),(x-w*.65,y+d*.64,z),
              (x-w*.56,y,z+.98),(x+w*.56,y,z+.98)]
    mesh("Cubierta a dos aguas",vertices,[(0,1,5,4),(2,3,4,5),(3,0,4),(1,2,5)],roof)
    spar((x-w*.58,y,z+1),(x+w*.58,y,z+1),.115,bronze)
    for side in (-1,1):
        window_x=x+side*w*.27
        cube("Marco", (window_x,y-d*.5-.045,z-.62),(.26,.12,.43),oak)
        cube("Ventana", (window_x,y-d*.5-.118,z-.62),(.16,.06,.33),glass)

def boat(x,y,angle):
    def tr(p):
        a,b,z=p
        return (x+a*math.cos(angle)-b*math.sin(angle),y+a*math.sin(angle)+b*math.cos(angle),z)
    profiles = [(-3,.10),(-2.3,.57),(-1.1,.94),(0,1.04),(1.2,.98),(2.3,.58),(3.3,.09)]
    count=len(profiles)
    bands=[(.26,-8.08),(.81,-7.55),(1.0,-7.10)]
    vs=[tr((a,width*mult*side,z+.26*(abs(a)/3.3)**2)) for mult,z in bands for side in (-1,1) for a,width in profiles]
    faces=[(i,i+1,i+count+1,i+count) for i in range(count-1)]
    for band in range(2):
        for side in range(2):
            at=(band*2+side)*count
            faces += [(at+i,at+i+count*2,at+i+count*2+1,at+i+1) if side else
                      (at+i,at+i+1,at+i+count*2+1,at+i+count*2) for i in range(count-1)]
    faces += [tuple(range(4*count,5*count))+tuple(reversed(range(5*count,6*count)))]
    mesh("Casco de barcaza",vs,faces,coral)
    for side in (-1,1):
        points=[tr((a,width*side,-7.10+.26*(abs(a)/3.3)**2)) for a,width in profiles]
        for a,b in zip(points,points[1:]):
            spar(a,b,.12,bronze)
    rod(tr((.1,0,-7.18)),tr((.1,0,-2.55)),.10,oak,10)
    spar(tr((.1,-.12,-6.18)),tr((2.3,-.12,-5.7)),.08,oak)
    points=[]
    for row in range(9):
        t=row/8
        for col in range(9):
            u=col/8
            points.append(tr((.16+u*(2.15*(1-t)+.03),-.16-.51*math.sin(math.pi*u)*math.sin(math.pi*t),
                              -6.03+t*3.23+.46*u*(1-t))))
    faces=[(i*9+j,i*9+j+1,(i+1)*9+j+1,(i+1)*9+j) for i in range(8) for j in range(8)]
    mesh("Vela curva",points,faces,sailcloth, smooth=True)
    spar(tr((.10,0,-2.75)),tr((-2.62,0,-7.03)),.024,rope)
    lantern(*tr((-2.44,0,-6.5)),.60)

boat(-7.8, -11.9, -.28)
boat(11.25, 16.9, .40)
for i in range(8):
    loft_rock((-1 if i%2 else 1)*(20+i*.9),-8.1+i*.7,-8.2,2.1,3+i%3,i)

# Keep the named authoring objects editable in Blender, then batch the exported meshes.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space=area.spaces.active
            space.region_3d.view_distance=46
            space.region_3d.view_location=(0,4,-1)
            space.region_3d.view_rotation=Vector((.12,-.75,.65)).to_track_quat("Z","Y")
            space.region_3d.view_perspective="ORTHO"
            space.shading.color_type="MATERIAL"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.wm.save_as_mainfile(filepath=str(source_path), compress=True)
for label, objects in material_groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects: obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1: bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = label
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.export_scene.gltf(filepath=str(export_path), export_format="GLB",
                         export_animations=False, export_image_format="AUTO")
