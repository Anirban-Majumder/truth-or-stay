from kit import box, cylinder, part, taper
from palette import burnt, iron, paint_grey, paper, steel


def drawer(z, shell, trim, label, out=0.0, tilt=0.0, h=0.285):
    y = -0.3 - out
    turn = (tilt, 0, 0)
    pieces = [
        box("front", (0.45, 0.02, h), (0, y, z), shell, bevel=0.006, rotation=turn),
        box("recess", (0.12, 0.006, 0.045), (0, y - 0.011, z + 0.06), trim, bevel=0.002, rotation=turn),
        box("pull", (0.12, 0.026, 0.012), (0, y - 0.022, z + 0.077), trim, bevel=0.004, rotation=turn),
    ]
    if label:
        pieces += [box("frame", (0.1, 0.004, 0.045), (0, y - 0.0115, z + 0.005), trim, bevel=0),
                   box("card", (0.086, 0.002, 0.032), (0, y - 0.0145, z + 0.005), label, bevel=0)]
    return pieces


def build():
    paint = paint_grey()
    box("body", (0.5, 0.58, 1.3), (0, 0.015, 0.685), paint, bevel=0.01)
    box("top", (0.5, 0.62, 0.03), (0, 0, 1.335), paint, bevel=0.008)
    box("plinth", (0.46, 0.52, 0.04), (0, 0.02, 0.02), iron(), bevel=0)
    for i in range(4):
        drawer(0.2 + i * 0.305, paint, steel(), paper(), out=0.012 if i == 2 else 0)
    cylinder("lock", 0.012, 0.012, (0.19, -0.312, 1.21), steel(), rotation=(1.5708, 0, 0), sides=10)
    # Files that no longer fit.
    for i in range(4):
        box("file", (0.24, 0.32, 0.012), (0.02 + (i % 2) * 0.012, -0.02, 1.357 + i * 0.013), paper(), bevel=0.002, rotation=(0, 0, 0.1 + i * 0.07))
