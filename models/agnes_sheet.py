import math

import numpy as np

from kit import box, mesh, part, turned
from palette import book_cloth, linen, paper

# What the cloth falls on: ellipsoids as (centre, radii). She sits against the shelf, knees up a little, head bowed.
BODY = [((0, 0.13, 0.925), (0.092, 0.112, 0.125)), ((0, 0.022, 0.9), (0.016, 0.02, 0.03)), ((0, 0.18, 0.62), (0.17, 0.115, 0.17)), ((0, 0.17, 0.25), (0.2, 0.18, 0.25))]
for s in (-1, 1):
    BODY += [
        ((s * 0.16, 0.18, 0.69), (0.075, 0.075, 0.07)), ((s * 0.225, 0.13, 0.5), (0.055, 0.075, 0.16)),
        ((s * 0.185, -0.02, 0.4), (0.055, 0.13, 0.05)), ((s * 0.115, -0.08, 0.27), (0.1, 0.24, 0.1)),
        ((s * 0.125, -0.25, 0.31), (0.085, 0.085, 0.09)), ((s * 0.125, -0.27, 0.13), (0.075, 0.08, 0.16)),
        ((s * 0.125, -0.32, 0.05), (0.055, 0.11, 0.055)),
    ]
AXIS = 0.13
AROUND, DOWN = 60, 30


def reach():
    """How far the body stands out from the axis, per direction and height, then hung: cloth never tucks back in."""
    angles = np.arange(AROUND) * math.tau / AROUND
    heights = np.linspace(1.045, 0.0, 180)
    far = np.zeros((len(heights), AROUND))
    for (cx, cy, cz), (a, b, c) in BODY:
        cy -= AXIS
        k = 1 - ((heights - cz) / c) ** 2
        dx, dy = np.cos(angles) / a, np.sin(angles) / b
        ox, oy = -cx / a, -cy / b
        qa, qb = dx * dx + dy * dy, ox * dx + oy * dy
        root = qb**2 - qa * (ox * ox + oy * oy - k[:, None])
        out = np.where((k[:, None] > 0) & (root > 0), (-qb + np.sqrt(np.maximum(root, 0))) / qa, 0)
        far = np.maximum(far, out)
    # Cloth bridges hollows between two high points: chords across neighbouring directions.
    step = math.tau / AROUND
    best = far.copy()
    for i in range(1, 8):
        for j in range(1, 8):
            p, q = np.roll(far, i, 1), np.roll(far, -j, 1)
            chord = p * q * math.sin((i + j) * step) / np.maximum(p * math.sin(i * step) + q * math.sin(j * step), 1e-6)
            best = np.maximum(best, chord)
    hung = best.copy()
    for r in range(1, len(heights)):
        hung[r] = np.maximum(best[r], hung[r - 1] + 0.0006)
    return angles, heights, hung, best


def build():
    angles, heights, hung, body = reach()
    free = hung - body  # hanging clear of her, where folds can form
    for _ in range(3):
        hung = (np.roll(hung, 1, 1) + 2 * hung + np.roll(hung, -1, 1)) / 4
    pad = np.pad(hung, ((4, 4), (0, 0)), mode="edge")
    hung = sum(pad[i:i + len(heights)] for i in range(9)) / 9
    points = []
    for i, a in enumerate(angles):
        r, z = hung[:, i].copy(), heights
        slack = np.minimum(1, free[:, i] / 0.07) * np.minimum(1, r / 0.15)
        slack = np.convolve(np.pad(slack, 8, mode="edge"), np.ones(17) / 17, "valid")
        fold = math.sin(a * 9 + 0.6) * 0.6 + math.sin(a * 14 + 2.1) * 0.4 + math.sin(a * 5 - 1) * 0.35
        r = r + slack * 0.036 * fold + 0.05 * np.maximum(0, 1 - z / 0.09) ** 2 * (1 + 0.5 * math.sin(a * 7))
        length = np.concatenate([[0], np.cumsum(np.hypot(np.diff(r), np.diff(z)))])
        want = (np.arange(1, DOWN + 1) / DOWN) ** 0.95 * length[-1]
        rr, zz = np.interp(want, length, r), np.interp(want, length, z)
        points.append([(math.cos(a) * d, min(0.37, AXIS + math.sin(a) * d), max(h, 0.003)) for d, h in zip(rr, zz)])
    vertices = [(0, AXIS, 1.043)] + [points[i][r] for r in range(DOWN) for i in range(AROUND)]
    faces = [(0, 1 + i, 1 + (i + 1) % AROUND) for i in range(AROUND)]
    for r in range(DOWN - 1):
        for i in range(AROUND):
            a, b = 1 + r * AROUND + i, 1 + r * AROUND + (i + 1) % AROUND
            faces.append((a, a + AROUND, b + AROUND, b))
    mesh("sheet", vertices, faces, linen())

    # The night register, still held in her lap.
    at = (0, -0.09, 0.435)
    book = [
        box("cover", (0.25, 0.18, 0.04), at, book_cloth()),
        box("pages", (0.243, 0.173, 0.03), (0.007, at[1] - 0.005, at[2]), paper(), bevel=0),
        box("title", (0.12, 0.05, 0.002), (0, at[1] + 0.02, at[2] + 0.0205), paper(), bevel=0),
    ]
    part("book", at, *turned(book, at, 0.35, "X"))
