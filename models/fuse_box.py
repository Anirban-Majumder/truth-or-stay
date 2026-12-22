import math

from kit import box, curve_tube, cylinder, lathe, material, part, rod
from palette import bakelite, brass, iron, paint_grey, paper, porcelain, red, steel

FRONT = (math.pi / 2, 0, 0)


def build():
    grey = paint_grey()
    # An open tray of a case: the door is gone, only its hinges are left.
    box("back", (0.44, 0.03, 0.59), (0, 0.039, 0.3), grey, bevel=0)
    for x in (-0.2175, 0.2175):
        box("side", (0.015, 0.109, 0.596), (x, 0, 0.3), grey, bevel=0.004)
    for z in (0.0075, 0.5925):
        box("cap", (0.45, 0.11, 0.015), (0, 0, z), grey, bevel=0.004)
    box("board", (0.41, 0.012, 0.56), (0, 0.016, 0.3), bakelite(), bevel=0)
    for z in (0.12, 0.48):
        cylinder("hinge", 0.008, 0.06, (-0.228, -0.05, z), steel(), sides=6)
    # The main fuse up top: two clips and a gap. The `fuse` part waits inside the wall, 0.116 behind its place,
    # so a motion of [0, 0, 0.116] puts it in.
    for z in (0.545, 0.455):
        box("clip", (0.045, 0.03, 0.022), (-0.1, -0.004, z), brass(), bevel=0.003)
    part("fuse", (-0.1, 0.1, 0.5),
         cylinder("fuse", 0.016, 0.066, (-0.1, 0.1, 0.5), porcelain(), sides=10),
         cylinder("fuse-cap", 0.018, 0.02, (-0.1, 0.1, 0.54), brass(), sides=10),
         cylinder("fuse-cap", 0.018, 0.02, (-0.1, 0.1, 0.46), brass(), sides=10))
    # An ammeter and its needle at rest.
    lathe("meter", [(0.046, 0), (0.046, 0.016), (0.038, 0.02)], (0.09, 0.01, 0.5), steel(), 16, FRONT)
    cylinder("meter-face", 0.037, 0.002, (0.09, -0.0105, 0.5), paper(), rotation=FRONT, bevel=0, sides=16)
    rod("needle", (0.09, -0.013, 0.482), (0.066, -0.013, 0.512), 0.0014, red(), sides=3)
    # Six breakers in two rows of three; each lever swings on its own pivot.
    for i in range(6):
        x = -0.13 + (i % 3) * 0.13
        z = 0.335 - (i // 3) * 0.175
        box("seat", (0.075, 0.03, 0.115), (x, 0.0, z), porcelain(), bevel=0.006)
        box("slot", (0.018, 0.004, 0.075), (x, -0.0155, z), iron(), bevel=0)
        for dz in (-0.05, 0.05):
            cylinder("terminal", 0.007, 0.006, (x + 0.026, -0.017, z + dz * 0.85), brass(), rotation=FRONT, bevel=0, sides=6)
        box("label", (0.085, 0.002, 0.022), (x, 0.0085, z - 0.073), paper(), bevel=0)
        tip = (x, -0.055, z - 0.034)
        part(f"breaker_{i + 1}", (x, -0.012, z),
             rod("lever", (x, -0.01, z), tip, 0.006, bakelite()),
             box("grip", (0.034, 0.02, 0.026), (x, -0.058, z - 0.037), bakelite(), bevel=0.005, rotation=(0.65, 0, 0)))
        rod("wire", (x, 0.008, z + 0.055), (x, 0.008, z + 0.085), 0.004, red() if i % 2 else iron(), sides=5)
    box("bus", (0.36, 0.006, 0.012), (0, 0.006, 0.425), brass(), bevel=0)
    for x, r in ((-0.05, 0.02), (0.06, 0.014)):
        rod("conduit", (x, 0.02, 0.6), (x, 0.02, 1.9), r, iron(), sides=8)
        cylinder("collar", r * 1.5, 0.03, (x, 0.02, 0.612), iron(), sides=8)
        for z in (1.0, 1.6):
            box("saddle", (r * 5, 0.012, 0.022), (x, 0.045, z), iron(), bevel=0)
