"""Build the editable Blender reference plan for Dársena de Ámbar."""
import json
from pathlib import Path
import sys
import bpy
from mathutils import Vector

source, output = (Path(arg).resolve() for arg in sys.argv[sys.argv.index("--") + 1:])
layout = json.loads(source.read_text())
scale = layout["bridge"]["width"] / 7.2
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"

def collection(label):
    result = bpy.data.collections.new(label)
    scene.collection.children.link(result)
    return result

ground = collection("Suelo jugable")
starts = collection("Ocho posiciones iniciales")
scenery = collection("Referencias de ambientación")

def material(name, tint):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*tint, 1)
    return result

boards = material("Superficie · muelles", (.55, .28, .12))
bridge = material("Superficie · puente", (.75, .41, .14))
marker = material("Posición inicial", (.96, .67, .20))
guide = material("Volumen de referencia", (.19, .29, .45))
water = material("Nivel de agua", (.075, .12, .23))

def box(name, target, center, size, surface):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(surface)
    for existing in list(obj.users_collection):
        existing.objects.unlink(obj)
    target.objects.link(obj)
    return obj

for index, floor in enumerate([*layout["wings"], layout["bridge"]]):
    box(["Muelle oeste", "Muelle este", "Puente"][index], ground,
        (floor["x"], 0, -layout["thickness"] / 2),
        (floor["width"], floor["depth"], layout["thickness"]),
        bridge if index == 2 else boards)
for number, (x, z) in enumerate(layout["spawns"], 1):
    box(f"Salida {number}", starts, (x, -z, .06), (.68, .68, .12), marker)
box("Nivel de agua · referencia", scenery, (0, 0, -8.0), (37 * scale, 28 * scale, .10), water)
for hand in (-1, 1):
    crane = box(f"Grúa · volumen {hand:+d}", scenery,
                (hand * 11.7 * scale, 8.7 * scale, -.2), (3.4, 4.2, 11.9), guide)
    crane.display_type = "WIRE"

bpy.ops.object.select_all(action="DESELECT")
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.region_3d.view_distance = 31
            space.region_3d.view_location = (0, 0, -.5)
            space.region_3d.view_rotation = Vector((.15, -.64, .75)).to_track_quat("Z", "Y")
            space.region_3d.view_perspective = "ORTHO"
            space.shading.color_type = "MATERIAL"

bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)
