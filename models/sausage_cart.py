import math

from kit import box, curve_tube, cylinder, lathe, material, mesh, prism, rod, sphere, star_outline, wheel
from palette import brass, cream, gold, iron, red, steel, wood, wood_dark


def awning(x0, x1, stripes, y0, z0, y1, z1, drop):
    """Alternating stripes sloping from the back edge (y0, z0) to the front (y1, z1), each ending in a scallop."""
    step = (x1 - x0) / stripes
    for i in range(stripes):
        a, b = x0 + i * step, x0 + (i + 1) * step
        mid = [((a * (1 - t) + b * t), z1 - math.sin(t * math.pi) * drop) for t in (0.0, 0.25, 0.5, 0.75, 1.0)]
        top = [(a, y0, z0), (b, y0, z0), (b, y1, z1), (a, y1, z1)]
        points = top + [(x, y0, z - 0.012) for x, _, z in ((a, 0, z0), (b, 0, z0))] + [(b, y1, z1 - 0.012), (a, y1, z1 - 0.012)]
        mat = red() if i % 2 else cream()
        mesh("stripe", points, [(0, 3, 2, 1), (4, 5, 6, 7)] if y1 < y0 else [(0, 1, 2, 3), (7, 6, 5, 4)], mat)
        hem = [(a, z1), *[(x, z - 0.05) for x, z in mid], (b, z1)]
        prism("hem", hem, 0.008, (0, y1, 0), mat)


def build():
    box("body", (1.2, 0.62, 0.46), (0, 0, 0.72), red(), bevel=0.008)
    box("counter", (1.32, 0.74, 0.04), (0, 0, 0.97), wood(), bevel=0.012)
    box("trim", (1.24, 0.66, 0.025), (0, 0, 0.5), gold(), bevel=0.006)
    box("panel", (0.94, 0.012, 0.3), (0, -0.313, 0.73), cream(), bevel=0.004)
    for x in (-0.38, 0.38):
        prism("star", star_outline(0.07, centre=(x, 0.73)), 0.012, (0, -0.32, 0), gold())
    # A painted sausage in a roll, for customers who cannot read.
    sausage = material("sausage", (0.42, 0.1, 0.035), 0.4)
    bun = material("bun", (0.62, 0.34, 0.12), 0.8)
    curve_tube("sign-bun", [(-0.22, -0.325, 0.7), (0, -0.335, 0.665), (0.22, -0.325, 0.7)], [0.045, 0.06, 0.045], bun, sides=8, steps=3)
    curve_tube("sign", [(-0.27, -0.34, 0.77), (-0.14, -0.35, 0.72), (0, -0.355, 0.71), (0.14, -0.35, 0.72), (0.27, -0.34, 0.77)], [0.03, 0.04, 0.04, 0.04, 0.03], sausage, sides=8, steps=3)

    for y in (-0.36, 0.36):
        wheel("wheel", (0.28, y, 0.33), 0.33, 0.05, 8, red(), gold(), gold(), thick=0.045, sides=20)
    rod("axle", (0.28, -0.36, 0.33), (0.28, 0.36, 0.33), 0.022, iron())
    for y in (-0.24, 0.24):
        rod("hanger", (0.28, y, 0.33), (0.28, y, 0.5), 0.025, iron(), sides=8)
        rod("leg", (-0.5, y, 0.0), (-0.48, y, 0.5), 0.022, wood_dark(), sides=8)
        curve_tube("handle", [(-0.55, y, 0.6), (-0.68, y, 0.66), (-0.75, y, 0.78)], 0.018, wood_dark(), sides=8, steps=2)
    rod("push", (-0.75, -0.28, 0.78), (-0.75, 0.28, 0.78), 0.02, wood_dark(), sides=8)

    # Hot plate, sausages, bread, mustard, and a string of links hung from the awning.
    box("well", (0.5, 0.4, 0.05), (-0.28, 0.05, 1.0), steel(), bevel=0.006)
    box("water", (0.44, 0.34, 0.01), (-0.28, 0.05, 1.022), iron(), bevel=0)
    for i in range(5):
        curve_tube("sausage", [(-0.44, -0.06 + i * 0.055, 1.045), (-0.28, -0.045 + i * 0.055, 1.05), (-0.12, -0.06 + i * 0.055, 1.045)], [0.017, 0.022, 0.017], sausage, sides=6, steps=2)
    for x, y, z in ((0.16, 0.16, 1.03), (0.28, 0.18, 1.03), (0.22, 0.17, 1.085)):
        sphere("roll", 0.06, (x, y, z), bun, sides=10, scale=(0.9, 1.5, 0.65))
    for x, mat in ((0.44, gold()), (0.52, red())):
        lathe("sauce", [(0.03, 0), (0.034, 0.01), (0.034, 0.1), (0.014, 0.13), (0.012, 0.16), (0, 0.17)], (x, -0.12, 0.99), mat, 10)
    lathe("urn", [(0.07, 0), (0.1, 0.03), (0.105, 0.22), (0.085, 0.26), (0.03, 0.29), (0.03, 0.31), (0, 0.33)], (0.46, 0.16, 0.99), brass(), 14)
    cylinder("tap", 0.012, 0.07, (0.46, 0.04, 1.04), brass(), rotation=(math.pi / 2, 0, 0), bevel=0)
    links = [(0.1 + i * 0.062, -0.3, 1.62 - 0.12 * math.sin((i % 4) / 4 * math.pi)) for i in range(9)]
    for a, b in zip(links, links[1:]):
        curve_tube("link", [a, tuple((p + q) / 2 - (0.012 if k == 2 else 0) for k, (p, q) in enumerate(zip(a, b))), b], [0.007, 0.02, 0.007], sausage, sides=6, steps=2)

    for x in (-0.6, 0.6):
        for y in (-0.32, 0.32):
            rod("post", (x, y, 0.98), (x, y, 1.72), 0.016, brass(), sides=8)
        rod("tie", (x, -0.32, 1.7), (x, 0.32, 1.7), 0.012, brass(), sides=6)
        prism("gable", [(-0.39, 1.72), (0.39, 1.72), (0, 1.93)], 0.012, (x * 1.1, 0, 0), cream(), rotation=(0, 0, math.pi / 2))
    rod("ridge", (-0.7, 0, 1.94), (0.7, 0, 1.94), 0.016, gold(), sides=8)
    awning(-0.72, 0.72, 10, 0, 1.94, -0.4, 1.73, 0.05)
    awning(-0.72, 0.72, 10, 0, 1.94, 0.4, 1.73, 0.05)
    for x in (-0.71, 0.71):
        sphere("knob", 0.03, (x, 0, 1.94), gold(), sides=8)
