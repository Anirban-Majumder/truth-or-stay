import math

from kit import curve_tube, lathe, material, rod
from palette import brass, iron


def lantern(at, metal, flame, size=1.0):
    """A hurricane lantern standing at `at`, 0.35 m tall at size 1."""
    x, y, z = at
    k = lambda profile: [(r * size, h * size) for r, h in profile]
    lathe("tank", k([(0.075, 0), (0.085, 0.012), (0.085, 0.045), (0.06, 0.06), (0.035, 0.068), (0.035, 0.08)]), at, metal, 14)
    lathe("glass", k([(0.034, 0.08), (0.052, 0.12), (0.05, 0.17), (0.034, 0.205)]), at, flame, 12)
    lathe("chimney", k([(0.045, 0.2), (0.05, 0.21), (0.032, 0.23), (0.032, 0.25), (0.052, 0.258), (0.03, 0.28), (0, 0.285)]), at, metal, 12)
    for s in (-1, 1):
        points = [(s * 0.075, 0.03), (s * 0.088, 0.1), (s * 0.085, 0.19), (s * 0.05, 0.245)]
        curve_tube("tube", [(x + u * size, y, z + v * size) for u, v in points], 0.0075 * size, metal, sides=5, steps=2)
    for turn in (0.6, -0.6):
        c, s = math.cos(turn) * 0.056 * size, math.sin(turn) * 0.056 * size
        rod("guard", (x - c, y - s, z + 0.14 * size), (x + c, y + s, z + 0.14 * size), 0.0025 * size, metal, sides=4)
    bail = [(-0.085, 0.19), (-0.075, 0.29), (0, 0.345), (0.075, 0.29), (0.085, 0.19)]
    curve_tube("bail", [(x + u * size, y, z + v * size) for u, v in bail], 0.004 * size, iron(), sides=4, steps=2)


def build():
    lantern((0, 0, 0), brass(), material("lantern-glass", (1.0, 0.6, 0.22), 0.3, glow=2.5))
