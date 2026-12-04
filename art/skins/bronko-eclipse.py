"""Repaint Bronko's UV0 base color and illustrated bust from the original art.

From the repository root, run python art/skins/bronko-eclipse.py.
Requires Pillow, NumPy and SciPy.
"""

from io import BytesIO
from pathlib import Path
import json
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt


ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / "public/models/animated/bronko.glb"
OUTPUT = ROOT / "public/skins/bronko-eclipse.webp"
PORTRAIT = ROOT / "art/portraits/bronko.png"
CARD = ROOT / "public/skins/bronko-eclipse-card.webp"


def read_model():
    glb = MODEL.read_bytes()
    json_size = struct.unpack_from("<I", glb, 12)[0]
    document = json.loads(glb[20:20 + json_size])
    blob = memoryview(glb)[28 + json_size:]

    def buffer_view(index):
        entry = document["bufferViews"][index]
        start = entry.get("byteOffset", 0)
        return blob[start:start + entry["byteLength"]]

    def accessor(index, dtype, columns):
        entry = document["accessors"][index]
        data = np.frombuffer(buffer_view(entry["bufferView"]), dtype=dtype, count=entry["count"] * columns,
                             offset=entry.get("byteOffset", 0))
        return data.reshape(-1, columns)

    primitive = document["meshes"][0]["primitives"][0]
    attrs = primitive["attributes"]
    uv = accessor(attrs["TEXCOORD_0"], "<f4", 2)
    position = accessor(attrs["POSITION"], "<f4", 3)
    normal = accessor(attrs["NORMAL"], "<f4", 3)
    triangles = accessor(primitive["indices"], "<u2", 1).reshape(-1, 3)
    material = document["materials"][primitive["material"]]["pbrMetallicRoughness"]
    source = document["textures"][material["baseColorTexture"]["index"]]["source"]
    atlas = Image.open(BytesIO(buffer_view(document["images"][source]["bufferView"]))).convert("RGB")
    return atlas, uv, np.column_stack((position, normal[:, 2])), triangles


def rasterize_uv(uv, attributes, triangles, width, height):
    """Interpolate model-space data over all atlas islands, including tiny seams."""
    coords = uv * np.array([width, height], np.float32) - .5
    result = np.zeros((height, width, attributes.shape[1]), np.float32)
    covered = np.zeros((height, width), bool)
    for indices in triangles:
        triangle = coords[indices]
        low = np.maximum(0, np.ceil(triangle.min(axis=0)).astype(int))
        high = np.minimum([width, height], np.floor(triangle.max(axis=0)).astype(int) + 1)
        if np.any(low >= high):
            continue
        start, middle, end = triangle
        ab = middle - start
        ac = end - start
        area = ab[0] * ac[1] - ab[1] * ac[0]
        if abs(area) < 1e-8:
            continue
        u, v = np.meshgrid(np.arange(low[0], high[0]), np.arange(low[1], high[1]))
        qx, qy = u - start[0], v - start[1]
        b = (qx * ac[1] - qy * ac[0]) / area
        c = (ab[0] * qy - ab[1] * qx) / area
        inside = (b >= -1e-5) & (c >= -1e-5) & (b + c <= 1 + 1e-5)
        a0, a1, a2 = attributes[indices]
        result[v[inside], u[inside]] = a0 + b[inside, None] * (a1 - a0) + c[inside, None] * (a2 - a0)
        covered[v[inside], u[inside]] = True
    return result, covered


def smooth(low, high, value):
    factor = np.clip((value - low) / (high - low), 0, 1)
    return factor * factor * (3 - 2 * factor)


def mix(original, color, weight):
    weight = np.asarray(weight, dtype=np.float32)[..., None]
    return original + (np.asarray(color, dtype=np.float32) - original) * weight


def colors_for(gray, stops):
    # Near-black, deep shade, midtone and lit material preserve the baked lighting.
    channels = [[color[channel] / 255 for _, color in stops] for channel in range(3)]
    return np.stack([np.interp(gray, [point for point, _ in stops], values) for values in channels], axis=-1).astype(np.float32)


COBALT = [(0, (8, 12, 31)), (.20, (20, 32, 75)), (.43, (31, 65, 155)), (.62, (55, 108, 214)), (.83, (102, 156, 239)), (1, (160, 201, 255))]
INDIGO = [(0, (9, 10, 25)), (.25, (32, 27, 73)), (.50, (74, 58, 143)), (.74, (124, 101, 193)), (1, (177, 152, 226))]
NIGHT = [(0, (5, 10, 21)), (.23, (16, 26, 54)), (.52, (28, 54, 91)), (.77, (52, 94, 135)), (1, (115, 156, 179))]
GLACIER = [(0, (9, 22, 38)), (.28, (23, 68, 89)), (.62, (89, 169, 178)), (.86, (189, 229, 222)), (1, (248, 249, 225))]
SILVER = [(0, (15, 24, 42)), (.28, (48, 69, 92)), (.53, (105, 144, 158)), (.73, (176, 202, 202)), (1, (244, 243, 224))]


def eclipse_marks(colored, gray, x, y, z, nz):
    # The left and right gloves share a seal centered around the raised X.
    # Project in rest space to make the crescent cross atlas seams cleanly.
    u = (np.abs(x) - np.where(x < 0, .385, .379)) * 1.18
    v = y - np.where(x < 0, .349, .354)
    outer = np.hypot(u, v)
    inner = np.hypot(u - .012, v - .019)
    front = smooth(.19, .40, nz) * smooth(.050, .090, z)
    underpaint = (1 - smooth(.061, .065, outer)) * smooth(.039, .043, inner)
    crescent = (1 - smooth(.058, .060, outer)) * smooth(.044, .046, inner)
    edge = (1 - smooth(.055, .058, outer)) * smooth(.044, .046, inner)
    glow = smooth(.18, .32, gray)
    colored = mix(colored, (.023, .079, .145), front * underpaint * .86)
    colored = mix(colored, (.20, .58, .69), front * crescent * (.38 + .53 * glow))
    colored = mix(colored, (.74, .94, .88), front * edge * (.43 + .51 * glow))
    star_distance = np.abs(u + .032) + 1.3 * np.abs(v - .047)
    star = (1 - smooth(.006, .009, star_distance)) * front
    return mix(colored, (.91, .87, .64), star * .91)


def recolor(base, geometry):
    x, y, z, nz = geometry.transpose(2, 0, 1)
    r, g, b = base.transpose(2, 0, 1)
    gray = .303 * r + .507 * g + .190 * b
    side = np.abs(x)
    glove = smooth(.175, .205, side) * smooth(.17, .22, y) * (1 - smooth(.48, .55, y))
    shoes = 1 - smooth(.139, .190, y)
    shorts = smooth(.208, .272, y) * (1 - smooth(.47, .51, y)) * (1 - smooth(.22, .29, side))
    wrap = smooth(.095, .116, side) * (1 - smooth(.228, .252, side)) * smooth(.526, .549, y) * (1 - smooth(.626, .646, y))
    band_low = np.where((x < -.10) & (z < .01), .755, .795)
    headband = smooth(band_low, band_low + .023, y) * (1 - smooth(.899, .927, y)) * (1 - smooth(.118, .145, z))
    red = smooth(.031, .110, r - g) * smooth(.021, .088, r - b)
    red_cloth = red * smooth(.51, .80, (r - g) / np.maximum(r - b, .015))
    blue = smooth(.02, .087, b - r) * (1 - smooth(.006, .058, r - g))
    gold = smooth(.073, .146, g - b) * smooth(.10, .23, r - b) * smooth(.007, .063, r - g)
    belt = smooth(.363, .398, y) * (1 - smooth(.468, .488, y)) * (1 - smooth(.195, .23, side))
    trim = np.maximum.reduce((glove, shoes, belt))

    colored = mix(base, colors_for(gray, NIGHT), shorts * blue)
    colored = mix(colored, colors_for(gray, COBALT), red_cloth * glove)
    colored = mix(colored, colors_for(gray, INDIGO), red_cloth * np.maximum(shoes, headband))
    colored = mix(colored, colors_for(gray, GLACIER), red_cloth * wrap)
    colored = mix(colored, colors_for(gray, SILVER), gold * trim)

    # Keep the wraps and existing cross stitching pale above the cobalt.
    pale = smooth(.41, .67, gray) * (1 - smooth(.04, .16, np.maximum.reduce((r, g, b)) - np.minimum.reduce((r, g, b))))
    colored = mix(colored, colors_for(gray, GLACIER), pale * glove * .50)
    colored = mix(colored, colors_for(gray, GLACIER), pale * shorts * .38)
    return eclipse_marks(colored, gray, x, y, z, nz)


def export_texture():
    atlas, uv, attributes, triangles = read_model()
    width, height = atlas.size
    geometry, covered = rasterize_uv(uv, attributes, triangles, width, height)
    base = np.asarray(atlas, dtype=np.float32) / 255
    recolored = recolor(base, geometry)
    # Pad the island edge so bilinear filtering doesn't sample the original hues.
    distances, indices = distance_transform_edt(~covered, return_indices=True)
    border = (~covered) & (distances <= 5)
    recolored[border] = recolored[indices[0][border], indices[1][border]]
    recolored[~(covered | border)] = base[~(covered | border)]
    result = Image.fromarray(np.uint8(np.rint(255 * np.clip(recolored, 0, 1))))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    result.save(OUTPUT, 'WEBP', quality=91, method=6)


def region(size, outline):
    mask = Image.new('L', size)
    ImageDraw.Draw(mask).polygon(outline, fill=255)
    return np.asarray(mask.filter(ImageFilter.GaussianBlur(radius=1.5)), dtype=np.float32) / 255


def engrave(colored, gray, x, y, center, handedness):
    u = (x - center[0]) * handedness
    v = (center[1] - y) * 1.07
    outer = np.hypot(u, v)
    inner = np.hypot(u - 8, v - 13)
    enamel = (1 - smooth(43, 45, outer)) * smooth(31, 33, inner)
    shadow = (1 - smooth(45, 48, outer)) * smooth(29, 32, inner)
    bright = (1 - smooth(40, 43, outer)) * smooth(33, 35, inner)
    shine = .61 + .39 * smooth(.18, .4, gray)
    colored = mix(colored, (.031, .059, .16), shadow * .84)
    colored = mix(colored, (.20, .58, .69), enamel * shine)
    colored = mix(colored, (.74, .94, .88), bright * shine)

    long, short = (u + v) * .707, (u - v) * .707
    patch = np.maximum(
        (1 - smooth(16, 17.5, abs(long))) * (1 - smooth(4.5, 6, abs(short))),
        (1 - smooth(16, 17.5, abs(short))) * (1 - smooth(4.5, 6, abs(long))),
    )
    underlay = np.maximum(
        (1 - smooth(17, 18.5, abs(long - 1))) * (1 - smooth(6, 8, abs(short + 1))),
        (1 - smooth(17, 18.5, abs(short + 1))) * (1 - smooth(6, 8, abs(long - 1))),
    )
    colored = mix(colored, (.025, .09, .18), underlay * .76)
    colored = mix(colored, (.74, .88, .91), patch * .88)
    star_distance = np.abs(u + 21) + 1.3 * np.abs(v - 34)
    star = (1 - smooth(4, 6, star_distance))
    return mix(colored, (.91, .87, .64), star)


def export_card():
    original = Image.open(PORTRAIT).convert('RGBA')
    data = np.asarray(original, dtype=np.float32) / 255
    base = data[..., :3]
    r, g, b = base.transpose(2, 0, 1)
    gray = .303 * r + .507 * g + .190 * b
    size = original.size
    red = smooth(.055, .103, r - g) * smooth(.033, .117, r - b)
    saturated_red = red * smooth(.70, .85, (r - g) / np.maximum(r - b, .015))
    blue = smooth(.022, .095, b - r) * (1 - smooth(.006, .058, r - g))
    gold = smooth(.033, .096, g - b) * smooth(.11, .26, r - b) * smooth(.014, .069, r - g)
    y, x = np.indices(data.shape[:2], dtype=np.float32)
    visible = smooth(.063, .158, gray)
    # These traced regions protect the skin, horn and warm cloth highlights in the source art.
    band = region(size, [
        (69, 185), (137, 141), (283, 125), (399, 127), (411, 156), (395, 193), (365, 207),
        (268, 185), (213, 230), (171, 264), (88, 291), (108, 237), (41, 207),
    ])
    left_glove = region(size, [
        (3, 464), (66, 420), (88, 387), (155, 366), (218, 371), (270, 411), (285, 468),
        (274, 536), (237, 573), (157, 607), (78, 618), (22, 602), (5, 552),
    ])
    right_glove = region(size, [
        (348, 386), (423, 331), (497, 340), (554, 374), (570, 431), (570, 496), (552, 535),
        (561, 569), (521, 617), (447, 642), (412, 620), (415, 575), (416, 543), (381, 524),
        (361, 506), (349, 485), (339, 472),
    ])
    gloves = np.maximum(left_glove, right_glove)
    left_leather = region(size, [
        (59, 469), (93, 410), (154, 381), (214, 385), (257, 424), (273, 466),
        (262, 523), (218, 569), (167, 589), (93, 575), (57, 538),
    ])
    right_leather = region(size, [
        (346, 425), (366, 382), (424, 350), (486, 346), (535, 371), (557, 426),
        (561, 488), (537, 537), (477, 565), (431, 555), (379, 525), (352, 484),
    ])
    glove_leather = np.maximum(left_leather, right_leather)
    towel = region(size, [
        (214, 361), (258, 370), (289, 398), (304, 425), (326, 486),
        (287, 505), (280, 479), (250, 439), (231, 411),
    ])
    belt = region(size, [
        (169, 605), (201, 578), (268, 589), (310, 598), (361, 597), (402, 579),
        (425, 606), (422, 644), (357, 675), (287, 680), (242, 651), (198, 650),
    ])
    shorts = smooth(625, 653, y) * (1 - smooth(.1, .2, r - b))
    shorts_stripe = region(size, [(102, 683), (147, 625), (173, 624), (197, 632), (165, 683)])

    converted = mix(base, colors_for(gray, NIGHT), shorts * blue)
    converted = mix(converted, colors_for(gray, GLACIER), saturated_red * shorts_stripe * (1 - belt))
    converted = mix(converted, colors_for(gray, GLACIER), saturated_red * towel)
    converted = mix(converted, colors_for(gray, INDIGO), saturated_red * band)
    converted = mix(converted, colors_for(gray, COBALT), visible * gloves * np.maximum(saturated_red, .94 * gold * glove_leather))
    converted = mix(converted, colors_for(gray, SILVER), gold * belt)
    converted = engrave(converted, gray, x, y, (162, 479), 1)
    converted = engrave(converted, gray, x, y, (453, 449), -1)

    art = Image.fromarray(np.uint8(np.rint(255 * np.clip(np.dstack((converted, data[..., 3])), 0, 1))))
    size = (512, 560)
    art.thumbnail((496, 544), Image.Resampling.LANCZOS)
    card = Image.new('RGBA', size)
    card.alpha_composite(art, ((size[0] - art.width) // 2, size[1] - art.height - 2))
    card.save(CARD, 'WEBP', quality=94, method=6)


if __name__ == '__main__':
    export_texture()
    export_card()
