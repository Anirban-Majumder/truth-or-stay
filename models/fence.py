import math

from kit import box, prism, rod, star_outline
from palette import iron, paper, red, wood, wood_dark


def build():
    # Yard fencing: weathered pales of uneven height, one slipped, one split, with an old bill pasted on.
    width = 0.152
    for i in range(13):
        x = -0.924 + i * 0.154
        h = 1.5 + 0.045 * math.sin(i * 2.3) + 0.02 * math.sin(i * 5.1)
        lean = 0.012 * math.sin(i * 3.7)
        if i == 9:
            h, lean = 1.44, 0.075
        w = width / 2 - 0.004
        top = [(w, h - 0.055), (w * 0.35, h), (-w * 0.35, h), (-w, h - 0.055)]
        if i == 3:
            top = [(w, h - 0.3), (w * 0.3, h - 0.17), (w * 0.1, h - 0.25), (-w * 0.4, h - 0.05), (-w, h - 0.12)]
        board = [(-w, 0.03), (w, 0.03), *top]
        prism("pale", board, 0.022, (x, -0.012 - 0.004 * (i % 2), 0), wood(), bevel=0.003, rotation=(0, lean, 0))
        for z in (0.35, 1.2):
            box("nail", (0.01, 0.004, 0.01), (x + 0.02, -0.028, z + 0.01), iron(), bevel=0)
    for z in (0.35, 1.2):
        box("rail", (2.0, 0.04, 0.085), (0, 0.022, z), wood_dark(), bevel=0.005)
    for x in (-0.95, 0.95):
        box("post", (0.09, 0.07, 1.6), (x, 0.03, 0.8), wood_dark(), bevel=0.01)
    rod("brace", (-0.88, 0.022, 0.38), (0.88, 0.022, 1.17), 0.016, wood_dark(), sides=4)
    box("bill", (0.4, 0.003, 0.56), (-0.2, -0.0295, 0.92), paper(), 0, (0, 0.04, 0))
    prism("bill-star", star_outline(0.12, centre=(-0.2, 0.98)), 0.003, (0, -0.032, 0), red())
    for z, w in ((1.14, 0.32), (0.79, 0.28), (0.73, 0.2)):
        box("bill-line", (w, 0.002, 0.028), (-0.2, -0.032, z), red(), 0, (0, 0.04, 0))
