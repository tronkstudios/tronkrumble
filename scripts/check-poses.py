"""Check intersections between the posed hands, forearms, torso and head in exported GLBs."""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

MODELS = Path(__file__).resolve().parents[1] / "public" / "models" / "animated"
CLIPS = {"idle", "walk", "run", "jump", "land", "block", "parry",
         "dodge", "hurt", "ko", "jab", "heavy"}
PAIRS = [
    (f"{side} {part}", body)
    for side in ("left", "right")
    for part in ("hand", "forearm")
    for body in ("torso", "head")
] + [(f"left {left}", f"right {right}")
     for left in ("hand", "forearm") for right in ("hand", "forearm")]


def extract_regions(rig, mesh):
    bones = {bone.name.split(":")[-1].lower(): bone for bone in rig.data.bones}
    regions = {
        "torso": {bone.name for name, bone in bones.items()
                  if name.startswith(("spine", "waist")) or name in ("hips", "pelvis")},
        "head": {bone.name for name, bone in bones.items() if name.startswith(("head", "neck"))},
    }
    for side in ("left", "right"):
        hand = bones.get(side + "hand") or bones[side[0] + "_hand"]
        forearm = bones.get(side + "forearm") or bones[side[0] + "_forearm"]
        regions[f"{side} hand"] = {hand.name, *(joint.name for joint in hand.children_recursive)}
        regions[f"{side} forearm"] = {forearm.name}

    mesh.data.calc_loop_triangles()
    faces = np.array([face.vertices[:] for face in mesh.data.loop_triangles])
    mapping = {group.index: region for group in mesh.vertex_groups
               for region, names in regions.items() if group.name in names}
    weights = {region: np.zeros(len(mesh.data.vertices)) for region in regions}
    for vertex in mesh.data.vertices:
        for link in vertex.groups:
            if link.group in mapping:
                weights[mapping[link.group]][vertex.index] += link.weight

    geometry = {}
    for region, values in weights.items():
        # Include only triangles whose three vertices are predominantly controlled by this region.
        subset = faces[(values[faces] > .55).all(axis=1)]
        vertices, inverse = np.unique(subset.flatten(), return_inverse=True)
        if not len(vertices):
            raise ValueError(f"{mesh.name} has no triangles for {region}")
        geometry[region] = vertices, inverse.reshape(-1, 3).tolist()
    return geometry


def check_model(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    bpy.ops.import_scene.gltf(filepath=str(path))
    rig, = (obj for obj in scene.objects if obj.type == "ARMATURE")
    mesh, = (obj for obj in scene.objects if obj.type == "MESH" and
             any(mod.type == "ARMATURE" and mod.object == rig for mod in obj.modifiers))
    geometry = extract_regions(rig, mesh)
    positions = np.empty(len(mesh.data.vertices) * 3, dtype=np.float32)
    points = positions.reshape(-1, 3)
    rig.animation_data.action = None
    tracks = rig.animation_data.nla_tracks
    expected = CLIPS | ({"intro"} if path.stem == "bronko" else set())
    if {track.name for track in tracks} != expected:
        raise ValueError(f"{path.stem} has an unexpected set of clips")
    failures = []
    poses = 0

    for active in tracks:
        for track in tracks:
            track.mute = track != active
        strip, = active.strips
        duration = strip.frame_end - strip.frame_start
        # The bake uses 30 fps. Sample the exported frames and the halfway poses.
        frames = math.ceil(duration * 2)
        worst = {}
        for step in range(frames + 1):
            time = strip.frame_start + min(duration - .0001, duration * step / frames)
            frame = math.floor(time)
            scene.frame_set(frame, subframe=time - frame)
            model = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
            model.data.vertices.foreach_get("co", positions)
            surfaces = {region: BVHTree.FromPolygons(points[vertices].tolist(), tris, all_triangles=True)
                        for region, (vertices, tris) in geometry.items()}
            for left, right in PAIRS:
                count = len(surfaces[left].overlap(surfaces[right]))
                if count > worst.get((left, right), (0, 0))[0]:
                    worst[left, right] = count, time - strip.frame_start
            poses += 1
        for (left, right), (count, time) in worst.items():
            failures.append(f"{path.stem}/{active.name} at frame {time:.1f}: {left} / {right} ({count} triangle pairs)")
    print(f"{path.stem}: {len(tracks)} clips, {poses} poses, {len(failures)} intersecting pairs by clip", flush=True)
    return poses, failures


if __name__ == "__main__":
    names = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    paths = sorted(MODELS.glob("*.glb"))
    if names:
        paths = [path for path in paths if path.stem in names]
        if len(paths) != len(set(names)):
            raise ValueError("Unknown fighter in " + ", ".join(names))
    if not paths:
        raise ValueError(f"No animated GLBs under {MODELS}")
    total_poses = 0
    contacts = []
    for path in paths:
        poses, failures = check_model(path)
        total_poses += poses
        contacts.extend(failures)
    if contacts:
        raise AssertionError("\n".join(contacts))
    print(f"Checked {len(paths)} fighters and {total_poses} poses.", flush=True)
