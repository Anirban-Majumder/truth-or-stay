import math

from kit import box, cylinder, lathe, material, part, rod, torus
from palette import brass, cream, iron, steel

FLAT = (math.pi / 2, 0, 0)


def build():
    # Black japanned iron with a thin gold line, on four stub feet.
    shell = material("japanned", (0.018, 0.024, 0.02), 0.3, 0.3)
    box("back", (0.594, 0.06, 0.78), (0, 0.29, 0.44), shell, bevel=0.01)
    for x in (-0.27, 0.27):
        box("side", (0.06, 0.6, 0.78), (x, -0.01, 0.44), shell, bevel=0.012)
        for y in (-0.24, 0.25):
            cylinder("foot", 0.032, 0.05, (x * 0.88, y, 0.025), iron(), sides=12)
    for z in (0.075, 0.815):
        box("cap", (0.61, 0.645, 0.07), (0, 0.0, z), shell, bevel=0.014)
    box("lining", (0.48, 0.01, 0.67), (0, 0.255, 0.44), steel(), bevel=0)
    box("shelf", (0.48, 0.5, 0.014), (0, 0.01, 0.42), steel(), bevel=0)
    for z in (0.2, 0.68):
        cylinder("hinge", 0.014, 0.09, (-0.272, -0.322, z), steel(), sides=8)
    line = brass()
    door = [
        box("door", (0.48, 0.05, 0.67), (0, -0.3, 0.44), shell, bevel=0.01),
        box("step", (0.44, 0.04, 0.63), (0, -0.26, 0.44), steel(), bevel=0.004),
        lathe("dial", [(0.062, 0), (0.06, 0.01), (0.04, 0.016), (0.038, 0.034), (0.03, 0.038)], (-0.04, -0.33, 0.55), steel(), 20, FLAT),
        torus("ring", 0.07, 0.007, (-0.04, -0.328, 0.55), line, rotation=FLAT, sides=6, around=24),
        lathe("boss", [(0.03, 0), (0.03, 0.008), (0.018, 0.016), (0.016, 0.035)], (0.11, -0.325, 0.36), line, 14, FLAT),
        rod("handle", (0.035, -0.365, 0.36), (0.185, -0.365, 0.36), 0.009, line, sides=8),
        cylinder("ball", 0.014, 0.022, (0.035, -0.365, 0.36), line, rotation=(0, math.pi / 2, 0), bevel=0.006, sides=10),
        cylinder("ball", 0.014, 0.022, (0.185, -0.365, 0.36), line, rotation=(0, math.pi / 2, 0), bevel=0.006, sides=10),
        box("maker", (0.15, 0.003, 0.04), (0, -0.3265, 0.7), line, bevel=0.001),
        box("mark", (0.004, 0.003, 0.012), (-0.04, -0.327, 0.628), cream(), bevel=0),
    ]
    for i in range(20):
        a = i * math.tau / 20
        long = 0.012 if i % 5 == 0 else 0.006
        door.append(box("tick", (0.002, 0.001, long), (-0.04 + math.sin(a) * 0.05, -0.3432, 0.55 + math.cos(a) * 0.05), cream(), bevel=0, rotation=(0, a, 0)))
    for z in (0.135, 0.745):
        door.append(box("line", (0.42, 0.002, 0.004), (0, -0.3255, z), line, bevel=0))
    for x in (-0.21, 0.21):
        door.append(box("line", (0.004, 0.002, 0.614), (x, -0.3255, 0.44), line, bevel=0))
    for z in (0.25, 0.44, 0.63):
        door.append(rod("bolt", (0.2, -0.262, z), (0.236, -0.262, z), 0.013, steel(), sides=8))
    part("door", (-0.25, -0.33, 0.44), *door)
