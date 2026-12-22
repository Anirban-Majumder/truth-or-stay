import math

from kit import box, curve_tube, cylinder, lathe, mesh, rod, taper, torus
from palette import iron, linen, material, paper, porcelain, rubber, steel


def build():
    white = porcelain()
    # A fireclay slab, dished to a drain at the foot end, on one heavy pedestal.
    def outline(w, d, z, n=28):
        points = []
        for i in range(n):
            a = (i + 0.5) * math.tau / n
            c, s = math.cos(a), math.sin(a)
            r = 1 / (abs(c) ** 7 + abs(s) ** 7) ** (1 / 7)
            points.append((c * r * w / 2, s * r * d / 2, z(c * r)))
        return points
    n = 28
    fall = lambda deep: lambda c: deep - 0.018 * (c + 1)
    rings = [outline(1.5, 0.5, lambda c: 0.74), outline(1.96, 0.76, lambda c: 0.8), outline(2.0, 0.8, lambda c: 0.83), outline(2.0, 0.8, lambda c: 0.885), outline(1.98, 0.78, lambda c: 0.9),
             outline(1.9, 0.7, lambda c: 0.898), outline(1.86, 0.66, fall(0.882)), outline(0.9, 0.2, fall(0.868))]
    faces = [tuple(range(n))[::-1]]
    for r in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    mesh("slab", [p for r in rings for p in r], faces, white)
    # Shallow gutters run to the drain.
    dark = iron()
    groove = material("groove", (0.2, 0.21, 0.18), 0.4)
    for y0 in (-0.24, 0.0, 0.24):
        rod("gutter", (-0.75, y0, 0.874), (0.74, y0 * 0.3, 0.8445), 0.005, groove, sides=4)
    cylinder("drain", 0.045, 0.01, (0.8, 0, 0.846), steel(), sides=16)
    for i in range(5):
        cylinder("hole", 0.007, 0.004, (0.8 + math.cos(i * 1.257) * 0.024, math.sin(i * 1.257) * 0.024, 0.852), dark, bevel=0, sides=6)
    taper("plinth", (0.6, 0.5), (0.56, 0.46), 0.08, (0, 0, 0.04), white, bevel=0.015)
    lathe("pedestal", [(0.2, 0.08), (0.17, 0.12), (0.14, 0.2), (0.14, 0.58), (0.18, 0.68), (0.27, 0.75)], (0, 0, 0), white, 18)
    rod("waste", (0.8, 0, 0.8), (0.8, 0, 0.14), 0.026, dark, sides=8)
    curve_tube("elbow", [(0.8, 0, 0.16), (0.79, 0, 0.09), (0.7, 0, 0.07), (0.25, 0, 0.06)], 0.026, dark, sides=8, steps=3)
    # A wooden-looking head block in rubber, a hose hung over the edge, and one tag nobody tied on.
    taper("block", (0.16, 0.3), (0.1, 0.28), 0.09, (-0.72, 0, 0.92), rubber(), bevel=0.015)
    curve_tube("hose", [(0.95, 0.2, 0.55), (0.98, 0.21, 0.8), (0.97, 0.21, 0.915), (0.85, 0.2, 0.9), (0.6, 0.22, 0.875), (0.42, 0.16, 0.872)], 0.012, rubber(), sides=6)
    cylinder("nozzle", 0.014, 0.08, (0.39, 0.145, 0.875), steel(), rotation=(0, math.pi / 2, 0.45), sides=8)
    box("tag", (0.09, 0.05, 0.002), (-0.38, -0.15, 0.8805), paper(), bevel=0, rotation=(0, 0.02, 0.5))
    curve_tube("string", [(-0.42, -0.17, 0.882), (-0.46, -0.2, 0.883), (-0.5, -0.17, 0.884), (-0.47, -0.14, 0.883)], 0.0015, linen(), sides=3, steps=2)
