"""Verify Bur's skinned foot motion in the exported game asset."""

from pathlib import Path

import bpy


path = Path(__file__).resolve().parents[1] / "public/models/animated/bur.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(path))
rig = next(obj for obj in bpy.context.scene.objects if obj.type == "ARMATURE")
skin = next(obj for obj in bpy.context.scene.objects if obj.type == "MESH")
rig.animation_data.action = None

feet = []
for side in ("left", "right"):
    groups = {group.index for group in skin.vertex_groups
              if any(side + joint in group.name.lower() for joint in ("foot", "toe"))}
    vertices = [vertex.index for vertex in skin.data.vertices
                if sum(link.weight for link in vertex.groups if link.group in groups) >= .62]
    assert vertices, f"Missing weighted vertices for the {side} foot"
    feet.append(vertices)


def sole_heights(clip, count=17):
    tracks = rig.animation_data.nla_tracks
    for track in tracks:
        track.mute = track.name != clip
    strip = next(track.strips[0] for track in tracks if track.name == clip)
    samples = []
    for i in range(count):
        frame = strip.frame_start + (strip.frame_end - strip.frame_start) * i / (count - 1)
        bpy.context.scene.frame_set(int(frame), subframe=frame - int(frame))
        mesh = skin.evaluated_get(bpy.context.evaluated_depsgraph_get())
        samples.append(tuple(
            min((mesh.matrix_world @ mesh.data.vertices[index].co).z for index in foot)
            for foot in feet
        ))
    return samples


idle = sole_heights("idle")
assert max(abs(left - right) for left, right in idle) < .035, idle
for gait in ("walk", "run"):
    samples = sole_heights(gait)
    strides = [max(heights) - min(heights) for heights in zip(*samples)]
    assert min(strides) > .025, (gait, strides)
for attack in ("jab", "heavy"):
    samples = sole_heights(attack)
    assert max(left - right for left, right in samples) > .10, (attack, samples)
    for start, end in zip(samples[0], samples[-1]):
        assert abs(start - end) < .025, (attack, samples[0], samples[-1])

print("Bur: both soles planted in idle, both feet move in each gait, and both kicks recover.")
