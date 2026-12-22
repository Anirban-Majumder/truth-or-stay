from kit import box, cylinder, part, rod
from palette import brass, cream, paper, wood, wood_dark


def front(x, z, w, h):
    return [
        box("front", (w, 0.018, h), (x, -0.215, z), wood(), bevel=0.004),
        box("holder", (0.075, 0.006, 0.036), (x, -0.226, z + 0.02), brass(), bevel=0.0015),
        box("card", (0.064, 0.002, 0.026), (x, -0.2295, z + 0.02), cream(), bevel=0),
        cylinder("pull", 0.011, 0.024, (x, -0.236, z - 0.03), brass(), rotation=(1.5708, 0, 0), sides=10),
    ]


def build():
    dark = wood_dark()
    # A plinth on legs, a cabinet of ten small drawers, a slide to write on.
    for x in (-0.215, 0.215):
        for y in (-0.185, 0.185):
            box("leg", (0.04, 0.04, 0.42), (x, y, 0.21), dark, bevel=0.005)
    box("apron", (0.464, 0.402, 0.05), (0, 0, 0.42), dark)
    # The shell is open at the drawer that slides.
    box("back", (0.48, 0.02, 0.62), (0, 0.205, 0.755), dark)
    for x in (-0.235, 0.235):
        box("side", (0.02, 0.422, 0.622), (x, 0, 0.755), dark)
    for z in (0.455, 0.575, 0.695, 0.815, 0.935, 1.055):
        box("rail", (0.46, 0.4, 0.012), (0, 0, z), dark, bevel=0)
    box("post", (0.014, 0.396, 0.606), (0, 0, 0.755), dark, bevel=0)
    box("top", (0.5, 0.45, 0.03), (0, 0, 1.085), wood(), bevel=0.007)
    box("slide", (0.36, 0.03, 0.018), (0, -0.222, 0.428), wood())
    for row in range(5):
        for column in (-1, 1):
            if (row, column) != (3, 1):
                front(column * 0.115, 0.515 + row * 0.12, 0.215, 0.108)
    # The drawer with the admissions of that autumn.
    x, z = 0.115, 0.875
    pieces = front(x, z, 0.215, 0.108)
    pieces += [box("floor", (0.2, 0.38, 0.008), (x, -0.015, z - 0.045), dark, bevel=0)]
    for side in (-1, 1):
        pieces.append(box("wall", (0.008, 0.38, 0.06), (x + side * 0.098, -0.015, z - 0.018), dark, bevel=0))
    for i in range(16):
        y = -0.185 + i * 0.022
        tall = 0.012 if i in (3, 7, 12) else 0
        pieces.append(box("record", (0.17, 0.003, 0.075 + tall), (x + (i % 3 - 1) * 0.003, y, z - 0.004 + tall / 2), cream() if tall else paper(), bevel=0, rotation=(-0.18, 0, 0)))
    pieces.append(rod("spindle", (x, -0.2, z - 0.034), (x, 0.17, z - 0.034), 0.003, brass()))
    part("drawer", (x, -0.215, z), *pieces)
