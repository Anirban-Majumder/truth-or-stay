"""Builds public/models/<name>.glb from models/<name>.py, plus a preview in shots/.

    bun run models              every model
    bun run models chair lamp   only these

Each model script has a build() that adds mesh objects to an empty scene. kit.py has shared shapes.
"""

import importlib
import pathlib
import sys

import bpy
from mathutils import Vector

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

MODELS = HERE.parent / "public" / "models"
SHOTS = HERE.parent / "shots"


def join_meshes(name):
    """Applies the modifiers and joins everything into one object with its origin at the world origin."""
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    obj = bpy.context.object
    obj.name = name
    return obj


def render_preview(obj, path):
    corners = [Vector(c) for c in obj.bound_box]
    centre = sum(corners, Vector()) / 8
    size = max((c - centre).length for c in corners)

    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.location = centre + Vector((0.9, -2.2, 1.1)).normalized() * size * 3.4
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
    p.stem for p in HERE.glob("*.py") if p.stem not in ("build", "kit")
)
MODELS.mkdir(parents=True, exist_ok=True)
for name in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    importlib.import_module(name).build()
    model = join_meshes(name)
    bpy.ops.export_scene.gltf(filepath=str(MODELS / f"{name}.glb"), export_format="GLB", export_yup=True)
    triangles = sum(len(p.vertices) - 2 for p in model.data.polygons)
    render_preview(model, SHOTS / f"model-{name}.png")
    print(f"MODEL {name}: {triangles} triangles, {(MODELS / f'{name}.glb').stat().st_size // 1024} KiB")
