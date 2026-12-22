import math

from kit import box, curve_tube, cylinder, grid, rod, strap, taper, prism
from palette import bakelite, cream, ink, paper, red, rubber, steel


def build():
    black = bakelite()
    for x in (-0.13, 0.13):
        for y in (-0.13, 0.12):
            cylinder("foot", 0.012, 0.012, (x, y, 0.006), rubber(), bevel=0, sides=8)
    box("base", (0.31, 0.32, 0.028), (0, 0, 0.026), black, bevel=0.01)
    # High shoulders at the back, sloping down past the keys.
    side = [(-0.15, 0.03), (0.15, 0.03), (0.15, 0.125), (0.02, 0.128), (-0.03, 0.1), (-0.13, 0.055)]
    for x in (-0.142, 0.142):
        prism("side", side, 0.022, (x, 0, 0), black, bevel=0.005, rotation=(0, 0, math.pi / 2))
    taper("hood", (0.27, 0.13), (0.25, 0.075), 0.07, (0, -0.005, 0.102), black, bevel=0.012, shift=(0, 0.02))
    box("badge", (0.09, 0.002, 0.014), (0, -0.036, 0.122), cream(), bevel=0, rotation=(-0.55, 0, 0))
    box("well", (0.265, 0.12, 0.004), (0, -0.092, 0.048), ink(), bevel=0)
    # Type basket.
    for i in range(13):
        a = math.radians(-54 + i * 9)
        rod("bar", (math.sin(a) * 0.02, 0.0, 0.138), (math.sin(a) * 0.075, 0.03, 0.128 + math.cos(a) * 0.012), 0.0016, steel(), sides=4)
    # Four rows of round keys; two sit lower than the rest.
    for row in range(4):
        count = (9, 10, 10, 10)[row]
        for i in range(count):
            x = (i - (count - 1) / 2) * 0.0245 + (row % 2) * 0.005
            y = -0.14 + row * 0.024
            z = 0.062 + row * 0.011 - (0.006 if (row, i) in ((1, 2), (2, 6)) else 0)
            cylinder("key", 0.0088, 0.004, (x, y, z), cream(), bevel=0, sides=8)
            cylinder("rim", 0.0098, 0.003, (x, y, z - 0.002), steel(), bevel=0, sides=8)
    cylinder("space", 0.006, 0.15, (0, -0.158, 0.056), black, rotation=(0, math.pi / 2, 0), sides=6)
    # Carriage and platen.
    box("carriage", (0.33, 0.055, 0.02), (0, 0.075, 0.142), black, bevel=0.006)
    cylinder("platen", 0.019, 0.29, (0, 0.075, 0.166), rubber(), rotation=(0, math.pi / 2, 0), sides=12)
    for x in (-0.158, 0.158):
        cylinder("knob", 0.016, 0.022, (x, 0.075, 0.166), black, rotation=(0, math.pi / 2, 0), sides=12)
    curve_tube("lever", [(-0.14, 0.05, 0.158), (-0.158, 0.02, 0.17), (-0.165, -0.015, 0.182)], [0.004, 0.004, 0.006], steel(), steps=2)
    rod("bail", (-0.12, 0.057, 0.185), (0.12, 0.057, 0.185), 0.0025, steel())
    for x in (-0.09, 0.09):
        cylinder("spool", 0.025, 0.012, (x, 0.02, 0.142), steel(), sides=12)
    strap("ribbon", [(-0.07, 0.03, 0.146), (-0.02, 0.05, 0.158), (0.02, 0.05, 0.158), (0.07, 0.03, 0.146)], 0.012, (0, 0, 1), red(), 0.001)

    # The sheet comes up behind the platen, over it, and curls back.
    def sheet(u, v):
        x = (u - 0.5) * 0.21
        path = ((0.098, 0.15), (0.0935, 0.17), (0.08, 0.1885), (0.066, 0.186), (0.0535, 0.17))
        back = ((0.103, 0.2), (0.115, 0.27), (0.135, 0.31))
        points = list(reversed(back)) + list(path)
        k = min(int(v * 7 + 1e-6), 6)
        t = v * 7 - k
        y = points[k][0] * (1 - t) + points[k + 1][0] * t
        z = points[k][1] * (1 - t) + points[k + 1][1] * t
        return (x, y, z)
    grid("paper", sheet, 1, 7, paper(), thickness=0.0008)
    # The lines already typed.
    for i in range(4):
        w = (0.15, 0.13, 0.155, 0.07)[i]
        z = 0.285 - i * 0.017
        y = 0.103 + max(0, (z - 0.2)) * 0.17
        box("line", (w, 0.001, 0.004), ((w - 0.155) / 2, y - 0.0022, z), ink(), bevel=0, rotation=(-0.17, 0, 0))
