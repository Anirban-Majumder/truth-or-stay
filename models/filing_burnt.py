import random

import bpy

from filing_cabinet import drawer
from kit import box, cylinder, grid, mesh, part, rod
from palette import burnt, iron, material, paper


def build():
    char, bare = burnt(), iron()
    ash = material("ash", (0.16, 0.15, 0.14), 1.0)
    # The same cabinet after the fire: an open shell that has warped, one drawer hanging by a runner.
    box("back", (0.49, 0.02, 1.3), (0, 0.3, 0.68), char, bevel=0)
    for x in (-0.24, 0.24):
        box("side", (0.018, 0.58, 1.3), (x, 0.015, 0.68), char, bevel=0.004)
    for z in (0.05, 0.355, 0.66, 0.965, 1.27):
        box("rail", (0.47, 0.56, 0.02), (0, 0.015, z), bare, bevel=0)
    pick = random.Random(5)
    # A lid that buckled in the heat.
    grid("lid", lambda u, v: ((u - 0.5) * 0.51, (v - 0.5) * 0.62, 1.345 - 0.05 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2) + 0.012 * (u * v)), 6, 6, char, thickness=0.02)
    drawer(0.2, char, bare, None, out=0.0, tilt=0.02)
    drawer(0.81, char, bare, None, out=0.03, tilt=-0.05)
    drawer(1.115, char, bare, None, out=-0.01, tilt=0.03)
    # The hanging one.
    z, tilt = 0.475, 0.32
    before = set(bpy.context.scene.objects)
    drawer(z, char, bare, None, out=0.0)
    for x in (-0.205, 0.205):
        box("wall", (0.01, 0.5, 0.17), (x, -0.04, z - 0.03), char, bevel=0)
    box("floor", (0.41, 0.5, 0.01), (0, -0.04, z - 0.11), char, bevel=0)
    for i in range(9):
        y = -0.27 + i * 0.05
        h = pick.uniform(0.07, 0.15)
        w = 0.36
        top = [(-w / 2 + w * k / 5, h * pick.uniform(0.55, 1.05)) for k in range(6)]
        points = [(-w / 2, y, z - 0.1), (w / 2, y, z - 0.1)] + [(x, y + 0.012, z - 0.1 + t) for x, t in reversed(top)]
        sheet = mesh("record", points, [tuple(range(8))], char if i % 3 else ash)
        sheet.modifiers.new("thick", "SOLIDIFY").thickness = 0.006
    from kit import turned
    hung = [o for o in bpy.context.scene.objects if o not in before]
    turned(hung, (0, 0.18, z), tilt, "X")
    turned(hung, (0, 0.18, z), 0.06, "Y")
    for obj in hung:
        obj.location.y -= 0.2
    # What came out of it.
    for i in range(7):
        x, y = pick.uniform(-0.2, 0.2), pick.uniform(-0.31, -0.2)
        box("scrap", (pick.uniform(0.05, 0.11), pick.uniform(0.04, 0.08), 0.003), (x, y, 0.004 + i * 0.001), ash if i % 2 else char, bevel=0, rotation=(0, 0, pick.uniform(0, 3)))
