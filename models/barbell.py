import math

from kit import box, lathe, prism, rod, sphere, star_outline
from palette import cream, gold, ink, iron, wood_dark


def build():
    # Goliath's show weight: cast globes, a wrapped grip, a little wooden rest so it cannot roll.
    along = (0, math.pi / 2, 0)
    rod("bar", (-0.5, 0, 0.2), (0.5, 0, 0.2), 0.02, iron(), sides=12)
    lathe("grip", [(0.021, -0.15), (0.026, -0.14), (0.026, 0.14), (0.021, 0.15)], (0, 0, 0.2), wood_dark(), 12, along)
    for s in (-1, 1):
        x = s * 0.45
        sphere("globe", 0.195, (x, 0, 0.2), ink(), sides=24)
        lathe("collar", [(0.05, -0.02), (0.055, 0), (0.035, 0.03)], (s * 0.255, 0, 0.2), gold(), 14, (0, -s * math.pi / 2, 0))
        lathe("belt", [(0.1955, -0.014), (0.2, -0.01), (0.2, 0.01), (0.1955, 0.014)], (x, 0, 0.2), gold(), 28, along)
        prism("star", star_outline(0.055), 0.03, (s * 0.545, -0.155, 0.225), cream(), rotation=(0.1, 0, s * 0.55))
        for y in (-0.12, 0.12):
            box("chock", (0.2, 0.05, 0.05), (x, y, 0.025), wood_dark(), 0.008, (0.4 if y < 0 else -0.4, 0, 0))
        box("tie", (0.07, 0.28, 0.02), (x, 0, 0.01), wood_dark(), bevel=0)
