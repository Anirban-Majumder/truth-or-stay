import math

from kit import box, curve_tube, lathe, part, prism, star_outline
from palette import cream, gold, red, wood

STEPS, WIDTH, RISE, RUN = 5, 1.4, 0.55, 0.7


def build():
    flight = []
    for i in range(STEPS):
        top = (i + 1) * RISE
        front = -STEPS * RUN / 2 + i * RUN
        middle = front + RUN / 2
        flight += [
            box("tread", (WIDTH, RUN, 0.05), (0, middle, top - 0.025), wood(), bevel=0.008),
            box("nosing", (WIDTH + 0.02, 0.03, 0.035), (0, front, top - 0.022), gold(), bevel=0.008),
            box("riser", (WIDTH - 0.06, 0.03, RISE - 0.05), (0, front + 0.035, top - 0.05 - (RISE - 0.05) / 2), red(), bevel=0),
        ]
        for k in range(5):
            flight.append(box("stripe", (0.13, 0.008, RISE - 0.05), (-0.536 + k * 0.268, front + 0.018, top - 0.05 - (RISE - 0.05) / 2), cream(), bevel=0))
        flight.append(prism("star", star_outline(0.1, centre=(0, top - 0.28)), 0.012, (0, front + 0.012, 0), gold()))
    # Stepped cheeks, so the flight is closed at the sides without a wall of boards.
    lift = 0.32
    for x in (-WIDTH / 2 + 0.02, WIDTH / 2 - 0.02):
        front = -STEPS * RUN / 2
        outline = [(front + 0.02, 0.0), (front + 0.02 + lift, 0.0)]
        outline += [(STEPS * RUN / 2, STEPS * RISE - 0.6), (STEPS * RUN / 2, STEPS * RISE - 0.05)]
        for i in range(STEPS, 0, -1):
            outline += [(front + (i - 1) * RUN + 0.03, i * RISE - 0.05)]
            if i > 1:
                outline += [(front + (i - 1) * RUN + 0.03, (i - 1) * RISE - 0.05)]
        flight.append(prism("cheek", outline, 0.04, (x, 0, 0), red(), rotation=(0, 0, math.pi / 2)))
        side = 1 if x > 0 else -1
        for i in range(STEPS):
            y, z = front + (i + 0.5) * RUN, (i + 1) * RISE - 0.17
            flight.append(lathe("boss", [(0.05, 0), (0.035, 0.012), (0, 0.02)], (x + side * 0.02, y, z), gold(), 10, (0, side * math.pi / 2, 0)))
        # Rope swags from top to bottom along each side.
        for i in range(STEPS - 1):
            y, z = front + (i + 0.5) * RUN, (i + 1) * RISE - 0.17
            flight.append(curve_tube("swag", [(x + side * 0.035, y, z), (x + side * 0.05, y + RUN * 0.6, z + RISE * 0.2), (x + side * 0.035, y + RUN, z + RISE)], 0.016, gold(), sides=5, steps=3))
    part("flight", (0, 0, 0), *flight)
