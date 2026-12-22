"""Copies the downloaded characters into public/, keeping only what the game uses, in a smaller form.

    python3 scripts/trim-characters.py /mnt/data0/mysteryrooms-assets

Drops the animations nobody plays and the scale tracks that never change, and packs normals and bone weights
into bytes (glTF's KHR_mesh_quantization). See ASSETS.md for where the source files come from.
"""

import json
import pathlib
import struct
import sys

KEEP = {"Idle", "Walk", "Run", "Jump", "SitDown"}
PEOPLE = "quaternius-uac/"
FILES = {
    "casual": PEOPLE + "Casual_Male.glb",
    "casual-f": PEOPLE + "Casual_Female.glb",
    "lady": PEOPLE + "Casual2_Female.glb",
    "bald": PEOPLE + "Casual_Bald.glb",
    "worker": PEOPLE + "Worker_Male.glb",
    "witch": PEOPLE + "Witch.glb",
    "classy": PEOPLE + "OldClassy_Male.glb",
    "nurse": PEOPLE + "Doctor_Female_Young.glb",
    "doctor": PEOPLE + "Doctor_Male_Old.glb",
    "pug": "quaternius-animals/Pug.gltf",
}
# Materials the game's costumes replace, so nobody has to download them.
DROP = {"witch": {"Hat"}, "worker": {"Hat"}}

FORMAT = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def read(path):
    data = path.read_bytes()
    if path.suffix == ".gltf":
        doc = json.loads(data)
        return doc, (path.parent / doc["buffers"][0]["uri"]).read_bytes()
    length = struct.unpack_from("<I", data, 12)[0]
    return json.loads(data[20 : 20 + length]), data[20 + length + 8 :]


def rows(doc, blob, index):
    """The accessor's values, as one tuple per element."""
    accessor = doc["accessors"][index]
    view = doc["bufferViews"][accessor["bufferView"]]
    pattern = "<" + FORMAT[accessor["componentType"]] * WIDTH[accessor["type"]]
    size = struct.calcsize(pattern)
    start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    stride = view.get("byteStride") or size
    return [struct.unpack_from(pattern, blob, start + i * stride) for i in range(accessor["count"])]


class Writer:
    def __init__(self):
        self.blob = bytearray()
        self.views = []
        self.accessors = []

    def add(self, values, component, kind, target=None, normalized=False, bounds=False):
        """Elements are padded to four bytes, which vertex data must be."""
        data = bytearray()
        code = "<" + FORMAT[component] * len(values[0])
        size = struct.calcsize(code)
        pad = -size % 4 if target == 34962 else 0
        for row in values:
            data += struct.pack(code, *row) + b"\0" * pad
        view = {"buffer": 0, "byteOffset": len(self.blob), "byteLength": len(data)}
        if target:
            view["target"] = target
        if target == 34962:
            view["byteStride"] = size + pad
        self.blob += data + b"\0" * (-len(data) % 4)
        self.views.append(view)
        accessor = {"bufferView": len(self.views) - 1, "componentType": component, "count": len(values), "type": kind}
        if normalized:
            accessor["normalized"] = True
        if bounds:
            accessor["min"] = [min(c) for c in zip(*values)]
            accessor["max"] = [max(c) for c in zip(*values)]
        self.accessors.append(accessor)
        return len(self.accessors) - 1


def bytes_of(weights):
    """Four weights as bytes that still add up to exactly 255."""
    total = sum(weights) or 1
    packed = [round(w / total * 255) for w in weights]
    packed[packed.index(max(packed))] += 255 - sum(packed)
    return packed


def pack(doc, blob, drop):
    out = Writer()
    for mesh in doc["meshes"]:
        mesh["primitives"] = [p for p in mesh["primitives"] if doc["materials"][p["material"]]["name"] not in drop]
        for primitive in mesh["primitives"]:
            old = primitive["attributes"]
            normals = [[max(-127, min(127, round(c * 127))) for c in n] for n in rows(doc, blob, old["NORMAL"])]
            positions = rows(doc, blob, old["POSITION"])
            primitive["attributes"] = {
                "POSITION": out.add(positions, 5126, "VEC3", 34962, bounds=True),
                "NORMAL": out.add(normals, 5120, "VEC3", 34962, normalized=True),
                "JOINTS_0": out.add(rows(doc, blob, old["JOINTS_0"]), 5121, "VEC4", 34962),
                "WEIGHTS_0": out.add([bytes_of(w) for w in rows(doc, blob, old["WEIGHTS_0"])], 5121, "VEC4", 34962, normalized=True),
            }
            index = rows(doc, blob, primitive["indices"]) if "indices" in primitive else [(i,) for i in range(len(positions))]
            primitive["indices"] = out.add(index, 5123, "SCALAR", 34963)
    for skin in doc.get("skins", []):
        skin["inverseBindMatrices"] = out.add(rows(doc, blob, skin["inverseBindMatrices"]), 5126, "MAT4")

    doc["animations"] = [a for a in doc["animations"] if a["name"] in KEEP]
    times = {}
    for animation in doc["animations"]:
        samplers, channels = [], []
        for channel in animation["channels"]:
            sampler = animation["samplers"][channel["sampler"]]
            values = rows(doc, blob, sampler["output"])
            if channel["target"]["path"] == "scale" and all(abs(c - 1) < 1e-3 for v in values for c in v):
                continue
            keys = rows(doc, blob, sampler["input"])
            if all(max(abs(a - b) for a, b in zip(v, values[0])) < 1e-5 for v in values):
                keys, values = keys[:1], values[:1]
            stamp = tuple(keys)
            if stamp not in times:
                times[stamp] = out.add(keys, 5126, "SCALAR", bounds=True)
            kind = "VEC4" if len(values[0]) == 4 else "VEC3"
            samplers.append({"input": times[stamp], "output": out.add(values, 5126, kind), "interpolation": "LINEAR"})
            channels.append({"sampler": len(samplers) - 1, "target": channel["target"]})
        animation["samplers"], animation["channels"] = samplers, channels

    doc["accessors"], doc["bufferViews"] = out.accessors, out.views
    doc["buffers"] = [{"byteLength": len(out.blob)}]
    doc["extensionsUsed"] = doc["extensionsRequired"] = ["KHR_mesh_quantization"]
    return doc, bytes(out.blob)


def write(path, doc, blob):
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(blob)
    path.write_bytes(
        struct.pack("<4sII", b"glTF", 2, total)
        + struct.pack("<I4s", len(text), b"JSON") + text
        + struct.pack("<I4s", len(blob), b"BIN\0") + blob
    )


source = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent.parent / "public" / "models" / "characters"
out.mkdir(parents=True, exist_ok=True)
for name, original in FILES.items():
    doc, blob = read(source / original)
    assert all(s.get("interpolation", "LINEAR") == "LINEAR" for a in doc["animations"] for s in a["samplers"]), name
    write(out / f"{name}.glb", *pack(doc, blob, DROP.get(name, set())))
    print(f"{name}: {(out / f'{name}.glb').stat().st_size // 1024} KiB")
