import math

from kit import curve_tube, lathe, material, mesh, prism, rod, sphere, torus
from palette import blue, brass, cream, gold, green, ink, red, wood


def feather(name, root, tip, width, mat):
    """A flat, leaf-shaped blade from root to tip, lying in the plane that faces sideways and up."""
    (ax, ay, az), (bx, by, bz) = root, tip
    mx, my, mz = ax + (bx - ax) * 0.45, ay + (by - ay) * 0.45, az + (bz - az) * 0.45
    points = [root, (mx - width, my, mz), tip, (mx + width, my, mz), (mx, my + 0.008, mz + 0.012), (mx, my - 0.008, mz - 0.012)]
    return mesh(name, points, [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0), (0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 0, 5)], mat)


def build():
    lathe("stand", [(0.19, 0), (0.2, 0.015), (0.12, 0.04), (0.03, 0.07), (0.018, 0.12), (0.03, 0.2), (0.016, 0.26), (0.014, 0.9), (0.028, 0.96), (0.016, 1.02), (0.016, 1.08)], (0, 0, 0), brass(), 18)
    lathe("tray", [(0.02, 0.985), (0.13, 0.98), (0.15, 1.0), (0.145, 1.002), (0.125, 0.99), (0, 0.992)], (0, 0, 0), brass(), 18)
    rod("bar", (-0.19, 0, 1.1), (0.19, 0, 1.1), 0.016, wood(), sides=10)
    for s in (-1, 1):
        lathe("cup", [(0.02, 0), (0.034, 0.012), (0.036, 0.045), (0.032, 0.045), (0.028, 0.02)], (s * 0.165, 0, 1.115), brass(), 10)
    sphere("water", 0.03, (0.165, 0, 1.142), blue(), sides=8, scale=(1, 1, 0.3))
    sphere("seed", 0.03, (-0.165, 0, 1.142), gold(), sides=8, scale=(1, 1, 0.4))
    curve_tube("chain", [(0.025, -0.02, 1.13), (0.06, -0.05, 1.05), (0.1, -0.03, 1.02), (0.12, 0, 1.08)], 0.004, brass(), sides=4, steps=3)

    # The parrot faces -y, head cocked. Body leans back over the bar, long tail behind and below.
    leaf = material("parrot", (0.03, 0.34, 0.05), 0.6)
    bright = material("parrot-breast", (0.24, 0.48, 0.05), 0.6)
    lathe("body", [(0, -0.115), (0.035, -0.1), (0.058, -0.045), (0.066, 0.01), (0.06, 0.06), (0.046, 0.1), (0.036, 0.13)], (0, 0.012, 1.24), leaf, 14, (0.22, 0, 0))
    sphere("breast", 0.058, (0, -0.012, 1.245), bright, sides=12, scale=(0.94, 0.8, 1.35))
    tilt = 0.12
    head = (0.004, -0.03, 1.4)
    sphere("head", 0.054, head, leaf, sides=14, scale=(0.95, 1.08, 1))
    sphere("brow", 0.03, (0.004, -0.065, 1.428), gold(), sides=8, scale=(1.1, 0.9, 0.8))
    for s in (-1, 1):
        sphere("cheek", 0.026, (0.004 + s * 0.036, -0.055, 1.395), cream(), sides=8, scale=(0.5, 0.9, 1))
        sphere("eye", 0.0095, (0.004 + s * 0.049, -0.06, 1.41 + s * tilt * 0.03), ink(), sides=8)
        # Folded wings: a green shoulder, then red and blue flight feathers.
        sphere("shoulder", 0.05, (s * 0.056, 0.012, 1.285), leaf, sides=10, scale=(0.42, 0.95, 1.25))
        for k, (mat, drop) in enumerate(((red(), 0.0), (leaf, 0.02), (blue(), 0.05), (blue(), 0.075))):
            root = (s * (0.062 - k * 0.004), 0.0 + k * 0.014, 1.275)
            tip = (s * (0.036 - k * 0.006), 0.06 + k * 0.016, 1.14 - drop)
            quill = feather("quill", root, tip, 0.012, mat)
            quill.modifiers.new("t", "SOLIDIFY").thickness = 0.002
        prism("wing", [(-0.05, 0.06), (-0.035, -0.02), (0.0, -0.075), (0.075, -0.16), (0.05, -0.04), (0.035, 0.05), (0, 0.085)][::1], 0.012, (s * 0.062, 0.02, 1.27), leaf, bevel=0.004, rotation=(0, 0, math.pi / 2))
        prism("wing-tip", [(0.02, -0.07), (0.1, -0.2), (0.075, -0.09)], 0.01, (s * 0.064, 0.02, 1.27), blue(), rotation=(0, 0, math.pi / 2))
        prism("wing-bar", [(-0.03, -0.01), (0.0, -0.06), (0.03, -0.055), (0.0, 0.0)], 0.014, (s * 0.0635, 0.02, 1.27), red(), rotation=(0, 0, math.pi / 2))
        for toe in (-0.012, 0.0, 0.012):
            curve_tube("toe", [(s * 0.026 + toe, 0.012, 1.125), (s * 0.026 + toe, -0.018, 1.118), (s * 0.026 + toe, -0.02, 1.096)], 0.005, ink(), sides=4, steps=1)
    # Hooked beak.
    curve_tube("beak", [(0.004, -0.078, 1.412), (0.004, -0.108, 1.405), (0.004, -0.118, 1.38), (0.004, -0.106, 1.36)], [0.022, 0.019, 0.011, 0.002], ink(), sides=8, steps=2)
    curve_tube("jaw", [(0.004, -0.075, 1.382), (0.004, -0.095, 1.372)], [0.014, 0.006], ink(), sides=6, steps=1)
    for i, (dx, mat, long) in enumerate(((-0.02, leaf, 0.24), (0.02, leaf, 0.24), (-0.01, blue(), 0.3), (0.01, red(), 0.32))):
        prism("tail", [(-0.014, 0), (-0.016, -long * 0.8), (0, -long), (0.016, -long * 0.8), (0.014, 0)], 0.005, (dx, 0.045 + i * 0.004, 1.17), mat, rotation=(0.3, 0, dx * 3))
    torus("anklet", 0.012, 0.004, (0.026, 0.0, 1.13), brass(), sides=4, around=8)
