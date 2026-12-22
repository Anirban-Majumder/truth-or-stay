import math

from kit import box, curve_tube, lathe, mesh, prism, sphere, star_outline
from palette import blue, brass, cream, gold, green, linen, red, wood, wood_dark


def quilt(x0, x1, y0, y1, z, mat):
    """A rumpled cover with one edge hanging over the front."""
    nx, ny = 12, 7
    points, faces = [], []
    for i in range(nx + 1):
        for j in range(ny + 1):
            u, v = i / nx, j / ny
            x = x0 + (x1 - x0) * u + 0.012 * math.sin(v * 9)
            y = y1 + (y0 - y1) * min(1, v * 1.35)
            fall = max(0.0, v * 1.35 - 1) * 0.62
            lump = 0.018 * math.sin(u * 11 + v * 3) * math.sin(v * 7 + u * 4) + 0.02 * math.sin(u * 4)
            points.append((x, y - (0.012 + 0.012 * math.sin(u * 23) if fall else 0), z + (lump if not fall else -fall + 0.012 * math.sin(u * 13))))
    for i in range(nx):
        for j in range(ny):
            a, b = i * (ny + 1) + j, (i + 1) * (ny + 1) + j
            faces.append((a, a + 1, b + 1, b))
    obj = mesh("quilt", points, faces, mat)
    solid = obj.modifiers.new("thickness", "SOLIDIFY")
    solid.thickness = 0.02
    return obj


def build():
    # A caravan cupboard bed, lying along x: drawers below, panelled boards at both ends.
    box("plinth", (1.84, 0.68, 0.06), (0, 0.01, 0.03), wood_dark(), bevel=0)
    box("case", (1.82, 0.7, 0.36), (0, 0.01, 0.23), wood_dark())
    for x in (-0.45, 0.45):
        box("drawer", (0.84, 0.024, 0.25), (x, -0.348, 0.23), wood(), bevel=0.006)
        box("field", (0.7, 0.01, 0.14), (x, -0.362, 0.23), green(), bevel=0.004)
        for s in (-1, 1):
            sphere("knob", 0.018, (x + s * 0.2, -0.378, 0.23), brass(), sides=8)
    box("rail", (1.84, 0.03, 0.07), (0, -0.352, 0.41), wood(), bevel=0.01)
    for s in (-1, 1):
        x = s * 0.925
        board = [(-0.36, 0), (0.36, 0), (0.36, 0.86), (0.24, 0.9), (0.14, 0.97), (0, 0.995), (-0.14, 0.97), (-0.24, 0.9), (-0.36, 0.86)]
        prism("board", board, 0.045, (x, 0, 0), wood(), bevel=0.008, rotation=(0, 0, math.pi / 2))
        for y in (-0.35, 0.35):
            lathe("knob", [(0.026, 0), (0.014, 0.012), (0.026, 0.036), (0, 0.06)], (x, y * 0.98, 0.86), brass(), 8)
        prism("star", star_outline(0.09), 0.01, (x - s * 0.024, 0, 0.8), gold(), rotation=(0, 0, math.pi / 2))
    box("mattress", (1.79, 0.66, 0.13), (0, 0.01, 0.49), linen(), bevel=0.035)
    box("pillow", (0.36, 0.5, 0.13), (-0.68, 0.03, 0.6), linen(), 0.05, (0, -0.22, 0.05))
    # The dent where a head was, and Vane's dressing gown thrown across the foot.
    quilt(-0.46, 0.88, -0.405, 0.33, 0.578, red())
    box("turnback", (0.13, 0.64, 0.025), (-0.45, 0.0, 0.592), cream(), 0.01, (0, 0.05, 0.02))
    for i in range(3):
        box("gown", (0.32 - i * 0.05, 0.4 - i * 0.06, 0.035), (0.6 + i * 0.02, 0.05 + i * 0.03, 0.618 + i * 0.024), blue(), 0.015, (0.03 * i, 0.04, 0.3 + i * 0.2))
    curve_tube("cord", [(0.5, -0.1, 0.665), (0.62, -0.2, 0.64), (0.7, -0.36, 0.63), (0.72, -0.445, 0.5), (0.7, -0.445, 0.42)], 0.01, gold(), sides=5, steps=3)
