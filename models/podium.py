import math

from kit import lathe, prism, sphere, star_outline, torus, zigzag
from palette import blue, cream, gold, red


def build():
    # The lions' stand: a painted tub that narrows upwards, its rim studded and its top worn by paws.
    lathe("body", [(0.55, 0.03), (0.46, 0.41)], (0, 0, 0), blue(), 32)
    zigzag("points", 0.547, 0.467, 0.06, 0.4, 16, cream())
    lathe("foot", [(0.58, 0), (0.6, 0.015), (0.6, 0.05), (0.565, 0.075)], (0, 0, 0), gold(), 32)
    lathe("rim", [(0.47, 0.385), (0.51, 0.4), (0.51, 0.47), (0.49, 0.49), (0.44, 0.49)], (0, 0, 0), red(), 32)
    lathe("top", [(0.46, 0.48), (0.45, 0.5), (0, 0.5)], (0, 0, 0), cream(), 32)
    for r, mat in ((0.41, red()), (0.36, gold())):
        torus("ring", r, 0.005, (0, 0, 0.5), mat, sides=4, around=32)
    prism("star", star_outline(0.33), 0.003, (0, 0, 0.5005), red(), rotation=(-math.pi / 2, 0, 0))
    prism("star", star_outline(0.17), 0.003, (0, 0, 0.502), gold(), rotation=(-math.pi / 2, 0, 0))
    for i in range(16):
        a = i * math.tau / 16
        sphere("stud", 0.018, (math.cos(a) * 0.512, math.sin(a) * 0.512, 0.435), gold(), sides=6)
