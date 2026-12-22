import math

from kit import box, cylinder, lathe, part, prism, rod, torus
from palette import brass, cream, gold, ink, wood, wood_dark

FLAT = (math.pi / 2, 0, 0)


def build():
    # Plinth with stepped mouldings and bracket feet.
    for x in (-0.25, 0.25):
        box("foot", (0.12, 0.36, 0.06), (x, 0, 0.03), wood_dark(), bevel=0.012)
    box("plinth", (0.56, 0.36, 0.2), (0, 0, 0.15), wood_dark())
    box("panel", (0.4, 0.012, 0.12), (0, -0.183, 0.15), wood(), bevel=0.005)
    box("step", (0.6, 0.38, 0.03), (0, 0, 0.055), wood(), bevel=0.012)
    box("step", (0.52, 0.34, 0.035), (0, 0, 0.265), wood(), bevel=0.014)
    # The body is open at the front, with the pendulum hanging in it.
    box("back", (0.44, 0.03, 1.16), (0, 0.12, 0.84), wood_dark(), bevel=0)
    for x in (-0.19, 0.19):
        box("stile", (0.07, 0.27, 1.16), (x, 0, 0.84), wood())
        lathe("column", [(0.02, 0), (0.02, 0.05), (0.013, 0.07), (0.016, 0.5), (0.013, 0.98), (0.02, 1.0), (0.02, 1.05)], (x * 1.13, -0.142, 0.31), wood_dark(), 8)
    for z, h in ((0.32, 0.14), (1.33, 0.18)):
        box("rail", (0.34, 0.25, h), (0, 0, z), wood())
    box("void", (0.3, 0.012, 0.9), (0, 0.1, 0.82), ink(), bevel=0)
    rod("pendulum", (0, -0.05, 1.25), (0.045, -0.05, 0.62), 0.007, brass())
    lathe("bob", [(0.0, -0.012), (0.05, -0.012), (0.07, 0), (0.05, 0.012), (0, 0.016)], (0.047, -0.055, 0.6), brass(), 18, FLAT)
    for x in (-0.09, 0.105):
        rod("chain", (x, 0.02, 1.25), (x, 0.02, 0.8 if x < 0 else 0.95), 0.003, brass())
        cylinder("weight", 0.028, 0.16, (x, 0.02, 0.74 if x < 0 else 0.89), brass(), bevel=0.006, sides=12)
    box("glint", (0.014, 0.004, 0.2), (0.1, -0.125, 1.0), brass(), bevel=0)

    box("step", (0.52, 0.34, 0.04), (0, 0, 1.4), wood(), bevel=0.016)
    box("hood", (0.56, 0.34, 0.54), (0, 0.005, 1.69), wood_dark())
    box("face", (0.47, 0.012, 0.47), (0, -0.172, 1.69), gold(), bevel=0.004)
    for x in (-0.262, 0.262):
        lathe("column", [(0.024, 0), (0.024, 0.04), (0.014, 0.06), (0.018, 0.25), (0.014, 0.46), (0.024, 0.48), (0.024, 0.53)], (x, -0.175, 1.425), wood(), 10)
    box("cornice", (0.66, 0.4, 0.04), (0, 0, 1.975), wood(), bevel=0.014)
    # A broken pediment with a finial between its horns.
    for side in (-1, 1):
        horn = [(side * x, z) for x, z in ((0.32, 1.99), (0.05, 1.99), (0.05, 2.07), (0.075, 2.095), (0.11, 2.085), (0.2, 2.035), (0.32, 2.02))]
        prism("horn", horn if side < 0 else horn[::-1], 0.05, (0, -0.15, 0), wood_dark(), bevel=0.006)
        lathe("rosette", [(0.028, 0), (0.022, 0.012), (0.01, 0.018)], (side * 0.082, -0.175, 2.062), gold(), 10, FLAT)
    lathe("finial", [(0.03, 0), (0.03, 0.025), (0.012, 0.04), (0.03, 0.07), (0.012, 0.1), (0, 0.125)], (0, -0.13, 1.99), brass(), 10)

    cylinder("dial", 0.2, 0.015, (0, -0.187, 1.69), cream(), rotation=FLAT, bevel=0, sides=32)
    for i in range(12):
        a = i * math.pi / 6
        long = i % 3 == 0
        box("tick", (0.018 if long else 0.01, 0.004, 0.045 if long else 0.028), (math.sin(a) * 0.165, -0.196, 1.69 + math.cos(a) * 0.165), ink(), bevel=0, rotation=(0, a, 0))
    pivot = (0, -0.203, 1.69)
    hand = lambda w, l: [(-w / 2, -0.03), (w / 2, -0.03), (w / 2, l * 0.55), (w * 1.4, l * 0.68), (0, l), (-w * 1.4, l * 0.68), (-w / 2, l * 0.55)]
    part("hour", pivot, prism("h", hand(0.014, 0.105), 0.005, pivot, ink()))
    part("minute", (0, -0.211, 1.69), prism("m", hand(0.009, 0.155), 0.005, (0, -0.211, 1.69), ink()))
    cylinder("pin", 0.014, 0.02, (0, -0.21, 1.69), brass(), rotation=FLAT)
    part(
        "door",
        (-0.23, -0.225, 1.69),
        torus("rim", 0.22, 0.018, (0, -0.225, 1.69), gold(), rotation=FLAT, around=32),
        box("hinge", (0.02, 0.02, 0.08), (-0.23, -0.21, 1.69), brass()),
        lathe("knob", [(0.008, 0), (0.014, 0.012), (0, 0.022)], (0.235, -0.235, 1.69), brass(), 8, FLAT),
    )
