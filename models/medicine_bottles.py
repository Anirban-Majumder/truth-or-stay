from kit import bottle, box, cylinder
from palette import glass, glass_brown, paper, rubber, porcelain


def build():
    rows = ((-0.11, 0.03, 0.034, 0.2), (-0.035, 0.035, 0.028, 0.15), (0.035, 0.03, 0.032, 0.18), (0.11, 0.035, 0.028, 0.14),
            (-0.075, -0.035, 0.024, 0.11), (0.0, -0.035, 0.022, 0.09))
    for i, (x, y, r, h) in enumerate(rows):
        bottle("bottle", r, h, (x, y, 0), glass() if i == 3 else glass_brown(), rubber(), paper(), 12)
    # One lies open, its last three tablets spilled.
    for obj in bottle("fallen", 0.022, 0.1, (0, 0, 0), glass_brown(), rubber(), paper(), 12)[::2]:
        obj.rotation_euler = (0, -1.5708, 0.35)
        obj.location = (0.135, -0.02, 0.022)
    for x, y in ((0.02, -0.066), (0.034, -0.054), (0.006, -0.073)):
        cylinder("tablet", 0.006, 0.004, (x, y, 0.002), porcelain(), bevel=0, sides=8)
