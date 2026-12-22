"""Builds public/models/<name>.glb from models/<name>.py, plus a preview in shots/.

    bun run models              every model
    bun run models chair lamp   only these

Each model script has a build() that adds mesh objects to an empty scene. kit.py has shared shapes and
palette.py shared materials.
"""

import importlib
import json
import math
import pathlib
import random
import struct
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

MODELS = HERE.parent / "public" / "models"
SHOTS = HERE.parent / "shots"


def join_meshes(name):
    """Applies the modifiers and joins the meshes into one object per part, plus one for the rest.

    The rest has its origin at the world origin. A part (see kit.part) has its origin at its pivot.
    """
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.convert(target="MESH")
    groups = {}
    for obj in bpy.context.scene.objects:
        groups.setdefault(obj.get("part"), []).append(obj)

    joined = []
    for part, objects in groups.items():
        pivot = tuple(objects[0]["pivot"]) if part else (0, 0, 0)
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.join()
        # The first piece may have been turned. A part must start unturned, or the game would swing it round a wrong axis.
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.context.scene.cursor.location = pivot
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        result = bpy.context.object
        result.name = part or name
        for key in ("part", "pivot"):
            result.pop(key, None)
        smooth(result)
        joined.append(result)
    return joined


def smooth(obj):
    """Rounds shallow edges and lets the big faces keep flat normals, which makes a one-segment bevel look round."""
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50))
    mod = obj.modifiers.new("normals", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    mod.weight = 90
    bpy.ops.object.modifier_apply(modifier=mod.name)


# Seams between projected faces split vertices and nearly double a file, so these get none. In the game they are plain,
# or take their wear from the position instead of a UV.
NO_UVS = {"gold", "brass", "iron", "red", "blue", "green", "cream", "ink", "bulb", "paper",
           "bakelite", "glass-brown", "glass", "porcelain", "wool", "book-cloth", "wicker", "rubber"}


def project_uvs(obj):
    """One UV layer in metres, projected per face from the side it faces. boxUV in materials.ts scales it per material.

    The axes match boxUV after the export turns z-up into y-up.
    """
    data = obj.data
    while data.uv_layers:
        data.uv_layers.remove(data.uv_layers[0])
    layer = data.uv_layers.new(name="UVMap")
    for polygon in data.polygons:
        if data.materials[polygon.material_index].name in NO_UVS:
            for index in polygon.loop_indices:
                layer.data[index].uv = (0, 0)  # a new layer is not empty
            continue
        nx, ny, nz = (abs(n) for n in polygon.normal)
        for index in polygon.loop_indices:
            x, y, z = obj.matrix_world @ data.vertices[data.loops[index].vertex_index].co
            u, v = (x, -y) if nz >= nx and nz >= ny else (-y, z) if nx >= ny else (x, z)
            layer.data[index].uv = (u, 1 - v)  # the exporter flips v


RAYS = 40
AO_REACH = 0.45


def hemisphere():
    """Cosine-weighted directions about +z, the same on every run so builds are repeatable."""
    pick = random.Random(9)
    rays = []
    for i in range(RAYS):
        r = math.sqrt((i + 0.5) / RAYS)
        a = i * 2.39996 + pick.random() * 0.4
        rays.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r))))
    return rays


def bake_occlusion(objects):
    """Writes how enclosed every corner is into a vertex colour (COLOR_0), which the game multiplies in for free.

    Rays are short, so it darkens joints, undersides and insides, not whole faces. Things that stand on the floor
    also get the floor's shade. A corner buried in another piece takes a middling value instead of black, because its
    colour would bleed over the visible part of the face. Parts that move are baked on their own, or an opened lid
    would keep the darkness it had while shut.
    """
    bpy.context.view_layer.update()
    floor = -0.02 < min((obj.matrix_world @ v.co).z for obj in objects for v in obj.data.vertices) < 0.02
    rays = hemisphere()

    for obj in objects:
        data = obj.data
        turn = obj.matrix_world.to_3x3()
        tree = BVHTree.FromPolygons([obj.matrix_world @ v.co for v in data.vertices], [list(p.vertices) for p in data.polygons])
        sums = {}
        keys = [None] * len(data.loops)
        for polygon in data.polygons:
            centre = obj.matrix_world @ polygon.center
            normal = (turn @ polygon.normal).normalized()
            frame = Vector((0, 0, 1)).rotation_difference(normal).to_matrix()
            for index in polygon.loop_indices:
                loop = data.loops[index]
                at = obj.matrix_world @ data.vertices[loop.vertex_index].co
                at = at + (centre - at) * min(0.25, 0.02 / max((centre - at).length, 1e-6)) + normal * 0.002
                dark = 0.0
                for ray in rays:
                    way = frame @ ray
                    hit, facing, _, distance = tree.ray_cast(at, way, AO_REACH)
                    if hit is not None and facing.dot(way) > 0:
                        dark += 0.45  # behind a face: buried in another piece
                        continue
                    if floor and way.z < -1e-4 and at.z / -way.z < (distance if hit else AO_REACH):
                        distance, hit = max(0.0, at.z / -way.z), True
                    if hit:
                        dark += (1 - distance / AO_REACH) ** 0.7
                shade = max(0.22, 1 - dark / RAYS) ** 1.15
                n = loop.normal
                key = (loop.vertex_index, round(n.x, 2), round(n.y, 2), round(n.z, 2))
                keys[index] = key
                total = sums.setdefault(key, [0.0, 0.0])
                total[0] += shade * polygon.area
                total[1] += polygon.area
        layer = data.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
        data.color_attributes.active_color = layer
        for index, key in enumerate(keys):
            total, weight = sums[key]
            value = round(total / weight, 2) if weight else 1.0
            layer.data[index].color = (value, value, value, 1)


def compact(path):
    """Rewrites a glb with the shade as bytes and without the empty UVs, about a quarter smaller."""
    data = path.read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc, blob = json.loads(data[20 : 20 + size]), data[28 + size :]
    out, views, accessors, moved = bytearray(), [], [], {}

    def keep(index, shade=False):
        if index in moved:
            return moved[index]
        accessor = dict(doc["accessors"][index])
        view = dict(doc["bufferViews"][accessor["bufferView"]])
        start = view.get("byteOffset", 0)
        raw = blob[start : start + view["byteLength"]]
        if shade and accessor["componentType"] == 5123:
            raw = (np.frombuffer(raw, "<u2") // 257).astype("u1").tobytes()
            accessor["componentType"] = 5121
        out.extend(b"\0" * (-len(out) % 4))
        view["byteOffset"], view["byteLength"] = len(out), len(raw)
        out.extend(raw)
        views.append(view)
        accessor["bufferView"] = len(views) - 1
        accessors.append(accessor)
        moved[index] = len(accessors) - 1
        return moved[index]

    for shape in doc["meshes"]:
        for primitive in shape["primitives"]:
            if doc["materials"][primitive["material"]]["name"] in NO_UVS:
                primitive["attributes"].pop("TEXCOORD_0", None)
            primitive["attributes"] = {k: keep(v, k == "COLOR_0") for k, v in primitive["attributes"].items()}
            primitive["indices"] = keep(primitive["indices"])
    out.extend(b"\0" * (-len(out) % 4))
    doc["accessors"], doc["bufferViews"], doc["buffers"] = accessors, views, [{"byteLength": len(out)}]
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 28 + len(text) + len(out)
    path.write_bytes(
        struct.pack("<4sIII4s", b"glTF", 2, total, len(text), b"JSON") + text + struct.pack("<I4s", len(out), b"BIN\0") + out
    )


def dress_for_preview():
    """Makes the preview show what the game adds: the baked shade, and textures on the named materials."""
    look = {
        "wood": ("wood", (2.1, 2.1, 2.1), 1.1), "wood-dark": ("wood", (0.85, 0.85, 0.85), 1.1),
        "straw": ("straw", (2.6, 1.6, 0.46), 0.7),
        "velvet": ("fabric", (0.35, 0.03, 0.37), 1.2), "linen": ("fabric", (2.1, 2.15, 1.8), 0.7),
        "leather": ("leather", (1.35, 1.35, 1.35), 0.6), "burnt": ("burnt", (1, 1, 1), 0.9),
    }
    for mat in bpy.data.materials:
        if not mat.node_tree:
            continue
        tree = mat.node_tree
        shader = tree.nodes.get("Principled BSDF")
        if not shader:
            continue
        shade = tree.nodes.new("ShaderNodeVertexColor")
        shade.layer_name = "Color"
        mix = tree.nodes.new("ShaderNodeVectorMath")
        mix.operation = "MULTIPLY"
        base = shader.inputs["Base Color"]
        mix.inputs[0].default_value = base.default_value[:3]
        name, tint, size = look.get(mat.name, (None, None, None))
        file = HERE.parent / "public" / "textures" / f"{name}.webp"
        if name and file.exists():
            image = tree.nodes.new("ShaderNodeTexImage")
            image.image = bpy.data.images.load(str(file), check_existing=True)
            image.projection = "BOX"
            place = tree.nodes.new("ShaderNodeTexCoord")
            scale = tree.nodes.new("ShaderNodeVectorMath")
            scale.operation = "SCALE"
            scale.inputs["Scale"].default_value = 1 / size
            tree.links.new(place.outputs["Object"], scale.inputs[0])
            tree.links.new(scale.outputs[0], image.inputs[0])
            colour = tree.nodes.new("ShaderNodeVectorMath")
            colour.operation = "MULTIPLY"
            colour.inputs[1].default_value = tint
            tree.links.new(image.outputs[0], colour.inputs[0])
            tree.links.new(colour.outputs[0], mix.inputs[0])
        # The game does not draw the backs of faces, so anything magenta in a preview is a hole there.
        facing = tree.nodes.new("ShaderNodeNewGeometry")
        wrong = tree.nodes.new("ShaderNodeEmission")
        wrong.inputs["Color"].default_value = (1, 0, 0.7, 1)
        either = tree.nodes.new("ShaderNodeMixShader")
        tree.links.new(facing.outputs["Backfacing"], either.inputs[0])
        tree.links.new(shader.outputs[0], either.inputs[1])
        tree.links.new(wrong.outputs[0], either.inputs[2])
        tree.links.new(either.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
        tree.links.new(shade.outputs[0], mix.inputs[1])
        tree.links.new(mix.outputs[0], base)


def render_preview(objects, path):
    bpy.context.view_layer.update()
    corners = [obj.matrix_world @ Vector(c) for obj in objects for c in obj.bound_box]
    low = Vector(min(c[i] for c in corners) for i in range(3))
    high = Vector(max(c[i] for c in corners) for i in range(3))
    centre = (low + high) / 2
    size = max((c - centre).length for c in corners)

    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.location = centre + Vector((0.9, -2.2, 1.1)).normalized() * size * 3.9
    camera.rotation_euler = (centre - camera.location).to_track_quat("-Z", "Y").to_euler()
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 4
    sun.rotation_euler = (0.7, 0.2, 0.5)
    world = bpy.data.worlds.new("preview")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.25, 0.27, 0.3, 1)

    scene = bpy.context.scene
    for item in (camera, sun):
        scene.collection.objects.link(item)
    scene.camera = camera
    scene.world = world
    scene.render.engine = "CYCLES"  # EEVEE needs a GPU, which ani-box does not have
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.render.resolution_x, scene.render.resolution_y = 640, 480
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


names = sys.argv[sys.argv.index("--") + 1 :] or sorted(
    p.stem for p in HERE.glob("*.py") if p.stem not in ("bake", "build", "kit", "palette")
)
MODELS.mkdir(parents=True, exist_ok=True)
for name in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    importlib.import_module(name).build()
    objects = join_meshes(name)
    bake_occlusion(objects)
    for obj in objects:
        project_uvs(obj)
    bpy.ops.export_scene.gltf(
        filepath=str(MODELS / f"{name}.glb"), export_format="GLB", export_yup=True,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_skins=False,
        export_morph=False,
    )
    compact(MODELS / f"{name}.glb")
    triangles = sum(len(p.vertices) - 2 for obj in objects for p in obj.data.polygons)
    dress_for_preview()
    render_preview(objects, SHOTS / f"model-{name}.png")
    print(f"MODEL {name}: {triangles} triangles, {len(bpy.data.materials)} materials, {(MODELS / f'{name}.glb').stat().st_size // 1024} KiB")
