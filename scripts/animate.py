"""Bake in-place combat clips on copies of the nine original rigs in Blender 4.x."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

ROOT = Path(__file__).resolve().parents[1] / "public" / "models"
OUT = ROOT / "animated"
OUT.mkdir(exist_ok=True)
ROSTER = {
    # Style, lead side, stance width, stride, attack extension.
    "bronko": ("overhead", "R", .30, .65, .95),
    "pico": ("kick", "R", .14, 1.10, 1.16),
    "rusty": ("straight", "L", .25, .79, 1.13),
    "bur": ("sweep", "L", .39, .70, .83),
    "rexx": ("hook", "R", .32, .91, 1.05),
    "krakx": ("elbow", "L", .42, .76, .93),
    "wartis": ("kick", "L", .21, 1.03, .91),
    "burgor": ("double", "R", .48, .67, 1.04),
    "lornton": ("sweep", "R", .27, .88, 1.19),
}
ALIASES = {
    "chest": ("Spine2", "Spine02"),
    "hip": ("Hips", "Pelvis"),
    "head": ("Head",),
}
for side, prefix in (("L", "Left"), ("R", "Right")):
    for key, mixamo, other in (
        ("arm", "Arm", "Upperarm"), ("fore", "ForeArm", "Forearm"),
        ("hand", "Hand", "Hand"), ("thigh", "UpLeg", "Thigh"),
        ("shin", "Leg", "Calf"), ("foot", "Foot", "Foot"),
    ):
        ALIASES[side + key] = (prefix + mixamo, side + "_" + other)

def bind_textures(folder, meshes):
    files = list((folder / "textures").glob("*.jpg"))
    if not files:
        return
    for material in {m for obj in meshes for m in obj.data.materials if m}:
        material.use_nodes = True
        nodes = material.node_tree.nodes
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        for socket, suffix in (("Base Color", "_BaseColor.jpg"), ("Normal", "_Normal_Bake.jpg"),
                               ("Roughness", "_roughness.jpg"), ("Metallic", "_metallic.jpg")):
            path = next((p for p in files if p.name.endswith(suffix)), None)
            if path is None and socket == "Base Color":
                path = next(p for p in files if p.name.startswith("tripo_image_"))
            image = nodes.new("ShaderNodeTexImage")
            image.image = bpy.data.images.load(str(path), check_existing=True)
            if socket in ("Roughness", "Metallic") and max(image.image.size) > 2048:
                factor = 2048 / max(image.image.size)
                image.image.scale(*(round(n * factor) for n in image.image.size))
            if socket == "Normal":
                normal = nodes.new("ShaderNodeNormalMap")
                image.image.colorspace_settings.name = "Non-Color"
                material.node_tree.links.new(image.outputs["Color"], normal.inputs["Color"])
                material.node_tree.links.new(normal.outputs["Normal"], shader.inputs[socket])
            else:
                if socket != "Base Color":
                    image.image.colorspace_settings.name = "Non-Color"
                material.node_tree.links.new(image.outputs["Color"], shader.inputs[socket])

def bake(name, profile):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    fbx = ROOT / name / "model.fbx"
    if fbx.exists():
        bpy.ops.import_scene.fbx(filepath=str(fbx), use_image_search=False)
    else:
        bpy.ops.import_scene.gltf(filepath=str(ROOT / (name + ".glb")))

    rig, = (o for o in scene.objects if o.type == "ARMATURE")
    meshes = [o for o in scene.objects if o.type == "MESH" and
              any(m.type == "ARMATURE" and m.object == rig for m in o.modifiers)]
    assert meshes, name
    bind_textures(ROOT / name, meshes)
    # The five original GLBs contain a disconnected Icosphere helper. Exclude it from runtime.
    for obj in list(scene.objects):
        if obj.type == "MESH" and obj.name == "Icosphere" and obj not in meshes:
            bpy.data.objects.remove(obj, do_unlink=True)

    by_name = {b.name.split(":")[-1].casefold(): b for b in rig.pose.bones}
    bones = {k: next(by_name[n.casefold()] for n in names if n.casefold() in by_name)
             for k, names in ALIASES.items()}
    axis = rig.matrix_world.to_quaternion()
    # The upper body can already be twisted in the original bind pose (for example Bur).
    left = axis @ (bones["Lthigh"].bone.head_local - bones["Rthigh"].bone.head_local)
    left.z = 0
    left.normalize()
    up = Vector((0, 0, 1))
    forward = left.cross(up)
    style, lead, width, stride, reach = profile
    rear = "L" if lead == "R" else "R"
    sign = 1 if lead == "L" else -1

    def pose(kind, t):
        wave = math.sin(math.tau * t)
        pulse = math.sin(math.pi * t)
        # Angles are expressed in anatomical axes, then converted to each original bone basis.
        angles = {"chest": [.04, 0, sign * .10], "head": [-.03, 0, -sign * .06]}
        for side, s in (("L", 1), ("R", -1)):
            angles[side+"arm"] = [.15, -s * (.66 - width * .36), 0]
            angles[side+"fore"] = [.47, 0, s * .12]
            angles[side+"thigh"] = [.04, s * width * .25, 0]
            angles[side+"shin"] = [-.07, 0, 0]
        if kind == "idle":
            angles["chest"][0] += .045 * wave
            angles[lead+"fore"][0] += .09 * wave
        elif kind == "run":
            for side, s in (("L", 1), ("R", -1)):
                swing = s * wave * stride
                angles[side+"thigh"][0] += .52 * swing
                angles[side+"shin"][0] -= .52 * max(0, -swing)
                angles[side+"arm"][0] -= .35 * swing
            angles["chest"] = [.13, 0, .13 * wave]
        elif kind == "jump":
            angles[lead+"thigh"][0] += .64 * pulse
            angles[rear+"shin"][0] -= .53 * pulse
            angles[lead+"arm"][0] += .46 * pulse
        elif kind in ("block", "parry"):
            strength = 1 if kind == "block" else pulse
            for side in ("L", "R"):
                angles[side+"arm"][0] += .39 * strength
                angles[side+"fore"][0] += .67 * strength
            if kind == "parry":
                angles[lead+"arm"][2] += sign * .54 * strength
                angles["chest"][2] += sign * .41 * strength
        elif kind in ("dodge", "hurt", "ko"):
            angles["hip"] = [(-.23 if kind != "dodge" else .23) * pulse, .26 * pulse, 0]
            angles["chest"][0] += (-.47 if kind != "dodge" else .45) * pulse
            angles[lead+"thigh"][0] += .40 * pulse
            angles[rear+"shin"][0] -= .51 * pulse
            if kind == "ko":
                angles["hip"] = [-1.22 * t, .2 * t, 0]
        elif kind in ("jab", "heavy"):
            heavy = kind == "heavy"
            windup = max(0, math.sin(math.pi * t / .32)) if t < .32 else 0
            hit = max(0, 1 - abs(t - .46) / (.47 if heavy else .33)) * reach
            angles["chest"] = [.17 * hit, 0, sign * (.65 * hit - .49 * windup)]
            arm, fore = angles[lead+"arm"], angles[lead+"fore"]
            if style == "kick":
                angles[lead+"thigh"][0] += (1.36 if heavy else .93) * hit
                angles[lead+"shin"][0] -= .65 * windup
                angles[rear+"arm"][0] += .45 * hit
                angles["chest"][0] -= .41 * hit
            elif style == "overhead" and heavy:
                arm[0] += 1.16 * windup + .87 * hit
                fore[0] += .62 * windup - .24 * hit
            elif style in ("hook", "sweep", "elbow"):
                arm[2] += sign * (.68 * hit - .65 * windup)
                arm[0] += .40 * hit
                fore[0] += (.84 if style == "elbow" else .52) * hit
            else:
                arm[0] += .79 * hit - .32 * windup
                fore[0] -= .39 * hit
                if style == "double" and heavy:
                    angles[rear+"arm"][0] += .72 * hit
            angles[rear+"shin"][0] -= .21 * windup
        return angles

    durations = {"idle": 48, "run": 24, "jump": 24, "block": 12, "parry": 18,
                 "dodge": 15, "hurt": 12, "ko": 24, "jab": 24, "heavy": 30}
    data = rig.animation_data_create()
    for kind, duration in durations.items():
        action = bpy.data.actions.new(kind)
        data.action = action
        for frame in sorted(set(range(1, duration+2, 3)) | {duration+1, 1 + round(duration*.46)}):
            offsets = pose(kind, (frame-1)/duration)
            for key, bone in bones.items():
                inverse = (axis @ bone.bone.matrix_local.to_quaternion()).inverted()
                x, y, z = offsets.get(key, (0, 0, 0))
                bone.rotation_mode = "QUATERNION"
                bone.rotation_quaternion = (Quaternion(inverse @ up, z)
                                            @ Quaternion(inverse @ forward, y)
                                            @ Quaternion(inverse @ left, x))
                bone.keyframe_insert("rotation_quaternion", frame=frame, group=bone.name)
        data.action = None
        track = data.nla_tracks.new()
        track.name = kind
        track.strips.new(kind, 1, action)
        track.mute = True
    for bone in bones.values():
        bone.rotation_quaternion = Quaternion()
    for track in data.nla_tracks:
        track.mute = False
    scene.frame_set(0)
    bpy.ops.export_scene.gltf(filepath=str(OUT / (name + ".glb")), export_format="GLB",
                              export_animation_mode="NLA_TRACKS", export_frame_range=False,
                              export_force_sampling=True)
    print("BAKED", name, len(rig.data.bones), len(meshes), flush=True)
    return math.atan2(forward.x, -forward.y)

if __name__ == "__main__":
    orientation = {name: bake(name, profile) for name, profile in ROSTER.items()}
    (OUT / "orientation.json").write_text(json.dumps(orientation, indent=2) + "\n")
