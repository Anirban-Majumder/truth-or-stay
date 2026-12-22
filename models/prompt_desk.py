import math

from kit import box, curve_tube, cylinder, lathe, prism, sphere, star_outline
from palette import brass, bulb, green, ink, iron, paper, red, wood, wood_dark


def build():
    # A stage manager's lectern: a slanted lid on a cupboard, with a hooded lamp.
    box("plinth", (0.88, 0.56, 0.07), (0, 0.01, 0.035), wood_dark(), bevel=0.012)
    box("body", (0.8, 0.48, 0.78), (0, 0.02, 0.45), wood())
    for x in (-0.2, 0.2):
        box("door", (0.37, 0.02, 0.56), (x, -0.225, 0.38), wood(), bevel=0.005)
        box("panel", (0.26, 0.012, 0.44), (x, -0.237, 0.38), wood_dark(), bevel=0.005)
        sphere("knob", 0.016, (x * 0.2, -0.25, 0.4), brass(), sides=8)
    box("belt", (0.84, 0.52, 0.03), (0, 0.02, 0.695), wood_dark(), bevel=0.01)
    # A row of cue buttons.
    for i in range(5):
        cylinder("cue", 0.015, 0.02, (-0.24 + i * 0.12, -0.228, 0.77), (red(), green())[i % 2], rotation=(math.pi / 2, 0, 0), bevel=0.003, sides=10)
        box("cue-label", (0.05, 0.004, 0.018), (-0.24 + i * 0.12, -0.221, 0.735), paper(), bevel=0)
    slope = 0.36
    side = [(-0.24, 0.83), (0.27, 0.83), (0.27, 1.02), (-0.24, 0.85)]
    prism("wedge", side, 0.78, (0, 0, 0), wood(), rotation=(0, 0, math.pi / 2))
    box("lid", (0.88, 0.58, 0.025), (0, 0.01, 0.955), wood_dark(), 0.008, (slope, 0, 0))
    box("lip", (0.88, 0.02, 0.045), (0, -0.265, 0.868), wood(), 0.005, (slope, 0, 0))
    # Papers follow the slope: `up` is the distance from the lip.
    c, s = math.cos(slope), math.sin(slope)
    at = lambda x, up, lift=0.0: (x, -0.262 + up * c - (0.013 + lift) * s, 0.8545 + up * s + (0.013 + lift) * c)
    for x, up, w, h, turn, lift, mat in (
        (-0.08, 0.27, 0.42, 0.33, 0.0, 0.004, wood_dark()), (-0.18, 0.27, 0.2, 0.3, 0.0, 0.012, paper()), (0.025, 0.27, 0.2, 0.3, 0.0, 0.012, paper()),
        (0.31, 0.24, 0.15, 0.21, -0.2, 0.002, paper()), (0.29, 0.3, 0.13, 0.17, 0.25, 0.004, paper()),
    ):
        box("page", (w, h, 0.004), at(x, up, lift), mat, 0, (slope, 0, turn))
    for i in range(6):
        for x in (-0.18, 0.025):
            box("line", (0.14 if i % 3 else 0.09, 0.005, 0.001), at(x, 0.38 - i * 0.04, 0.0148), red() if i == 2 and x < 0 else ink(), 0, (slope, 0, 0))
    box("ribbon", (0.012, 0.34, 0.001), at(-0.076, 0.25, 0.0155), red(), 0, (slope, 0, 0))
    box("pencil", (0.15, 0.008, 0.008), at(-0.33, 0.05, 0.005), red(), 0, (slope, 0, 0.1))
    # Lamp on a gooseneck, clipped to the top edge.
    curve_tube("neck", [(-0.34, 0.27, 1.02), (-0.35, 0.29, 1.12), (-0.3, 0.24, 1.2), (-0.22, 0.14, 1.19)], 0.009, brass(), sides=6, steps=4)
    box("clip", (0.06, 0.04, 0.06), (-0.34, 0.27, 1.03), iron())
    lathe("shade", [(0.02, 0.05), (0.035, 0.045), (0.075, -0.02), (0.07, -0.02), (0.03, 0.035)][::-1], (-0.2, 0.12, 1.17), green(), 14, (0.5, 0.35, 0))
    sphere("glow", 0.026, (-0.205, 0.115, 1.155), bulb(), sides=8)
    # Headset of the day: a speaking tube.
    curve_tube("tube", [(0.41, 0.0, 0.5), (0.45, -0.02, 0.62), (0.44, -0.04, 0.8), (0.42, -0.06, 0.86)], 0.014, ink(), sides=6, steps=3)
    lathe("mouth", [(0.016, 0), (0.02, 0.03), (0.04, 0.06), (0.034, 0.06), (0.012, 0.02)], (0.42, -0.06, 0.85), brass(), 12, (0.5, 0, 0))
    prism("star", star_outline(0.045), 0.006, (0, -0.258, 0.38), brass())
