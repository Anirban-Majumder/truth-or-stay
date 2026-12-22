import math

from kit import box, cylinder, mesh, rod
from palette import iron, paint_grey, steel


def build():
    paint = paint_grey()
    for x in (-0.468, 0.468):
        box("frame", (0.064, 0.035, 1.0), (x, 0, 0.5), paint, bevel=0.006)
    for z in (0.032, 0.968):
        box("frame", (0.874, 0.033, 0.064), (0, 0, z), paint, bevel=0.006)
    # Pressed slats, each a bent strip. One is buckled outwards: somebody pushed from inside.
    for i in range(11):
        z = 0.115 + i * 0.077
        n = 6
        points, faces = [], []
        for k in range(n + 1):
            x = -0.44 + 0.88 * k / n
            push = 0.028 * math.exp(-((x - 0.1) / 0.16) ** 2) if i in (4, 5) else 0
            for y, dz in ((-0.014 - push, -0.024), (0.0 - push, 0.004), (0.014 - push, 0.026), (0.017 - push, 0.023), (0.003 - push, 0.0), (-0.011 - push, -0.027)):
                points.append((x, y, z + dz + (0.01 if push > 0.01 and i == 5 else 0)))
        for k in range(n):
            a = k * 6
            faces += [(a + j, a + (j + 1) % 6, a + 6 + (j + 1) % 6, a + 6 + j) for j in range(6)]
        faces = [f[::-1] for f in faces]
        mesh("slat", points, faces, paint)
    rod("stay", (0, 0.02, 0.06), (0, 0.02, 0.94), 0.007, iron())
    for x in (-0.468, 0.468):
        for z in (0.06, 0.94):
            # Slotted screws, wide enough for the handle of a spoon.
            cylinder("screw", 0.014, 0.008, (x, -0.0205, z), steel(), rotation=(math.pi / 2, 0, 0), sides=10)
            box("slot", (0.022, 0.002, 0.004), (x, -0.0246, z), iron(), bevel=0, rotation=(0, 0.5 + x + z, 0))
