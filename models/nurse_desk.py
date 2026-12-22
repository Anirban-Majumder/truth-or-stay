import math

from kit import bottle, box, cone, curve_tube, cylinder, grid, lathe, material, rod, sphere, taper
from palette import book_cloth, brass, ink, paper, porcelain, wood, wood_dark


def build():
    oak, dark = wood(), wood_dark()
    box("top", (1.66, 0.76, 0.035), (0, 0, 0.7825), oak, bevel=0.009)
    box("under", (1.6, 0.7, 0.02), (0, 0, 0.756), dark, bevel=0)
    for x in (-0.76, 0.76):
        for y in (-0.31, 0.31):
            taper("leg", (0.042, 0.042), (0.065, 0.065), 0.75, (x, y, 0.375), dark, bevel=0.006)
        box("stretcher", (0.03, 0.58, 0.035), (x, 0, 0.16), dark)
        box("side", (0.02, 0.58, 0.18), (x, 0, 0.655), dark, bevel=0)
    box("back", (1.5, 0.02, 0.32), (0, 0.31, 0.585), dark, bevel=0)
    box("foot-rail", (1.5, 0.03, 0.035), (0, 0.1, 0.16), dark)
    box("drawers", (1.5, 0.6, 0.175), (0, 0.01, 0.655), dark, bevel=0)
    for x in (-0.35, 0.35):
        box("front", (0.62, 0.025, 0.145), (x, -0.31, 0.655), oak, bevel=0.007)
        curve_tube("pull", [(x - 0.05, -0.32, 0.665), (x - 0.036, -0.346, 0.655), (x + 0.036, -0.346, 0.655), (x + 0.05, -0.32, 0.665)], 0.006, brass(), sides=5, steps=2)
        cylinder("lock", 0.009, 0.004, (x, -0.324, 0.705), brass(), rotation=(math.pi / 2, 0, 0), bevel=0, sides=10)
    # The night book lies open, a pen in the gutter and half a page written.
    cover = book_cloth()
    box("book", (0.44, 0.31, 0.01), (0.35, -0.05, 0.806), cover, bevel=0.003)

    def page(u, v):
        x = (u - 0.5) * 0.42
        return (0.35 + x, -0.195 + 0.29 * v, 0.812 + 0.03 * abs(math.sin(min(1, abs(x) / 0.21) * math.pi)) ** 0.5 * (1 - abs(x) * 2.4) + 0.004)
    grid("pages", page, 12, 1, paper(), thickness=0.018)
    for y in (-0.196, 0.096):
        box("edge", (0.41, 0.002, 0.012), (0.35, y, 0.813), paper(), bevel=0)
    for side, lines in ((-1, 11), (1, 6)):
        for i in range(lines):
            box("line", (0.13 if i != lines - 1 else 0.07, 0.003, 0.0006), (0.35 + side * 0.1 - (0 if i != lines - 1 else 0.03), 0.07 - i * 0.021, 0.8375), ink(), bevel=0)
    rod("pen", (0.42, -0.14, 0.842), (0.31, -0.02, 0.842), 0.0045, ink())
    rod("nib", (0.31, -0.02, 0.842), (0.298, -0.007, 0.8405), 0.0025, brass())
    # A banker's lamp.
    lathe("lampfoot", [(0.085, 0.8), (0.085, 0.812), (0.05, 0.824), (0.016, 0.835), (0.012, 0.9), (0.017, 0.92), (0.011, 0.94), (0.011, 1.12)], (-0.55, 0.12, 0), brass(), 16)
    shade = material("shade", (0.02, 0.16, 0.07), 0.12)
    grid("shade", lambda u, v: (-0.55 + (0.17 - 0.115 * v**0.7) * math.cos(u * math.tau), 0.12 + (0.17 - 0.115 * v**0.7) * math.sin(u * math.tau), 1.115 + 0.115 * v), 20, 3, shade)
    lit = material("shade-inside", (0.5, 0.62, 0.5), 0.5)
    grid("shade-inside", lambda u, v: (-0.55 + (0.166 - 0.115 * v**0.7) * math.cos(-u * math.tau), 0.12 + (0.166 - 0.115 * v**0.7) * math.sin(-u * math.tau), 1.113 + 0.112 * v), 20, 3, lit)
    lathe("cap", [(0.055, 1.228), (0.04, 1.24), (0.012, 1.246), (0.01, 1.26), (0, 1.268)], (-0.55, 0.12, 0), brass(), 12)
    curve_tube("chain", [(-0.5, 0.07, 1.14), (-0.5, 0.07, 1.05)], 0.002, brass(), sides=3, steps=1)
    sphere("glow", 0.04, (-0.55, 0.12, 1.14), material("lamp-green", (0.6, 1.0, 0.65), 0.3, glow=2.5))
    # The wireless, a cup gone cold, two bottles.
    box("radio", (0.34, 0.17, 0.21), (0, 0.18, 0.906), oak, bevel=0.035)
    box("speaker", (0.19, 0.006, 0.13), (-0.045, 0.093, 0.91), paper(), bevel=0)
    for i in range(5):
        box("bar", (0.007, 0.01, 0.13), (-0.125 + i * 0.04, 0.09, 0.91), dark, bevel=0)
    cylinder("dial", 0.036, 0.006, (0.105, 0.093, 0.94), paper(), rotation=(math.pi / 2, 0, 0), sides=14)
    rod("needle", (0.105, 0.088, 0.94), (0.125, 0.088, 0.963), 0.0014, ink(), sides=3)
    for x in (0.08, 0.13):
        cylinder("tuner", 0.013, 0.018, (x, 0.087, 0.868), brass(), rotation=(math.pi / 2, 0, 0), sides=10)
    lathe("saucer", [(0.03, 0), (0.065, 0.012), (0.063, 0.014), (0, 0.007)], (0.7, 0.16, 0.8), porcelain(), 14)
    lathe("cup", [(0.022, 0.007), (0.038, 0.05), (0.04, 0.062), (0.036, 0.062), (0.033, 0.045), (0, 0.044)], (0.7, 0.16, 0.8), porcelain(), 12)
    curve_tube("ear", [(0.737, 0.16, 0.853), (0.756, 0.16, 0.845), (0.75, 0.16, 0.826), (0.731, 0.16, 0.824)], 0.0035, porcelain(), sides=4, steps=2)
