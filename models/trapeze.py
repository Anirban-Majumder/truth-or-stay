from kit import curve_tube, cylinder, lathe, rod
from palette import brass, cream, rope, steel, wood


def build():
    # Hangs from its origin. One rope has been re-spliced.
    for x in (-0.3, 0.3):
        curve_tube("rope", [(x, 0, 0), (x * 1.01, 0.004, -1.1), (x, 0, -2.13)], 0.013, rope(), sides=6, steps=2)
        lathe("shackle", [(0.012, 0), (0.024, 0.02), (0.024, 0.06), (0.012, 0.08)], (x, 0, -0.08), steel(), 8)
        lathe("padding", [(0.014, 0), (0.024, 0.03), (0.024, 0.24), (0.014, 0.27)], (x, 0, -2.12), cream(), 8)
        curve_tube("eye", [(x, 0, -2.1), (x + 0.024, 0, -2.15), (x, 0, -2.2), (x - 0.024, 0, -2.15)], 0.008, steel(), sides=5, steps=2, closed=True)
        lathe("cap", [(0.022, 0), (0.028, 0.02), (0.022, 0.04)], (x * 1.19 + (0.02 if x < 0 else -0.02), 0, -2.18), brass(), 10, (0, 1.5708, 0))
    rod("bar", (-0.36, 0, -2.18), (0.36, 0, -2.18), 0.018, wood(), sides=10)
    for x in (-0.14, 0.14):
        cylinder("tape", 0.0205, 0.13, (x, 0, -2.18), cream(), rotation=(0, 1.5708, 0), bevel=0, sides=10)
    lathe("splice", [(0.014, 0), (0.021, 0.03), (0.021, 0.12), (0.014, 0.15)], (0.302, 0.004, -1.2), rope(), 6)
