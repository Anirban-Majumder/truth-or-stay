import math

from kit import curve_tube, lathe, material, rod, sphere, torus
from palette import blue, brass, cream, gold, red, rope


def build():
    # Hangs from its origin: two ropes, a gilt bar, five paper lanterns at uneven heights.
    for x in (-0.8, 0.8):
        rod("rope", (x, 0, 0), (x, 0, -0.42), 0.012, rope(), sides=6)
        torus("knot", 0.022, 0.012, (x, 0, -0.42), rope(), rotation=(0, math.pi / 2, 0), sides=5, around=8)
    rod("bar", (-1, 0, -0.44), (1, 0, -0.44), 0.022, gold(), sides=10)
    for x in (-1, 1):
        sphere("end", 0.036, (x * 0.985, 0, -0.44), red(), sides=8)
    glow = material("lantern-glass", (1.0, 0.6, 0.22), 0.3, glow=2.5)
    drops = ((-0.78, 0.1, 0.12, red()), (-0.4, 0.2, 0.14, cream()), (0.0, 0.12, 0.155, blue()), (0.4, 0.22, 0.14, cream()), (0.78, 0.1, 0.12, red()))
    for x, drop, r, paper in drops:
        top = -0.46 - drop
        rod("cord", (x, 0, -0.45), (x, 0, top), 0.004, brass(), sides=4)
        h = r * 1.7
        # Ribbed paper, brighter round the middle where the candle is.
        ribs = [(r * (0.42 + 0.58 * math.sin(math.pi * (0.12 + 0.76 * t))) * (1 if i % 2 else 0.955), -h * (1 - t)) for i, t in enumerate(k / 8 for k in range(9))]
        lathe("paper", ribs[:4], (x, 0, top), paper, 12)
        lathe("glow", ribs[3:6], (x, 0, top), glow, 12)
        lathe("paper", ribs[5:], (x, 0, top), paper, 12)
        for z in (top - h - 0.012, top - 0.008):
            lathe("cap", [(r * 0.5, 0), (r * 0.5, 0.02)], (x, 0, z), gold(), 10)
        curve_tube("tassel", [(x, 0, top - h - 0.01), (x, 0, top - h - 0.06), (x, 0, top - h - 0.1)], [0.005, 0.016, 0.01], gold(), sides=5, steps=1)
