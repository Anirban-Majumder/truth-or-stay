import math

import bpy

import bed
from kit import box, cushion, curve_tube, turned
from palette import linen


def build():
    # The ward bedstead thrown on its side: 2 m along x, legs to the back, bedding slipping off the front.
    bed.frame(head=0.68, foot=0.6)
    frame = list(bpy.context.scene.objects)
    turned(frame, (0, 0, 0), math.pi / 2, "Z")
    turned(frame, (0, 0, 0), -math.pi / 2, "X")
    for obj in frame:
        obj.location.z += 0.46
        obj.location.y += 0.34
    bpy.context.view_layer.update()
    low = min((o.matrix_world @ v.co).y for o in frame for v in o.data.vertices)
    for obj in frame:
        obj.location.y -= low + 0.35
    cushion("mattress", (1.6, 0.62, 0.13), (-0.08, -0.18, 0.33), linen(), square=9, cells=(12, 8),
            dent=lambda x, y: 0.05 * math.sin(x * 4 + y * 2.5) + 0.03 * math.cos(x * 2.2), rotation=(1.2, 0.03, 0.02))
