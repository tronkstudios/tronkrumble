"""Draw the bespoke TRONK RUMBLE wordmark as a transparent production PNG."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

# Letter contours on a 60 x 74 grid. Subsequent contours open counters.
GLYPHS = {
    "T": [[(2,0),(64,0),(64,15),(43,15),(43,69),(37,74),(21,74),(21,15),(2,15)]],
    "R": [[(2,6),(8,0),(54,0),(65,11),(65,35),(54,44),(68,74),(46,74),(34,48),(22,48),(22,74),(2,74)],
          [(22,14),(44,14),(47,18),(47,31),(43,35),(22,35)]],
    "O": [[(2,10),(12,0),(55,0),(65,10),(65,62),(54,74),(13,74),(2,63)],
          [(21,20),(26,15),(40,15),(46,21),(46,52),(41,58),(26,58),(21,53)]],
    "N": [[(2,6),(8,0),(24,0),(47,39),(47,0),(65,0),(65,74),(48,74),(21,33),(21,74),(2,74)]],
    "K": [[(2,6),(8,0),(22,0),(22,28),(45,0),(68,0),(38,34),(68,74),(45,74),(22,44),(22,74),(2,74)]],
    "U": [[(2,0),(21,0),(21,52),(27,58),(40,58),(46,52),(46,0),(65,0),(65,62),(54,74),(13,74),(2,62)]],
    "M": [[(2,6),(8,0),(22,0),(42,28),(61,0),(80,0),(80,74),(62,74),(62,30),(42,58),(21,31),(21,74),(2,74)]],
    "B": [[(2,6),(8,0),(54,0),(64,11),(64,28),(57,35),(67,45),(67,62),(56,74),(2,74)],
          [(21,13),(43,13),(47,17),(47,26),(43,30),(21,30)],
          [(21,43),(45,43),(50,48),(50,56),(45,61),(21,61)]],
    "L": [[(2,5),(8,0),(22,0),(22,57),(58,57),(58,69),(52,74),(2,74)]],
    "E": [[(2,6),(8,0),(61,0),(61,15),(21,15),(21,29),(54,29),(54,44),(21,44),(21,58),(61,58),(61,68),(55,74),(2,74)]],
}
S = 3
SIZE = (520 * S, 214 * S)

def render(text, start_x, start_y, scale, palette):
    mask = Image.new("L", SIZE)
    draw = ImageDraw.Draw(mask)
    cursor = start_x
    for char in text:
        glyph = GLYPHS[char]
        for i, contour in enumerate(glyph):
            draw.polygon([((cursor + (x + (74-y)*.15)*scale)*S, (start_y + y*scale)*S)
                          for x, y in contour], fill=255 if i == 0 else 0)
        cursor += (max(x for x, _ in glyph[0]) + 3) * scale
    face = Image.new("RGBA", SIZE)
    for offset in range(10, -1, -1):
        layer = Image.new("L", SIZE)
        layer.paste(mask, (-2*offset, offset*S))
        layer = layer.filter(ImageFilter.MaxFilter(11 if offset == 10 else 7))
        ink = Image.new("RGBA", SIZE, "#3a1718" if offset == 10 else "#9b3625")
        face.alpha_composite(Image.composite(ink, Image.new("RGBA", SIZE), layer))
    border = mask.filter(ImageFilter.MaxFilter(13))
    face.alpha_composite(Image.composite(Image.new("RGBA", SIZE, "#351517"), Image.new("RGBA", SIZE), border))
    gradient = Image.new("RGBA", SIZE)
    band = ImageDraw.Draw(gradient)
    for y in range(int(start_y*S), min(SIZE[1], 2+int((start_y+74*scale)*S))):
        t = min(1, (y/S-start_y)/(74*scale))
        color = tuple(int(a+(b-a)*t) for a,b in zip(*palette))
        band.line((0,y,SIZE[0],y), fill=(*color,255))
    face.alpha_composite(Image.composite(gradient, Image.new("RGBA", SIZE), mask))
    inset = Image.new("L", SIZE)
    inset.paste(mask, (0, 3*S))
    highlight = ImageChops.subtract(mask, inset)
    face.alpha_composite(Image.composite(Image.new("RGBA", SIZE, "#ffefd1"), Image.new("RGBA", SIZE), highlight))
    return face

logo = render("TRONK", 26, 10, 1.05, ((255,248,226),(232,167,108)))
logo.alpha_composite(render("RUMBLE", 18, 92, 1.13, ((255,206,106),(255,107,48))))
logo = logo.crop(logo.getbbox())
logo.save(Path(__file__).resolve().parents[1] / "public" / "brand" / "rumble.png", optimize=True)

icon = render("R", 160, 25, 1.82, ((255,225,164),(255,108,49)))
icon = icon.crop(icon.getbbox())
icon.thumbnail((171,171), Image.Resampling.LANCZOS)
badge = Image.new("RGBA", (192,192))
paint = ImageDraw.Draw(badge)
paint.rounded_rectangle((1,1,190,190), radius=37, fill="#291715", outline="#9e5533", width=4)
badge.alpha_composite(icon, ((192-icon.width)//2,(192-icon.height)//2))
badge.save(Path(__file__).resolve().parents[1] / "public" / "brand" / "rumble-icon.png", optimize=True)
