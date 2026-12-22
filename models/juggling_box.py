import math

from kit import box, curve_tube, lathe, prism, sphere, star_outline, torus
from palette import blue, cream, gold, green, red, wood


def club(x, y, z, lean, turn, mat):
    lathe("club", [(0, -0.05), (0.018, -0.04), (0.012, 0), (0.014, 0.16), (0.042, 0.3), (0.045, 0.36), (0.03, 0.45), (0, 0.46)], (x, y, z), mat, 10, (lean, turn, 0))
    lathe("club-band", [(0.0445, 0.3), (0.0475, 0.33), (0.0475, 0.36), (0.045, 0.38)], (x, y, z), gold(), 10, (lean, turn, 0))


def build():
    # An open prop box: clubs, balls and rings thrown in after the last show.
    for y in (-0.21, 0.21):
        box("board", (0.68, 0.025, 0.36), (0, y, 0.2), blue())
    for x in (-0.33, 0.33):
        box("board", (0.025, 0.4, 0.36), (x, 0, 0.2), blue())
        curve_tube("handle", [(x, -0.08, 0.28), (x * 1.08, -0.05, 0.26), (x * 1.08, 0.05, 0.26), (x, 0.08, 0.28)], 0.011, wood(), sides=6, steps=2)
    box("base", (0.68, 0.43, 0.02), (0, 0, 0.012), wood(), bevel=0)
    box("fill", (0.62, 0.38, 0.02), (0, 0, 0.2), wood(), bevel=0)
    for z in (0.035, 0.375):
        for y in (-0.223, 0.223):
            box("trim", (0.7, 0.02, 0.03), (0, y, z), gold(), bevel=0.005)
        for x in (-0.343, 0.343):
            box("trim", (0.02, 0.44, 0.03), (x, 0, z), gold(), bevel=0.005)
    for x, r, mat in ((-0.2, 0.07, red()), (0, 0.1, gold()), (0.2, 0.07, red())):
        prism("star", star_outline(r, centre=(x, 0.205)), 0.01, (0, -0.225, 0), mat)
    club(-0.2, 0.02, 0.3, 0.25, -0.55, red())
    club(-0.06, 0.08, 0.3, -0.35, -0.12, cream())
    club(-0.1, -0.1, 0.27, 0.35, 0.2, green())
    for x, y, z, mat in ((0.1, -0.12, 0.27, red()), (0.2, -0.1, 0.28, gold()), (0.25, 0.02, 0.27, cream()), (0.14, 0.0, 0.31, blue()), (0.05, 0.02, 0.27, green()), (-0.24, -0.13, 0.27, gold())):
        sphere("ball", 0.05, (x, y, z), mat, sides=12)
    for i, mat in enumerate((red(), cream(), green())):
        torus("ring", 0.13, 0.009, (0.17 + i * 0.03, 0.12, 0.34 + i * 0.012), mat, rotation=(1.2, 0.35 + i * 0.09, 0), sides=5, around=20)
