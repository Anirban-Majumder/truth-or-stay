import math

from kit import box, cushion, cylinder, grid, part, rod, sphere, strap
from palette import enamel, iron, linen, paper, steel

DEAD = (2, 6, 7)


def body(x, z):
    """A covered shape, head to the right, feet to the left. Nothing shows but the drape."""
    def at(u, v):
        # u runs along the body, v across it.
        a = (v - 0.5) * math.pi
        along = u * 2 - 1
        bump = lambda c, w, h: h * math.exp(-(((along - c) / w) ** 2))
        tall = 0.055 + bump(0.74, 0.17, 0.085) + bump(0.25, 0.3, 0.06) + bump(-0.86, 0.1, 0.075) + bump(-0.3, 0.3, 0.02)
        wide = 0.19 + bump(0.35, 0.28, 0.05) - bump(0.76, 0.12, 0.05) - bump(-0.8, 0.3, 0.05)
        ripple = 0.004 * math.sin(along * 19 + a * 3)
        return (x + along * 0.37, math.sin(a) * wide, z + max(0.0, math.cos(a)) ** 0.7 * tall + ripple * math.cos(a))
    return grid("sheet", at, 18, 10, linen())


def build():
    metal = steel()
    box("body", (3.15, 0.62, 1.86), (0, 0.04, 0.93), metal, bevel=0.012)
    box("cornice", (3.17, 0.68, 0.05), (0, 0.02, 1.86), metal, bevel=0.01)
    box("kick", (3.1, 0.02, 0.06), (0, -0.275, 0.05), iron(), bevel=0)
    for x in (-1.5, -0.5, 0.5, 1.5):
        box("post", (0.07, 0.03, 1.8), (x, -0.28, 0.93), metal, bevel=0.006)
    for n in range(1, 10):
        x = -1.0 + (n - 1) % 3
        z = 1.56 - (n - 1) // 3 * 0.6
        # Two materials at most a drawer, because every drawer is drawn by itself.
        drawer = [
            box("front", (0.92, 0.04, 0.53), (x, -0.325, z), metal, bevel=0.014),
            box("raised", (0.8, 0.012, 0.41), (x, -0.348, z), metal, bevel=0.01),
            box("latch-plate", (0.09, 0.012, 0.12), (x + 0.3, -0.358, z), metal, bevel=0.004),
            rod("latch", (x + 0.3, -0.39, z + 0.035), (x + 0.3, -0.39, z - 0.095), 0.011, metal, sides=8),
            rod("latch-pin", (x + 0.3, -0.355, z + 0.025), (x + 0.3, -0.392, z + 0.025), 0.013, metal, sides=8),
            box("holder", (0.15, 0.008, 0.085), (x - 0.04, -0.357, z + 0.02), metal, bevel=0.002),
            box("tag", (0.13, 0.003, 0.066), (x - 0.04, -0.3625, z + 0.02), paper(), bevel=0),
            box("tray", (0.78, 0.6, 0.012), (x, 0.0, z - 0.2), metal, bevel=0),
        ]
        for side in (-1, 1):
            drawer.append(box("hinge", (0.05, 0.02, 0.07), (x - 0.445, -0.35, z + side * 0.17), metal, bevel=0.004))
            drawer.append(box("lip", (0.012, 0.6, 0.035), (x + side * 0.385, 0.0, z - 0.185), metal, bevel=0))
        if n in DEAD:
            drawer.append(body(x, z - 0.193))
        part(f"drawer_{n}", (x, -0.335, z), *drawer)
    cylinder("keyhole", 0.026, 0.012, (-1.5, -0.3, 1.8), iron(), rotation=(1.5708, 0, 0), sides=12)
