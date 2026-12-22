import math

from kit import box, curve_tube, cylinder, lathe, mesh, rod, torus
from palette import brass, iron, linen, material, porcelain, steel
from kit import strap


def build():
    # `Floor` is the bottom of the pipe; the basin hangs from the wall at y = +0.225.
    white = porcelain()
    # Basin: rings of a rounded rectangle, outside up and inside down.
    def ring(w, d, z, y=0.0, n=20):
        points = []
        for i in range(n):
            a = (i + 0.5) * math.tau / n
            c, s = math.cos(a), math.sin(a)
            r = 1 / (abs(c) ** 6 + abs(s) ** 6) ** (1 / 6)
            points.append((c * r * w / 2, y + s * r * d / 2, z))
        return points
    rings = [ring(0.2, 0.16, 0.62, 0.05), ring(0.42, 0.33, 0.68, 0.02), ring(0.55, 0.42, 0.76), ring(0.6, 0.45, 0.8), ring(0.6, 0.45, 0.83),
             ring(0.585, 0.435, 0.84), ring(0.5, 0.3, 0.835, -0.035), ring(0.47, 0.27, 0.815, -0.035), ring(0.4, 0.22, 0.72, -0.03), ring(0.18, 0.1, 0.685, -0.02)]
    points = [p for r in rings for p in r]
    n = 20
    faces = [tuple(range(n))[::-1]]
    for r in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    mesh("basin", points, faces, white)
    box("splash", (0.6, 0.025, 0.27), (0, 0.212, 0.96), white, bevel=0.01)
    cylinder("drain", 0.026, 0.006, (0, -0.055, 0.688), brass(), sides=12)
    # A rust trail under the tap that never closed.
    rust = material("rust", (0.2, 0.075, 0.02), 0.85)
    strap("rust", [(0.13, 0.082, 0.842), (0.12, 0.066, 0.796), (0.09, 0.035, 0.723), (0.03, -0.035, 0.6885)], 0.018, (1, 0, 0), rust, 0.002)
    for x in (-0.13, 0.13):
        rod("feed", (x, 0.2, 0.93), (x, 0.13, 0.93), 0.012, brass(), sides=8)
        curve_tube("spout", [(x, 0.15, 0.93), (x, 0.09, 0.935), (x, 0.065, 0.92), (x, 0.06, 0.895)], [0.014, 0.013, 0.011, 0.01], brass(), sides=8, steps=3)
        cylinder("stem", 0.009, 0.045, (x, 0.13, 0.955), brass(), sides=8)
        for turn in (0.4, 0.4 + math.pi / 2):
            box("cross", (0.075, 0.013, 0.012), (x, 0.13, 0.982), brass(), bevel=0.004, rotation=(0, 0, turn))
        cylinder("button", 0.009, 0.012, (x, 0.13, 0.99), white, sides=8)
        rod("supply", (x, 0.2, 0), (x, 0.2, 0.74), 0.01, iron())
    curve_tube("trap", [(0, -0.01, 0.63), (0, -0.01, 0.5), (0, 0.02, 0.43), (0, 0.07, 0.43), (0, 0.1, 0.5), (0, 0.14, 0.54), (0, 0.205, 0.54)], 0.019, iron(), sides=8, steps=3)
    for x in (-0.22, 0.22):
        curve_tube("bracket", [(x, 0.21, 0.55), (x, 0.17, 0.6), (x, 0.05, 0.7), (x, -0.08, 0.73)], 0.013, iron(), steps=2)
    # Towel on a rail at the side.
    rod("rail", (-0.2, -0.236, 0.78), (0.0, -0.236, 0.78), 0.006, steel())
    strap("towel", [(-0.1, -0.226, 0.55), (-0.1, -0.228, 0.77), (-0.1, -0.24, 0.79), (-0.1, -0.248, 0.77), (-0.1, -0.252, 0.47)], 0.15, (1, 0, 0), linen(), 0.006)
