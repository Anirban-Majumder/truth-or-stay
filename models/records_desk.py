from kit import box, cylinder, curve_tube, lathe, rod, taper
from palette import brass, burnt, ink, iron, material, paper, porcelain, wood, wood_dark


def build():
    # The one thing in the room the fire went round: clean oak, with soot only at its feet.
    oak, dark = wood(), wood_dark()
    box("top", (1.5, 0.8, 0.035), (0, 0, 0.7625), oak, bevel=0.01)
    box("edge", (1.44, 0.74, 0.03), (0, 0, 0.73), dark, bevel=0)
    for side in (-1, 1):
        x = side * 0.51
        box("pedestal", (0.4, 0.68, 0.64), (x, 0, 0.4), oak, bevel=0.008)
        box("foot", (0.42, 0.7, 0.085), (x, 0, 0.0425), burnt(), bevel=0.006)
        for i, z in enumerate((0.6, 0.4, 0.2)):
            box("front", (0.34, 0.016, 0.17), (x, -0.345, z), dark, bevel=0.005)
            curve_tube("pull", [(x - 0.05, -0.353, z + 0.02), (x - 0.035, -0.375, z + 0.012), (x + 0.035, -0.375, z + 0.012), (x + 0.05, -0.353, z + 0.02)], 0.005, brass(), sides=5, steps=2)
    box("middle", (0.6, 0.015, 0.08), (0, -0.33, 0.67), dark, bevel=0.004)
    cylinder("knob", 0.013, 0.025, (0, -0.345, 0.67), brass(), rotation=(1.5708, 0, 0), sides=10)
    box("modesty", (0.64, 0.02, 0.5), (0, 0.3, 0.45), oak, bevel=0)
    # Blank forms on the left, an inkstand on the right. The middle is left free for the typewriter.
    for i in range(3):
        box("forms", (0.21, 0.297, 0.006), (-0.5 + i * 0.004, 0.03, 0.784 + i * 0.0062), paper(), bevel=0, rotation=(0, 0, 0.05 - i * 0.05))
    box("stand", (0.17, 0.09, 0.016), (0.52, 0.2, 0.788), dark, bevel=0.004)
    for x in (0.48, 0.56):
        lathe("ink", [(0.022, 0), (0.026, 0.01), (0.024, 0.03), (0.014, 0.036), (0.014, 0.042)], (x, 0.21, 0.796), ink(), 10)
    rod("pen", (0.45, 0.17, 0.803), (0.6, 0.168, 0.801), 0.004, brass())
    taper("bell-base", (0.07, 0.07), (0.06, 0.06), 0.012, (0.55, -0.02, 0.786), dark, bevel=0.003)
    lathe("bell", [(0.032, 0), (0.031, 0.008), (0.02, 0.024), (0.006, 0.029), (0.004, 0.036)], (0.55, -0.02, 0.793), brass(), 14)
