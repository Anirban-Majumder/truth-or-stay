"""Shared shapes for the model scripts. Units are metres, z is up, and -y faces the viewer.

build.py smooths edges flatter than 50 degrees, weights the normals and bakes ambient occlusion, so a box with its
one-segment bevel already looks rounded. Leave `sides` out and round shapes get as many as their size deserves.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector


def material(name, color, roughness=0.8, metallic=0.0, glow=0.0):
    """The name matters: src/world/materials.ts gives some names a texture or a light."""
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    if glow:
        shader.inputs["Emission Color"].default_value = (*color, 1)
        shader.inputs["Emission Strength"].default_value = glow
    return mat


def _sides(radius):
    return 6 if radius < 0.013 else 8 if radius < 0.03 else 12 if radius < 0.08 else 16 if radius < 0.16 else 24


def _finish(obj, name, mat, bevel):
    obj.name = name
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2 if bevel >= 0.03 else 1
    return obj


def mesh(name, vertices, faces, mat, location=(0, 0, 0), rotation=(0, 0, 0), bevel=0):
    """A mesh from raw points and faces. An open sheet needs its faces counter-clockwise from the side that shows."""
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    solid = bmesh.new()
    solid.from_mesh(data)
    if all(edge.is_manifold for edge in solid.edges):
        bmesh.ops.recalc_face_normals(solid, faces=solid.faces)
        solid.to_mesh(data)
    solid.free()
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    return _finish(obj, name, mat, bevel)


def box(name, size, location, mat, bevel=0.004, rotation=(0, 0, 0)):
    """A box given by its full size and its centre."""
    return taper(name, size[:2], size[:2], size[2], location, mat, bevel, rotation)


def taper(name, bottom, top, height, location, mat, bevel=0.004, rotation=(0, 0, 0), shift=(0, 0)):
    """A box whose top (w, d) differs from its bottom, moved sideways by `shift`. Location is the centre."""
    h = height / 2
    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    points = [(x * bottom[0] / 2, y * bottom[1] / 2, -h) for x, y in corners]
    points += [(x * top[0] / 2 + shift[0], y * top[1] / 2 + shift[1], h) for x, y in corners]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return mesh(name, points, faces, mat, location, rotation, bevel)


def cylinder(name, radius, depth, location, mat, rotation=(0, 0, 0), bevel=0.002, sides=None):
    bpy.ops.mesh.primitive_cylinder_add(
        radius=radius, depth=depth, location=location, rotation=rotation, vertices=sides or _sides(radius)
    )
    return _finish(bpy.context.object, name, mat, bevel)


def sphere(name, radius, location, mat, sides=None, scale=(1, 1, 1)):
    sides = sides or _sides(radius * 1.2)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=location, segments=sides, ring_count=max(4, sides // 2))
    bpy.ops.object.shade_smooth()
    bpy.context.object.scale = scale
    return _finish(bpy.context.object, name, mat, 0)


def cone(name, radius, top, depth, location, mat, rotation=(0, 0, 0), sides=None):
    bpy.ops.mesh.primitive_cone_add(
        radius1=radius, radius2=top, depth=depth, location=location, rotation=rotation,
        vertices=sides or _sides(max(radius, top)),
    )
    return _finish(bpy.context.object, name, mat, 0)


def torus(name, radius, thickness, location, mat, rotation=(0, 0, 0), sides=None, around=None):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=radius, minor_radius=thickness, location=location, rotation=rotation,
        major_segments=around or (12 if radius < 0.06 else 20 if radius < 0.2 else 28),
        minor_segments=sides or (5 if thickness < 0.012 else 6 if thickness < 0.03 else 8),
    )
    bpy.ops.object.shade_smooth()
    return _finish(bpy.context.object, name, mat, 0)


def rod(name, start, end, radius, mat, sides=None):
    """A cylinder from one point to another."""
    a, b = Vector(start), Vector(end)
    turn = Vector((0, 0, 1)).rotation_difference(b - a).to_euler()
    return cylinder(name, radius, (b - a).length, (a + b) / 2, mat, rotation=turn, bevel=0, sides=sides)


def lathe(name, profile, location, mat, sides=None, rotation=(0, 0, 0)):
    """Turned shapes: legs, vases, lamps. `profile` is [(radius, height), ...] from bottom to top; ends close themselves."""
    sides = sides or _sides(max(r for r, _ in profile))
    points, rings = [], []
    for r, z in profile:
        if r < 1e-5:
            rings.append([len(points)] * sides)
            points.append((0, 0, z))
        else:
            rings.append(list(range(len(points), len(points) + sides)))
            points += [(r * math.cos(i * math.tau / sides), r * math.sin(i * math.tau / sides), z) for i in range(sides)]
    faces = []
    for low, high in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            face = list(dict.fromkeys((low[i], low[j], high[j], high[i])))
            if len(face) > 2:
                faces.append(face)
    if profile[0][0] > 1e-5:
        faces.append(rings[0][::-1])
    if profile[-1][0] > 1e-5:
        faces.append(rings[-1])
    return mesh(name, points, faces, mat, location, rotation)


def curve_tube(name, points, radius, mat, sides=6, steps=4, closed=False):
    """A smooth tube through the points: handles, scrolls, ropes, pipes. `radius` may be a list, one per point."""
    points = [Vector(p) for p in points]
    radii = list(radius) if isinstance(radius, (list, tuple)) else [radius] * len(points)
    n = len(points)
    path, sizes = [], []
    for i in range(n if closed else n - 1):
        pick = (lambda k: k % n) if closed else (lambda k: min(max(k, 0), n - 1))
        p0, p1, p2, p3 = (points[pick(i + k)] for k in (-1, 0, 1, 2))
        for s in range(steps):
            t = s / steps
            path.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
            sizes.append(radii[pick(i)] * (1 - t) + radii[pick(i + 1)] * t)
    if not closed:
        path.append(points[-1])
        sizes.append(radii[-1])
    count = len(path)
    vertices, side = [], None
    for i, at in enumerate(path):
        ahead = path[(i + 1) % count] if closed or i < count - 1 else at
        behind = path[i - 1] if closed or i else at
        along = (ahead - behind).normalized()
        if side is None:
            side = along.orthogonal()
        side = (side - along * side.dot(along)).normalized()
        up = along.cross(side)
        vertices += [at + (side * math.cos(a) + up * math.sin(a)) * sizes[i] for a in (k * math.tau / sides for k in range(sides))]
    faces = []
    for i in range(count if closed else count - 1):
        a, b = i * sides, ((i + 1) % count) * sides
        faces += [(a + k, a + (k + 1) % sides, b + (k + 1) % sides, b + k) for k in range(sides)]
    if not closed:
        faces += [tuple(range(sides))[::-1], tuple(range((count - 1) * sides, count * sides))]
    return mesh(name, vertices, faces, mat)


def prism(name, outline, depth, location, mat, bevel=0.0, rotation=(0, 0, 0)):
    """A flat shape cut from a board: `outline` is [(x, z), ...], seen from the front (-y)."""
    n = len(outline)
    if sum(outline[i - 1][0] * outline[i][1] - outline[i][0] * outline[i - 1][1] for i in range(n)) < 0:
        outline = outline[::-1]
    points = [(x, -depth / 2, z) for x, z in outline] + [(x, depth / 2, z) for x, z in outline]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    return mesh(name, points, faces, mat, location, rotation, bevel)


def disc_outline(radius, sides=16, centre=(0, 0), start=0.0, end=math.tau):
    """Points round a circle or an arc, for `prism`."""
    full = abs(end - start - math.tau) < 1e-6
    steps = sides if full else sides - 1
    return [(centre[0] + radius * math.cos(start + (end - start) * i / steps), centre[1] + radius * math.sin(start + (end - start) * i / steps)) for i in range(sides)]


def star_outline(radius, inner=0.42, points=5, centre=(0, 0)):
    return [
        (centre[0] + math.sin(-i * math.pi / points) * (radius if i % 2 == 0 else radius * inner),
         centre[1] + math.cos(i * math.pi / points) * (radius if i % 2 == 0 else radius * inner))
        for i in range(points * 2)
    ]


def crescent_outline(radius, sides=12, centre=(0, 0), tilt=0.5):
    outer = [(math.cos(a) * radius, math.sin(a) * radius) for a in (0.7 + (math.tau - 1.4) * i / sides for i in range(sides + 1))]
    ex, ez = outer[0]
    reach = math.hypot(ez, ex - radius * 0.42)
    span = math.atan2(ez, ex - radius * 0.42)
    inner = [(radius * 0.42 + math.cos(a) * reach, math.sin(a) * reach) for a in (math.tau - span - (math.tau - 2 * span) * i / sides for i in range(1, sides))]
    c, s = math.cos(tilt), math.sin(tilt)
    return [(centre[0] + x * c - z * s, centre[1] + x * s + z * c) for x, z in outer + inner]


def zigzag(name, bottom, top, low, high, count, mat, location=(0, 0, 0)):
    """Painted triangles running round a drum. `bottom` and `top` are the radii at heights `low` and `high`."""
    vertices, faces = [], []
    for i in range(count):
        a = [(i + k) * math.tau / count for k in (0, 0.5, 1)]
        n = len(vertices)
        vertices += [(math.cos(a[0]) * bottom, math.sin(a[0]) * bottom, low), (math.cos(a[1]) * bottom, math.sin(a[1]) * bottom, low),
                     (math.cos(a[2]) * bottom, math.sin(a[2]) * bottom, low), (math.cos(a[1]) * top, math.sin(a[1]) * top, high)]
        faces += [(n, n + 1, n + 3), (n + 1, n + 2, n + 3)]
    return mesh(name, vertices, faces, mat, location)


def drape(name, width, height, location, mat, folds=6, depth=0.03, flare=1.0, scallops=0, drop=0.0, rows=3, rotation=(0, 0, 0)):
    """Hanging cloth facing -y, `location` at the middle of its top edge. The folds deepen towards the hem.

    `flare` widens the hem; `scallops` cut a wavy hem `drop` deep.
    """
    columns = max(folds * 4, scallops * 4, 2)
    vertices, faces = [], []
    for r in range(rows + 1):
        v = r / rows
        for c in range(columns + 1):
            u = c / columns
            wave = math.sin(u * folds * math.tau) + 0.35 * math.sin(u * folds * 0.5 * math.tau + 1.3)
            hem = -abs(math.sin(u * scallops * math.pi)) * drop if scallops else 0
            vertices.append(((u - 0.5) * width * (1 + (flare - 1) * v), wave * depth * (0.35 + 0.65 * v), v * (hem - height)))
    for r in range(rows):
        for c in range(columns):
            a, b = r * (columns + 1) + c, (r + 1) * (columns + 1) + c
            faces.append((a, b, b + 1, a + 1))
    obj = mesh(name, vertices, faces, mat, location, rotation)
    solid = obj.modifiers.new("thickness", "SOLIDIFY")
    solid.thickness = 0.006
    solid.use_rim = True
    return obj


def garment(name, waist, hem, height, location, mat, folds=8, ripple=0.15, squash=0.6, sides=None):
    """A cloth cone that folds round a body or a hanger: coats, dresses, table skirts. `location` is the middle of the top."""
    sides = sides or folds * 4
    vertices, faces = [], []
    rows = 3
    for r in range(rows + 1):
        v = r / rows
        radius = waist + (hem - waist) * v**0.8
        for i in range(sides):
            a = i * math.tau / sides
            reach = radius * (1 + ripple * v * math.sin(a * folds))
            vertices.append((math.cos(a) * reach, math.sin(a) * reach * squash, -height * v))
    for r in range(rows):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((r * sides + i, (r + 1) * sides + i, (r + 1) * sides + j, r * sides + j))
    faces += [tuple(range(sides)), tuple(range(rows * sides, (rows + 1) * sides))[::-1]]
    return mesh(name, vertices, faces, mat, location)


def wheel(name, centre, radius, width, spokes, rim, spoke, hub, axis="y", thick=0.055, sides=24):
    """A wooden cart wheel with an iron-shod rim. The axle runs along `axis`. Returns its pieces."""
    turn = (math.pi / 2, 0, 0) if axis == "y" else (0, math.pi / 2, 0)
    inner, w = radius - thick, width / 2
    band = []
    ring = [(inner, -w), (radius, -w), (radius, w), (inner, w)]
    points = [(r * math.cos(i * math.tau / sides), r * math.sin(i * math.tau / sides), z) for i in range(sides) for r, z in ring]
    for i in range(sides):
        a, b = i * 4, (i + 1) % sides * 4
        band += [(a + k, b + k, b + (k + 1) % 4, a + (k + 1) % 4) for k in range(4)]
    pieces = [mesh(name + "-rim", points, band, rim, centre, turn)]
    swell = radius * 0.2
    pieces.append(lathe(name + "-hub", [(swell * 0.5, -w * 2), (swell, -w * 1.4), (swell, w * 1.4), (swell * 0.5, w * 2)], centre, hub, 12, turn))
    for i in range(spokes):
        a = (i + 0.5) * math.tau / spokes
        length = inner - swell * 0.7
        mid = swell * 0.7 + length / 2
        flat = Vector((math.cos(a) * mid, math.sin(a) * mid))
        obj = taper(name + "-spoke", (width * 0.72, radius * 0.11), (width * 0.55, radius * 0.07), length, (0, 0, 0), spoke, bevel=0)
        if axis == "y":
            obj.matrix_world = Matrix.Translation(Vector(centre) + Vector((flat.x, 0, flat.y))) @ Matrix.Rotation(math.pi / 2 - a, 4, "Y") @ Matrix.Rotation(math.pi / 2, 4, "Z")
        else:
            obj.matrix_world = Matrix.Translation(Vector(centre) + Vector((0, flat.x, flat.y))) @ Matrix.Rotation(a - math.pi / 2, 4, "X")
        pieces.append(obj)
    return pieces


def turned(objects, pivot, angle, axis="Z"):
    """Turns finished objects together about a point, in radians."""
    bpy.context.view_layer.update()
    move = Matrix.Translation(pivot) @ Matrix.Rotation(angle, 4, axis) @ Matrix.Translation(-Vector(pivot))
    for obj in objects:
        obj.matrix_world = move @ obj.matrix_world
    return objects


def part(name, pivot, *objects):
    """Keeps these objects apart from the rest of the model so the game can move them around `pivot`."""
    for obj in objects:
        obj["part"] = name
        obj["pivot"] = pivot


def grid(name, at, columns, rows, mat, thickness=0.0):
    """A bent sheet: `at(u, v)` gives the point for u and v from 0 to 1. Faces front where u runs right and v runs up."""
    points = [at(c / columns, r / rows) for r in range(rows + 1) for c in range(columns + 1)]
    faces = []
    for r in range(rows):
        for c in range(columns):
            a = r * (columns + 1) + c
            faces.append((a, a + 1, a + columns + 2, a + columns + 1))
    obj = mesh(name, points, faces, mat)
    if thickness:
        solid = obj.modifiers.new("thickness", "SOLIDIFY")
        solid.thickness = thickness
        solid.offset = -1
    return obj


def cushion(name, size, location, mat, square=4.0, cells=(8, 8), dent=None, rotation=(0, 0, 0)):
    """Pillows and mattresses. A higher `square` is boxier; `dent(x, y)` in -1..1 is taken off the top, in metres."""
    nx, ny = cells
    ease = lambda t: math.copysign(1 - (1 - abs(t)) ** 1.9, t)
    points, faces = [], []
    for side in (1, -1):
        for j in range(ny + 1):
            for i in range(nx + 1):
                x, y = ease(i / nx * 2 - 1), ease(j / ny * 2 - 1)
                puff = (max(0.0, 1 - abs(x) ** square) * max(0.0, 1 - abs(y) ** square)) ** (1 / max(2.0, square / 2))
                z = side * size[2] / 2 * puff
                if dent and side > 0:
                    z -= dent(x, y) * puff
                points.append((x * size[0] / 2, y * size[1] / 2, z))
    skip = (nx + 1) * (ny + 1)
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            top, under = (a, a + 1, a + nx + 2, a + nx + 1), (a + skip, a + skip + nx + 1, a + skip + nx + 2, a + skip + 1)
            if i in (0, nx - 1) and j in (0, ny - 1):
                # Split a corner from its tip inwards. Split the other way, both sides would lie flat on each other.
                for quad in (top, under):
                    k = quad.index({(0, 0): a, (1, 0): a + 1, (1, 1): a + nx + 2, (0, 1): a + nx + 1}[(i > 0, j > 0)] + (skip if quad is under else 0))
                    q = quad[k:] + quad[:k]
                    faces += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
            else:
                faces += [top, under]
    obj = mesh(name, points, faces, mat, location, rotation)
    weld = obj.modifiers.new("weld", "WELD")
    weld.merge_threshold = 0.0004
    return obj


def strap(name, points, width, across, mat, thick=0.005):
    """A flat belt through the points. `across` is the direction of its width."""
    points = [Vector(p) for p in points]
    across = Vector(across).normalized()
    vertices, faces = [], []
    for i, p in enumerate(points):
        along = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        up = across.cross(along) * thick / 2
        side = across * width / 2
        vertices += [p - side - up, p + side - up, p + side + up, p - side + up]
    for i in range(len(points) - 1):
        a = i * 4
        faces += [(a + k, a + 4 + k, a + 4 + (k + 1) % 4, a + (k + 1) % 4) for k in range(4)]
    faces += [(0, 1, 2, 3), tuple(len(vertices) - 1 - k for k in range(4))]
    return mesh(name, vertices, faces, mat)


def bottle(name, radius, height, location, glass, cap, label=None, sides=10):
    """A chemist's bottle with a stopper, and a paper label on its front."""
    x, y, z = location
    r, h = radius, height
    pieces = [
        lathe(name, [(r * 0.94, 0), (r, h * 0.05), (r, h * 0.62), (r * 0.42, h * 0.77), (r * 0.4, h * 0.87)], location, glass, sides),
        cylinder(name + "-cap", r * 0.5, h * 0.13, (x, y, z + h * 0.935), cap, bevel=0, sides=8),
    ]
    if label:
        # Three flat strips just off the glass.
        a = [-math.pi / 2 + k * math.tau / sides for k in (-1.0, 0.0, 1.0)]
        out = r * 1.025
        at = lambda u, v: (x + math.cos(a[round(u * 2)]) * out, y + math.sin(a[round(u * 2)]) * out, z + h * (0.16 + 0.32 * v))
        pieces.append(grid(name + "-label", at, 2, 1, label))
    return pieces
