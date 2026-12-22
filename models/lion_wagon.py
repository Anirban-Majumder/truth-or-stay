import math

from kit import box, curve_tube, disc_outline, lathe, mesh, prism, rod, sphere, star_outline, torus, turned, wheel
from palette import cream, gold, iron, red, straw, wood_dark

FLAT = (math.pi / 2, 0, 0)


def scallops(width, count, top, low, dip):
    """A valance: straight along the top, a row of half rounds below."""
    points = [(width / 2, top), (-width / 2, top)]
    step = width / count
    for i in range(count):
        for k in range(5):
            u = k / 5
            points.append((-width / 2 + (i + u) * step, low - math.sin(u * math.pi) * dip))
    return points + [(width / 2, low)]


def lion(x):
    """A carved lion's head in a sunburst, facing -y, standing at (0, x)."""
    at = lambda dx, z, y=0.0: (dx, x + y, z)
    rays = [(math.cos(i * math.pi / 14) * (0.4 if i % 2 else 0.29), math.sin(i * math.pi / 14) * (0.4 if i % 2 else 0.29)) for i in range(28)]
    return [
        prism("sun", rays, 0.03, at(0, 1.82), gold(), bevel=0),
        prism("mane", [(math.cos(i * math.pi / 10) * (0.265 if i % 2 else 0.21), math.sin(i * math.pi / 10) * (0.265 if i % 2 else 0.21)) for i in range(20)], 0.04, at(0, 1.83, -0.025), wood_dark(), bevel=0),
        lathe("face", [(0.17, 0), (0.15, 0.04), (0.08, 0.07), (0, 0.08)], at(0, 1.83, -0.04), gold(), 16, FLAT),
        sphere("muzzle", 0.075, at(0, 1.775, -0.1), cream(), sides=10, scale=(1.2, 0.8, 0.8)),
        prism("nose", [(-0.035, 0.02), (0, -0.02), (0.035, 0.02)], 0.03, at(0, 1.82, -0.15), iron()),
        *(sphere("eye", 0.018, at(s * 0.065, 1.875, -0.095), iron(), sides=6) for s in (-1, 1)),
        *(sphere("ear", 0.045, at(s * 0.13, 1.97, -0.04), gold(), sides=8, scale=(1, 0.5, 1)) for s in (-1, 1)),
    ]


def build():
    # 3 m long, 2 m deep, with a metre of clear space underneath for crawling.
    box("floor", (3.0, 1.92, 0.12), (0, 0, 1.08), wood_dark(), bevel=0)
    for y in (-0.97, 0.97):
        box("skirt", (3.06, 0.06, 0.16), (0, y, 1.08), red())
        box("trim", (3.1, 0.085, 0.022), (0, y, 1.155), gold(), bevel=0.005)
        box("trim", (3.1, 0.075, 0.018), (0, y, 1.01), gold(), bevel=0.005)
        face = 0 if y < 0 else math.pi
        front = turned([prism("valance", scallops(3.0, 12, 2.6, 2.4, 0.09), 0.03, (0, -1.0, 0), red())], (0, 0, 0), face)
        for i in range(12):
            front.append(lathe("boss", [(0.034, 0), (0, 0.02)], (-1.375 + i * 0.25, -1.013, 2.4), gold(), 6, FLAT))
        crest = [(0.62, 2.62), (0.5, 2.74), (0.34, 2.72), (0.24, 2.84), (0, 2.92), (-0.24, 2.84), (-0.34, 2.72), (-0.5, 2.74), (-0.62, 2.62)]
        front.append(prism("crest", crest, 0.05, (0, -1.0, 0), gold(), bevel=0.012))
        front.append(prism("shield", disc_outline(0.105, 14, (0, 2.76)), 0.02, (0, -1.03, 0), red()))
        front.append(prism("star", star_outline(0.085, centre=(0, 2.76)), 0.02, (0, -1.042, 0), cream()))
        for i in range(12):
            front.append(rod("bar", (-1.265 + i * 0.23, -0.96, 1.15), (-1.265 + i * 0.23, -0.96, 2.52), 0.015, iron(), sides=6))
        front.append(box("rail", (2.8, 0.022, 0.035), (0, -0.96, 1.85), iron(), bevel=0))
        for s in (-1, 1):
            column = [(0.055, 0), (0.055, 0.05), (0.035, 0.08), (0.046, 0.35), (0.03, 0.62), (0.046, 0.9), (0.032, 1.15), (0.055, 1.2), (0.055, 1.27)]
            front.append(lathe("column", column, (s * 1.45, -0.965, 1.15), gold(), 10))
            swirl = [(0, 0), (0.1, 0.02), (0.17, 0.1), (0.12, 0.17), (0.06, 0.13), (0.09, 0.09)]
            front.append(curve_tube("scroll", [(s * (1.4 - u), -1.02, 2.62 + v) for u, v in swirl], [0.026, 0.026, 0.024, 0.02, 0.016, 0.02], gold(), sides=5, steps=2))
        if face:
            turned(front[1:], (0, 0, 0), face)

    for side in (-1, 1):
        end = [
            box("end", (1.88, 0.05, 1.42), (0, -1.47, 1.83), red()),
            *(box("border", (0.03, 0.02, 1.16), (x, -1.5, 1.82), gold(), bevel=0.006) for x in (-0.82, 0.82)),
            *(box("border", (1.67, 0.02, 0.03), (0, -1.5, z), gold(), bevel=0.006) for z in (1.25, 2.39)),
            box("valance", (1.98, 0.04, 0.2), (0, -1.5, 2.5), red()),
            *lion(-1.51),
        ]
        for x in (-0.66, 0.66):
            for z in (1.41, 2.23):
                end.append(prism("star", star_outline(0.08, centre=(x, z)), 0.02, (0, -1.5, 0), gold()))
        turned(end, (0, 0, 0), side * math.pi / 2)

    # A shallow hipped roof.
    x, y, tx, ty = 1.58, 1.06, 1.3, 0.72
    ring = lambda a, b, z: [(-a, -b, z), (a, -b, z), (a, b, z), (-a, b, z)]
    points = ring(x, y, 2.59) + ring(x, y, 2.65) + ring(tx, ty, 2.76)
    sides = [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for k in (0, 4) for i in range(4)]
    mesh("roof", points, [(3, 2, 1, 0), (8, 9, 10, 11), *sides], red(), bevel=0.008)
    for x in (-1.51, 1.51):
        for y in (-0.99, 0.99):
            lathe("finial", [(0.05, 0), (0.03, 0.03), (0.055, 0.08), (0.03, 0.13), (0.012, 0.16), (0, 0.21)], (x, y, 2.63), gold(), 8)

    for x in (-1.35, 1.35):
        for y in (-0.9, 0.9):
            wheel("wheel", (x, y, 0.45), 0.445, 0.07, 10, red(), gold(), gold(), sides=24)
            torus("tyre", 0.44, 0.014, (x, y, 0.45), iron(), rotation=FLAT, sides=3, around=24)
            rod("strut", (x, y * 0.86, 0.45), (x, y * 0.86, 1.02), 0.035, wood_dark(), sides=8)
        rod("axle", (x, -0.9, 0.45), (x, 0.9, 0.45), 0.03, iron(), sides=8)
        for i in range(2):
            curve_tube("spring", [(x - 0.3 + i * 0.06, 0.774, 0.98 - i * 0.03), (x, 0.774, 0.88 - i * 0.03), (x + 0.3 - i * 0.06, 0.774, 0.98 - i * 0.03)], 0.012, iron(), sides=4, steps=2)
            curve_tube("spring", [(x - 0.3 + i * 0.06, -0.774, 0.98 - i * 0.03), (x, -0.774, 0.88 - i * 0.03), (x + 0.3 - i * 0.06, -0.774, 0.98 - i * 0.03)], 0.012, iron(), sides=4, steps=2)

    # Bedding, a gnawed bone and a water pan: somebody large lived here.
    for x, y, r in ((-0.7, 0.2, 0.55), (0.35, -0.25, 0.42), (0.95, 0.35, 0.38)):
        lathe("litter", [(r, 0), (r * 0.8, 0.035), (r * 0.4, 0.07), (0, 0.075)], (x, y, 1.14), straw(), 12)
    for i in range(26):
        x, y, a = -1.35 + (i * 0.618 % 1) * 2.7, -0.88 + (i * 0.414 % 1) * 1.76, i * 2.4
        dx, dy = math.cos(a) * 0.1, math.sin(a) * 0.1
        mesh("straw", [(x - dx, y - dy, 1.145), (x + dy * 0.07, y - dx * 0.07, 1.16), (x - dy * 0.07, y + dx * 0.07, 1.16), (x + dx, y + dy, 1.2)], [(0, 1, 2), (1, 3, 2), (0, 2, 3, 1)], straw())
    lathe("pan", [(0.13, 0), (0.16, 0.07), (0.15, 0.07), (0.12, 0.012), (0, 0.012)], (1.1, -0.55, 1.14), iron(), 12)
    rod("bone", (-0.55, -0.62, 1.18), (-0.3, -0.7, 1.18), 0.016, cream())
    for x, y in ((-0.56, -0.6), (-0.56, -0.64), (-0.29, -0.68), (-0.29, -0.72)):
        sphere("knuckle", 0.026, (x, y, 1.18), cream(), sides=6)
