import math

from kit import box, curve_tube, garment, lathe, material, prism, rod, sphere, star_outline, torus, turned
from palette import blue, brass, cream, gold, green, iron, red, velvet, wood_dark


def build():
    for x in (-0.76, 0.76):
        rod("post", (x, 0, 0.08), (x, 0, 1.62), 0.02, brass(), sides=10)
        curve_tube("foot", [(x, -0.23, 0.07), (x, -0.1, 0.1), (x, 0, 0.16), (x, 0.1, 0.1), (x, 0.23, 0.07)], 0.018, brass(), sides=6, steps=2)
        for y in (-0.22, 0.22):
            torus("castor", 0.026, 0.012, (x, y, 0.038), iron(), rotation=(0, math.pi / 2, 0), sides=5, around=10)
        sphere("knob", 0.035, (x, 0, 1.655), brass(), sides=10)
    rod("rail", (-0.78, 0, 1.6), (0.78, 0, 1.6), 0.018, brass(), sides=10)
    rod("tie", (-0.76, 0, 0.17), (0.76, 0, 0.17), 0.014, brass(), sides=8)

    rose = material("rose", (0.5, 0.11, 0.16), 0.75)
    # x, cloth, trim, length, hem, folds. A tutu, tailcoats, cloaks, a clown's suit.
    row = (
        (-0.62, red(), gold(), 0.92, 0.2, 5), (-0.44, blue(), gold(), 1.1, 0.23, 7), (-0.26, cream(), red(), 0.85, 0.19, 5),
        (-0.07, velvet(), gold(), 1.2, 0.25, 8), (0.12, green(), gold(), 0.95, 0.2, 5), (0.33, rose, cream(), 0.5, 0.13, 4),
        (0.56, red(), cream(), 1.05, 0.21, 6),
    )
    for i, (x, cloth, trim, length, hem, folds) in enumerate(row):
        # Costumes hang half turned: narrow along the rail, deep across it.
        top = 1.47
        body = garment("body", 0.1, hem, length, (x, 0, top - 0.02), cloth, folds=folds, ripple=0.16, squash=1.0, sides=18)
        body.scale.x = 0.45
        shoulders = [(-0.2, top - 0.13), (-0.17, top - 0.03), (-0.04, top + 0.045), (0.04, top + 0.045), (0.17, top - 0.03), (0.2, top - 0.13), (0.1, top - 0.2), (-0.1, top - 0.2)]
        pieces = [body, prism("shoulders", shoulders, 0.09, (x, 0, 0), cloth, bevel=0.03, rotation=(0, 0, math.pi / 2))]
        pieces.append(curve_tube("hanger", [(x, 0, 1.5), (x, 0, 1.58), (x, 0.022, 1.625), (x, 0.03, 1.6)], 0.005, iron(), sides=4, steps=2))
        for s in (-1, 1):
            if i == 5:
                continue
            pieces.append(curve_tube("sleeve", [(x, s * 0.17, top - 0.07), (x + 0.02, s * 0.215, top - 0.28), (x + 0.045, s * 0.2, top - 0.6)], [0.05, 0.044, 0.05], cloth, sides=6, steps=2))
            pieces.append(lathe("cuff", [(0.052, 0), (0.055, 0.05)], (x + 0.045, s * 0.2, top - 0.62), trim, 6))
        collar = torus("collar", 0.05, 0.015, (x, 0, top + 0.04), trim, sides=4, around=10)
        collar.scale.x = 0.8
        pieces.append(collar)
        for k in range(3):
            pieces.append(sphere("button", 0.013, (x + 0.05 + 0.006 * k, 0, top - 0.1 - k * 0.1), trim, sides=5))
        if i == 5:
            for r, z in ((0.23, 1.04), (0.2, 1.0)):
                net = lathe("net", [(0.05, 0.04), (r, 0), (r, -0.012), (0.05, 0.02)], (x, 0, z), cream(), 18)
                net.scale.x = 0.55
                pieces.append(net)
        if i == 3:
            pieces += [prism("star", star_outline(r), 0.01, (x + d, y, z), gold(), rotation=(0, 0, math.pi / 2)) for r, y, z, d in ((0.05, 0.05, 0.95, 0.105), (0.035, -0.07, 0.75, 0.105), (0.04, 0.04, 0.55, 0.115))]
        turned(pieces, (x, 0, 0), -0.75 + 0.16 * (i % 3))
    # Up on top and down below: a hatbox, boots.
    lathe("hatbox", [(0.14, 0), (0.14, 0.15), (0.147, 0.15), (0.147, 0.19), (0, 0.19)], (-0.45, 0.02, 0.18), cream(), 18)
    torus("ribbon", 0.142, 0.006, (-0.45, 0.02, 0.24), red(), sides=4, around=18)
    for x, y in ((0.3, -0.04), (0.4, 0.02)):
        lathe("boot", [(0.042, 0), (0.04, 0.09), (0.05, 0.24), (0.042, 0.24), (0.034, 0.12)], (x, y + 0.03, 0.18), wood_dark(), 10)
        box("toe", (0.075, 0.15, 0.055), (x, y - 0.03, 0.212), wood_dark(), bevel=0.02)
