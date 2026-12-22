from kit import box, cylinder, grid, lathe, part, rod, torus
from palette import brass, enamel, glass_brown, iron, material, paper, rubber, steel

FRONT = (1.5708, 0, 0)


def build():
    white = enamel()
    box("back", (0.65, 0.02, 0.75), (0, 0.108, 0.38), white, bevel=0)
    for x in (-0.32, 0.32):
        box("side", (0.02, 0.24, 0.755), (x, 0, 0.38), white, bevel=0.005)
    for z in (0.01, 0.75):
        box("cap", (0.67, 0.25, 0.02), (0, 0, z), white, bevel=0.006)
    for z in (0.26, 0.5):
        box("shelf", (0.62, 0.2, 0.012), (0, 0.01, z), steel(), bevel=0)
    # Low bottles: the door hides them until the end, and then one gap in the row matters more than roundness.
    brown, cork, label = glass_brown(), rubber(), paper()
    for row, z in enumerate((0.02, 0.267, 0.507)):
        for i, x in enumerate((-0.235, -0.14, -0.045, 0.05, 0.145, 0.24)):
            if (row, i) == (1, 3):
                continue
            r, h = (0.036, 0.15 + 0.03 * ((i + row) % 2)) if row != 1 else (0.028, 0.12)
            lathe("bottle", [(r, 0), (r, h * 0.62), (r * 0.42, h * 0.78), (r * 0.42, h * 0.88)], (x, 0.03, z), brown, 8)
            cylinder("stopper", r * 0.5, h * 0.12, (x, 0.03, z + h * 0.94), cork, bevel=0, sides=6)
            box("label", (r * 1.1, 0.002, h * 0.32), (x, 0.03 - r * 0.96, z + h * 0.32), label, bevel=0)
    red = material("cross", (0.36, 0.02, 0.016), 0.4)
    door = [
        box("door", (0.64, 0.022, 0.735), (0, -0.135, 0.38), white, bevel=0.006),
        box("raised", (0.52, 0.01, 0.4), (0, -0.148, 0.505), white, bevel=0.008),
        box("cross", (0.2, 0.006, 0.066), (0, -0.155, 0.53), red, bevel=0),
        box("cross", (0.066, 0.0064, 0.2), (0, -0.155, 0.53), red, bevel=0),
        box("lock", (0.215, 0.03, 0.09), (0.13, -0.16, 0.23), iron(), bevel=0.006),
        box("slot", (0.19, 0.002, 0.05), (0.13, -0.1755, 0.23), steel(), bevel=0),
        box("notice", (0.17, 0.001, 0.1), (-0.17, -0.1468, 0.22), paper(), bevel=0),
    ]
    for i in range(4):
        x = 0.063 + i * 0.045
        door.append(cylinder("wheel", 0.022, 0.032, (x, -0.17, 0.23), brass(), rotation=(0, 1.5708, 0), sides=12))
        door.append(box("number", (0.014, 0.001, 0.018), (x, -0.1925, 0.23), paper(), bevel=0))
    for z in (0.12, 0.64):
        door.append(cylinder("hinge", 0.011, 0.07, (-0.322, -0.14, z), steel(), sides=8))
    part("door", (-0.32, -0.135, 0.38), *door)
