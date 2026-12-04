"""Bake in-place combat clips on copies of the nine original rigs in Blender 4.x."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector

ROOT = Path(__file__).resolve().parents[1] / "public" / "models"
OUT = ROOT / "animated"
OUT.mkdir(exist_ok=True)
ROSTER = {
    # Style, lead side, stance width, stride, attack extension.
    "bronko": ("overhead", "R", .30, .65, .95),
    "pico": ("kick", "R", .14, 1.10, 1.16),
    "rusty": ("straight", "L", .25, .79, 1.13),
    "bur": ("kick", "L", .31, .68, .94),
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

    hip = bones["hip"]
    local_forward, local_up, local_left = (axis.inverted() @ v for v in (forward, up, left))
    shoulders = bones["Larm"].bone.head_local - bones["Rarm"].bone.head_local
    arm_left = (shoulders - local_up * shoulders.dot(local_up)).normalized()
    arm_forward = arm_left.cross(local_up)
    leg = sum((bones[side+"thigh"].bone.head_local - bones[side+"foot"].bone.head_local).length
              for side in ("L", "R")) / 2
    inverse_axes = {key: (axis @ bone.bone.matrix_local.to_quaternion()).inverted()
                    for key, bone in bones.items()}

    # Bur's bind pose has asymmetric soles. Measure the skinned mesh to level his runway contacts.
    sole_offsets = {"L": 0.0, "R": 0.0}
    sole_samples = {"L": [], "R": []}
    if name == "bur":
        sole_heights = {}
        for side in sole_offsets:
            foot = bones[side+"foot"].bone
            joint_names = {foot.name, *(joint.name for joint in foot.children_recursive)}
            heights = []
            for mesh in meshes:
                groups = {group.index for group in mesh.vertex_groups if group.name in joint_names}
                relative = rig.matrix_world.inverted() @ mesh.matrix_world
                indices = [vertex.index for vertex in mesh.data.vertices
                           if sum(link.weight for link in vertex.groups if link.group in groups) >= .62]
                if indices:
                    sole_samples[side].append((mesh, indices))
                    heights.extend(local_up.dot(relative @ mesh.data.vertices[index].co) for index in indices)
            if heights:
                sole_heights[side] = min(heights)
        if len(sole_heights) == 2:
            plane = min(sole_heights.values())
            sole_offsets = {side: (plane-height)/leg for side,height in sole_heights.items()}

    def ease(t):
        t = min(1, max(0, t))
        return t * t * (3 - 2 * t)

    def envelope(t, rise, hold, end):
        return ease(t / rise) if t < rise else 1 - ease((t - hold) / (end - hold))

    def pose(kind, t):
        wave = math.sin(math.tau * t)
        pulse = math.sin(math.pi * t)
        angles = {"chest": [.09, 0, sign * .15], "head": [-.055, 0, -sign * .14]}
        for side, s in (("L", 1), ("R", -1)):
            angles[side+"thigh"] = [.06, s * width * .25, 0]
            angles[side+"shin"] = [-.12, 0, 0]
        shift, drop, sway = .07, .065, sign * .025
        if name == "bur":
            drop += .138
            shift = .015
            sway = 0
            angles["chest"] = [.036, 0, sign * .06]
        ankles = {side: ((.17 if side == lead else -.15) * (.8 + width), 0.0, 0.0)
                  for side in ("L", "R")}
        if kind == "idle":
            drop += .009 * wave
            sway += .012 * wave
            angles["chest"][0] += .022 * wave
        elif kind in ("walk", "run"):
            running = kind == "run"
            stance = .47 if running else .63
            shift = .14 if running else .034
            drop = (.20 if running else .12) + (.038 if running else .020) * math.cos(2 * math.tau * t)
            if name == "bur":
                drop += .085
            sway = (.050 if running else .033) * wave
            angles["hip"] = [0, -.044 * wave, (-.17 if running else -.10) * wave]
            angles["chest"] = [.29 if running else .075, .05 * wave, (.17 if running else .10) * wave]
            angles["head"] = [-.10 if running else -.025, 0, -.05 * wave]
            for side, side_phase in (("L", 0), ("R", .5)):
                phase = (t + side_phase) % 1
                travel = (.66 if running else .41) * (.8 + stride * .22)
                if phase < stance:
                    ankle, lift = travel * (1 - 2 * phase / stance), 0
                    toe_roll = -.12 * ease((phase - stance * .75) / (stance * .25))
                else:
                    progress = (phase - stance) / (1 - stance)
                    ankle = travel * (2 * ease(progress) - 1)
                    step_height = .34 if running else (.21 if name == "bur" else .13)
                    lift = step_height * math.sin(math.pi * progress) ** 1.4
                    toe_roll = -.12 * (1 - ease(progress)) if name == "bur" else -.12 * math.cos(math.pi * progress)
                ankles[side] = (ankle, lift, toe_roll)
        elif kind == "jump":
            tuck = envelope(t, .35, .59, 1)
            drop = 0
            angles["chest"][0] += .22 * tuck
            angles[lead+"thigh"][0] += .91 * tuck
            angles[lead+"shin"][0] -= .67 * tuck
            angles[rear+"thigh"][0] -= .45 * tuck
            angles[rear+"shin"][0] -= .96 * tuck
        elif kind == "land":
            load = envelope(t, .22, .31, .87)
            drop += .17 * load
            shift += .09 * load
            angles["chest"][0] += .37 * load
            angles["head"][0] -= .20 * load
        elif kind in ("block", "parry"):
            strength = 1 if kind == "block" else envelope(t, .21, .29, .92)
            drop += .079 * strength
            shift += .035 * strength
            if kind == "parry":
                angles["chest"][2] += sign * .32 * strength
        elif kind in ("dodge", "hurt", "ko"):
            load = envelope(t, .22, .43, .95)
            drop += .20 * load
            shift += (.13 if kind == "dodge" else -.18) * load
            angles["hip"] = [0, .28 * load, sign * .20 * load]
            angles["chest"][0] += (.52 if kind == "dodge" else -.50) * load
            if kind == "ko":
                fall = ease(t / .88)
                drop = min(.79, .84 * fall)
                shift = -.35 * fall
                angles["hip"] = [-1.40 * fall, .29 * fall, -.08 * fall]
                angles[lead+"thigh"][0] = .42 * fall
                angles[rear+"shin"][0] = -.45 * fall
        elif kind in ("jab", "heavy", "intro"):
            heavy = kind != "jab"
            impact = .44 if heavy else .41
            windup = envelope(t, impact - .17, impact - .13, impact)
            hit = envelope(t, impact, impact + (.03 if heavy else .012), .96) * reach
            follow = envelope(max(0, t-impact), .14, .20, .52) if heavy else .22 * hit
            drop += .12 * windup - .032 * hit + .05 * follow
            shift += -.16 * windup + .26 * hit
            sway += sign * (-.09 * windup + .075 * hit)
            angles["hip"] = [.06 * hit, 0, sign * (.26 * hit - .35 * windup)]
            angles["chest"] = [.13 + .18 * hit, -sign * .12 * hit, sign * (.53 * hit - .42 * windup)]
            angles["head"] = [-.05 - .17 * hit, 0, -sign * (.51 * hit - .42 * windup)]
            if name == "rusty":
                angles["chest"][2] *= .61
                angles["head"][2] *= .61
            if style == "kick" and kind != "intro":
                lead_ankle, _, _ = ankles[lead]
                extension = (1.02 if heavy else .84) * hit
                ankle_lift = .28 * windup + (.76 if heavy else .54) * hit
                ankles[lead] = (lead_ankle + .11 * windup + extension, ankle_lift, -.30 * hit)
                angles["chest"][0] -= .38 * hit
                shift -= .13 * hit
                sway += sign * -.08 * (windup + hit)
            rear_ankle, _, _ = ankles[rear]
            ankles[rear] = (rear_ankle, 0, -.31 * hit)
            if kind == "intro":
                advance = ease((t-.22)/.23) * (1 - ease((t-.68)/.29))
                lead_ankle, _, _ = ankles[lead]
                ankles[lead] = (lead_ankle + .34 * advance,
                                .108 * math.sin(math.pi * advance), .06 * advance)
        return angles, Vector((shift, drop, sway)), ankles

    def arm_target(kind, t, side):
        front, down, lateral = .64, -.64, .40
        if side == lead:
            front += .06
            down += .06
        if kind in ("walk", "run"):
            running = kind == "run"
            phase = (t + (0 if side == "L" else .5)) % 1
            front = (.28 if running else .14) - (.42 if running else .23) * math.cos(math.tau * phase)
            down = (-.56 if running else -.79) - .07 * math.sin(math.tau * phase)
            lateral = .45
        elif kind == "jump":
            bent = envelope(t, .35, .59, 1)
            front += (.23 if side == lead else -.24) * bent
            down += .31 * bent
            lateral += .14 * bent
        elif kind in ("block", "parry"):
            strength = 1 if kind == "block" else envelope(t, .21, .29, .92)
            front += .18 * strength
            down += .36 * strength
            lateral -= .08 * strength
            if kind == "parry" and side == lead:
                front += .09 * strength
                lateral -= .10 * strength
        elif kind == "land":
            load = envelope(t, .22, .31, .87)
            lateral += .39 * load
            front -= .20 * load
        elif kind in ("dodge", "hurt", "ko"):
            load = envelope(t, .24, .45, .90) if kind != "ko" else ease(t/.82)
            front -= .47 * load
            down += .28 * load
            lateral += .48 * load
            if name == "burgor" and side == "R" and kind == "dodge":
                down -= .24 * load
            if name == "wartis" and side == "L" and kind == "ko":
                lateral += .13
        elif kind in ("jab", "heavy", "intro"):
            impact = .41 if kind == "jab" else .44
            chamber = envelope(t, impact - .17, impact - .13, impact)
            hit = envelope(t, impact, impact+.024, .97)
            if style == "kick" and kind != "intro":
                lateral += (.49 if side == lead else .23) * hit
                down += .32 * hit
                front -= .28 * hit
            elif side == lead or (style == "double" and kind == "heavy"):
                front += (.42 * hit - .43 * chamber) * reach
                down += .33 * hit + .13 * chamber
                lateral += .12 * chamber - .12 * hit
                if kind == "intro":
                    down += .03 * hit
                    front += .17 * hit
                elif style == "overhead" and kind == "heavy":
                    down += .99 * chamber - .14 * hit
                elif style in ("hook", "sweep", "elbow"):
                    lateral -= (.11 if style == "elbow" else .08) * hit
                    front -= (.48 if style == "elbow" else .26) * hit
                if name in ("burgor", "krakx"):
                    lateral += .26 * hit
                if name == "rexx":
                    lateral += .18 * hit
                if name == "rusty":
                    lateral += .58 * hit
                    front += .14 * hit
                    down -= .15 * hit
            else:
                down += .24 * hit
                lateral += .12 * hit
        # Pad the target from each shoulder for the asymmetry and proportions of the skin.
        if name == "bur" and side == "L":
            front += .06
            lateral += .12
        if name == "pico":
            down -= .18
            lateral += .19
        if name == "krakx" and side == "L":
            front += .10
            lateral += .12
        if name == "rusty" and side == "L":
            front += .08
        return front, down, lateral

    def chain_pose(first, mid, last, goal, bend, final_orientation=None):
        cache = {}

        def base_matrix(bone):
            if bone.parent is None:
                return bone.bone.matrix_local
            return matrix(bone.parent) @ bone.parent.bone.matrix_local.inverted() @ bone.bone.matrix_local

        def matrix(bone):
            if bone.name not in cache:
                cache[bone.name] = base_matrix(bone) @ bone.matrix_basis
            return cache[bone.name]

        def aim(bone, child, at):
            current = matrix(bone)
            origin = current.translation
            end = current @ (bone.bone.matrix_local.inverted() @ child.bone.head_local)
            delta = (end - origin).rotation_difference(at - origin)
            rotation = Matrix.Translation(origin) @ delta.to_matrix().to_4x4() @ Matrix.Translation(-origin)
            bone.rotation_quaternion = (base_matrix(bone).inverted() @ rotation @ current).to_quaternion()
            cache.pop(bone.name, None)

        origin = matrix(first).translation
        ab = (mid.bone.head_local - first.bone.head_local).length
        bc = (last.bone.head_local - mid.bone.head_local).length
        target = goal(origin, ab + bc)
        direction = (target - origin).normalized()
        distance = min((target - origin).length, (ab + bc) * .992)
        distance = max(distance, abs(ab - bc) + (ab + bc) * .004)
        target = origin + distance * direction
        pole = (bend - direction * direction.dot(bend)).normalized()
        along = (ab*ab + distance*distance - bc*bc) / (2 * distance)
        joint = origin + direction * along + pole * math.sqrt(max(0, ab*ab - along*along))
        aim(first, mid, joint)
        aim(mid, last, target)
        if final_orientation is not None:
            last.rotation_quaternion = base_matrix(last).to_quaternion().inverted() @ final_orientation

    def leg_pose(side, stride, lift, roll):
        thigh, shin, foot = (bones[side+k] for k in ("thigh", "shin", "foot"))
        target = foot.bone.head_local + leg * (local_forward * stride + local_up * lift)
        alignment = Quaternion(local_left, roll) @ foot.bone.matrix_local.to_quaternion()
        chain_pose(thigh, shin, foot, lambda _root, _length: target, local_forward, alignment)

    def arm_pose(kind, t, side):
        upper, fore, hand = (bones[side+k] for k in ("arm", "fore", "hand"))
        direction = 1 if side == "L" else -1
        front, down, lateral = arm_target(kind, t, side)
        outward = arm_left * direction
        elbow_space = .65
        if side == lead:
            elbow_space = {"krakx": .88, "rusty": 1.15}.get(name, elbow_space)
        bend = outward * elbow_space - local_up * .83 - arm_forward * .21
        goal = arm_forward * front + local_up * down + outward * lateral
        # The pole gives the elbow its silhouette. Keep a small roll from the underlying pose.
        upper.rotation_quaternion = Quaternion(inverse_axes[side+"arm"] @ forward, direction * -.09)
        fore.rotation_quaternion = Quaternion()
        chain_pose(upper, fore, hand, lambda root, length: root + length * goal, bend)

    def apply_pose(kind, t):
        offsets, body, ankles = pose(kind, t)
        for key, bone in bones.items():
            inverse = inverse_axes[key]
            x, y, z = offsets.get(key, (0, 0, 0))
            bone.rotation_mode = "QUATERNION"
            bone.rotation_quaternion = (Quaternion(inverse @ up, z)
                                        @ Quaternion(inverse @ forward, y)
                                        @ Quaternion(inverse @ left, x))
        hip.location = leg * (hip.bone.matrix_local.to_quaternion().inverted()
                              @ (local_forward * body.x - local_up * body.y + local_left * body.z))
        if kind not in ("jump", "ko"):
            for side, (travel, lift, roll) in ankles.items():
                leg_pose(side, travel, lift + sole_offsets[side], roll)
        for side in ("L", "R"):
            arm_pose(kind, t, side)

    if all(sole_samples.values()):
        inverse_world = rig.matrix_world.inverted()
        for _ in range(6):
            apply_pose("idle", 0)
            bpy.context.view_layer.update()
            graph = bpy.context.evaluated_depsgraph_get()
            heights = {}
            for side, entries in sole_samples.items():
                samples = []
                for mesh, indices in entries:
                    model = mesh.evaluated_get(graph)
                    relative = inverse_world @ model.matrix_world
                    samples.extend(local_up.dot(relative @ model.data.vertices[index].co) for index in indices)
                heights[side] = min(samples)
            plane = min(heights.values())
            if max(heights.values()) - plane < .017 * leg:
                break
            for side, height in heights.items():
                sole_offsets[side] -= (height - plane) / leg

    durations = {"idle": 76, "walk": 31, "run": 20, "jump": 24, "land": 13, "block": 20, "parry": 18,
                 "dodge": 15, "hurt": 12, "ko": 24, "jab": 24, "heavy": 30}
    if name == "bronko":
        durations["intro"] = 36
    data = rig.animation_data_create()
    for kind, duration in durations.items():
        action = bpy.data.actions.new(kind)
        data.action = action
        previous = {}
        spacing = 1 if name == "bur" else 2
        for frame in sorted(set(range(1, duration+2, spacing)) | {duration+1, 1 + round(duration*.44)}):
            t = (frame-1)/duration
            apply_pose(kind, t)
            for bone in bones.values():
                rotation = bone.rotation_quaternion.copy()
                if bone.name in previous:
                    rotation.make_compatible(previous[bone.name])
                bone.rotation_quaternion = previous[bone.name] = rotation
                bone.keyframe_insert("rotation_quaternion", frame=frame, group=bone.name)
            hip.keyframe_insert("location", frame=frame, group=hip.name)
        data.action = None
        track = data.nla_tracks.new()
        track.name = kind
        track.strips.new(kind, 1, action)
        track.mute = True
    hip.location = Vector()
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
