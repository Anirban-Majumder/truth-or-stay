import math

from kit import curve_tube, lathe, material, prism, rod, sphere, star_outline, torus, wheel
from palette import cream, gold, iron, red, rope, wood_dark


def build():
    breech, muzzle = (0.15, 0, 0.9), (-0.88, 0, 1.73)
    dx, dz = muzzle[0] - breech[0], muzzle[2] - breech[2]
    length, lean = math.hypot(dx, dz), math.atan2(dx, dz)
    turn = (0, lean, 0)
    barrel = material("barrel", (0.04, 0.11, 0.16), 0.35, 0.7)
    along = lambda t, off=0.0, y=0.0: (breech[0] + math.sin(lean) * t + math.cos(lean) * off, y, breech[2] + math.cos(lean) * t - math.sin(lean) * off)
    # Bored out, because players look down it.
    lathe("barrel", [(0, -0.22), (0.1, -0.19), (0.19, -0.08), (0.215, 0.05), (0.2, 0.4), (0.185, 0.95), (0.19, 1.1), (0.225, 1.25), (0.235, length), (0.17, length), (0.155, 1.2)], breech, barrel, 26, turn)
    lathe("bore", [(0.158, 0.6), (0.158, 1.25)][::-1], breech, material("ink", (0.01, 0.01, 0.012), 0.6), 20, turn)
    for t, r in ((0.02, 0.216), (0.42, 0.203), (0.93, 0.19), (1.31, 0.236)):
        torus("ring", r, 0.018, along(t), gold(), rotation=turn, sides=6, around=26)
    lathe("cascabel", [(0.03, -0.2), (0.03, -0.25), (0.065, -0.29), (0.065, -0.33), (0, -0.37)], breech, gold(), 12, turn)
    # Painted stars down both flanks, and a fuse that has been lit before.
    for y in (-1, 1):
        for t, r in ((0.22, 0.09), (0.67, 0.08), (1.1, 0.06)):
            at = along(t, 0, y * (0.206 if t < 1 else 0.193))
            prism("star", star_outline(r), 0.02, at, gold(), rotation=(0, lean, 0))
    curve_tube("fuse", [along(0.1, 0.2), along(0.06, 0.27), along(-0.04, 0.29), along(-0.1, 0.36)], 0.009, rope(), sides=5, steps=3)

    for y in (-0.33, 0.33):
        wheel("wheel", (0.2, y, 0.47), 0.47, 0.075, 10, red(), gold(), gold(), sides=26)
        torus("tyre", 0.465, 0.014, (0.2, y, 0.47), iron(), rotation=(math.pi / 2, 0, 0), sides=4, around=26)
        s = 1 if y > 0 else -1
        side = [(0.72, 0.0), (0.76, 0.1), (0.42, 0.55), (0.24, 0.92), (0.02, 1.0), (-0.12, 0.92), (-0.1, 0.78), (0.1, 0.62), (0.34, 0.32), (0.6, 0.0)]
        prism("cheek", side, 0.05, (0, s * 0.235, 0), red(), bevel=0.008)
        for x, z in ((0.0, 0.88), (0.2, 0.7), (0.62, 0.12)):
            sphere("bolt", 0.02, (x, s * 0.262, z), gold(), sides=8)
    rod("axle", (0.2, -0.36, 0.47), (0.2, 0.36, 0.47), 0.035, iron())
    for x, z, r in ((0.0, 0.8, 0.035), (0.4, 0.42, 0.028), (0.66, 0.06, 0.028)):
        rod("stay", (x, -0.23, z), (x, 0.23, z), r, wood_dark())
    # Cannonballs for show: painted wood.
    for x, y, z in ((0.5, -0.09, 0.09), (0.5, 0.09, 0.09), (0.36, 0, 0.09), (0.45, 0, 0.225)):
        sphere("ball", 0.088, (x, y, z), barrel if z < 0.2 else cream(), sides=12)
