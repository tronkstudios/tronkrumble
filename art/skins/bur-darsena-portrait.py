"""Paint the Dársena wardrobe over Bur's existing illustrated portrait."""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parents[2]
portrait = Image.open(ROOT / 'art/portraits/bur.png').convert('RGBA')
rgba = np.asarray(portrait)
original = rgba[..., :3].astype(np.float32) / 255
red, green, blue = original.transpose(2, 0, 1)
luma = .2126 * red + .7152 * green + .0722 * blue
canvas = original.copy()


def ramp(low, high, value):
    value = np.clip((value - low) / (high - low), 0, 1)
    return value * value * (3 - 2 * value)


def panel(*points):
    mask = Image.new('L', portrait.size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return np.asarray(mask.filter(ImageFilter.GaussianBlur(1)), dtype=np.float32) / 255


def paint(mask, shade, dark, light):
    low, high = np.array(dark) / 255, np.array(light) / 255
    dye = low + (high - low) * shade[..., None]
    canvas[:] += (dye - canvas) * mask[..., None]


ink = ramp(.13, .32, red)
crimson = ramp(.13, .31, red - green) * (1 - ramp(.21, .5, green)) * ink
vest = (
    panel((158, 413), (207, 428), (252, 451), (302, 475), (354, 517),
          (386, 549), (365, 591), (358, 650), (308, 688), (264, 700),
          (228, 682), (255, 633), (272, 594), (299, 566), (297, 537),
          (270, 512), (233, 491), (209, 482), (170, 459))
    + panel((432, 474), (474, 504), (494, 537), (527, 563), (502, 590),
            (476, 576), (451, 547), (433, 518))
)
cream = ramp(.33, .61, luma) * (1 - ramp(.17, .31, red - green))
paint(np.minimum(vest, 1) * cream, ramp(.42, .94, luma), (23, 72, 83), (108, 205, 194))

band = panel((1, 237), (41, 224), (80, 237), (168, 274), (224, 267),
             (335, 268), (394, 287), (384, 312), (329, 309), (258, 308),
             (207, 317), (142, 357), (67, 457), (18, 409), (0, 372))
paint(band * ramp(.18, .35, red) * (1 - ramp(.47, .65, red)), ramp(.25, .65, red), (21, 37, 45), (67, 108, 109))

sash = panel((269, 696), (335, 666), (416, 668), (449, 715), (483, 761),
             (282, 761), (267, 742))
paint(sash * crimson, ramp(.33, .94, red), (109, 43, 42), (223, 125, 73))

gloves = (
    panel((380, 542), (449, 524), (491, 547), (518, 587), (530, 628),
          (502, 678), (463, 697), (422, 695), (379, 670), (343, 647), (341, 604))
    + panel((16, 631), (64, 614), (122, 603), (172, 611), (200, 642),
            (213, 664), (253, 674), (297, 705), (322, 761), (0, 761), (0, 680))
)
paint(np.minimum(gloves, 1) * crimson, ramp(.32, .94, red), (13, 61, 76), (64, 180, 170))

painted = Image.fromarray(np.dstack((np.rint(canvas * 255).astype(np.uint8), rgba[..., 3])))
painted.thumbnail((504, 552), Image.Resampling.LANCZOS)
card = Image.new('RGBA', (512, 560))
card.alpha_composite(painted, ((card.width - painted.width) // 2, card.height - painted.height))
target = ROOT / 'public/skins/bur-darsena-card.webp'
target.parent.mkdir(parents=True, exist_ok=True)
card.save(target, quality=94, method=6, exact=True)
