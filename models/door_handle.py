import math

from kit import box, curve_tube, cylinder, lathe, prism, disc_outline
from palette import brass, burnt, ink, material


def build():
    # Lies on its back on a desk: the plate flat, the lever standing over it. 18 cm long.
    scorched = material("brass-scorched", (0.16, 0.085, 0.03), 0.5, 0.85)
    top = disc_outline(0.03, 9, (0.055, 0), -math.pi / 2, math.pi / 2)
    end = disc_outline(0.03, 9, (-0.055, 0), math.pi / 2, math.pi * 1.5)
    prism("plate", top + end, 0.007, (0, 0, 0.0045), scorched, bevel=0.002, rotation=(-math.pi / 2, 0, 0))
    for x in (-0.068, 0.068):
        cylinder("screw", 0.0055, 0.003, (x, 0, 0.0085), burnt(), bevel=0, sides=8)
    cylinder("keyhole", 0.006, 0.002, (-0.04, 0, 0.0085), ink(), bevel=0, sides=10)
    box("slot", (0.014, 0.005, 0.002), (-0.049, 0, 0.0088), ink(), bevel=0)
    x = 0.028
    lathe("collar", [(0.022, 0), (0.022, 0.004), (0.015, 0.01), (0.012, 0.03), (0.014, 0.034), (0.014, 0.042)], (x, 0, 0.007), scorched, 16)
    # The lever, bright only where a hand closed round it.
    curve_tube("lever", [(x + 0.001, 0, 0.044), (x + 0.0, 0, 0.056), (x - 0.02, 0, 0.062), (x - 0.045, 0.002, 0.062)], [0.0135, 0.013, 0.0115, 0.01], scorched, sides=10, steps=3)
    curve_tube("grip", [(x - 0.045, 0.002, 0.062), (x - 0.075, 0.004, 0.058), (x - 0.1, 0.003, 0.055)], [0.0102, 0.0108, 0.0098], brass(), sides=10, steps=3)
    curve_tube("tip", [(x - 0.1, 0.003, 0.055), (x - 0.112, 0.001, 0.06), (x - 0.113, 0, 0.072), (x - 0.106, 0, 0.078)], [0.0098, 0.0088, 0.0072, 0.005], scorched, sides=10, steps=3)
    # The dark marks of four fingers across the bright part.
    for i in range(4):
        px = x - 0.053 - i * 0.0125
        curve_tube("finger", [(px - 0.001, -0.0066, 0.052), (px, -0.0052, 0.0645), (px, 0.004, 0.0675), (px + 0.001, 0.011, 0.0615)], [0.002, 0.0035, 0.004, 0.0015], burnt(), sides=4, steps=2)
