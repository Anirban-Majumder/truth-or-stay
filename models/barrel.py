import math

from kit import box, cylinder, lathe, prism, star_outline
from palette import brass, iron, red, wood, wood_dark


def build():
    # Eighteen staves: each ring point sits on a joint, so the facets read as planks.
    profile = [(0.235, 0), (0.262, 0.14), (0.288, 0.32), (0.295, 0.45), (0.288, 0.58), (0.262, 0.76), (0.235, 0.9)]
    lathe("staves", profile, (0, 0, 0), wood(), 18)
    lathe("rim", [(0.236, 0.86), (0.24, 0.905), (0.215, 0.905), (0.212, 0.875)], (0, 0, 0), wood_dark(), 18)
    for i in range(5):
        x = -0.17 + i * 0.085
        box("head", (0.08, 2 * math.sqrt(0.215**2 - x * x), 0.012), (x, 0, 0.874), wood_dark(), bevel=0.003)
    for z, r in ((0.06, 0.25), (0.2, 0.275), (0.7, 0.275), (0.84, 0.25)):
        lathe("hoop", [(r - 0.006, z - 0.02), (r + 0.004, z - 0.02), (r + 0.004, z + 0.02), (r - 0.006, z + 0.02)], (0, 0, 0), iron(), 18)
    prism("star", star_outline(0.11), 0.02, (0, -0.287, 0.45), red())
    cylinder("bung", 0.03, 0.03, (0.29, 0, 0.45), brass(), rotation=(0, math.pi / 2, 0), bevel=0.004)
