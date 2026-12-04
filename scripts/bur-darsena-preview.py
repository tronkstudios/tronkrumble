"""Render the original Bur GLB with the optional Dársena color map in Blender."""

import argparse
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "public/models/animated"
TEXTURE = ROOT / "public/skins/bur-darsena.webp"


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(name, location, energy, size, color):
    area = bpy.data.lights.new(name, "AREA")
    area.energy = energy
    area.shape = "DISK"
    area.size = size
    area.color = color
    obj = bpy.data.objects.new(name, area)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    aim(obj, (0, 0, .48))


def pose(scene, rig, clip, fraction):
    for track in rig.animation_data.nla_tracks:
        track.mute = track.name != clip
    strip = next(track.strips[0] for track in rig.animation_data.nla_tracks if track.name == clip)
    frame = min(strip.frame_end - .001, strip.frame_start + (strip.frame_end - strip.frame_start) * fraction)
    scene.frame_set(math.floor(frame), subframe=frame - math.floor(frame))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--original", action="store_true")
    parser.add_argument("--only", nargs="+")
    parser.add_argument("--size", type=int, default=540)
    parser.add_argument("--samples", type=int, default=32)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.output.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    bpy.ops.import_scene.gltf(filepath=str(MODELS / "bur.glb"))
    rig, = (obj for obj in scene.objects if obj.type == "ARMATURE")
    mesh, = (obj for obj in scene.objects if obj.type == "MESH" and
             any(mod.type == "ARMATURE" and mod.object == rig for mod in obj.modifiers))
    rig.animation_data.action = None
    if not args.original:
        material, = mesh.data.materials
        shader, = (node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
        color_input, = shader.inputs["Base Color"].links
        color_input.from_node.image = bpy.data.images.load(str(TEXTURE))

    scene.world = bpy.data.worlds.new("Cielo de Dársena")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (.31, .40, .49, 1)
    scene.world.node_tree.nodes.get("Background").inputs[1].default_value = .42
    light("Sol cálido", (-.75, -1.65, 2.2), 175, 1.65, (1, .83, .67))
    light("Reflejo de agua", (1.3, -.75, 1.08), 56, 1.65, (.64, .88, 1))
    light("Contraluz de taller", (.25, 1.08, 1.75), 137, 1.0, (.66, .84, 1))

    camera_data = bpy.data.cameras.new("Cámara de inspección")
    camera_data.type = "ORTHO"
    camera = bpy.data.objects.new("Cámara de inspección", camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = args.samples
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = args.size
    scene.render.resolution_y = args.size
    scene.render.resolution_percentage = 100

    orientation = json.loads((MODELS / "orientation.json").read_text())["bur"]
    views = [
        ("frontal", "idle", .30, -.03, .52, 1.18),
        ("tres-cuartos", "idle", .45, -.50, .50, 1.21),
        ("espalda", "idle", .30, 3.18, .52, 1.18),
        ("carrera", "run", .22, -.45, .48, 1.26),
        ("patada", "heavy", .45, .23, .53, 1.33),
    ]
    for name, clip, fraction, yaw, height, size in views:
        if args.only and name not in args.only:
            continue
        pose(scene, rig, clip, fraction)
        angle = orientation + .55 + yaw
        camera.location = (math.sin(angle) * 2.35, -math.cos(angle) * 2.35, height + .18)
        camera_data.ortho_scale = size
        aim(camera, (0, 0, height))
        scene.render.filepath = str(args.output / (name + ".png"))
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
