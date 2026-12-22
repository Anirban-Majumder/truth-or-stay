import math
import random

from kit import box, cylinder, lathe, prism, sphere, star_outline
from palette import brass, cream, gold, ink, paper, red, wood, wood_dark


def build():
    # A clerk's desk against a wall of pigeonholes. Vane files nothing and throws nothing away.
    pick = random.Random(12)
    box("base", (1.06, 0.42, 0.06), (0, 0.0, 0.03), wood_dark(), bevel=0.01)
    box("case", (1.02, 0.4, 0.66), (0, 0.0, 0.39), wood_dark())
    for x in (-0.255, 0.255):
        box("door", (0.47, 0.02, 0.44), (x, -0.205, 0.32), wood(), bevel=0.005)
        box("panel", (0.34, 0.012, 0.31), (x, -0.217, 0.32), wood_dark(), bevel=0.005)
        sphere("knob", 0.016, (x * 0.16, -0.228, 0.36), brass(), sides=8)
        box("drawer", (0.47, 0.02, 0.12), (x, -0.205, 0.63), wood(), bevel=0.005)
        sphere("knob", 0.014, (x, -0.226, 0.63), brass(), sides=8)
    box("top", (1.1, 0.45, 0.035), (0, 0, 0.735), wood(), bevel=0.01)

    low, high = 0.752, 1.5
    box("back", (1.02, 0.02, high - low), (0, 0.205, (low + high) / 2), wood_dark(), bevel=0)
    columns, rows = 6, 4
    cell_w, cell_h = 1.0 / columns, (high - low) / rows
    for i in range(columns + 1):
        box("upright", (0.018 if 0 < i < columns else 0.03, 0.28, high - low), (-0.5 + i * cell_w, 0.06, (low + high) / 2), wood(), bevel=0.002)
    for j in range(1, rows + 1):
        box("shelf", (1.02, 0.275, 0.014), (0, 0.062, low + j * cell_h), wood(), bevel=0.002)
    for i in range(columns):
        for j in range(rows):
            x, z = -0.5 + (i + 0.5) * cell_w, low + j * cell_h + 0.008
            kind = pick.random()
            mats = (paper(), cream(), paper(), red())
            if kind < 0.45:  # letters on edge, leaning
                for k in range(pick.randint(3, 5)):
                    h = pick.uniform(0.09, 0.155)
                    box("letter", (0.006, pick.uniform(0.17, 0.23), h), (x - 0.052 + k * 0.022, 0.06 - pick.uniform(0, 0.03), z + h / 2), pick.choice(mats), 0, (0, pick.uniform(-0.05, 0.2), 0))
            elif kind < 0.75:  # a stack lying flat
                z += 0.004
                for k in range(pick.randint(3, 5)):
                    h = pick.uniform(0.01, 0.026)
                    box("stack", (pick.uniform(0.1, 0.132), pick.uniform(0.2, 0.26), h), (x, 0.05 - pick.uniform(0, 0.04), z + h / 2), pick.choice(mats), 0, (0, 0, pick.uniform(-0.08, 0.08)))
                    z += h + 0.001
            elif kind < 0.92:  # rolled plans
                for dx, dz in ((-0.032, 0.03), (0.032, 0.03), (0, 0.082)):
                    cylinder("roll", 0.026, 0.26, (x + dx, 0.045 - pick.uniform(0, 0.03), z + dz), paper(), rotation=(math.pi / 2, 0, 0), bevel=0, sides=8)
    box("cornice", (1.1, 0.34, 0.035), (0, 0.045, 1.518), wood_dark(), bevel=0.012)
    prism("crest", [(-0.3, 1.53), (0.3, 1.53), (0.2, 1.57), (0.08, 1.595), (-0.08, 1.595), (-0.2, 1.57)], 0.03, (0, -0.08, 0), wood_dark(), bevel=0.005)
    prism("star", star_outline(0.026, centre=(0, 1.56)), 0.012, (0, -0.097, 0), gold())
    # The writing shelf: loose sheets, a stamp, an ink bottle.
    for x, y, turn in ((-0.2, -0.15, 0.15), (-0.12, -0.14, -0.1), (0.2, -0.155, 0.35)):
        box("sheet", (0.2, 0.13, 0.003), (x, y, 0.7545 + 0.003 * (x > -0.15)), paper(), 0, (0, 0, turn))
    lathe("ink", [(0.028, 0), (0.028, 0.03), (0.013, 0.04), (0.013, 0.052), (0, 0.055)], (0.4, -0.15, 0.7525), ink(), 10)
    lathe("stamp", [(0.024, 0), (0.024, 0.018), (0.01, 0.026), (0.016, 0.06), (0, 0.075)], (0.02, -0.16, 0.7525), red(), 10)
