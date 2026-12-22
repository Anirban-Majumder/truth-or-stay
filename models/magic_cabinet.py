import math

from kit import box, crescent_outline, cylinder, lathe, material, part, prism, star_outline, turned
from palette import brass, gold, ink, red


def build():
    night = material("night", (0.012, 0.014, 0.075), 0.3)
    box("back", (1.0, 0.04, 2.0), (0, 0.39, 1.12), night, bevel=0)
    for side in (-1, 1):
        box("side", (0.04, 0.78, 2.0), (side * 0.49, 0.01, 1.12), night)
        panel = [
            *(box("bead", (0.014, 0.012, 1.62), (x, -0.514, 1.12), gold(), bevel=0.003) for x in (-0.28, 0.28)),
            *(box("bead", (0.574, 0.012, 0.014), (0, -0.514, z), gold(), bevel=0.003) for z in (0.31, 1.93)),
            prism("sun", star_outline(0.17, 0.55, 12), 0.01, (0, -0.514, 1.25), gold()),
            prism("sun-face", star_outline(0.085, 0.93, 8), 0.012, (0, -0.518, 1.25), night),
            *(prism("star", star_outline(r, 0.36, 4), 0.01, (x, -0.514, z), gold()) for x, z, r in ((-0.14, 1.72, 0.07), (0.15, 0.85, 0.055), (-0.1, 0.55, 0.08))),
        ]
        turned(panel, (0, 0, 0), side * math.pi / 2)
    box("inside", (0.93, 0.01, 1.98), (0, 0.363, 1.12), ink(), bevel=0)
    for x in (-0.42, 0.42):
        for y in (-0.32, 0.32):
            lathe("foot", [(0.03, 0), (0.05, 0.02), (0.05, 0.04), (0.035, 0.06)], (x, y, 0), brass(), 10)
    box("base", (1.08, 0.86, 0.06), (0, 0, 0.075), gold(), bevel=0.012)
    box("floor", (0.94, 0.74, 0.015), (0, 0, 0.112), red(), bevel=0)
    box("crown", (1.04, 0.82, 0.06), (0, 0, 2.135), night)
    box("cornice", (1.1, 0.88, 0.04), (0, 0, 2.18), gold(), bevel=0.014)
    # A cresting of flames round a moon.
    crest = [(0.5, 2.19), (0.42, 2.26), (0.3, 2.24), (0.22, 2.33), (0.12, 2.33), (0, 2.4), (-0.12, 2.33), (-0.22, 2.33), (-0.3, 2.24), (-0.42, 2.26), (-0.5, 2.19)]
    prism("crest", crest, 0.035, (0, -0.39, 0), night, bevel=0.006)
    prism("crest-star", star_outline(0.075, 0.36, 8, (0, 2.285)), 0.02, (0, -0.41, 0), gold())
    for x in (-0.49, 0.49):
        lathe("finial", [(0.035, 0), (0.02, 0.02), (0.038, 0.06), (0.02, 0.1), (0, 0.15)], (x, -0.38, 2.19), gold(), 10)
        lathe("column", [(0.04, 0), (0.04, 0.05), (0.024, 0.08), (0.024, 1.9), (0.04, 1.93), (0.04, 1.99)], (x * 1.0, -0.375, 0.11), gold(), 10)

    door = [
        box("door", (0.93, 0.045, 1.98), (0, -0.405, 1.115), night),
        *(box("bead", (0.02, 0.014, 1.68), (x, -0.432, 1.115), gold(), bevel=0.004) for x in (-0.36, 0.36)),
        *(box("bead", (0.74, 0.014, 0.02), (0, -0.432, z), gold(), bevel=0.004) for z in (0.285, 1.945)),
        # The handle has gone from its plate: Zora has it.
        box("plate", (0.075, 0.012, 0.17), (0.41, -0.433, 1.1), brass(), bevel=0.006),
        cylinder("socket", 0.024, 0.02, (0.41, -0.437, 1.1), brass(), rotation=(math.pi / 2, 0, 0), bevel=0.004),
        box("hole", (0.022, 0.004, 0.022), (0.41, -0.449, 1.1), ink(), bevel=0),
        prism("moon", crescent_outline(0.2, 16, tilt=0.35), 0.014, (-0.02, -0.432, 1.27), gold()),
        prism("moon-star", star_outline(0.075, 0.38), 0.014, (0.075, -0.432, 1.3), gold()),
    ]
    for x, z, r in ((-0.2, 1.76, 0.085), (0.18, 1.67, 0.055), (0.02, 1.84, 0.035), (0.24, 0.86, 0.08), (-0.22, 0.78, 0.06), (0.02, 0.62, 0.11), (-0.25, 0.44, 0.045), (0.24, 0.42, 0.05), (-0.27, 1.02, 0.03), (0.27, 1.47, 0.03)):
        door.append(prism("star", star_outline(r, 0.34, 4), 0.012, (x, -0.432, z), gold()))
    for z in (0.4, 1.11, 1.83):
        door.append(cylinder("hinge", 0.014, 0.12, (-0.462, -0.434, z), brass(), bevel=0.003))
    part("door", (-0.49, -0.41, 1.1), *door)
