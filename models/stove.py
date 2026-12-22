import math

from kit import box, curve_tube, cylinder, lathe, material, prism, rod, sphere, torus
from palette import brass, iron, wood_dark


def build():
    # A pot-bellied caravan stove. The door is open a crack on the coals.
    ember = material("ember", (1.0, 0.24, 0.04), 0.6, glow=3.0)
    box("hearth", (0.5, 0.5, 0.025), (0, 0, 0.0125), brass(), bevel=0.006)
    for x in (-0.13, 0.13):
        for y in (-0.13, 0.13):
            curve_tube("leg", [(x * 1.5, y * 1.5, 0.03), (x * 1.35, y * 1.35, 0.06), (x * 1.3, y * 1.3, 0.13), (x * 0.9, y * 0.9, 0.18)], [0.024, 0.016, 0.02, 0.028], iron(), sides=6, steps=2)
    belly = [(0.17, 0.15), (0.185, 0.19), (0.165, 0.23), (0.2, 0.32), (0.222, 0.44), (0.21, 0.56), (0.165, 0.66), (0.16, 0.69), (0.215, 0.72), (0.22, 0.75), (0.2, 0.765), (0, 0.765)]
    lathe("belly", belly, (0, 0, 0), iron(), 22)
    for z, r in ((0.23, 0.17), (0.44, 0.222), (0.665, 0.168)):
        torus("band", r, 0.012, (0, 0, z), brass() if z == 0.44 else iron(), sides=5, around=22)
    # Fire door with an arched frame, on the front.
    arch = lambda w, h, low: [(-w, low), (w, low)] + [(math.cos(i * math.pi / 8) * w, low + h + math.sin(i * math.pi / 8) * w * 0.7) for i in range(9)]
    prism("mouth", arch(0.09, 0.09, 0.34), 0.06, (0, -0.2, 0), iron(), bevel=0.006)
    prism("fire", arch(0.07, 0.085, 0.352), 0.01, (0, -0.232, 0), ember)
    for i in range(5):
        box("grate", (0.012, 0.012, 0.13), (-0.05 + i * 0.025, -0.24, 0.41), iron(), bevel=0)
    door = prism("door", [(x + 0.09, z) for x, z in arch(0.082, 0.09, 0.345)], 0.016, (0, 0, 0), iron(), bevel=0.004)
    door.location, door.rotation_euler = (-0.092, -0.24, 0), (0, 0, -1.9)
    sphere("latch", 0.016, (-0.145, -0.415, 0.42), brass(), sides=8)
    box("ash", (0.17, 0.06, 0.05), (0, -0.175, 0.19), iron(), bevel=0.006)
    sphere("ash-knob", 0.013, (0, -0.215, 0.19), brass(), sides=6)
    rod("rail", (-0.2, -0.17, 0.745), (0.2, -0.17, 0.745), 0.009, brass(), sides=6)
    # Kettle, off the boil.
    lathe("kettle", [(0.075, 0), (0.09, 0.015), (0.088, 0.06), (0.05, 0.095), (0.03, 0.1), (0.03, 0.11), (0, 0.118)], (0.07, -0.05, 0.765), brass(), 14)
    sphere("lid", 0.012, (0.07, -0.05, 0.887), wood_dark(), sides=6)
    curve_tube("spout", [(0.14, -0.07, 0.8), (0.18, -0.085, 0.82), (0.2, -0.09, 0.86)], [0.018, 0.012, 0.01], brass(), sides=6, steps=2)
    curve_tube("handle", [(0.0, -0.03, 0.83), (0.01, -0.03, 0.9), (0.07, -0.05, 0.925), (0.13, -0.07, 0.9), (0.14, -0.07, 0.83)], 0.007, wood_dark(), sides=5, steps=2)
    # Flue, with a damper and a collar at each joint.
    cylinder("flue", 0.055, 1.44, (0, 0.11, 1.48), iron(), bevel=0, sides=14)
    for z in (0.78, 1.3, 1.82, 2.18):
        lathe("collar", [(0.056, 0), (0.066, 0.006), (0.066, 0.026), (0.056, 0.032)], (0, 0.11, z), iron(), 14)
    rod("damper", (0.05, 0.11, 1.12), (0.1, 0.11, 1.12), 0.005, brass(), sides=5)
    torus("damper-ring", 0.018, 0.005, (0.115, 0.11, 1.12), brass(), rotation=(math.pi / 2, 0, 0), sides=4, around=10)
