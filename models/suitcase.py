import math

from kit import box, curve_tube, material, part, prism
from palette import blue, brass, cream, ink, linen, paper, red, wood_dark


def build():
    # Packed for the 10:05. It lies flat, hinged at the back.
    hide = material("hide", (0.2, 0.085, 0.03), 0.6)
    w, d, low = 0.68, 0.42, 0.14
    box("base", (w - 0.01, d - 0.01, 0.015), (0, 0.01, 0.01), hide, bevel=0)
    for y in (-d / 2 + 0.018, d / 2 + 0.002):
        box("wall", (w, 0.016, low), (0, y, low / 2), hide)
    for x in (-w / 2 + 0.008, w / 2 - 0.008):
        box("wall", (0.016, d, low), (x, 0.01, low / 2), hide)
    # Shirts, a collar, socks, a false moustache on its card.
    box("fill", (0.63, 0.37, 0.07), (0, 0.01, 0.05), linen(), bevel=0.01)
    for x, y, sx, sy, mat, turn in ((-0.18, 0.02, 0.25, 0.32, cream(), 0.03), (0.12, 0.05, 0.27, 0.25, blue(), -0.05), (0.13, 0.04, 0.24, 0.2, linen(), 0.06)):
        box("shirt", (sx, sy, 0.035), (x, y, 0.1 + 0.015 * (mat is linen())), mat, 0.014, (0, 0, turn))
    prism("collar", [(-0.07, 0), (0.07, 0), (0.04, 0.035), (0, 0.012), (-0.04, 0.035)], 0.012, (-0.18, 0.1, 0.119), cream(), rotation=(-math.pi / 2, 0, 0))
    box("tie", (0.03, 0.2, 0.006), (-0.18, -0.01, 0.12), red(), bevel=0.002)
    for x in (0.06, 0.15):
        box("socks", (0.075, 0.075, 0.05), (x, -0.13, 0.105), ink(), 0.022, (0, 0, 0.3))
    box("card", (0.1, 0.065, 0.004), (0.24, -0.12, 0.1), paper(), 0, (0, 0, -0.2))
    lip = [(-0.04, -0.012), (-0.02, -0.004), (0, -0.008), (0.02, -0.004), (0.04, -0.012), (0.03, 0.01), (0.01, 0.014), (0, 0.009), (-0.01, 0.014), (-0.03, 0.01)]
    prism("moustache", lip, 0.008, (0.24, -0.12, 0.105), wood_dark(), rotation=(-math.pi / 2, 0, -0.2))

    front = -d / 2 + 0.01
    curve_tube("handle", [(-0.08, front, 0.09), (-0.075, front - 0.028, 0.092), (0.075, front - 0.028, 0.092), (0.08, front, 0.09)], 0.011, wood_dark(), sides=6, steps=2)
    lid = [
        box("lid", (w, d, 0.085), (0, 0.01, 0.1925), hide, bevel=0.016),
        box("lining", (w - 0.04, d - 0.04, 0.004), (0, 0.01, 0.149), linen(), bevel=0),
    ]
    for x in (-0.24, 0.24):
        lid += [
            box("strap", (0.035, d + 0.012, 0.094), (x, 0.01, 0.1925), wood_dark(), bevel=0.012),
            box("buckle", (0.05, 0.01, 0.04), (x, front - 0.008, 0.17), brass(), bevel=0.004),
        ]
        box("latch", (0.045, 0.012, 0.045), (x, front - 0.004, 0.105), brass(), bevel=0.004)
        box("strap", (0.035, 0.012, 0.08), (x, front - 0.002, 0.045), wood_dark(), bevel=0.003)
    for x in (-w / 2 + 0.018, w / 2 - 0.018):
        for y in (-d / 2 + 0.028, d / 2 - 0.008):
            lid.append(box("corner", (0.05, 0.05, 0.05), (x, y, 0.213), wood_dark(), bevel=0.016))
            box("corner", (0.045, 0.045, 0.05), (x, y, 0.026), wood_dark(), bevel=0.008)
    # Hotel labels.
    for x, y, sx, sy, mat, turn in ((-0.08, 0.06, 0.13, 0.09, cream(), 0.2), (0.09, -0.06, 0.1, 0.1, red(), -0.3), (0.1, 0.1, 0.12, 0.07, blue(), 0.1)):
        lid.append(box("label", (sx, sy, 0.002), (x, y, 0.236), mat, 0, (0, 0, turn)))
        lid.append(box("label-line", (sx * 0.7, sy * 0.2, 0.002), (x, y, 0.2372), paper(), 0, (0, 0, turn)))
    part("lid", (0, d / 2 + 0.01, 0.148), *lid)
