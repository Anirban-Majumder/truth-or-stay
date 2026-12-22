import math

from kit import curve_tube, grid, lathe, rod
from palette import bakelite, bulb, enamel, enamel_green, iron


def build():
    # Hangs from its origin: the ceiling is z = 0, the rim of the shade is 0.5 below.
    lathe("rose", [(0.05, -0.012), (0.048, -0.006), (0.05, 0)], (0, 0, 0), bakelite(), 14)
    lathe("rose", [(0.012, -0.045), (0.03, -0.03), (0.048, -0.012)], (0, 0, 0), bakelite(), 14)
    rod("stem", (0, 0, -0.03), (0, 0, -0.33), 0.007, iron(), sides=6)
    lathe("holder", [(0.028, -0.4), (0.034, -0.385), (0.034, -0.345), (0.02, -0.325), (0.009, -0.315)], (0, 0, 0), bakelite(), 12)
    # Green outside, white inside, with the thickness of the rolled rim between.
    out = [(0.2, -0.4975), (0.206, -0.49), (0.196, -0.475), (0.15, -0.43), (0.08, -0.4), (0.03, -0.38)]
    under = [(0.03, -0.392), (0.078, -0.41), (0.146, -0.44), (0.192, -0.482), (0.2, -0.4975)]
    for name, profile, mat in (("shade", out, enamel_green()), ("inside", under, enamel())):
        def at(u, v):
            r, z = profile[round(v * (len(profile) - 1))]
            return (r * math.cos(u * math.tau), r * math.sin(u * math.tau), z)
        grid(name, at, 24, len(profile) - 1, mat)
    lathe("bulb", [(0, -0.492), (0.022, -0.486), (0.033, -0.465), (0.03, -0.44), (0.016, -0.415), (0.014, -0.4)], (0, 0, 0), bulb(), 10)
