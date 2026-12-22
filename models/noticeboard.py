import math

from kit import box, cylinder, grid
from palette import brass, cream, ink, material, paper, red, wood, wood_dark


def build():
    # Flat on the wall at y = +0.025, origin at the middle of its bottom edge.
    cork = material("cork", (0.36, 0.2, 0.1), 0.95)
    box("cork", (0.94, 0.012, 0.64), (0, 0.016, 0.35), cork, bevel=0)
    for z in (0.02, 0.68):
        box("frame", (1.0, 0.03, 0.04), (0, 0.01, z), wood(), bevel=0.006)
    for x in (-0.48, 0.48):
        box("frame", (0.04, 0.027, 0.66), (x, 0.0115, 0.35), wood(), bevel=0.006)

    def sheet(x, z, w, h, turn, mat, lines=0, curl=0.012, head=True):
        c, s = math.cos(turn), math.sin(turn)
        def at(u, v):
            a, b = (u - 0.5) * w, (v - 1) * h + h / 2
            lift = curl * (1 - v) ** 2 * (0.4 + u)
            return (x + a * c + b * s, 0.0085 - lift, z - a * s + b * c)
        grid("notice", at, 2, 3, mat)
        pin = (0, h / 2 - 0.014)
        cylinder("pin", 0.006, 0.008, (x + pin[1] * s, 0.004, z + pin[1] * c), brass(), rotation=(math.pi / 2, 0, 0), bevel=0, sides=8)
        for i in range(lines):
            b = h * 0.3 - i * 0.022 - (0.014 if head and i else 0)
            v = (b - h / 2) / h + 1
            wide = w * (0.6 if i == 0 and head else 0.5 if i == lines - 1 else 0.78)
            off = 0 if i == 0 and head else (wide - w * 0.78) / 2
            box("line", (wide, 0.001, 0.008 if i == 0 and head else 0.004), (x + off * c + b * s, 0.0072 - curl * (1 - v) ** 2 * 1.05, z - off * s + b * c), ink(), bevel=0, rotation=(0, turn, 0))

    sheet(-0.31, 0.41, 0.23, 0.33, 0.03, paper(), 9)
    sheet(-0.05, 0.47, 0.2, 0.26, -0.04, cream(), 6)
    sheet(0.2, 0.5, 0.15, 0.2, 0.05, paper(), 5)
    sheet(-0.05, 0.19, 0.24, 0.15, 0.02, paper(), 3)
    sheet(0.17, 0.22, 0.12, 0.17, -0.1, cream(), 4)
    # A calendar stopped in November, one day ringed.
    sheet(0.36, 0.36, 0.16, 0.24, 0, cream(), 1, curl=0.003)
    for row in range(5):
        for column in range(7):
            box("day", (0.01, 0.001, 0.008), (0.36 + (column - 3) * 0.019, 0.0062, 0.39 - row * 0.024), red() if (row, column) == (2, 4) else ink(), bevel=0)
    # A pale square and two pins where something was taken down.
    box("ghost", (0.11, 0.001, 0.07), (-0.33, 0.0095, 0.14), material("cork-pale", (0.5, 0.31, 0.17), 0.95), bevel=0)
    for x in (-0.375, -0.285):
        cylinder("pin", 0.006, 0.008, (x, 0.006, 0.168), brass(), rotation=(math.pi / 2, 0, 0), bevel=0, sides=8)
