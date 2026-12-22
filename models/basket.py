import math

from kit import box, curve_tube, cylinder, grid, prism, torus, turned
from palette import book_cloth, brass, cream, ink, linen, material, paper, wicker

W, D, H = 0.245, 0.17, 0.24


def build():
    cane = wicker()

    def ring(z):
        # A rounded rectangle that opens out towards the rim.
        k = 0.86 + 0.14 * z / H
        def at(a):
            c, s = math.cos(a), math.sin(a)
            r = 1 / (abs(c) ** 5 + abs(s) ** 5) ** 0.2
            return c * r * W * k, s * r * D * k
        return at

    n = 40
    # Weave: each band bulges out over every second stake, the next band the other way.
    def wall(inside):
        bands = 7
        def at(u, v):
            a = u * math.tau
            row = v * bands
            z = v * H
            x, y = ring(z)(a)
            over = 1 if int(row + 1e-6) % 2 else -1
            swell = 0 if abs(row - round(row)) < 0.01 else 0.011
            bulge = 0 if inside else swell * (1 + 0.45 * over * math.cos(u * n * math.pi))
            k = 1 + (bulge - (0.012 if inside else 0)) / math.hypot(x, y)
            return (x * k, y * k, z + 0.004)
        return at
    grid("weave", wall(False), n, 21, cane)
    inner = wall(True)
    grid("inside", lambda u, v: inner(1 - u, v), 20, 2, cane)
    base = [ring(0)(i * math.tau / 20) for i in range(20)]
    prism("floor", [(x, y) for x, y in base], 0.012, (0, 0, 0.012), cane, rotation=(-math.pi / 2, 0, 0))
    for z, k, r in ((0.004, 1.0, 0.009), (H, 1.015, 0.011), (H + 0.012, 1.0, 0.008)):
        points = [ring(z)(i * math.tau / 20) for i in range(20)]
        curve_tube("rim", [(x * k, y * k, max(z, r)) for x, y in points], r, cane, sides=5, steps=2, closed=True)
    for side in (-1, 1):
        curve_tube("handle", [(side * W, -0.055, H), (side * (W + 0.012), -0.05, H + 0.045), (side * (W + 0.016), 0, H + 0.058), (side * (W + 0.012), 0.05, H + 0.045), (side * W, 0.055, H)], 0.009, cane, sides=5, steps=3)

    # Inside: a folded cloth nearly up to the rim, and on it all that three people left behind.
    def cloth(u, v):
        a, r = u * math.tau, v
        x, y = ring(H * 0.8)(a)
        return (x * r * 0.96, y * r * 0.96, 0.185 + 0.008 * math.sin(a * 5 + r * 3) * r + 0.02 * r**6)
    grid("cloth", lambda u, v: cloth(1 - u, 0.02 + 0.98 * v), 24, 4, linen())
    z = 0.198
    # The novel, read soft: a swollen page block and a ribbon.
    novel_red = material("novel", (0.17, 0.035, 0.03), 0.8)
    novel = [
        box("cover", (0.13, 0.185, 0.004), (0, 0, 0.035), novel_red, bevel=0.001),
        box("cover", (0.13, 0.185, 0.004), (0, 0, 0.002), novel_red, bevel=0.001),
        box("spine", (0.005, 0.185, 0.035), (-0.065, 0, 0.0185), novel_red, bevel=0.001),
        box("pages", (0.122, 0.176, 0.03), (0.002, 0, 0.0185), paper(), bevel=0),
        box("title", (0.08, 0.045, 0.001), (0.004, 0.035, 0.0375), cream(), bevel=0),
        box("mark", (0.008, 0.05, 0.001), (0.02, -0.11, 0.02), linen(), bevel=0),
    ]
    turned(novel, (0, 0, 0), 0.22, "Z")
    for obj in novel:
        obj.location.x -= 0.13
        obj.location.z += z
    # The comb.
    shell = material("tortoiseshell", (0.16, 0.055, 0.012), 0.18)
    comb = [prism("comb-back", [(-0.08, 0), (0.08, 0), (0.083, 0.008), (0.06, 0.02), (0, 0.026), (-0.06, 0.02), (-0.083, 0.008)], 0.005, (0, 0, 0), shell, bevel=0.0015)]
    for i in range(20):
        x = -0.076 + i * 0.008
        if i not in (12, 13):
            comb.append(box("tooth", (0.0042, 0.003, 0.034), (x, 0, -0.016), shell, bevel=0))
    turned(comb, (0, 0, 0), -math.pi / 2 + 0.12, "X")
    turned(comb, (0, 0, 0), -0.35, "Z")
    for obj in comb:
        obj.location.x += 0.09
        obj.location.y += 0.08
        obj.location.z += z + 0.006
    # The watch, stopped, with its chain.
    x, y = 0.085, -0.055
    cylinder("case", 0.03, 0.01, (x, y, z + 0.005), brass(), sides=20)
    cylinder("dial", 0.025, 0.002, (x, y, z + 0.0105), cream(), bevel=0, sides=20)
    torus("bezel", 0.0265, 0.0025, (x, y, z + 0.0105), brass(), sides=4, around=20)
    for a, r in ((0.6, 0.013), (2.5, 0.02)):
        box("hand", (0.0022, r, 0.001), (x + math.sin(a) * r / 2, y + math.cos(a) * r / 2, z + 0.0122), ink(), bevel=0, rotation=(0, 0, -a))
    for i in range(12):
        a = i * math.tau / 12
        box("hour", (0.0018, 0.004, 0.0006), (x + math.sin(a) * 0.021, y + math.cos(a) * 0.021, z + 0.0117), ink(), bevel=0, rotation=(0, 0, -a))
    cylinder("crown", 0.005, 0.01, (x, y + 0.034, z + 0.005), brass(), rotation=(math.pi / 2, 0, 0), sides=8)
    torus("bow", 0.008, 0.0015, (x, y + 0.045, z + 0.005), brass(), sides=4, around=10)
    curve_tube("chain", [(x, y + 0.05, z + 0.004), (x + 0.035, y + 0.06, z + 0.003), (x + 0.06, y + 0.03, z + 0.004), (x + 0.05, y - 0.02, z + 0.003), (x + 0.075, y - 0.04, z + 0.006)], 0.0022, brass(), sides=4)
