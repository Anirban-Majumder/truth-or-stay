import math

from kit import box, curve_tube, cylinder, lathe, prism, rod, strap, taper
from palette import bakelite, cream, enamel, ink, leather, paint_grey, paper, red, rubber, steel

FRONT = (math.pi / 2, 0, 0)


def knob(x, y, z, r, turn=0.4):
    lathe("knob", [(r * 1.25, 0), (r * 1.25, r * 0.25), (r, r * 0.35), (r * 0.85, r)], (x, y, z), bakelite(), 14, FRONT)
    rod("mark", (x, y - r * 1.02, z), (x + math.sin(turn) * r * 0.8, y - r * 1.02, z + math.cos(turn) * r * 0.8), r * 0.1, cream())
    for i in range(9):
        a = math.radians(-120 + i * 30)
        box("tick", (0.003, 0.002, 0.012), (x + math.sin(a) * r * 1.6, y - 0.001, z + math.cos(a) * r * 1.6), cream(), bevel=0, rotation=(0, a, 0))


def build():
    grey = paint_grey()
    for x in (-0.38, 0.38):
        for y in (-0.2, 0.2):
            cylinder("castor", 0.04, 0.025, (x, y, 0.04), rubber(), rotation=(0, math.pi / 2, 0.2), sides=12)
    box("cabinet", (0.86, 0.5, 0.7), (0, 0.0, 0.44), grey, bevel=0.018)
    taper("console", (0.86, 0.5), (0.86, 0.3), 0.42, (0, 0.0, 1.0), grey, bevel=0.018, shift=(0, 0.1))
    box("hood", (0.84, 0.28, 0.05), (0, 0.105, 1.23), grey, bevel=0.015)
    # The sloping panel: everything that follows is laid out flat, then leaned back with it.
    lean = math.atan2(0.2, 0.42)
    c, s = math.cos(lean), math.sin(lean)
    from bpy import context
    before = set(context.scene.objects)
    box("panel", (0.78, 0.008, 0.38), (0, 0, 0.0), bakelite(), bevel=0.003)
    # The meter: a wide window with a needle resting past where it should.
    y = -0.004
    box("meter", (0.25, 0.03, 0.17), (-0.2, y - 0.014, 0.07), steel(), bevel=0.012)
    box("scale", (0.21, 0.004, 0.125), (-0.2, y - 0.031, 0.075), cream(), bevel=0)
    for i in range(11):
        a = math.radians(-50 + i * 10)
        long = 0.016 if i % 5 == 0 else 0.009
        box("tick", (0.0022, 0.002, long), (-0.2 + math.sin(a) * 0.088, y - 0.034, 0.028 + math.cos(a) * 0.088), ink() if i < 8 else red(), bevel=0, rotation=(0, a, 0))
    rod("needle", (-0.2, y - 0.036, 0.028), (-0.2 + math.sin(0.62) * 0.095, y - 0.036, 0.028 + math.cos(0.62) * 0.095), 0.0015, red(), sides=4)
    for x, z, r, turn in ((0.05, 0.08, 0.034, 2.0), (0.19, 0.08, 0.034, 1.2), (0.31, 0.08, 0.026, -1.0), (-0.31, -0.105, 0.022, 0.5), (-0.23, -0.105, 0.022, -1.2)):
        knob(x, y, z, r, turn)
    for i in range(4):
        x = -0.11 + i * 0.05
        cylinder("collar", 0.011, 0.006, (x, y - 0.003, -0.105), steel(), FRONT, bevel=0, sides=8)
        rod("toggle", (x, y, -0.105), (x, y - 0.026, -0.105 + (0.014 if i != 2 else -0.014)), 0.004, steel())
    lathe("lamp", [(0.016, 0), (0.016, 0.006), (0.012, 0.018), (0, 0.022)], (0.14, y, -0.1), red(), 10, FRONT)
    lathe("press", [(0.036, 0), (0.036, 0.01), (0.028, 0.012), (0.028, 0.028), (0.02, 0.032)], (0.27, y, -0.1), steel(), 14, FRONT)
    cylinder("press-cap", 0.021, 0.012, (0.27, y - 0.034, -0.1), red(), FRONT, sides=14)
    for x, z, w in ((0.05, 0.16, 0.06), (0.19, 0.16, 0.06), (-0.03, -0.15, 0.18), (0.27, -0.158, 0.09)):
        box("plate", (w, 0.002, 0.014), (x, y - 0.001, z), cream(), bevel=0)
    context.view_layer.update()
    from mathutils import Matrix, Vector
    move = Matrix.Translation(Vector((0, -0.153, 1.0))) @ Matrix.Rotation(-lean, 4, "X")
    for obj in set(context.scene.objects) - before:
        obj.matrix_world = move @ obj.matrix_world
    # Doors below with louvres and a handle.
    for x in (-0.205, 0.205):
        box("door", (0.38, 0.012, 0.56), (x, -0.254, 0.44), grey, bevel=0.006)
        for i in range(5):
            box("louvre", (0.24, 0.014, 0.014), (x, -0.262, 0.24 + i * 0.03), grey, bevel=0.004, rotation=(0.5, 0, 0))
        box("handle", (0.014, 0.03, 0.1), (x - math.copysign(0.15, x), -0.27, 0.54), steel(), bevel=0.004)
    box("notice", (0.16, 0.002, 0.1), (-0.205, -0.2615, 0.6), paper(), bevel=0, rotation=(0, 0.03, 0))
    # Two leads from the side to a headband hung on its hook.
    rod("hook", (0.42, -0.05, 0.98), (0.47, -0.05, 0.99), 0.008, steel())
    for dy in (-0.03, 0.03):
        cylinder("socket", 0.02, 0.03, (0.435, 0.08 + dy * 1.4, 0.72), bakelite(), rotation=(0, math.pi / 2, 0), sides=10)
        curve_tube("lead", [(0.44, 0.08 + dy * 1.4, 0.72), (0.475, 0.07 + dy, 0.6), (0.47, 0.02, 0.36 + dy), (0.478, -0.05, 0.5), (0.47, -0.05 + dy * 2, 0.8)], 0.007, rubber(), sides=5)
        lathe("electrode", [(0.03, 0), (0.03, 0.012), (0.016, 0.022), (0.01, 0.03)], (0.462, -0.05 + dy * 2.6, 0.8), steel(), 10, (0, math.pi / 2, 0))
    loop = [(0.468, -0.05 + math.sin(a) * 0.085, 0.9 - math.cos(a) * 0.1) for a in [i * math.tau / 12 for i in range(13)]]
    strap("headband", loop, 0.03, (1, 0, 0), leather())
