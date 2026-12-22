"""Merges what never moves in a room and renders its light into a texture. Run it with `bun run bake` (scripts/bake.ts).

Writes <id>.glbz (gzipped glTF: merged geometry by material, with a second UV set for the light) and <id>-light.webp. The texture holds
irradiance / pi divided by `strength`, sRGB encoded, without the colour of the surface: texel * strength * albedo is the
light that reaches the eye. Positions here are in three.js axes (y up) until they are handed to Blender.

The light is the sum of three renders:
  lamps    direct and bounced light of the lamps that are always on, plus what the room's own function adds
  bounce   only the bounced light of the lamps that flicker; the game lights them live, without bounces
  fill     a little sky from above and ground from below, dark in corners
"""

import gzip
import json
import math
import pathlib
import random
import struct
import sys
import time

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

WORK, OUT = (pathlib.Path(p) for p in sys.argv[sys.argv.index("--") + 1 :][:2])
ROOM = json.loads((WORK / "room.json").read_text())
MODELS = OUT.parent
QUICK = ROOM["quick"]
SIZE = 1536 if QUICK else 2048
ANGLE = 80
SAMPLES = {"lamps": 12, "bounce": 6, "fill": 3} if QUICK else {"lamps": 160, "bounce": 64, "fill": 24}
CELL = 16  # the same squares as src/world/merge.ts
START = time.time()


def say(text):
    print(f"BAKE {ROOM['id']} {time.time() - START:5.0f}s  {text}", flush=True)


# How much of each textured material's light comes back, roughly, for the bounces. Others use the model's own colour.
ALBEDO = {
    "planks": (0.24, 0.15, 0.085), "sawdust": (0.42, 0.3, 0.18), "night-ground": (0.04, 0.045, 0.045),
    "straw": (0.5, 0.34, 0.12), "checker": (0.13, 0.12, 0.1), "tiles": (0.2, 0.27, 0.25),
    "treatment-tile": (0.42, 0.43, 0.38), "canvas": (0.4, 0.2, 0.14), "flap": (0.35, 0.18, 0.12),
    "tent-dark": (0.12, 0.05, 0.1), "velvet": (0.11, 0.015, 0.12), "curtain": (0.2, 0.012, 0.016),
    "caravan-wall": (0.38, 0.33, 0.2), "caravan-floor": (0.18, 0.11, 0.06), "hatch": (0.02, 0.07, 0.04),
    "ward-wall": (0.2, 0.27, 0.22), "office-wall": (0.08, 0.075, 0.045), "door": (0.14, 0.075, 0.035),
    "duct": (0.12, 0.14, 0.15), "steel-door": (0.09, 0.12, 0.1), "burnt": (0.03, 0.028, 0.026),
    "enamel": (0.4, 0.39, 0.3), "enamel-green": (0.06, 0.12, 0.09), "paint-grey": (0.08, 0.1, 0.1),
    "steel": (0.2, 0.23, 0.23), "leather": (0.09, 0.045, 0.03), "red": (0.34, 0.02, 0.015),
    "wood": (0.2, 0.11, 0.055), "wood-dark": (0.09, 0.05, 0.028), "pole": (0.16, 0.09, 0.045),
    "linen": (0.5, 0.5, 0.42),
}
# Lamps sit inside these.
CLEAR = {"bulb", "glass", "lantern-glass", "crystal", "ember", "lamp-green", "shade-inside"}

# Per room: light from above and below in corners and all (three.js colours would be divided by pi), how far away
# something still darkens a corner, and the sky seen where there is no roof.
MOOD = {
    "circus": {"sky": (0.05, 0.034, 0.05), "ground": (0.02, 0.01, 0.006), "reach": 1.1, "world": (0.022, 0.024, 0.05)},
    "ward": {"sky": (0.011, 0.021, 0.029), "ground": (0.003, 0.0045, 0.0045), "reach": 1.2, "world": (0.012, 0.02, 0.032)},
}[ROOM["id"]]


def linear(colour):
    c = np.array([(colour >> 16) & 255, (colour >> 8) & 255, colour & 255]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_blender(points):
    points = np.asarray(points, dtype=float)
    return np.stack([points[..., 0], -points[..., 2], points[..., 1]], axis=-1)


# --- Geometry. A piece is a set of triangles: pos, normal and uv per corner (n, 3, k), a material per triangle, and
# light: per corner UVs of the second set in metres, with the number of the island each triangle is in.

MATERIALS = []


def material(described):
    if described not in MATERIALS:
        MATERIALS.append(described)
    return MATERIALS.index(described)


NAMED = lambda name: material({"name": name, "pbrMetallicRoughness": {"baseColorFactor": [*ALBEDO.get(name, (0.3, 0.3, 0.3)), 1]}})


def read_glb(name):
    data = (MODELS / f"{name}.glb").read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc, blob = json.loads(data[20 : 20 + size]), data[28 + size :]
    kinds = {5120: "<i1", 5121: "<u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
    widths = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

    def values(index):
        accessor = doc["accessors"][index]
        view = doc["bufferViews"][accessor["bufferView"]]
        kind, width = np.dtype(kinds[accessor["componentType"]]), widths[accessor["type"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride", kind.itemsize * width)
        out = np.ndarray((accessor["count"], width), kind, blob, start, (stride, kind.itemsize))
        return out.astype(float) / np.iinfo(kind).max if accessor.get("normalized") else np.array(out)

    parts = []

    def visit(index, above):
        node = doc["nodes"][index]
        here = np.eye(4)
        if "matrix" in node:
            here = np.array(node["matrix"], float).reshape(4, 4).T
        else:
            x, y, z, w = node.get("rotation", (0, 0, 0, 1))
            here[:3, :3] = np.array([
                [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
            ]) * np.array(node.get("scale", (1, 1, 1)), float)
            here[:3, 3] = node.get("translation", (0, 0, 0))
        world = above @ here
        if "mesh" in node:
            for primitive in doc["meshes"][node["mesh"]]["primitives"]:
                corners = values(primitive["indices"]).reshape(-1, 3).astype(int)
                shape = primitive["attributes"]
                pos = values(shape["POSITION"]) @ world[:3, :3].T + world[:3, 3]
                normal = values(shape["NORMAL"]) @ np.linalg.inv(world[:3, :3])
                normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
                uv = values(shape["TEXCOORD_0"]) if "TEXCOORD_0" in shape else np.zeros((len(pos), 2))
                look = dict(doc["materials"][primitive["material"]])
                if look["name"] in ALBEDO:
                    number = NAMED(look["name"])
                else:
                    number = material(look)
                parts.append({
                    "pos": pos[corners], "normal": normal[corners], "uv": uv[corners],
                    "mat": np.full(len(corners), number), "has_uv": np.full(len(corners), "TEXCOORD_0" in shape and look["name"] in ALBEDO),
                })
        for child in node.get("children", []):
            visit(child, world)

    for root in doc["scenes"][doc.get("scene", 0)]["nodes"]:
        visit(root, np.eye(4))
    return join(parts)


def join(parts):
    return {key: np.concatenate([p[key] for p in parts]) for key in parts[0]}


def unwrap(piece):
    """Cuts a model into flat islands, in metres."""
    corners = piece["pos"].reshape(-1, 3)
    _, first, welded = np.unique(np.round(corners, 4), axis=0, return_index=True, return_inverse=True)
    welded = welded.reshape(-1, 3)
    whole = (welded[:, 0] != welded[:, 1]) & (welded[:, 1] != welded[:, 2]) & (welded[:, 0] != welded[:, 2])
    piece = {k: v[whole] for k, v in piece.items()}
    welded = welded[whole]
    mesh = bpy.data.meshes.new("unwrap")
    mesh.from_pydata(corners[first].tolist(), [], welded.tolist())
    obj = bpy.data.objects.new("unwrap", mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mesh.uv_layers.new(name="light")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(ANGLE), island_margin=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    if len(mesh.polygons) != len(welded):
        raise RuntimeError("Blender dropped triangles")
    flat = np.empty(len(mesh.loops) * 2, np.float32)
    mesh.uv_layers["light"].uv.foreach_get("vector", flat)
    order = np.empty(len(mesh.loops), np.int32)
    mesh.loops.foreach_get("vertex_index", order)
    flat, order = flat.reshape(-1, 3, 2).astype(float), order.reshape(-1, 3)
    if not (order == welded).all():
        raise RuntimeError("Blender turned triangles round")
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)

    # Triangles that share an edge in the UVs as well are one island.
    above = list(range(len(welded)))

    def root(i):
        while above[i] != i:
            above[i] = above[above[i]]
            i = above[i]
        return i

    edges = {}
    keys = np.round(flat, 5)
    for t in range(len(welded)):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            ends = sorted(((int(welded[t, a]), *keys[t, a]), (int(welded[t, b]), *keys[t, b])))
            other = edges.setdefault((*ends[0], *ends[1]), t)
            if other != t:
                above[root(other)] = root(t)
    _, island = np.unique([root(i) for i in range(len(welded))], return_inverse=True)

    # Each island gets its true size, and the turn that makes its rectangle smallest.
    real = np.linalg.norm(np.cross(piece["pos"][:, 1] - piece["pos"][:, 0], piece["pos"][:, 2] - piece["pos"][:, 0]), axis=1)
    a, b = flat[:, 1] - flat[:, 0], flat[:, 2] - flat[:, 0]
    drawn = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0])
    light = np.zeros_like(flat)
    for number in range(island.max() + 1):
        mine = np.flatnonzero(island == number)
        points = flat[mine].reshape(-1, 2)
        points = points * math.sqrt(real[mine].sum() / max(drawn[mine].sum(), 1e-12))
        best = None
        for angle in np.radians(np.arange(0, 90, 15)):
            c, s = math.cos(angle), math.sin(angle)
            turned = points @ np.array([[c, -s], [s, c]])
            span = np.ptp(turned, axis=0)
            if best is None or span[0] * span[1] < best[0] - 1e-9:
                best = (span[0] * span[1], turned - turned.min(axis=0))
        light[mine] = best[1].reshape(-1, 3, 2)
    return {**piece, "light": light, "island": island}


def placed(piece, at, rot):
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    turn = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    return {**piece, "pos": piece["pos"] @ turn.T + np.array(at, float), "normal": piece["normal"] @ turn.T}


# --- What can be seen.


def against_box(piece):
    """Triangles that lie flat on a floor or a wall."""
    pos = piece["pos"]
    normals = np.cross(pos[:, 1] - pos[:, 0], pos[:, 2] - pos[:, 0])
    normals /= np.maximum(np.linalg.norm(normals, axis=1), 1e-12)[:, None]
    ahead = pos + normals[:, None] * 0.015
    out = np.zeros(len(pos), bool)
    for box in ROOM["boxes"]:
        at, half = np.array(box["at"]), np.array(box["size"]) / 2 + 0.001
        out |= (np.abs(ahead - at) < half).all(axis=(1, 2))
    return out


def tree_of(pieces):
    corners = np.concatenate([p["pos"] for p in pieces]).reshape(-1, 3)
    return BVHTree.FromPolygons(corners.tolist(), np.arange(len(corners)).reshape(-1, 3).tolist())


STEP = 0.5


def viewpoints():
    """Everywhere an eye can be: the air connected to the spawn, above floors, with every door open."""
    low = np.array([(np.array(b["at"]) - np.array(b["size"]) / 2) for b in ROOM["solids"]])
    high = np.array([(np.array(b["at"]) + np.array(b["size"]) / 2) for b in ROOM["solids"]])
    ground = [(b, t) for b, t in zip(low, high) if abs(t[1]) < 0.01 and min(t[0] - b[0], t[2] - b[2]) > 1.5]
    start = tuple(int(math.floor(v / STEP)) for v in (ROOM["spawn"][0], 1.0, ROOM["spawn"][2]))
    seen, todo = {start}, [start]
    while todo:
        cell = todo.pop()
        for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            near = (cell[0] + d[0], cell[1] + d[1], cell[2] + d[2])
            at = (np.array(near) + 0.5) * STEP
            if near in seen or not 0 < at[1] < 5:
                continue
            if not any(b[0] < at[0] < t[0] and b[2] < at[2] < t[2] for b, t in ground):
                continue
            # The whole step has to be free: walls are thinner than it is long.
            here = (np.array(cell) + 0.5) * STEP
            if ((low < np.maximum(at, here)) & (np.minimum(at, here) < high)).all(axis=1).any():
                continue
            seen.add(near)
            todo.append(near)
    return (np.array(sorted(seen)) + 0.5) * STEP


FACES = [  # normal axis, sign, and the two axes along the face; the UVs follow boxUV in src/world/materials.ts
    (0, 1, 2, 1), (0, -1, 2, 1), (1, 1, 0, 2), (1, -1, 0, 2), (2, 1, 0, 1), (2, -1, 0, 1),
]


def box_piece(box, visible=None, rejected=None):
    """The faces of a box in squares of about a metre, without those `visible` rejects. Those are added to `rejected`."""
    at, size = np.array(box["at"], float), np.array(box["size"], float)
    parts, islands = [], 0
    for axis, sign, u, v in FACES:
        normal = np.zeros(3)
        normal[axis] = sign
        nu, nv = (max(1, round(size[u])), max(1, round(size[v]))) if visible else (1, 1)
        us, vs = np.linspace(-0.5, 0.5, nu + 1), np.linspace(-0.5, 0.5, nv + 1)
        keep = np.ones((nu, nv), bool)

        def point(a, b):
            p = at.copy()
            p[axis] += sign * size[axis] / 2
            p[u] += a * size[u]
            p[v] += b * size[v]
            return p

        if visible:
            for i in range(nu):
                for j in range(nv):
                    spots = [point(us[i] + (us[i + 1] - us[i]) * a, vs[j] + (vs[j + 1] - vs[j]) * b) for a, b in ((0.5, 0.5), (0.03, 0.03), (0.97, 0.97), (0.03, 0.97), (0.97, 0.03))]
                    keep[i, j] = visible(spots, normal)
        # Rows of squares that are all alike become one, so a plain wall stays two triangles.
        for i0, i1, j0, j1, wanted in [(*q, True) for q in rectangles(keep)] + [(*q, False) for q in rectangles(~keep)]:
            quad = [point(us[i0], vs[j0]), point(us[i1], vs[j0]), point(us[i1], vs[j1]), point(us[i0], vs[j1])]
            if np.dot(np.cross(quad[1] - quad[0], quad[2] - quad[0]), normal) < 0:
                quad = [quad[0], quad[3], quad[2], quad[1]]
            quad = np.array(quad)
            tris = quad[[0, 1, 2, 0, 2, 3]].reshape(2, 3, 3)
            flat = tris[..., [u, v]]
            uv = tris[..., [0, 2]] if axis == 1 else tris[..., [2, 1]] if axis == 0 else tris[..., [0, 1]]
            (parts if wanted else rejected).append({
                "pos": tris, "normal": np.broadcast_to(normal, (2, 3, 3)), "uv": uv, "mat": np.full(2, NAMED(box["mat"])),
                "has_uv": np.ones(2, bool), "light": flat - flat.reshape(-1, 2).min(axis=0), "island": np.full(2, islands),
            })
            islands += 1
    return join(parts) if parts else None


def rectangles(keep):
    """Covers the squares that stay with as few rectangles as a greedy search finds."""
    left = keep.copy()
    out = []
    while left.any():
        i0, j0 = np.argwhere(left)[0]
        j1 = j0
        while j1 < left.shape[1] and left[i0, j1]:
            j1 += 1
        i1 = i0
        while i1 < left.shape[0] and left[i1, j0:j1].all():
            i1 += 1
        left[i0:i1, j0:j1] = False
        out.append((i0, i1, j0, j1))
    return out


def seen_from(tree, eyes):
    pick = np.random.default_rng(4)

    def visible(spots, normal):
        way = eyes - spots[0]
        far = np.linalg.norm(way, axis=1)
        facing = np.flatnonzero((way @ normal > 0.05 * far) & (far < 24))
        near = facing[np.argsort(far[facing])[:12]]
        tries = eyes[np.concatenate([near, pick.permutation(facing)[:30]])]
        ways = [(spot + normal * 0.004, tries - spot) for spot in spots]
        for i in range(len(tries)):
            for spot, way in ways:
                length = math.sqrt(way[i] @ way[i])
                if tree.ray_cast(spot, way[i] / length, length)[0] is None:
                    return True
        return False

    return visible


def buried(piece, tree):
    """Triangles of a model that are pressed against, or inside, another part of it."""
    rays = []
    for i in range(12):
        r, a = math.sqrt((i + 0.5) / 12), i * 2.39996
        rays.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r))))
    pos = piece["pos"]
    normals = np.cross(pos[:, 1] - pos[:, 0], pos[:, 2] - pos[:, 0])
    length = np.linalg.norm(normals, axis=1)
    out = length < 1e-12
    normals /= np.maximum(length, 1e-12)[:, None]
    centre = pos.mean(axis=1)[:, None]
    spots = np.concatenate([centre, pos + (centre - pos) * 0.08], axis=1) + normals[:, None] * 0.0015

    def shut(spot, ray):
        hit, facing, _, distance = tree.ray_cast(spot, ray, 0.4)
        return hit is not None and (distance < 0.02 or facing.dot(ray) > 0)

    for t, (four, normal) in enumerate(zip(spots.tolist(), normals.tolist())):
        normal = Vector(normal)
        if out[t] or not all(shut(s, normal) for s in four):
            continue
        frame = Vector((0, 0, 1)).rotation_difference(normal).to_matrix()
        turned = [frame @ ray for ray in rays]
        out[t] = all(shut(s, ray) for ray in turned for s in four)
    return out


# --- Packing.


def pack(sizes):
    """Places rectangles (in metres, already weighted) in the texture as large as fits. Returns scale, corners, turned."""
    area = sizes.prod(axis=1).sum()
    low, high = 1.0, SIZE / math.sqrt(area)
    best = None
    for _ in range(9):
        scale = (low + high) / 2
        result = arrange(np.ceil(sizes * scale).astype(int) + 1 + 2 * margins(sizes, scale)[:, None])
        if result is None:
            high = scale
        else:
            best, low = (scale, *result), scale
    if best is None:
        raise RuntimeError("The room does not fit in the light texture")
    return best


def margins(sizes, scale):
    """Texels round each island. Strips and crumbs do with one: there are thousands."""
    return np.where((sizes * scale).min(axis=1) < 3, 1, 2)


def arrange(sizes):
    turned = sizes[:, 1] > sizes[:, 0]
    wide = np.where(turned[:, None], sizes[:, ::-1], sizes)
    spots = np.zeros_like(wide)
    blocks = []  # width, height, [(index, x, y)]
    small = wide.max(axis=1) <= 32
    for i in np.flatnonzero(~small):
        blocks.append((wide[i, 0], wide[i, 1], [(i, 0, 0)]))
    # Crumbs are laid out in rows first, which is quicker than fitting each.
    order = np.flatnonzero(small)
    order = order[np.lexsort((-wide[order, 0], -wide[order, 1]))]
    row, x = [], 0
    for i in order:
        if x + wide[i, 0] > 256:
            blocks.append((256, wide[row[0][0], 1], row))
            row, x = [], 0
        row.append((i, x, 0))
        x += wide[i, 0]
    if row:
        blocks.append((x, wide[row[0][0], 1], row))
    blocks.sort(key=lambda b: (-b[1], -b[0]))
    skyline = np.zeros(SIZE, int)
    for w, h, items in blocks:
        if w > SIZE:
            return None
        tops = np.lib.stride_tricks.sliding_window_view(skyline, w)[::4].max(axis=1)
        x = int(np.argmin(tops))
        y = int(tops[x])
        x *= 4
        if y + h > SIZE:
            return None
        skyline[x : x + w] = y + h
        for i, dx, dy in items:
            spots[i] = (x + dx, y + dy)
    return spots, turned


# --- Blender.


def shader(name, albedo, clear=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    diffuse = tree.nodes.new("ShaderNodeBsdfDiffuse")
    diffuse.inputs["Color"].default_value = (*(max(0.03, float(c)) for c in albedo), 1)
    result = diffuse.outputs[0]
    if clear:
        paths = tree.nodes.new("ShaderNodeLightPath")
        gone = tree.nodes.new("ShaderNodeBsdfTransparent")
        mix = tree.nodes.new("ShaderNodeMixShader")
        tree.links.new(paths.outputs["Is Camera Ray"], mix.inputs[0])
        tree.links.new(gone.outputs[0], mix.inputs[1])
        tree.links.new(result, mix.inputs[2])
        result = mix.outputs[0]
    tree.links.new(result, out.inputs["Surface"])
    return mat


def hollow(mat):
    """For things that will move away: light passes their inside, so what they stand on is not black later."""
    tree = mat.node_tree
    out = tree.nodes["Material Output"]
    result = out.inputs["Surface"].links[0].from_socket
    side = tree.nodes.new("ShaderNodeNewGeometry")
    gone = tree.nodes.new("ShaderNodeBsdfTransparent")
    mix = tree.nodes.new("ShaderNodeMixShader")
    tree.links.new(side.outputs["Backfacing"], mix.inputs[0])
    tree.links.new(result, mix.inputs[1])
    tree.links.new(gone.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], out.inputs["Surface"])
    return mat


def albedo_of(described):
    return ALBEDO.get(described["name"], described.get("pbrMetallicRoughness", {}).get("baseColorFactor", (1, 1, 1, 1))[:3])


def add_mesh(name, piece, materials):
    mesh = bpy.data.meshes.new(name)
    count = len(piece["pos"])
    corners = to_blender(piece["pos"]).reshape(-1, 3)
    mesh.vertices.add(count * 3)
    mesh.vertices.foreach_set("co", corners.astype(np.float32).ravel())
    mesh.loops.add(count * 3)
    mesh.loops.foreach_set("vertex_index", np.arange(count * 3, dtype=np.int32))
    mesh.polygons.add(count)
    mesh.polygons.foreach_set("loop_start", np.arange(0, count * 3, 3, dtype=np.int32))
    used, index = np.unique(piece["mat"], return_inverse=True)
    for number in used:
        mesh.materials.append(materials[number])
    mesh.polygons.foreach_set("material_index", index.astype(np.int32))
    mesh.polygons.foreach_set("use_smooth", np.ones(count, bool))
    mesh.update()
    mesh.normals_split_custom_set(to_blender(piece["normal"]).reshape(-1, 3).tolist())
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def lamp(at, colour, intensity, radius=0.07, name="lamp"):
    """A three.js point light. Candela to Blender's watts is a factor of 4 pi."""
    data = bpy.data.lights.new(name, "POINT")
    data.color = [float(c) for c in colour]
    data.energy = intensity * 4 * math.pi
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    obj.location = to_blender(at).tolist()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def spot(at, aim, colour, intensity, angle, blend, radius):
    data = bpy.data.lights.new("spot", "SPOT")
    data.color = [float(c) for c in colour]
    data.energy = intensity * 4 * math.pi
    data.spot_size, data.spot_blend, data.shadow_soft_size = 2 * angle, blend, radius
    obj = bpy.data.objects.new("spot", data)
    here, there = Vector(to_blender(at)), Vector(to_blender(aim))
    obj.location = here
    obj.rotation_euler = (there - here).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def blocker(name, vertices, faces, albedo):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(to_blender(vertices).tolist(), [], faces)
    mesh.materials.append(shader(name, albedo))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def circus_extras():
    """The tent roof of src/world/decor.ts, and the light from its peak (TENT in src/world/lighting.ts)."""
    rim = [(10.4 * math.cos(a), 4.15, 9.2 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
    blocker("roof", [(0, 6.75, 0), *rim], [(0, i + 1, (i + 1) % 48 + 1) for i in range(48)], (0.32, 0.17, 0.12))
    # The game's light fades with distance to the 1.4; this one with its square, so it starts out stronger.
    return [spot((0.6, 5.5, 0.4), (0, 0, 0), linear(0xFFD3A0), 150, 1.15, 0.6, 0.3)]


def ward_extras():
    """The ceiling of src/world/decor.ts, and the moon through its barred windows."""
    blocker("ceiling", [(-8.2, 3.4, -8.2), (9.2, 3.4, -8.2), (9.2, 3.4, 8.2), (-8.2, 3.4, 8.2)], [(0, 1, 2, 3)], (0.012, 0.015, 0.013))
    lights = []
    frames = bpy.data.collections.new("frames")
    bpy.context.scene.collection.children.link(frames)
    shell = {"ceiling"}
    for x, z, power in ((-5, -2.5, 1.0), (5, 0.5, 1.0), (-5, 3.5, 0.45), (5, 3.5, 0.45)):
        side = math.copysign(1, x)
        moon = (x + side * 7, 9.2, z + 2.2)
        light = spot(moon, (x, 2.45, z), (0.42, 0.68, 1.0), 210 * power, math.radians(6.5), 0.1, 0.1)
        # The walls are in the way of the moon, so only a mask with a window in it and the furniture stop its light.
        mask = window_mask(x, z)
        only = bpy.data.collections.new("moonlit")
        only.objects.link(mask)
        for obj in bpy.context.scene.objects:
            if obj.type == "MESH" and obj.name.startswith("caster") or obj.name == "furniture":
                only.objects.link(obj)
        light.light_linking.blocker_collection = only
        # The glow of the pane itself.
        glow = bpy.data.lights.new("pane", "AREA")
        glow.shape, glow.size, glow.size_y = "RECTANGLE", 1.2, 0.8
        glow.color, glow.energy = (0.3, 0.55, 0.85), 2.6 * power
        pane = bpy.data.objects.new("pane", glow)
        pane.location = to_blender((x - side * 0.08, 2.45, z)).tolist()
        pane.rotation_euler = Vector(to_blender((-side, -0.5, 0))).to_track_quat("-Z", "Y").to_euler()
        bpy.context.scene.collection.objects.link(pane)
        lights += [light, pane]
    return lights


def window_mask(x, z):
    """A wall with a hole of 1.2 by 0.8 m and five bars across it."""
    holes = [z - 0.6 + 1.2 * i / 6 for i in range(7)]
    sheets = [(z - 5, z - 0.6, 0, 6), (z + 0.6, z + 5, 0, 6), (z - 0.6, z + 0.6, 0, 2.05), (z - 0.6, z + 0.6, 2.85, 6)]
    sheets += [(h - 0.022, h + 0.022, 2.0, 2.9) for h in holes[1:-1]] + [(z - 0.6, z + 0.6, 2.435, 2.465)]
    vertices, faces = [], []
    for z0, z1, y0, y1 in sheets:
        faces.append([len(vertices) + i for i in range(4)])
        vertices += [(x, y0, z0), (x, y0, z1), (x, y1, z1), (x, y1, z0)]
    mask = blocker("mask", vertices, faces, (0, 0, 0))
    mask.visible_diffuse = mask.visible_camera = mask.visible_glossy = False
    return mask


def set_world(colour):
    scene = bpy.context.scene
    world = scene.world or bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (*colour, 1)


def fill_shader(mat, target):
    """Turns a material into its own ambient light, for the fill render."""
    tree = mat.node_tree
    shade = tree.nodes.new("ShaderNodeAmbientOcclusion")
    shade.samples = 8
    shade.inputs["Distance"].default_value = MOOD["reach"]
    normal = tree.nodes.new("ShaderNodeNewGeometry")
    split = tree.nodes.new("ShaderNodeSeparateXYZ")
    up = tree.nodes.new("ShaderNodeMapRange")
    up.inputs["From Min"].default_value = -1
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = mix.inputs[6].default_value = (*MOOD["ground"], 1)
    mix.inputs[7].default_value = (*MOOD["sky"], 1)
    emit = tree.nodes.new("ShaderNodeEmission")
    curve = tree.nodes.new("ShaderNodeMath")
    curve.operation = "POWER"
    curve.inputs[1].default_value = 1.4
    link = tree.links.new
    link(normal.outputs["Normal"], split.inputs[0])
    link(split.outputs["Z"], up.inputs[0])
    link(up.outputs[0], mix.inputs[0])
    link(mix.outputs[2], emit.inputs["Color"])
    link(shade.outputs["AO"], curve.inputs[0])
    link(curve.outputs[0], emit.inputs["Strength"])
    link(emit.outputs[0], tree.nodes["Material Output"].inputs["Surface"])


def bake(objects, kind, samples):
    image = bpy.data.images.new(kind, SIZE, SIZE, float_buffer=True, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    for obj in objects:
        for mat in obj.data.materials:
            node = mat.node_tree.nodes.get("target") or mat.node_tree.nodes.new("ShaderNodeTexImage")
            node.name = "target"
            node.image = image
            mat.node_tree.nodes.active = node
    scene = bpy.context.scene
    scene.cycles.samples = samples
    bpy.ops.object.select_all(action="DESELECT")
    options = {"lamps": ("DIFFUSE", {"DIRECT", "INDIRECT"}), "bounce": ("DIFFUSE", {"INDIRECT"}), "fill": ("EMIT", set())}
    what, passes = options[kind]
    for i, obj in enumerate(objects):
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type=what, pass_filter=passes, margin=12, margin_type="EXTEND", use_clear=True, target="IMAGE_TEXTURES")
    pixels = np.empty(SIZE * SIZE * 4, np.float32)
    image.pixels.foreach_get(pixels)
    say(f"rendered {kind}")
    return denoise(np.nan_to_num(pixels.reshape(SIZE, SIZE, 4)), kind)


def denoise(pixels, kind):
    """Runs OpenImageDenoise through the compositor, the only place Blender offers it for a picture."""
    scene = bpy.data.scenes.new("denoise")
    image = bpy.data.images.new("noisy", SIZE, SIZE, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    pixels[..., 3] = 1
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = str(WORK / f"{kind}.exr")
    image.file_format = "OPEN_EXR"
    image.save()
    tree = bpy.data.node_groups.new("denoise", "CompositorNodeTree")
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    scene.compositing_node_group = tree
    source = tree.nodes.new("CompositorNodeImage")
    source.image = image
    clean = tree.nodes.new("CompositorNodeDenoise")
    out = tree.nodes.new("NodeGroupOutput")
    tree.links.new(source.outputs[0], clean.inputs["Image"])
    tree.links.new(clean.outputs[0], out.inputs[0])
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.render.use_compositing = True
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.render.filepath = str(WORK / f"{kind}-clean.exr")
    bpy.ops.render.render(write_still=True, scene=scene.name)
    result = bpy.data.images.load(scene.render.filepath)
    result.colorspace_settings.name = "Non-Color"
    clean = np.empty(SIZE * SIZE * 4, np.float32)
    result.pixels.foreach_get(clean)
    clean = clean.reshape(SIZE, SIZE, 4)[..., :3].copy()
    for item in (image, result):
        bpy.data.images.remove(item)
    bpy.data.scenes.remove(scene)
    if abs(clean.mean() - pixels[..., :3].mean()) > 0.2 * pixels[..., :3].mean() + 1e-4:
        raise RuntimeError(f"Denoising {kind} changed the brightness: {pixels[..., :3].mean()} to {clean.mean()}")
    return np.maximum(clean, 0)


# --- Files.


def write_glb(path, piece, groups):
    """Positions as 16 bit, normals as 8 bit: half the size of floats, and three.js reads both."""
    blob, views, accessors, meshes, nodes, materials, used = bytearray(), [], [], [], [], [], {}
    low, span = piece["pos"].reshape(-1, 3).min(axis=0), np.ptp(piece["pos"].reshape(-1, 3), axis=0).max()

    def store(array, kind, shape, target, normalized=False, limits=False):
        blob.extend(b"\0" * (-len(blob) % 4))
        width = array.dtype.itemsize * (array.shape[1] if array.ndim > 1 else 1)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": array.nbytes, "target": target, **({"byteStride": width} if target == 34962 else {})})
        blob.extend(array.tobytes())
        accessor = {"bufferView": len(views) - 1, "componentType": kind, "count": len(array), "type": shape}
        if normalized:
            accessor["normalized"] = True
        if limits:
            accessor["min"], accessor["max"] = array[:, :3].min(axis=0).tolist(), array[:, :3].max(axis=0).tolist()
        accessors.append(accessor)
        return len(accessors) - 1

    for (number, has_uv, *_), mine in sorted(groups.items()):
        n = len(mine) * 3
        pos = np.zeros((n, 4), "<u2")
        pos[:, :3] = np.round((piece["pos"][mine].reshape(-1, 3) - low) / span * 65535)
        normal = np.zeros((n, 4), "i1")
        normal[:, :3] = np.round(piece["normal"][mine].reshape(-1, 3) * 127)
        light = np.round(np.clip(piece["light"][mine].reshape(-1, 2), 0, 1) * 65535).astype("<u2")
        # Steps of a millimetre leave the low bits zero, which packs well.
        uv = (np.round(piece["uv"][mine].reshape(-1, 2) * 1024) / 1024).astype("<f4")
        columns = [pos, normal, light] + ([uv] if has_uv else [])
        rows = np.concatenate([np.ascontiguousarray(c).view("u1").reshape(n, -1) for c in columns], axis=1)
        _, first, index = np.unique(np.ascontiguousarray(rows).view(f"V{rows.shape[1]}").ravel(), return_index=True, return_inverse=True)
        # In the order they are first used, which the graphics card likes better than sorted bytes.
        order = np.argsort(first)
        rank = np.empty_like(order)
        rank[order] = np.arange(len(order))
        first, index = first[order], rank[index]
        attributes = {
            "POSITION": store(pos[first], 5123, "VEC3", 34962, True, True),
            "NORMAL": store(normal[first], 5120, "VEC3", 34962, True),
            "TEXCOORD_1": store(light[first], 5123, "VEC2", 34962, True),
        }
        if has_uv:
            attributes["TEXCOORD_0"] = store(uv[first], 5126, "VEC2", 34962)
        small = len(first) <= 65535
        corners = store(index.astype("<u2" if small else "<u4"), 5123 if small else 5125, "SCALAR", 34963)
        if number not in used:
            used[number] = len(materials)
            materials.append(MATERIALS[number])
        meshes.append({"primitives": [{"attributes": attributes, "indices": corners, "material": used[number]}]})
        nodes.append({"mesh": len(meshes) - 1, "translation": low.tolist(), "scale": [float(span)] * 3})
    blob.extend(b"\0" * (-len(blob) % 4))
    extensions = {"KHR_mesh_quantization", *(e for m in materials for e in m.get("extensions", {}))}
    doc = {
        "asset": {"version": "2.0", "generator": "models/bake.py"}, "extensionsUsed": sorted(extensions),
        "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes, "meshes": meshes, "materials": materials, "accessors": accessors, "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    data = (
        struct.pack("<4sIII4s", b"glTF", 2, 28 + len(text) + len(blob), len(text), b"JSON") + text
        + struct.pack("<I4s", len(blob), b"BIN\0") + blob
    )
    path.write_bytes(gzip.compress(data, 9, mtime=0))


def write_light(path, light):
    """Stores the square root like curve of sRGB, so that dark rooms keep their steps. Returns what white stands for."""
    lit = light.max(axis=2)
    strength = float(np.percentile(lit[lit > 0], 99.7))
    value = np.clip(light / strength, 0, 1)
    value = np.where(value <= 0.0031308, value * 12.92, 1.055 * value ** (1 / 2.4) - 0.055)
    pixels = np.ones((SIZE, SIZE, 4), np.float32)
    pixels[..., :3] = value
    image = bpy.data.images.new("light", SIZE, SIZE, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = str(path)
    image.file_format = "WEBP"
    image.save(quality=88)
    return round(strength, 4)


# --- The job.


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    shell = [box_piece(b) for b in ROOM["boxes"]]
    eyes = viewpoints()
    visible = seen_from(tree_of(shell), eyes)
    whole = {}
    for name in sorted({p["model"] for p in ROOM["props"]}):
        piece = unwrap(read_glb(name))
        stays = ~buried(piece, tree_of([piece]))
        whole[name] = {k: v[stays] for k, v in piece.items()}
    say(f"unwrapped {len(whole)} models, {len(eyes)} viewpoints")

    rejected = []
    pieces = [p for p in (box_piece(b, visible, rejected) for b in ROOM["boxes"]) if p]
    boxes = len(pieces)
    say("visibility done")
    pieces += [placed(whole[p["model"]], p["at"], p["rot"]) for p in ROOM["props"]]
    before = sum(len(p["pos"]) for p in pieces)
    islands = 0
    for i, piece in enumerate(pieces):
        cell = np.round((piece["pos"].reshape(-1, 3).min(axis=0) + piece["pos"].reshape(-1, 3).max(axis=0)) / 2 / CELL)
        if i >= boxes:
            stays = ~against_box(piece)
            piece = {k: v[stays] for k, v in piece.items()}
        _, numbers = np.unique(piece["island"], return_inverse=True)
        pieces[i] = {**piece, "island": numbers + islands, "cell": np.tile(cell[[0, 2]], (len(numbers), 1)).astype(int), "box": np.full(len(numbers), i < boxes)}
        islands += numbers.max() + 1 if len(numbers) else 0
    room = join(pieces)
    say(f"{before} triangles, {len(room['pos'])} left, {islands} islands")

    say(f"areas: boxes {area(room, room['box']):.0f}, props {area(room, ~room['box']):.0f}")
    # Lay the islands out.
    order = np.argsort(room["island"], kind="stable")
    starts = np.flatnonzero(np.diff(room["island"][order], prepend=-1))
    corners = room["light"].min(axis=1)[order], room["light"].max(axis=1)[order]
    low, high = np.minimum.reduceat(corners[0], starts), np.maximum.reduceat(corners[1], starts)
    lowest = np.minimum.reduceat(room["pos"][..., 1].min(axis=1)[order], starts)
    # Nobody gets close to what hangs high, and the light on the biggest walls and floors changes slowly.
    weight = np.where(lowest > 3.4, 0.45, np.where((high - low).prod(axis=1) > 60, 0.7, 1.0))[:, None]
    scale, spots, turned = pack((high - low) * weight)
    mine = room["island"]
    texel = (room["light"] - low[mine][:, None]) * weight[mine][:, None] * scale
    texel = np.where(turned[mine][:, None, None], texel[..., ::-1], texel) + (spots + margins((high - low) * weight, scale)[:, None])[mine][:, None] + 0.5
    room["light"] = texel / SIZE  # from the top, as glTF has it
    say(f"packed at {scale:.0f} texels per metre")

    groups = {}
    keys = np.column_stack([room["mat"], room["has_uv"], room["cell"]])
    for key, number in zip(*[np.unique(keys, axis=0), range(10**6)]):
        groups[tuple(int(k) for k in key)] = np.flatnonzero((keys == key).all(axis=1))
    write_glb(OUT / f"{ROOM['id']}.glbz", room, groups)

    # The same triangles in Blender.
    materials = [shader(m["name"], albedo_of(m), m["name"] in CLEAR) for m in MATERIALS]
    objects = []
    for name, which in (("shell", room["box"]), ("furniture", ~room["box"])):
        part = {k: v[which] for k, v in room.items()}
        obj = add_mesh(name, part, materials)
        layer = obj.data.uv_layers.new(name="light")
        flat = part["light"].reshape(-1, 2).astype(np.float32).copy()
        flat[:, 1] = 1 - flat[:, 1]
        layer.uv.foreach_set("vector", flat.ravel())
        objects.append(obj)
    # Faces nobody sees still have to stop the light.
    hidden = add_mesh("hidden", join(rejected), [shader(f"hidden {i}", albedo_of(m)) for i, m in enumerate(MATERIALS)])
    hidden.visible_camera = False
    moving = [box_piece(b) for b in ROOM["movingBoxes"]] + [placed(read_glb(p["model"]), p["at"], p["rot"]) for p in ROOM["movingProps"]]
    if moving:
        keep = ("pos", "normal", "mat")
        moving = join([{k: p[k] for k in keep} for p in moving])
        add_mesh("caster", moving, [hollow(shader(f"moving {i}", albedo_of(m), m["name"] in CLEAR)) for i, m in enumerate(MATERIALS)])
    say("scene ready")

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    cycles = scene.cycles
    cycles.device = "CPU"
    cycles.max_bounces = cycles.diffuse_bounces = 4
    cycles.transparent_max_bounces = 16
    cycles.sample_clamp_indirect = 4
    cycles.caustics_reflective = cycles.caustics_refractive = False
    cycles.seed = 3

    report = tree_of([room])
    baked, steady, flickering = [], [], []
    for item in ROOM["lamps"]:
        if not item["always"]:
            continue
        lit = lamp(item["at"], linear(item["color"]), item["intensity"])
        (flickering if item["flicker"] else steady).append(lit)
        if not item["flicker"]:
            baked.append(item["index"])
        shut = blocked(report, item["at"])
        if shut > 0.6:
            say(f"lamp {item['index']} at {item['at']} is {shut:.0%} covered by what it stands in")
    extras = {"circus": circus_extras, "ward": ward_extras}[ROOM["id"]]()
    steady += extras

    set_world(MOOD["world"])
    for obj in flickering:
        obj.hide_render = True
    light = bake(objects, "lamps", SAMPLES["lamps"])
    if flickering:
        set_world((0, 0, 0))
        for obj in steady:
            obj.hide_render = True
        for obj in flickering:
            obj.hide_render = False
        light += bake(objects, "bounce", SAMPLES["bounce"])
    set_world((0, 0, 0))
    for mat in materials:
        fill_shader(mat, None)
    light += bake(objects, "fill", SAMPLES["fill"])

    strength = write_light(OUT / f"{ROOM['id']}-light.webp", light)
    entry = {"light": True, "strength": strength, "lamps": baked, "key": ROOM["id"] == "circus", "ambient": 0}
    (WORK / "entry.json").write_text(json.dumps(entry))
    sizes = [(OUT / f"{ROOM['id']}{end}").stat().st_size // 1024 for end in (".glbz", "-light.webp")]
    say(f"mesh {sizes[0]} KiB in {len(groups)} pieces, light {sizes[1]} KiB, strength {strength}")


def area(piece, which):
    p = piece["pos"][which]
    return np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1).sum() / 2


def blocked(tree, at):
    pick = random.Random(2)
    hits = 0
    for _ in range(200):
        way = Vector([pick.gauss(0, 1) for _ in range(3)]).normalized()
        hits += tree.ray_cast(Vector(at), way, 0.3)[0] is not None
    return hits / 200


main()
