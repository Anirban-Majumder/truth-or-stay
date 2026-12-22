import math
import random

from kit import mesh
from palette import rope, straw


def build():
    # A lumpy block: a subdivided box pushed about, squeezed where the twine bites, stubble sticking out.
    pick = random.Random(4)
    w, d, h = 0.96, 0.46, 0.42
    nx, ny, nz = 10, 3, 3
    index, points, faces = {}, [], []

    def at(i, j, k):
        key = (i, j, k)
        if key not in index:
            x, y, z = (i / nx - 0.5) * w, (j / ny - 0.5) * d, k / nz * h
            waist = 1 - 0.05 * sum(math.exp(-(((x - t) / 0.05) ** 2)) for t in (-0.24, 0.24))
            corner = 0.94 if (j in (0, ny)) and (k in (0, nz)) else 1
            y *= waist * corner
            z = h / 2 + (z - h / 2) * waist * corner
            jig = lambda s: pick.uniform(-s, s)
            index[key] = len(points)
            points.append((x + jig(0.014), y + jig(0.012), max(0, z + jig(0.012))) if k else (x, y, 0))
        return index[key]

    for i in range(nx):
        for k in range(nz):
            faces.append((at(i, 0, k), at(i + 1, 0, k), at(i + 1, 0, k + 1), at(i, 0, k + 1)))
            faces.append((at(i + 1, ny, k), at(i, ny, k), at(i, ny, k + 1), at(i + 1, ny, k + 1)))
        for j in range(ny):
            faces.append((at(i, j, nz), at(i + 1, j, nz), at(i + 1, j + 1, nz), at(i, j + 1, nz)))
    for j in range(ny):
        for k in range(nz):
            faces.append((at(0, j + 1, k), at(0, j, k), at(0, j, k + 1), at(0, j + 1, k + 1)))
            faces.append((at(nx, j, k), at(nx, j + 1, k), at(nx, j + 1, k + 1), at(nx, j, k + 1)))
    mesh("bale", points, faces, straw())
    for x in (-0.24, 0.24):
        band = [(-0.222, 0.012), (0.222, 0.012), (0.222, 0.4), (-0.222, 0.4)]
        ring = [(x + s, y * g, 0.206 + (z - 0.206) * g) for s, g in ((-0.007, 1.0), (0.007, 1.0), (0.0, 1.05)) for y, z in band]
        sides = [(a * 4 + k, a * 4 + (k + 1) % 4, b * 4 + (k + 1) % 4, b * 4 + k) for a, b in ((0, 2), (2, 1), (1, 0)) for k in range(4)]
        mesh("twine", ring, sides, rope())
    # Loose stalks: thin three-sided spikes.
    for i in range(110):
        face = pick.random()
        x = pick.uniform(-0.47, 0.47)
        if face < 0.4:
            root, out = (x, pick.uniform(-0.2, 0.2), 0.41), (pick.uniform(-1, 1), pick.uniform(-1, 1), 0.5)
        elif face < 0.8:
            side = pick.choice((-1, 1))
            root, out = (x, side * 0.22, pick.uniform(0.02, 0.38)), (pick.uniform(-1, 1), side * 0.6, pick.uniform(-0.8, 0.5))
        else:
            side = pick.choice((-1, 1))
            root, out = (side * 0.47, pick.uniform(-0.2, 0.2), pick.uniform(0.02, 0.38)), (side * 0.8, pick.uniform(-1, 1), pick.uniform(-0.6, 0.6))
        long = pick.uniform(0.04, 0.08)
        tip = tuple(max(0.001, r + o * long) if n == 2 else r + o * long for n, (r, o) in enumerate(zip(root, out)))
        x, y, z = root
        t = 0.0035
        mesh("stalk", [(x - t, y, z), (x + t, y - t, z), (x, y + t, z + t), tip], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], straw())
