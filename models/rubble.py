import math
import random

from kit import box, grid, mesh, rod
from palette import burnt, iron, material


def build():
    pick = random.Random(21)
    plaster = material("rubble-plaster", (0.3, 0.3, 0.26), 0.95)
    brick = material("rubble-brick", (0.2, 0.075, 0.045), 0.95)

    def height(x, y):
        r = math.hypot(x / 0.8, y / 0.6)
        return 0.3 * max(0.0, 1 - r) ** 0.9 * (0.9 + 0.12 * math.sin(x * 7 + 1) * math.cos(y * 9))

    # A low heap of dust and soot, then the pieces that make it readable.
    def heap(u, v):
        a, r = u * math.tau, 1 - v
        edge = 0.86 + 0.14 * math.sin(a * 3 + 1) * math.cos(a * 5)
        x, y = math.cos(a) * r * 0.78 * edge, math.sin(a) * r * 0.58 * edge
        return (x, y, height(x, y) + 0.004 + (0.012 * math.sin(a * 11 + r * 20) if 0.02 < r < 0.95 else 0))
    grid("heap", heap, 24, 7, burnt())

    def lump(x, y, size, mat, flat=0.6):
        z = height(x, y) + size * flat * 0.35
        points = []
        for dz in (-1, 1):
            for i in range(6):
                a = i * math.tau / 6
                k = size * pick.uniform(0.75, 1.1) * (0.8 if dz > 0 else 1) / 2
                points.append((math.cos(a) * k, math.sin(a) * k, dz * size * flat / 2 * pick.uniform(0.7, 1.1)))
        faces = [tuple(range(6))[::-1], tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)]
        mesh("lump", points, faces, mat, (x, y, z), (pick.uniform(-0.5, 0.5), pick.uniform(-0.5, 0.5), pick.uniform(0, 6)), bevel=size * 0.05)

    for i in range(34):
        a, r = pick.uniform(0, math.tau), pick.uniform(0.0, 0.95)
        lump(math.cos(a) * r * 0.7, math.sin(a) * r * 0.5, pick.uniform(0.07, 0.27) * (1.15 - 0.5 * r), plaster, pick.uniform(0.3, 0.7))
    for i in range(9):
        x, y = pick.uniform(-0.38, 0.45), pick.uniform(-0.3, 0.3)
        box("brick", (0.21 if i % 3 else 0.12, 0.1, 0.065), (x, y, height(x, y) + 0.035), brick, bevel=0.006,
            rotation=(pick.uniform(-0.5, 0.5), pick.uniform(-0.5, 0.5), pick.uniform(0, 3)))
    # Laths and two bent rods sticking out.
    for i in range(7):
        x, y, a = pick.uniform(-0.35, 0.35), pick.uniform(-0.25, 0.25), pick.uniform(0, math.pi)
        box("lath", (pick.uniform(0.35, 0.7), 0.035, 0.01), (x, y, height(x, y) + 0.07), burnt(), bevel=0, rotation=(pick.uniform(-0.3, 0.3), pick.uniform(-0.35, 0.35), a))
    rod("bar", (0.1, 0.1, 0.15), (0.45, 0.02, 0.38), 0.008, iron())
    rod("bar", (-0.2, 0.0, 0.18), (-0.33, -0.22, 0.37), 0.008, iron())
