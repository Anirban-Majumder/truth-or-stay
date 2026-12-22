import math
import random

from kit import cylinder, grid, mesh, rod
from palette import burnt, iron, material


def build():
    # Eaten thinner towards one end, square where it was let into the wall.
    pick = random.Random(8)
    n, around = 14, 8
    corners = [(-1, -1), (0, -1.02), (1, -1), (1.02, 0), (1, 1), (0, 1.02), (-1, 1), (-1.02, 0)]
    points, faces = [], []
    for i in range(n + 1):
        t = i / n
        x = -1.3 + 2.6 * t
        size = 0.12 * (1 - 0.35 * max(0, t - 0.25) ** 1.3)
        droop = -0.012 * math.sin(t * math.pi)
        for y, z in corners:
            bite = (pick.uniform(0.9, 1.03) - (0.3 if pick.random() < 0.1 else 0)) if t > 0.12 else 1.0
            points.append((x + (pick.uniform(-0.09, 0.02) if i == n else 0), y * size * bite, z * size * bite + droop))
    for i in range(n):
        for k in range(around):
            a, b = i * around + k, i * around + (k + 1) % around
            faces.append((a, a + around, b + around, b))
    faces += [tuple(range(around)), tuple(range(n * around, (n + 1) * around))[::-1]]
    mesh("beam", points, faces, burnt())
    # Splinters at the broken end, and the nails that held the laths.
    for i in range(5):
        y, z = pick.uniform(-0.05, 0.05), pick.uniform(-0.05, 0.05)
        long = pick.uniform(0.05, 0.13)
        mesh("splinter", [(1.18, y - 0.02, z - 0.015), (1.18, y + 0.02, z - 0.015), (1.18, y, z + 0.02), (1.2 + long * 0.7, y * 1.1, z)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], burnt())
    for i in range(6):
        x = -1.0 + i * 0.37
        rod("nail", (x, 0.03 * (-1) ** i, -0.09), (x + 0.012, 0.03 * (-1) ** i, -0.125), 0.004, iron(), sides=4)
    # A length of lath still hanging on.
    lath = burnt()
    for i, x in enumerate((-0.6, 0.1)):
        mesh("lath", [(x, -0.11, -0.1), (x + 0.035, -0.11, -0.1), (x + 0.03, -0.12, -0.12), (x + 0.01, -0.12, -0.122),
                      (x, -0.1, -0.1), (x + 0.035, -0.1, -0.1), (x + 0.03, -0.11, -0.12), (x + 0.01, -0.11, -0.122)],
             [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], lath)
