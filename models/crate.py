import math

from kit import box, prism, star_outline, turned
from palette import iron, red, straw, wood, wood_dark


def build():
    box("core", (0.9, 0.9, 0.44), (0, 0, 0.23), wood_dark(), bevel=0)
    for quarter in range(4):
        pieces = [box("plank", (0.985, 0.03, 0.142), (0, -0.465, 0.08 + i * 0.153), wood(), 0.006, (0, (i - 1) * 0.006, 0)) for i in range(3)]
        pieces += [box("batten", (0.1, 0.028, 0.47), (x, -0.486, 0.24), wood_dark(), bevel=0.005) for x in (-0.43, 0.43)]
        pieces.append(box("brace", (0.085, 0.02, 0.88), (0, -0.485, 0.24), wood_dark(), 0.004, (0, 1.17 if quarter % 2 else -1.17, 0)))
        turned(pieces, (0, 0, 0), quarter * math.pi / 2)
    for i in range(5):
        box("lid", (0.192, 0.985, 0.026), (-0.394 + i * 0.197, 0, 0.485), wood(), bevel=0.005, rotation=(0, 0, 0.004 * (i % 2)))
    for x in (-0.48, 0.48):
        for y in (-0.49, 0.49):
            box("corner", (0.05, 0.028, 0.07), (x, y, 0.46), iron())
            box("corner", (0.05, 0.028, 0.07), (x, y, 0.04), iron())
    # The Marigold's painted star, and packing straw working its way out.
    prism("stencil", star_outline(0.17), 0.003, (0, 0, 0.4985), red(), rotation=(-math.pi / 2, 0, 0.3))
    for i in range(7):
        box("straw", (0.006, 0.1, 0.004), (-0.36 + i * 0.12, -0.46, 0.468), straw(), 0, (0.5 + 0.1 * (i % 3), 0, math.sin(i * 2) * 0.7))
