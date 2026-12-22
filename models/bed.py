import math

from kit import box, curve_tube, cushion, cylinder, grid, rod, strap, wheel
from palette import enamel_green, iron, leather, linen, paper, steel, wood, wool


def frame(head=1.14, foot=0.9):
    """The iron bedstead: a hoop at each end, spindles, rails, a wire base and castors. Head toward +y."""
    paint = enamel_green()
    for y, top in ((0.97, head), (-0.97, foot)):
        hoop = [(-0.43, y, 0.05), (-0.43, y, top - 0.24), (-0.4, y, top - 0.08), (-0.26, y, top)]
        curve_tube("hoop", hoop + [(-x, b, c) for x, b, c in reversed(hoop)], 0.021, paint, sides=8, steps=3)
        rod("bar", (-0.43, y, top - 0.22), (0.43, y, top - 0.22), 0.013, paint)
        rod("low", (-0.43, y, 0.42), (0.43, y, 0.42), 0.016, paint)
        for x in (-0.26, -0.13, 0, 0.13, 0.26):
            rod("spindle", (x, y, 0.42), (x, y, top - (0 if abs(x) < 0.2 else 0.01)), 0.008, paint)
        for x in (-0.43, 0.43):
            cylinder("collar", 0.03, 0.05, (x, y, 0.46), paint, sides=8)
            cylinder("castor", 0.035, 0.024, (x, y, 0.035), iron(), rotation=(0, math.pi / 2, 0), sides=10)
    for x in (-0.43, 0.43):
        box("rail", (0.03, 1.94, 0.06), (x, 0, 0.46), paint)
    # The mattress lies on a web of steel bands.
    for i in range(5):
        x = -0.32 + i * 0.16
        strap("band", [(x, -0.95, 0.475), (x, 0.95, 0.475)], 0.035, (1, 0, 0), steel(), 0.003)
    for i in range(9):
        y = -0.8 + i * 0.2
        strap("band", [(-0.42, y, 0.471), (0.42, y, 0.471)], 0.035, (0, 1, 0), steel(), 0.003)


def sag(x, y):
    return 0.035 * math.exp(-((x / 0.6) ** 2) - ((y - 0.05) / 0.6) ** 2)


def bedding():
    cushion("mattress", (0.85, 1.9, 0.15), (0, 0, 0.555), linen(), square=14, cells=(8, 12), dent=sag)

    # Tucked over the foot, hanging down both sides, slept in once and smoothed flat again.
    profile = [(-0.452, 0.5), (-0.45, 0.6), (-0.41, 0.643), (-0.2, 0.647), (0, 0.647), (0.2, 0.647), (0.41, 0.643), (0.45, 0.6), (0.452, 0.49)]

    def blanket(u, v):
        x, z = profile[round(u * 8)]
        if v == 0:
            return (x, -0.958, 0.49)  # tucked in over the foot of the mattress
        y = -0.955 + v * 1.3
        crease = 0.007 * math.sin(y * 17 + x * 9) + 0.005 * math.sin(y * 7 - x * 21)
        hang = abs(x) > 0.42
        return (x + (crease * 1.4 if hang else 0), y, z - (0 if hang else sag(x / 0.43, y / 0.95) - 0.008 - crease))

    grid("blanket", blanket, 8, 14, wool(), thickness=0.005)

    def fold(u, v):
        x, y, z = blanket(u, 0.86 + 0.16 * v)
        lift = 0.016 * math.sin(math.pi * min(1, v * 1.05)) + 0.004
        return (x * 1.012, y, z + lift)

    grid("turn-down", fold, 8, 4, linen())
    cushion("pillow", (0.6, 0.38, 0.17), (0.01, 0.7, 0.69), linen(), square=3.2, cells=(8, 6),
            dent=lambda x, y: 0.05 * math.exp(-(x * x + y * y) * 4), rotation=(0.08, 0, 0.04))
    # A spare blanket squared off at the foot.
    for i in range(3):
        box("spare", (0.5 - i * 0.012, 0.26 - i * 0.008, 0.03), (0.02 + i * 0.004, -0.74, 0.668 + i * 0.029), wool() if i != 1 else linen(), bevel=0.012)


def build():
    # 2 m by 0.9 m, the frame 45 cm off the floor.
    frame()
    bedding()
    # A restraint buckled round the rail.
    for side, y in ((-1, 0.12), (1, 0.12)):
        x = side * 0.468
        strap("strap", [(x - side * 0.05, y, 0.5), (x, y, 0.505), (x + side * 0.004, y, 0.42), (x, y + 0.01, 0.3), (x + side * 0.012, y + 0.015, 0.2)], 0.042, (0, 1, 0), leather())
        box("buckle", (0.008, 0.056, 0.036), (x + side * 0.006, y, 0.4), steel(), bevel=0)
    # The chart on its clipboard.
    box("board", (0.3, 0.018, 0.4), (0, -1.004, 0.72), wood())
    for i, turn in enumerate((0.02, -0.03)):
        box("sheet", (0.25, 0.002, 0.33), (0, -1.0155 - i * 0.002, 0.705), paper(), bevel=0, rotation=(0, turn, 0))
    box("clip", (0.11, 0.02, 0.03), (0, -1.02, 0.89), steel())
    for x in (-0.09, 0.09):
        strap("hook", [(x, -1.0, 0.9), (x, -0.985, 0.935), (x, -0.95, 0.93), (x, -0.945, 0.89)], 0.016, (1, 0, 0), steel())
