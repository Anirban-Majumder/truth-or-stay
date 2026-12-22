import math

from kit import lathe, prism, sphere, star_outline, torus, zigzag
from palette import blue, cream, gold, red


def build():
    lathe("body", [(0.285, 0.02), (0.27, 0.43)], (0, 0, 0), red(), 28)
    zigzag("points", 0.2865, 0.2735, 0.05, 0.41, 14, cream())
    lathe("foot", [(0.3, 0), (0.31, 0.015), (0.31, 0.05), (0.29, 0.065)], (0, 0, 0), gold(), 28)
    lathe("rim", [(0.275, 0.4), (0.295, 0.415), (0.295, 0.475), (0.28, 0.49), (0.255, 0.49)], (0, 0, 0), gold(), 28)
    lathe("top", [(0.27, 0.48), (0.265, 0.5), (0, 0.5)], (0, 0, 0), cream(), 28)
    prism("star", star_outline(0.19), 0.003, (0, 0, 0.5005), blue(), rotation=(-math.pi / 2, 0, 0))
    torus("ring", 0.225, 0.004, (0, 0, 0.5), red(), sides=4, around=28)
    for i in range(14):
        a = (i + 0.5) * math.tau / 14
        sphere("stud", 0.014, (math.cos(a) * 0.297, math.sin(a) * 0.297, 0.445), red(), sides=6)
