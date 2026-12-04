"""Build Bur's Dársena skin from the exported diffuse texture and the original UVs.

Run with Python, NumPy, Pillow and SciPy from any directory. The source GLB is read only.
"""

import io
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt


ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "public/models/animated"
OUTPUT = ROOT / "public/skins/bur-darsena.webp"


def load_source():
    glb = (MODELS / "bur.glb").read_bytes()
    json_length, json_tag = struct.unpack_from("<I4s", glb, 12)
    bin_length, bin_tag = struct.unpack_from("<I4s", glb, 20 + json_length)
    if (json_tag, bin_tag) != (b"JSON", b"BIN\x00"):
        raise ValueError("Formato GLB inesperado")
    data = json.loads(glb[20:20 + json_length])
    binary = memoryview(glb)[28 + json_length:28 + json_length + bin_length]

    def view_bytes(index):
        view = data["bufferViews"][index]
        start = view.get("byteOffset", 0)
        return binary[start:start + view["byteLength"]]

    def values(index, kind, components):
        accessor = data["accessors"][index]
        dtype = np.dtype(kind)
        view = data["bufferViews"][accessor["bufferView"]]
        return np.ndarray((accessor["count"], components), dtype,
                          buffer=view_bytes(accessor["bufferView"]),
                          offset=accessor.get("byteOffset", 0),
                          strides=(view.get("byteStride", components * dtype.itemsize), dtype.itemsize))

    primitive, = data["meshes"][0]["primitives"]
    material = data["materials"][primitive["material"]]["pbrMetallicRoughness"]
    texture = material["baseColorTexture"]
    if texture.get("texCoord", 0) != 0:
        raise ValueError("La textura base ya no usa UV0")
    image = data["images"][data["textures"][texture["index"]]["source"]]
    source = Image.open(io.BytesIO(view_bytes(image["bufferView"]))).convert("RGB")
    attrs = primitive["attributes"]
    position = values(attrs["POSITION"], "<f4", 3)
    uv = values(attrs["TEXCOORD_0"], "<f4", 2)
    joint_type = data["accessors"][attrs["JOINTS_0"]]["componentType"]
    joints = values(attrs["JOINTS_0"], {5121: "u1", 5123: "<u2"}[joint_type], 4)
    weights = values(attrs["WEIGHTS_0"], "<f4", 4)
    skin, = data["skins"]
    names = [data["nodes"][index]["name"].lower() for index in skin["joints"]]
    regions = []
    for parts in (("shoulder", "arm", "hand"), ("leg", "foot", "toe"), ("head", "neck")):
        group = np.array([any(part in name for part in parts) for name in names])
        regions.append((weights * group[joints]).sum(axis=1))
    index_type = data["accessors"][primitive["indices"]]["componentType"]
    indices = values(primitive["indices"], {5123: "<u2", 5125: "<u4"}[index_type], 1).reshape(-1, 3)
    return source, position, np.column_stack(regions), uv, indices


def position_atlas(size, positions, uvs, indices):
    """Interpolate model-space points onto texels, then pad each island for filtering."""
    width, height = size
    uv = uvs * np.array([width, height], dtype=np.float32) - .5
    atlas = np.zeros((height, width, positions.shape[1]), dtype=np.float32)
    covered = np.zeros((height, width), dtype=bool)
    for triangle in indices:
        a, b, c = uv[triangle]
        low_x, low_y = np.maximum(0, np.ceil([a, b, c]).min(axis=0)).astype(int)
        high_x, high_y = np.minimum([width - 1, height - 1], np.floor([a, b, c]).max(axis=0)).astype(int)
        if low_x > high_x or low_y > high_y:
            continue
        edge_b, edge_c = b - a, c - a
        det = edge_b[0] * edge_c[1] - edge_b[1] * edge_c[0]
        if abs(det) < 1e-8:
            continue
        row, col = np.ogrid[low_y:high_y + 1, low_x:high_x + 1]
        dx, dy = col - a[0], row - a[1]
        weight_b = (dx * edge_c[1] - dy * edge_c[0]) / det
        weight_c = (dy * edge_b[0] - dx * edge_b[1]) / det
        weight_a = 1 - weight_b - weight_c
        inside = (weight_a >= 0) & (weight_b >= 0) & (weight_c >= 0)
        pa, pb, pc = positions[triangle]
        atlas[low_y:high_y + 1, low_x:high_x + 1][inside] = (
            weight_a[inside, None] * pa + weight_b[inside, None] * pb + weight_c[inside, None] * pc
        )
        covered[low_y:high_y + 1, low_x:high_x + 1] |= inside

    distance, (near_y, near_x) = distance_transform_edt(~covered, return_indices=True)
    border = (~covered) & (distance <= 8)
    atlas[border] = atlas[near_y[border], near_x[border]]
    return atlas, covered | border


def ramp(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def shade(shadow, light, tone):
    return np.array(shadow, dtype=np.float32) + tone[..., None] * (
        np.array(light, dtype=np.float32) - np.array(shadow, dtype=np.float32)
    )


def blend(base, color, mask):
    base += (color - base) * mask[..., None]


def paint(rgb, atlas):
    x, y, depth, arm, leg, head = atlas.T
    r, g, b = rgb.T
    luma = .2126 * r + .7152 * g + .0722 * b
    crimson = ramp(.12, .29, r - g) * ramp(.24, .45, r) * (1 - ramp(.22, .39, g))
    dark = (1 - ramp(.27, .45, r)) * (1 - ramp(.25, .48, luma))
    front = ramp(.015, .07, depth)
    back = 1 - ramp(-.085, -.045, depth)
    canvas = rgb.copy()

    midnight_leather = shade((.057, .108, .153), (.275, .385, .43), ramp(.08, .45, luma))
    trousers = ramp(.30, .67, leg) * (1 - ramp(.43, .58, y))
    blend(canvas, midnight_leather, dark * trousers)

    jacket_dye = shade((.055, .185, .231), (.218, .594, .612), ramp(.25, .87, luma))
    torso = (1 - ramp(.25, .55, arm + leg + .76 * head)) * (1 - ramp(.16, .225, abs(x + .043)))
    vest = torso * ramp(.353, .418, y) * (1 - ramp(.556, .582, y)) * (1 - crimson)
    blend(canvas, jacket_dye, vest)
    # A warmer edge where the two ivory lapels meet the jacket fabric.
    lapel_x = abs(x + .069) - (.025 + .66 * np.maximum(y - .45, 0))
    lapel = 1 - ramp(.012, .023, abs(lapel_x))
    lapel *= front * vest * ramp(.445, .475, y) * (1 - ramp(.550, .581, y))
    linen = shade((.57, .352, .20), (.985, .899, .707), ramp(.31, .87, luma))
    blend(canvas, linen, lapel)

    # The existing red wrist leather and waist sash become dyed sailing gear.
    glove = ramp(.34, .68, arm) * crimson
    sea_glove = shade((.029, .204, .270), (.278, .745, .704), ramp(.32, .94, r))
    blend(canvas, sea_glove, glove)
    copper = shade((.320, .139, .120), (.910, .547, .343), ramp(.32, .95, r))
    belt = front * (1 - ramp(.25, .50, arm + head)) * (1 - ramp(.105, .17, abs(x + .044)))
    belt *= ramp(.24, .30, y) * (1 - ramp(.44, .475, y))
    blend(canvas, copper, crimson * belt)
    # The low feathers carry leg weights too, so depth keeps the tail red.
    ankle_wrap = crimson * ramp(.45, .80, leg) * (1 - ramp(.26, .32, y)) * ramp(-.189, -.151, depth)
    blend(canvas, copper, ankle_wrap)

    canvas_band = ramp(.63, .85, head) * dark * ramp(.70, .729, y) * (1 - ramp(.770, .805, y))
    blend(canvas, midnight_leather, canvas_band * .90)

    # Compass patch and wings projected over the back before being baked to UV0.
    dx, dy = x + .110, y - .510
    radius = np.hypot(dx, dy)
    badge = back * (1 - ramp(.32, .62, arm + leg + head)) * (1 - crimson)
    wing = (.044 < abs(dx)) & (abs(dx) < .069) & (abs(dy - .28 * (abs(dx) - .044)) < .008)
    trim = shade((.42, .20, .117), (.890, .597, .336), ramp(.32, .82, luma))
    ink = shade((.035, .105, .149), (.112, .246, .285), ramp(.32, .82, luma))
    blend(canvas, ink, badge * (1 - ramp(.044, .047, radius)))
    blend(canvas, trim, badge * np.maximum(wing, ramp(.037, .039, radius) * (1 - ramp(.044, .047, radius))))
    north = np.maximum(0, .014 * (1 - abs(dy) / .032))
    needle = (1 - ramp(north, north + .0013, abs(dx + .18 * dy))) * (1 - ramp(.031, .034, abs(dy)))
    blend(canvas, linen, badge * needle * ramp(-.005, .006, dy))
    blend(canvas, trim, badge * needle * (1 - ramp(-.004, .008, dy)))
    cross = (abs(dx) > .018) & (abs(dx) < .030) & (abs(dy) < .0025)
    blend(canvas, linen, badge * cross)
    return canvas


def main():
    source, positions, regions, uvs, indices = load_source()
    # The shoulders are turned relative to the runtime orientation in the bind pose.
    angle = json.loads((MODELS / "orientation.json").read_text())["bur"] + .50
    cosine, sine = np.cos(angle), np.sin(angle)
    turned = positions @ np.array([[cosine, 0, sine], [0, 1, 0], [-sine, 0, cosine]], dtype=np.float32)
    atlas, used = position_atlas(source.size, np.column_stack((turned, regions)), uvs, indices)
    rgb = np.asarray(source, dtype=np.float32)[used] / 255
    output = np.asarray(source, dtype=np.uint8).copy()
    output[used] = np.rint(np.clip(paint(rgb, atlas[used]), 0, 1) * 255).astype(np.uint8)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(output).save(OUTPUT, format="WEBP", quality=93, method=6)
    print(f"{OUTPUT.name}: {source.width} × {source.height}, {OUTPUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
