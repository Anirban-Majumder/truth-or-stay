import math

from kit import box, curve_tube, cylinder, material, part, prism, sphere, star_outline
from palette import blue, brass, cream, iron, linen, red, wood, wood_dark


def arch(width, depth, low, rise, steps=8):
    """The outline of a barrel lid, seen from its end."""
    top = [(math.cos(i * math.pi / steps) * depth / 2, low + rise * (0.35 + 0.65 * math.sin(i * math.pi / steps))) for i in range(steps + 1)]
    return [(-depth / 2, low), (depth / 2, low), *top]


def build():
    side = (0, 0, math.pi / 2)
    # Hollow, so there is something to see once it opens.
    for y in (-0.285, 0.285):
        box("board", (1.08, 0.03, 0.42), (0, y, 0.22), red())
    for x in (-0.535, 0.535):
        box("board", (0.03, 0.56, 0.42), (x, 0, 0.22), red())
    box("floor", (1.06, 0.56, 0.03), (0, 0, 0.025), wood_dark(), bevel=0)
    for x in (-0.42, 0, 0.42):
        for y in (-0.305, 0.305):
            box("batten", (0.075, 0.018, 0.43), (x, y, 0.22), wood())
            for z in (0.06, 0.39):
                sphere("stud", 0.011, (x, y * 1.03, z), brass(), sides=6)
    for z in (0.025, 0.42):
        for y in (-0.303, 0.303):
            box("rail", (1.1, 0.02, 0.035), (0, y, z), wood_dark())
    for x in (-0.54, 0.54):
        for y in (-0.295, 0.295):
            for z in (0.055, 0.395):
                box("corner", (0.07, 0.05, 0.09), (x, y, z), brass(), bevel=0.012)
        curve_tube("handle", [(x, -0.1, 0.3), (x * 1.07, -0.08, 0.27), (x * 1.08, 0, 0.24), (x * 1.07, 0.08, 0.27), (x, 0.1, 0.3)], 0.013, wood_dark(), steps=2)
    # Folded costumes on top of the pile.
    for at, size, mat, turn in (
        ((-0.27, 0.02, 0.31), (0.46, 0.48, 0.09), blue(), 0.08), ((0.24, 0.05, 0.3), (0.5, 0.42, 0.1), linen(), -0.12),
        ((0.1, -0.08, 0.37), (0.4, 0.26, 0.05), red(), 0.3),
    ):
        box("costume", size, at, mat, bevel=0.03, rotation=(0.03, 0.04, turn))

    box("plate", (0.42, 0.02, 0.13), (0, -0.315, 0.3), brass(), bevel=0.006)
    for i, color in enumerate([(0.5, 0.01, 0.01), (0.02, 0.08, 0.5), (0.85, 0.6, 0.02), (0.02, 0.3, 0.06)]):
        cylinder("dial", 0.035, 0.03, (-0.135 + i * 0.09, -0.33, 0.3), material(f"dial-{i}", color, 0.4), rotation=(math.pi / 2, 0, 0), bevel=0.005, sides=14)
    box("label", (0.16, 0.004, 0.1), (-0.24, -0.302, 0.14), cream(), bevel=0, rotation=(0, 0.12, 0))
    box("label", (0.12, 0.004, 0.08), (0.24, -0.302, 0.15), blue(), bevel=0, rotation=(0, -0.2, 0))

    lid = [
        prism("lid", arch(1.12, 0.61, 0.45, 0.17), 1.116, (0, 0, 0), red(), bevel=0.006, rotation=side),
        box("lining", (1.0, 0.5, 0.006), (0, 0, 0.447), linen(), bevel=0),
        box("rim", (1.13, 0.02, 0.035), (0, -0.308, 0.47), wood_dark()),
        box("rim", (1.13, 0.02, 0.035), (0, 0.308, 0.47), wood_dark()),
        box("hasp", (0.09, 0.02, 0.1), (0, -0.325, 0.46), iron(), bevel=0.008),
        prism("star", star_outline(0.05), 0.012, (0, -0.29, 0.553), brass(), rotation=(-0.95, 0, 0)),
    ]
    for x in (-0.42, 0, 0.42):
        lid.append(prism("lidband", arch(0, 0.63, 0.45, 0.182), 0.075, (x, 0, 0), wood(), bevel=0.004, rotation=side))
    for x in (-0.535, 0.535):
        lid.append(prism("lidend", arch(0, 0.63, 0.45, 0.18), 0.03, (x, 0, 0), brass(), bevel=0.004, rotation=side))
    part("lid", (0, 0.31, 0.45), *lid)
