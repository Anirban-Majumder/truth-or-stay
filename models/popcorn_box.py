import math

from kit import mesh, sphere, taper
from palette import cream, gold, red


def build():
    # A flared, striped carton, heaped.
    low, high, tall, stripes = 0.062, 0.09, 0.2, 5
    for side in range(4):
        a = side * math.pi / 2
        c, s = math.cos(a), math.sin(a)
        for i in range(stripes):
            u, v = -1 + i * 2 / stripes, -1 + (i + 1) * 2 / stripes
            lift = [0.012 * math.cos(t * math.pi / 2) for t in (u, v)]
            points = [(u * low, -low, 0), (v * low, -low, 0), (v * high, -high, tall + lift[1]), (u * high, -high, tall + lift[0])]
            mesh("stripe", [(x * c - y * s, x * s + y * c, z) for x, y, z in points], [(0, 1, 2, 3)], cream() if i % 2 else red())
            inner = [(x, y + 0.002, z) for x, y, z in points]
            mesh("lining", [(x * c - y * s, x * s + y * c, z) for x, y, z in inner], [(3, 2, 1, 0)], cream())
    taper("inside", (0.118, 0.118), (0.166, 0.166), 0.185, (0, 0, 0.095), cream(), bevel=0)
    for i in range(36):
        r, a = 0.084 * math.sqrt((i + 0.5) / 36), i * 2.4
        x, y = math.cos(a) * r, math.sin(a) * r
        z = 0.2 + 0.075 * (1 - (r / 0.1) ** 2) - 0.012 + 0.008 * math.sin(i * 5)
        sphere("corn", 0.02 + 0.003 * math.sin(i * 3), (x, y, z), gold() if i % 6 == 0 else cream(), sides=6, scale=(1, 0.85, 0.9))
