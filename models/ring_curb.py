import math

from kit import mesh, prism, star_outline
from palette import cream, gold, red

RADIUS, HEIGHT, THICK, SEGMENTS = 5.0, 0.35, 0.35, 12


def band(name, profile, start, end, steps, mat):
    """Sweeps a cross section, [(radius, height), ...] clockwise from the inside foot, along the arc. 0 faces -y."""
    n = len(profile)
    points = []
    for i in range(steps + 1):
        a = start + (end - start) * i / steps
        points += [(math.sin(a) * r, -math.cos(a) * r, z) for r, z in profile]
    faces = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k)[::-1] for i in range(steps) for k in range(n)]
    faces += [tuple(range(n)), tuple(range(steps * n, (steps + 1) * n))[::-1]]
    return mesh(name, points, faces, mat)


def build():
    half = math.radians(22.5)
    low, high = RADIUS - THICK / 2, RADIUS + THICK / 2
    # Red and cream boxes in turn, a padded red top, a gilt line.
    count = 6
    for i in range(count):
        a, b = -half + i * 2 * half / count, -half + (i + 1) * 2 * half / count
        band("side", [(low + 0.02, 0), (low + 0.02, 0.29), (high - 0.02, 0.29), (high - 0.02, 0)], a, b, 2, cream() if i % 2 else red())
        mid = (a + b) / 2
        for r, back in ((low + 0.018, math.pi), (high - 0.018, 0)):
            prism("star", star_outline(0.085), 0.012, (math.sin(mid) * r, -math.cos(mid) * r, 0.16), gold(), rotation=(0, 0, mid + back))
    top = [(low, 0.275), (low - 0.0, 0.31), (low + 0.05, 0.345), (RADIUS, HEIGHT), (high - 0.05, 0.345), (high, 0.31), (high, 0.275)]
    band("pad", top, -half, half, SEGMENTS, red())
    for r in (low + 0.008, high - 0.008):
        band("trim", [(r - 0.014, 0.262), (r - 0.014, 0.285), (r + 0.014, 0.285), (r + 0.014, 0.262)], -half, half, SEGMENTS, gold())
        band("foot", [(r - 0.004, 0), (r - 0.004, 0.035), (r + 0.004, 0.035), (r + 0.004, 0)], -half, half, SEGMENTS, gold())
