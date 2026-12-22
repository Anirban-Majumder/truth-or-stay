import math

from kit import box, curve_tube, cylinder, lathe, part, prism
from palette import brass, green, iron, paper, red


def build():
    # A travelling strongbox: green paint, riveted iron straps, a lock plate worn by keys.
    for y in (-0.2, 0.2):
        box("wall", (0.56, 0.025, 0.29), (0, y, 0.175), green())
    for x in (-0.275, 0.275):
        box("wall", (0.025, 0.42, 0.29), (x, 0, 0.175), green())
    box("base", (0.58, 0.43, 0.035), (0, 0, 0.0175), iron(), bevel=0.006)
    for x in (-0.19, 0.19):
        for y in (-0.216, 0.216):
            box("strap", (0.05, 0.01, 0.3), (x, y, 0.17), iron(), bevel=0.003)
            for z in (0.07, 0.17, 0.27):
                lathe("rivet", [(0.01, 0), (0, 0.007)], (x, y * 1.022, z), brass(), 6, (math.pi / 2 if y < 0 else -math.pi / 2, 0, 0))
    for x in (-0.28, 0.28):
        for y in (-0.206, 0.206):
            box("angle", (0.035, 0.03, 0.3), (x, y, 0.17), iron(), bevel=0.004)
        s = 1 if x > 0 else -1
        curve_tube("handle", [(x + s * 0.008, -0.06, 0.22), (x + s * 0.026, -0.055, 0.17), (x + s * 0.026, 0.055, 0.17), (x + s * 0.008, 0.06, 0.22)], 0.009, iron(), sides=6, steps=2)
    prism("plate", [(-0.05, 0.13), (0.05, 0.13), (0.06, 0.2), (0.04, 0.29), (-0.04, 0.29), (-0.06, 0.2)], 0.012, (0, -0.218, 0), brass(), bevel=0.003)
    cylinder("keyhole", 0.012, 0.004, (0, -0.2255, 0.215), iron(), rotation=(math.pi / 2, 0, 0), bevel=0, sides=10)
    box("slot", (0.009, 0.004, 0.03), (0, -0.2255, 0.195), iron(), bevel=0)
    # Inside: a folded policy tied in red, and not much else.
    box("lining", (0.53, 0.38, 0.01), (0, 0, 0.2), red(), bevel=0)
    for i in range(3):
        box("policy", (0.24, 0.16, 0.008), (-0.05, 0.0, 0.21 + i * 0.009), paper(), 0, (0, 0, 0.12 + i * 0.05))
    box("tape", (0.025, 0.166, 0.03), (-0.05, 0, 0.221), red(), 0, (0, 0, 0.17))
    lid = [
        box("lid", (0.59, 0.44, 0.075), (0, 0, 0.36), green(), bevel=0.014),
        box("lid-edge", (0.6, 0.45, 0.018), (0, 0, 0.332), iron(), bevel=0.004),
        prism("hasp", [(-0.026, 0.27), (0.026, 0.27), (0.03, 0.36), (-0.03, 0.36)], 0.012, (0, -0.231, 0), brass(), bevel=0.003),
        curve_tube("carry", [(-0.075, 0, 0.398), (-0.06, 0, 0.43), (0.06, 0, 0.43), (0.075, 0, 0.398)], 0.01, brass(), sides=6, steps=2),
    ]
    for x in (-0.19, 0.19):
        lid.append(box("lid-strap", (0.05, 0.452, 0.085), (x, 0, 0.361), iron(), bevel=0.012))
        for y in (-0.14, 0.0, 0.14):
            lid.append(lathe("rivet", [(0.01, 0), (0, 0.007)], (x, y, 0.403), brass(), 6))
    part("lid", (0, 0.215, 0.325), *lid)
