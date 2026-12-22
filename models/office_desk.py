import math

from kit import box, curve_tube, cylinder, grid, lathe, material, part, rod, sphere, torus
from palette import brass, bulb, glass_brown, ink, leather, paper, wood, wood_dark


def pull(x, y, z):
    return curve_tube("pull", [(x - 0.055, y + 0.006, z + 0.012), (x - 0.04, y - 0.022, z), (x + 0.04, y - 0.022, z), (x + 0.055, y + 0.006, z + 0.012)], 0.006, brass(), sides=5, steps=2)


def build():
    dark, light = wood_dark(), wood()
    box("top", (1.62, 0.82, 0.04), (0, 0, 0.78), dark, bevel=0.012)
    box("moulding", (1.56, 0.76, 0.025), (0, 0, 0.748), dark, bevel=0.008)
    box("leather", (1.0, 0.5, 0.004), (0.05, -0.1, 0.801), leather(), bevel=0)
    for side in (-1, 1):
        x = side * 0.55
        for dx in (-0.22, 0.22):
            box("wall", (0.02, 0.72, 0.66), (x + dx, 0, 0.41), light, bevel=0.003)
        box("back", (0.42, 0.02, 0.66), (x, 0.35, 0.41), light, bevel=0)
        box("bottom", (0.48, 0.76, 0.08), (x, 0, 0.04), dark, bevel=0.01)
        for z in (0.09, 0.27, 0.49, 0.71):
            box("rail", (0.42, 0.7, 0.016), (x, 0, z), light, bevel=0)
        for z in (0.6, 0.38, 0.18):
            if side > 0 and z == 0.6:
                continue
            h = 0.2 if z > 0.2 else 0.16
            box("front", (0.41, 0.02, h - 0.012), (x, -0.355, z), dark, bevel=0.006)
            pull(x, -0.366, z + 0.01)
    # The drawer that opens: an agreement in an envelope lies in it.
    x, z = 0.55, 0.6
    inner = [
        box("front", (0.41, 0.02, 0.188), (x, -0.355, z), dark, bevel=0.006), pull(x, -0.366, z + 0.01),
        box("floor", (0.39, 0.64, 0.01), (x, -0.03, z - 0.08), light, bevel=0),
        box("back", (0.39, 0.01, 0.13), (x, 0.285, z - 0.015), light, bevel=0),
        box("folder", (0.23, 0.31, 0.006), (x, -0.16, z - 0.071), material("manila", (0.42, 0.3, 0.14), 0.9), bevel=0, rotation=(0, 0, 0.08)),
        box("agreement", (0.2, 0.28, 0.003), (x + 0.012, -0.165, z - 0.066), paper(), bevel=0, rotation=(0, 0, 0.03)),
    ]
    for dx in (-0.19, 0.19):
        inner.append(box("wall", (0.01, 0.64, 0.13), (x + dx, -0.03, z - 0.015), light, bevel=0))
    part("drawer", (x, -0.355, z), *inner)
    cylinder("lock", 0.01, 0.004, (0, -0.352, 0.72), brass(), rotation=(math.pi / 2, 0, 0), bevel=0, sides=10)
    box("apron", (0.64, 0.02, 0.09), (0, -0.34, 0.69), dark, bevel=0.004)
    box("modesty", (0.66, 0.02, 0.6), (0, 0.33, 0.43), light, bevel=0)
    # Everything on top is squared to the edge.
    box("blotter", (0.56, 0.38, 0.006), (0.3, -0.15, 0.806), material("blotter", (0.015, 0.07, 0.035), 0.95), bevel=0)
    for dx in (-0.265, 0.265):
        box("holder", (0.035, 0.38, 0.009), (0.3 + dx, -0.15, 0.807), dark, bevel=0.002)
    for i in range(3):
        box("sheet", (0.2, 0.26, 0.0015), (0.29 + i * 0.002, -0.15, 0.811 + i * 0.0018), paper(), bevel=0)
    for i in range(3):
        box("file", (0.23, 0.31, 0.018), (-0.38, -0.12, 0.812 + i * 0.019), material("manila", (0.42, 0.3, 0.14), 0.9), bevel=0.003, rotation=(0, 0, 0.02 * i))
    box("stand", (0.22, 0.09, 0.014), (-0.06, 0.2, 0.808), dark, bevel=0.004)
    for dx in (-0.06, 0.06):
        lathe("inkwell", [(0.024, 0), (0.026, 0.02), (0.018, 0.034), (0.012, 0.037)], (-0.06 + dx, 0.21, 0.815), ink(), 10)
    rod("pen", (-0.15, 0.17, 0.82), (0.02, 0.172, 0.82), 0.004, brass())
    lathe("lampfoot", [(0.085, 0), (0.085, 0.01), (0.03, 0.026), (0.012, 0.035), (0.011, 0.31)], (-0.6, 0.15, 0.8), brass(), 16)
    for k, (d, mat) in enumerate(((0.0, brass()), (0.004, material("shade-inside", (0.6, 0.5, 0.32), 0.6)))):
        def shade(u, v):
            a = u * math.tau * (1 if not k else -1)
            r = 0.155 - 0.1 * v**0.65 - d
            return (-0.6 + math.cos(a) * r, 0.15 + math.sin(a) * r, 1.085 + 0.12 * v - d)
        grid("shade", shade, 20, 3, mat)
    torus("shade-rim", 0.153, 0.003, (-0.6, 0.15, 1.084), brass(), sides=4, around=20)
    cylinder("cap", 0.055, 0.006, (-0.6, 0.15, 1.205), brass(), sides=16)
    sphere("glow", 0.036, (-0.6, 0.15, 1.12), bulb())
