from kit import box, curve_tube, cylinder, prism, taper
from palette import brass, ink, material, paper, wood, wood_dark


def build():
    dark, light = wood_dark(), wood()
    for x in (-0.44, 0.44):
        for y in (-0.36, 0.4):
            taper("foot", (0.06, 0.06), (0.1, 0.1), 0.09, (x, y, 0.045), dark, bevel=0.006)
    box("plinth", (1.04, 0.9, 0.09), (0, 0.02, 0.13), dark, bevel=0.012)
    box("body", (1.0, 0.86, 1.94), (0, 0.02, 1.14), dark, bevel=0.01)
    taper("moulding", (1.02, 0.88), (1.08, 0.94), 0.05, (0, 0.02, 2.13), light, bevel=0.006)
    box("cornice", (1.08, 0.94, 0.035), (0, 0.02, 2.1725), light, bevel=0.008)
    for side in (-1, 1):
        x = side * 0.243
        # Frame and panel doors: stiles and rails stand proud of a sunk panel.
        for dx in (-0.195, 0.195):
            box("stile", (0.08, 0.026, 1.84), (x + dx, -0.42, 1.14), light, bevel=0.005)
        for z, h in ((0.27, 0.1), (1.0, 0.09), (2.01, 0.1)):
            box("rail", (0.32, 0.024, h), (x, -0.42, z), light, bevel=0.005)
        for z, h in ((0.64, 0.6), (1.5, 0.88)):
            box("panel", (0.27, 0.018, h - 0.02), (x, -0.412, z), dark, bevel=0.014)
        cylinder("knob", 0.017, 0.03, (side * 0.045, -0.446, 1.1), brass(), rotation=(1.5708, 0, 0), bevel=0.006, sides=12)
        for z in (0.4, 1.85):
            cylinder("hinge", 0.009, 0.08, (side * 0.482, -0.436, z), brass(), sides=8)
    box("scutcheon", (0.022, 0.004, 0.05), (0.045, -0.434, 1.01), brass(), bevel=0.001)
    box("keyhole", (0.006, 0.002, 0.018), (0.045, -0.4365, 1.008), ink(), bevel=0)
    # The report left on top, seen only as an edge from below.
    box("sheet", (0.3, 0.4, 0.004), (0.05, -0.2, 2.193), paper(), bevel=0, rotation=(0, 0, 0.35))
    box("sheet", (0.3, 0.4, 0.004), (0.06, -0.2, 2.197), paper(), bevel=0, rotation=(0, 0, 0.27))
