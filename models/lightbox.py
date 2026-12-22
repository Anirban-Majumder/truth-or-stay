import math

from kit import box, curve_tube, grid, material, rod
from palette import paint_grey, steel


def build():
    shell = paint_grey()
    box("case", (1.2, 0.07, 0.8), (0, 0.03, 0.4), shell, bevel=0.012)
    # A frame round the glass; the glass is the part that lights up.
    for z in (0.025, 0.775):
        box("frame", (1.2, 0.035, 0.05), (0, -0.018, z), shell, bevel=0.008)
    for x in (-0.575, 0, 0.575):
        box("frame", (0.05 if x else 0.025, 0.033, 0.72), (x, -0.017, 0.4), shell, bevel=0.007)
    box("panel", (1.12, 0.008, 0.71), (0, -0.01, 0.4), material("lightbox", (0.55, 0.62, 0.66), 0.4), bevel=0)
    box("clip", (1.1, 0.012, 0.02), (0, -0.032, 0.735), steel(), bevel=0.003)
    rod("cord", (0.52, -0.03, 0.03), (0.52, -0.03, -0.06), 0.002, steel(), sides=4)
    rod("pull", (0.52, -0.03, -0.055), (0.52, -0.03, -0.085), 0.006, shell)
    film = material("film", (0.012, 0.02, 0.028), 0.25)
    bone = material("bone", (0.35, 0.48, 0.55), 0.6)
    pale = material("bone-faint", (0.1, 0.16, 0.2), 0.6)
    # A chest, front on.
    cx, y = -0.29, -0.02
    box("film", (0.46, 0.003, 0.6), (cx, y, 0.42), film, bevel=0)
    for i in range(11):
        box("vertebra", (0.026 + i * 0.0014, 0.002, 0.03), (cx, y - 0.0025, 0.665 - i * 0.043), bone, bevel=0)
    for side in (-1, 1):
        curve_tube("collarbone", [(cx + side * 0.02, y - 0.002, 0.63), (cx + side * 0.09, y - 0.002, 0.65), (cx + side * 0.17, y - 0.002, 0.645)], 0.0055, bone, sides=4, steps=3)
        for i in range(8):
            z = 0.62 - i * 0.045
            w = 0.1 + 0.075 * math.sin(min(1, (i + 1) / 6) * math.pi / 2)
            curve_tube("rib", [(cx + side * 0.015, y - 0.002, z), (cx + side * w * 0.6, y - 0.002, z + 0.012), (cx + side * w, y - 0.002, z - 0.03), (cx + side * w * 0.82, y - 0.002, z - 0.075), (cx + side * w * 0.45, y - 0.002, z - 0.095)],
                       [0.0045, 0.005, 0.005, 0.0038, 0.002], bone if i < 6 else pale, sides=3, steps=2)
    # The heart is a pale leaf left of the spine.
    def heart(u, v):
        a = -u * math.tau
        return (cx + 0.035 + math.cos(a) * 0.055 * v, y - 0.0018, 0.41 + math.sin(a) * 0.068 * v - math.cos(a) * 0.02 * v)
    grid("heart", heart, 12, 1, pale)
    # A skull from the side, on the second film.
    cx = 0.28
    box("film", (0.36, 0.003, 0.44), (cx, y, 0.5), film, bevel=0)
    skull = [(-0.02, 0.36), (-0.1, 0.395), (-0.13, 0.46), (-0.125, 0.55), (-0.07, 0.625), (0.02, 0.645), (0.085, 0.6), (0.1, 0.535), (0.085, 0.51), (0.105, 0.475), (0.085, 0.462), (0.088, 0.42), (0.07, 0.365), (0.03, 0.35)]
    curve_tube("skull", [(cx + x, y - 0.002, z) for x, z in skull], 0.0055, bone, sides=3, steps=2, closed=True)
    curve_tube("orbit", [(cx + 0.055 + math.cos(a) * 0.022, y - 0.002, 0.52 + math.sin(a) * 0.024) for a in [i * math.tau / 7 for i in range(7)]], 0.004, bone, sides=3, steps=2, closed=True)
    curve_tube("jaw", [(cx - 0.03, y - 0.002, 0.46), (cx - 0.02, y - 0.002, 0.4), (cx + 0.03, y - 0.002, 0.375), (cx + 0.08, y - 0.002, 0.375)], 0.005, bone, sides=3, steps=2)
    for i in range(4):
        box("neck", (0.034, 0.002, 0.02), (cx - 0.045 - i * 0.004, y - 0.0025, 0.368 - i * 0.026), bone, bevel=0)
    box("name", (0.09, 0.002, 0.02), (-0.44, y - 0.003, 0.145), bone, bevel=0)
