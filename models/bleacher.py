import math

from kit import box, prism, rod
from palette import blue, iron, paper, red, wood, wood_dark


def build():
    # Three rows of planks on trestles that pack flat for the road. The front is low, facing -y.
    for x in (-1.85, -0.62, 0.62, 1.85):
        string = [(-0.88, 0.0), (-0.8, 0.0), (0.88, 1.02), (0.88, 1.18), (0.8, 1.2), (-0.88, 0.18)]
        prism("string", string, 0.05, (x, 0, 0), wood_dark(), bevel=0.005, rotation=(0, 0, math.pi / 2))
        for y, top in ((-0.62, 0.4), (-0.02, 0.8), (0.58, 1.2)):
            box("leg", (0.06, 0.07, top), (x + 0.055, y, top / 2), wood_dark(), bevel=0.005)
            box("bearer", (0.05, 0.44, 0.07), (x - 0.05, y, top + 0.02), wood_dark(), bevel=0.005)
        box("sole", (0.09, 1.76, 0.04), (x + 0.055, 0, 0.02), wood_dark(), bevel=0.005)
    for row, (y, top) in enumerate(((-0.62, 0.45), (-0.02, 0.85), (0.58, 1.25))):
        for k, dy in enumerate((-0.115, 0.115)):
            box("seat", (4.0, 0.215, 0.045), (0.012 * (-1) ** (row + k), y + dy, top + 0.005), wood(), 0.008, (0, 0, 0.003 * (-1) ** k))
        box("edge", (3.96, 0.02, 0.1), (0, y - 0.215, top - 0.05), (red(), blue(), red())[row], bevel=0.004)
        if row:
            box("footboard", (3.9, 0.2, 0.03), (0, y - 0.3, top - 0.4), wood(), bevel=0.005)
    for s in (-1, 1):
        rod("brace", (s * 1.85, 0.66, 0.08), (s * 0.62, 0.66, 1.1), 0.014, iron(), sides=6)
        rod("brace", (s * 0.62, 0.66, 0.08), (s * 1.85, 0.66, 1.1), 0.014, iron(), sides=6)
    box("back", (4.0, 0.03, 0.09), (0, 0.84, 1.24), wood(), bevel=0.006)
    # What last year's crowd left: programmes and a paper bag.
    for x, y, z, turn in ((-1.2, -0.6, 0.481, 0.4), (0.9, 0.02, 0.881, -0.7), (1.35, 0.6, 1.281, 0.2), (-0.3, -0.9, 0.004, 1.0)):
        box("programme", (0.14, 0.2, 0.004), (x, y, z), paper(), 0, (0, 0, turn))
    box("programme", (0.1, 0.14, 0.005), (0.9, 0.02, 0.8835), red(), 0, (0, 0, -0.7))
