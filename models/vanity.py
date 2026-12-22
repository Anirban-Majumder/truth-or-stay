import math

from kit import box, cylinder, lathe, material, part, prism, sphere, star_outline
from palette import blue, brass, bulb, cream, gold, red, wood, wood_dark

FLAT = (math.pi / 2, 0, 0)


def build():
    leg = [(0.018, 0), (0.026, 0.03), (0.016, 0.07), (0.022, 0.3), (0.034, 0.46), (0.022, 0.5), (0.034, 0.52)]
    for x in (-0.65, 0.65):
        for y in (-0.19, 0.2):
            lathe("leg", leg, (x, y, 0), wood_dark(), 10)
            box("block", (0.07, 0.07, 0.23), (x, y, 0.63), wood_dark())
    box("top", (1.44, 0.52, 0.035), (0, 0, 0.7725), wood(), bevel=0.01)
    box("lip", (1.4, 0.48, 0.02), (0, 0, 0.745), wood_dark())
    # The apron is a frame round the drawer.
    for x in (-0.46, 0.46):
        box("apron", (0.34, 0.03, 0.15), (x, -0.185, 0.665), wood_dark())
        box("inlay", (0.24, 0.008, 0.07), (x, -0.202, 0.665), wood())
        box("apron", (0.03, 0.38, 0.15), (x * 1.42, 0, 0.665), wood_dark())
    box("apron", (1.3, 0.03, 0.15), (0, 0.2, 0.665), wood_dark())
    box("rail", (0.58, 0.36, 0.012), (0, 0, 0.596), wood_dark(), bevel=0)

    front = -0.205
    box_at = (0.05, -0.02)
    part(
        "drawer",
        (0, front, 0.665),
        box("front", (0.57, 0.024, 0.125), (0, front, 0.665), wood()),
        box("panel", (0.46, 0.008, 0.07), (0, front - 0.014, 0.665), wood_dark()),
        *(sphere("knob", 0.017, (x, front - 0.03, 0.665), brass()) for x in (-0.13, 0.13)),
        *(box("side", (0.012, 0.32, 0.08), (x, front + 0.17, 0.65), wood(), bevel=0) for x in (-0.26, 0.26)),
        box("back", (0.52, 0.012, 0.08), (0, front + 0.33, 0.65), wood(), bevel=0),
        box("base", (0.52, 0.32, 0.01), (0, front + 0.17, 0.612), wood(), bevel=0),
        # The music box: lacquer, a brass swallow's star on the lid, a little crank.
        box("music", (0.17, 0.12, 0.055), (*box_at, 0.645), blue(), bevel=0.006),
        box("music-lid", (0.18, 0.13, 0.014), (*box_at, 0.68), gold(), bevel=0.004),
        prism("music-star", star_outline(0.04), 0.004, (*box_at, 0.688), blue(), rotation=(-math.pi / 2, 0, 0)),
        box("crank", (0.03, 0.006, 0.006), (box_at[0] + 0.1, box_at[1], 0.645), brass(), bevel=0),
        sphere("grip", 0.009, (box_at[0] + 0.115, box_at[1] - 0.012, 0.645), brass()),
        box("ribbon", (0.03, 0.2, 0.003), (-0.14, -0.06, 0.619), red(), bevel=0, rotation=(0, 0, 0.5)),
    )

    # Mirror: a theatre frame with a stepped, starred crest.
    for x in (-0.36, 0.36):
        box("bracket", (0.05, 0.05, 0.16), (x, 0.17, 0.86), wood_dark())
    crest = [(-0.52, 0.9), (0.52, 0.9), (0.52, 1.82), (0.4, 1.86), (0.24, 1.87), (0.14, 1.95), (0, 1.98), (-0.14, 1.95), (-0.24, 1.87), (-0.4, 1.86), (-0.52, 1.82)]
    prism("frame", crest, 0.05, (0, 0.14, 0), red(), bevel=0.012)
    for x in (-0.44, 0.44):
        box("bead", (0.018, 0.02, 0.78), (x, 0.108, 1.36), gold(), bevel=0.005)
    for z in (0.98, 1.74):
        box("bead", (0.9, 0.02, 0.018), (0, 0.108, z), gold(), bevel=0.005)
    box("mirror", (0.86, 0.02, 0.74), (0, 0.105, 1.36), material("mirror", (0.2, 0.26, 0.3), 0.12, 0.6), bevel=0)
    prism("star", star_outline(0.062), 0.014, (0, 0.108, 1.895), gold())
    for x, z in [(-0.45 + i * 0.18, 1.79) for i in range(6)] + [(x, z) for z in (1.05, 1.28, 1.51) for x in (-0.48, 0.48)]:
        cylinder("socket", 0.022, 0.02, (x, 0.108, z), brass(), rotation=FLAT, bevel=0, sides=8)
        sphere("bulb", 0.032, (x, 0.08, z), bulb(), sides=10)
    box("photo", (0.17, 0.008, 0.12), (0.3, 0.088, 1.08), cream(), bevel=0)
    box("ticket", (0.09, 0.005, 0.05), (-0.36, 0.09, 1.62), cream(), bevel=0, rotation=(0, 0.2, 0))

    # Greasepaint, powder, brushes, juggling balls.
    for x, y, r, h, mat in ((-0.58, 0.02, 0.04, 0.1, red()), (-0.48, -0.06, 0.036, 0.06, cream()), (-0.37, 0.0, 0.045, 0.045, gold())):
        lathe("jar", [(r * 0.8, 0), (r, h * 0.12), (r, h * 0.7), (r * 0.7, h * 0.8), (r * 0.85, h * 0.82), (r * 0.85, h), (0, h * 1.04)], (x, y, 0.79), mat, 12)
    lathe("mug", [(0.03, 0), (0.034, 0.08), (0.03, 0.08), (0.026, 0.03)], (-0.22, 0.05, 0.79), blue(), 10)
    for lean in (-0.25, 0.05, 0.3):
        cylinder("brush", 0.005, 0.15, (-0.22 + lean * 0.06, 0.05, 0.88), wood(), rotation=(lean * 0.4, lean, 0), bevel=0)
        sphere("bristle", 0.012, (-0.22 + lean * 0.14, 0.05 - lean * 0.03, 0.955), cream(), sides=6, scale=(1, 1, 1.6))
    lathe("puff", [(0.055, 0), (0.06, 0.02), (0.045, 0.045), (0, 0.055)], (-0.08, -0.12, 0.79), cream(), 12)
    for x, y, mat in ((0.35, -0.1, red()), (0.46, -0.04, gold()), (0.5, -0.15, blue())):
        sphere("ball", 0.05, (x, y, 0.84), mat, sides=14)

    lathe("stool", [(0.17, 0.0), (0.18, 0.015), (0.09, 0.04), (0.03, 0.08), (0.026, 0.24), (0.045, 0.27), (0.028, 0.3), (0.05, 0.43), (0.17, 0.45)], (0.05, -0.6, 0), wood_dark(), 16)
    lathe("cushion", [(0.185, 0.445), (0.2, 0.46), (0.2, 0.49), (0.15, 0.515), (0, 0.522)], (0.05, -0.6, 0), red(), 16)
