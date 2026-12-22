import math

from kit import box, cushion, curve_tube, cylinder, lathe, rod, strap
from palette import enamel, iron, leather, linen, rubber, steel


def build():
    white, hide = enamel(), leather()
    # A cast base and column, like a dentist's.
    lathe("base", [(0.33, 0), (0.33, 0.025), (0.27, 0.05), (0.12, 0.08), (0.09, 0.13), (0.08, 0.3), (0.11, 0.36)], (0, 0.1, 0), white, 20)
    curve_tube("pedal", [(0.05, -0.12, 0.06), (0.12, -0.28, 0.07), (0.16, -0.4, 0.05)], 0.012, steel(), steps=2)
    box("pedal-pad", (0.09, 0.06, 0.015), (0.17, -0.42, 0.055), rubber())
    box("carrier", (0.44, 0.5, 0.05), (0, 0.08, 0.385), white, bevel=0.012)
    # Padded seat, leaning back, leg rest running down to a foot plate.
    cushion("seat", (0.56, 0.58, 0.14), (0, 0.02, 0.48), hide, square=8, cells=(6, 6), rotation=(0.08, 0, 0))
    lean = 0.33
    cushion("back", (0.54, 0.72, 0.13), (0, 0.42, 0.83), hide, square=8, cells=(6, 20), rotation=(math.pi / 2 - lean, 0, 0),
            dent=lambda x, y: 0.024 * abs(math.sin(y * math.pi * 2.5)) ** 6 + 0.01 * math.exp(-x * x * 5))
    box("spine", (0.12, 0.04, 0.95), (0, 0.51, 0.8), white, bevel=0.01, rotation=(-lean, 0, 0))
    cushion("legs", (0.46, 0.42, 0.09), (0, -0.4, 0.33), hide, square=8, cells=(6, 5), rotation=(0.95, 0, 0))
    box("plate", (0.4, 0.16, 0.02), (0, -0.53, 0.13), steel(), rotation=(-0.2, 0, 0))
    for x in (-0.17, 0.17):
        rod("leg-bar", (x, -0.23, 0.4), (x, -0.5, 0.13), 0.014, steel())
    # Head clamp: two pads on a bar, set for somebody's height.
    for x in (-0.06, 0.06):
        rod("head-post", (x, 0.56, 1.08), (x, 0.625, 1.3), 0.01, steel())
    cushion("head", (0.26, 0.17, 0.09), (0, 0.565, 1.29), hide, square=5, cells=(5, 4), rotation=(math.pi / 2 - lean, 0, 0))
    curve_tube("clamp", [(-0.15, 0.49, 1.3), (-0.17, 0.57, 1.31), (0, 0.645, 1.32), (0.17, 0.57, 1.31), (0.15, 0.49, 1.3)], 0.01, steel(), steps=3)
    for side in (-1, 1):
        cylinder("pad", 0.035, 0.022, (side * 0.14, 0.485, 1.3), hide, rotation=(0, math.pi / 2, 0), sides=12)
        # Arms, with the wrist straps left open: one flat, one hanging.
        x = side * 0.345
        curve_tube("arm-bar", [(side * 0.24, 0.3, 0.42), (x, 0.28, 0.5), (x, 0.24, 0.66), (x, -0.12, 0.67), (x, -0.16, 0.6), (side * 0.25, -0.1, 0.42)], 0.015, steel(), steps=3)
        cushion("arm", (0.11, 0.44, 0.06), (x, 0.05, 0.7), hide, square=5, cells=(4, 6))
        hang = [(x + side * 0.06, -0.07, 0.715), (x + side * 0.075, -0.075, 0.68), (x + side * 0.078, -0.08, 0.55), (x + side * 0.09, -0.085, 0.42)]
        strap("wrist", [(x - side * 0.065, -0.07, 0.69), (x - side * 0.04, -0.07, 0.732), (x, -0.07, 0.737)] + hang, 0.05, (0, 1, 0), hide)
        box("buckle", (0.05, 0.062, 0.01), (x - side * 0.01, -0.07, 0.742), steel(), bevel=0.002)
        strap("ankle", [(side * 0.24, -0.45, 0.33), (side * 0.19, -0.475, 0.345), (side * 0.03, -0.49, 0.335), (side * 0.02, -0.52, 0.25)], 0.045, (0, 0.55, -0.83), hide)
    strap("chest", [(-0.29, 0.44, 0.86), (-0.27, 0.35, 0.83), (0, 0.325, 0.82), (0.27, 0.35, 0.83), (0.3, 0.42, 0.82), (0.31, 0.43, 0.68), (0.325, 0.42, 0.55)], 0.06, (0, 0.32, 0.95), hide)
    box("buckle", (0.075, 0.012, 0.078), (0.07, 0.318, 0.823), steel(), bevel=0.002, rotation=(-lean, 0, 0))
    # A clean cloth over the head rest. Everything here is clean.
    strap("cloth", [(0, 0.63, 1.2), (0, 0.65, 1.37), (0, 0.59, 1.4), (0, 0.515, 1.33), (0, 0.49, 1.2)], 0.2, (1, 0, 0), linen(), 0.004)
