"""Builds the people and the dog of public/models/characters from the downloaded originals.

    python3 scripts/trim-characters.py /mnt/data0/mysteryrooms-assets [name...]

Every person is put together from parts of Quaternius' modular men and women, which all share one skeleton. The result
is in metres, y up, facing +z, arms out to the sides, feet at 0. The fingers are baked into the hands (22 bones instead
of 62), normals are smoothed, and materials are renamed to the parts the costumes in `src/world/costumes.ts` paint.
The packs have no sitting, crouching, jumping or lying, so those are posed here, as are the ways somebody holds
himself. Needs numpy. See ASSETS.md for where the source files come from.
"""

import json
import multiprocessing
import pathlib
import struct
import sys

import numpy as np

MEN = "people/men/"
WOMEN = "people/women/"
SUIT = MEN + "Business_Man-JFr.glb"
CASUAL = MEN + "Casual_Character-kZ3.glb"
BEACH = MEN + "Beach_Character-Doj.glb"
WORKER = MEN + "Worker-Yg2.glb"
HOODIE = MEN + "Hoodie_Character-gKL.glb"
WOMAN = WOMEN + "Animated_Woman-qJ2.glb"
FORMAL = WOMEN + "Animated_Woman-nII.glb"
HOODED = WOMEN + "Hooded_Adventurer-y9K.glb"

FACE = {"Skin": "Skin", "Skin_Darker": "Skin", "Eye": "Eyes", "Eyebrows": "Brows", "Hair": "Hair"}
LADY = {"Skin": "Skin", "Brown": "Eyes", "Hair_Brown": "Brows"}
# The shaved head: its scalp and brows are one material.
BALD = {"Skin": "Skin", "Eyebrows": "Scalp", "Eye": "Eyes"}
SUIT_BODY = {"Suit": "Top", "White": "Shirt", "Tie": "Tie", "Skin": "Skin"}

# name: (style, [(file, part of the mesh name, {material: role}), ...]). Materials not listed are left out.
PEOPLE = {
    "player-m": ("player", [(CASUAL, "Head", FACE), (SUIT, "Body", SUIT_BODY), (SUIT, "Legs", {"Suit": "Legs"}), (WORKER, "Feet", {"Black": "Shoes", "Grey": "Shoes"})]),
    "player-f": ("player", [(WOMAN, "Head", {**LADY, "Hair_Blond": "Hair"}), (WOMAN, "Body", {"White": "Top", "Skin": "Skin"}), (WOMAN, "Legs", {"Orange": "Legs"}), (HOODED, "Feet", {"LightBrown": "Shoes", "DarkBrown": "Shoes"})]),
    "clown": ("clown", [(WORKER, "Head", BALD), (HOODIE, "Body", {"Purple": "Top", "Skin": "Skin"}), (WORKER, "Legs", {"Brown": "Legs", "Brown2": "Legs"})]),
    "teller": ("teller", [(WOMAN, "Head", {**LADY, "Hair_Blond": "Hair"}), (HOODED, "Body", {"Black": "Top", "LightBrown": "Trim", "DarkBrown": "Top", "Gold": "Gold", "Skin": "Skin"}), (HOODED, "Feet", {"LightBrown": "Shoes", "DarkBrown": "Shoes"})]),
    "ringmaster": ("ringmaster", [(SUIT, "Head", FACE), (SUIT, "Body", SUIT_BODY), (SUIT, "Legs", {"Suit": "Legs"}), (WORKER, "Feet", {"Black": "Shoes", "Grey": "Shoes"})]),
    "strongman": ("strongman", [(WORKER, "Head", BALD), (BEACH, "Body", {"Skin": "Skin", "LightBrown": "Top"}), (BEACH, "Legs", {"Skin": "Skin", "Red_Dark": "Legs", "White": "Legs"}), (WORKER, "Feet", {"Black": "Shoes", "Grey": "Shoes"})]),
    "nurse": ("nurse", [(FORMAL, "Head", {**LADY, "Red": "Hair"}), (HOODED, "Body", {"Black": "Top", "LightBrown": "Top", "DarkBrown": "Top", "Skin": "Skin"})]),
    "patient": ("patient", [(CASUAL, "Head", FACE), (CASUAL, "Body", {"LightBrown": "Top", "Skin": "Skin"}), (BEACH, "Legs", {"Skin": "Skin"})]),
    "doctor": ("doctor", [(WORKER, "Head", BALD), (SUIT, "Body", SUIT_BODY), (SUIT, "Legs", {"Suit": "Legs"})]),
    "lady": ("lady", [(FORMAL, "Head", {**LADY, "Red": "Hair"}), (HOODED, "Body", {"Black": "Top", "LightBrown": "Top", "DarkBrown": "Top", "Skin": "Skin"})]),
    "man": ("man", [(WORKER, "Head", {**BALD, "Moustache": "Hair"}), (SUIT, "Body", SUIT_BODY), (SUIT, "Legs", {"Suit": "Legs"}), (SUIT, "Feet", {"Black": "Shoes"})]),
    "girl": ("girl", [(WOMAN, "Head", {**LADY, "Hair_Blond": "Hair"}), (FORMAL, "Body", {"LimeGreen": "Top", "Gold": "Trim", "Skin": "Skin"})]),
}
BONES = ["Root", "Body", "Hips", "Abdomen", "Torso", "Chest", "Neck", "Head"] + [
    f"{b}.{s}" for s in "LR" for b in ("Shoulder", "UpperArm", "LowerArm", "Wrist", "UpperLeg", "LowerLeg", "Foot")
] + ["Grip"]
# What the right hand holds. Its own bone, so that a lantern can hang straight down.
GRIP = np.array([-0.655, 1.4, 0.1])
FPS = 24

TYPES = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


# --- reading

class File:
    def __init__(self, path):
        data = path.read_bytes()
        if path.suffix == ".gltf":
            self.doc = json.loads(data)
            self.blob = (path.parent / self.doc["buffers"][0]["uri"]).read_bytes()
        else:
            length = struct.unpack_from("<I", data, 12)[0]
            self.doc, self.blob = json.loads(data[20 : 20 + length]), data[20 + length + 8 :]
        self.nodes = self.doc["nodes"]
        self.parent = {c: i for i, n in enumerate(self.nodes) for c in n.get("children", [])}

    def rows(self, index):
        accessor = self.doc["accessors"][index]
        view = self.doc["bufferViews"][accessor["bufferView"]]
        kind, width = np.dtype(TYPES[accessor["componentType"]]), WIDTH[accessor["type"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride") or kind.itemsize * width
        return np.ndarray((accessor["count"], width), kind, self.blob, start, (stride, kind.itemsize)).copy()


def matrix(t=(0, 0, 0), q=(0, 0, 0, 1), s=(1, 1, 1)):
    x, y, z, w = np.array(q) / np.linalg.norm(q)
    m = np.eye(4)
    m[:3, :3] = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ]) * np.array(s)
    m[:3, 3] = t
    return m


def rigid(m):
    """The same place and turn, without the scale."""
    out = m.copy()
    out[:3, :3] /= np.linalg.norm(m[:3, 0])
    return out


def quaternion(m):
    r = m[:3, :3]
    w = np.sqrt(max(0, 1 + r[0, 0] + r[1, 1] + r[2, 2])) / 2
    x = np.copysign(np.sqrt(max(0, 1 + r[0, 0] - r[1, 1] - r[2, 2])) / 2, r[2, 1] - r[1, 2])
    y = np.copysign(np.sqrt(max(0, 1 - r[0, 0] + r[1, 1] - r[2, 2])) / 2, r[0, 2] - r[2, 0])
    z = np.copysign(np.sqrt(max(0, 1 - r[0, 0] - r[1, 1] + r[2, 2])) / 2, r[1, 0] - r[0, 1])
    q = np.array([x, y, z, w])
    return q / np.linalg.norm(q)


# The originals stand along z and face -y, in hundredths.
TURN = np.array([[100, 0, 0, 0], [0, 0, 100, 0], [0, -100, 0, 0], [0, 0, 0, 1.0]])


class Rig:
    """The skeleton of one source file, with its poses as one matrix per bone, in metres."""

    def __init__(self, file):
        self.file = file
        skin = file.doc["skins"][0]
        self.names = [file.nodes[i]["name"] for i in skin["joints"]]
        inverse = file.rows(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        self.bind = {n: rigid(TURN @ np.linalg.inv(m)) for n, m in zip(self.names, inverse)}
        nodes = {n: i for i, n in ((i, file.nodes[i]["name"]) for i in skin["joints"])}
        self.up = {n: file.nodes[file.parent[i]]["name"] for n, i in nodes.items()}
        self.bind["Grip"], self.up["Grip"] = matrix(GRIP), "Wrist.R"

    def clip(self, name):
        doc = self.file.doc
        animation = next(a for a in doc["animations"] if a["name"].endswith("|" + name))
        tracks = {}
        for channel in animation["channels"]:
            sampler = animation["samplers"][channel["sampler"]]
            tracks[channel["target"]["node"], channel["target"]["path"]] = (self.file.rows(sampler["input"])[:, 0], self.file.rows(sampler["output"]))
        length = max(t[-1] for t, _ in tracks.values())
        return [self.pose(tracks, i / FPS) for i in range(round(length * FPS) + 1)]

    def pose(self, tracks, at):
        out = {}

        def value(node, path, fallback):
            if (node, path) not in tracks:
                return self.file.nodes[node].get(path, fallback)
            times, values = tracks[node, path]
            i = int(np.clip(np.searchsorted(times, at + 1e-4) - 1, 0, len(times) - 1))
            k = min(i + 1, len(times) - 1)
            part = 0 if k == i else np.clip((at - times[i]) / (times[k] - times[i]), 0, 1)
            a, b = values[i], values[k]
            return a + (b if np.dot(a, b) >= 0 or path != "rotation" else -b) * part - a * part

        def visit(node, above):
            here = above @ matrix(value(node, "translation", [0, 0, 0]), value(node, "rotation", [0, 0, 0, 1]), value(node, "scale", [1, 1, 1]))
            out[self.file.nodes[node]["name"]] = rigid(here)
            for child in self.file.nodes[node].get("children", []):
                visit(child, here)

        for root in self.file.doc["scenes"][0]["nodes"]:
            visit(root, np.eye(4))
        return {n: out[n] for n in self.names}


# --- posing

def around(axis, degrees):
    a = np.radians(degrees)
    q = np.array([*(np.array(axis, float) / np.linalg.norm(axis) * np.sin(a / 2)), np.cos(a / 2)])
    return matrix(q=q)[:3, :3]


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
unit = lambda v: np.array(v, float) / np.linalg.norm(v)


def frame(along, toward):
    x = unit(along)
    z = unit(np.array(toward, float) - np.dot(toward, x) * x)
    return np.stack([x, np.cross(z, x), z], 1)


class Pose:
    def __init__(self, rig, bones):
        self.rig = rig
        self.at = {n: m.copy() for n, m in bones.items()}
        self.hold()

    def hold(self, upright=None):
        """Carries the thing in the hand along with it."""
        self.at["Grip"] = self.at["Wrist.R"] @ np.linalg.inv(self.rig.bind["Wrist.R"]) @ self.rig.bind["Grip"]
        if upright is not None:
            self.at["Grip"][:3, :3] = upright

    def below(self, bone):
        return [n for n in BONES if n == bone or self.child(n, bone)]

    def child(self, bone, of):
        while bone in self.rig.up:
            bone = self.rig.up[bone]
            if bone == of:
                return True
        return False

    def turn(self, bone, rotation):
        """Turns a bone, and all that hangs on it, in the figure's own space."""
        pivot = self.at[bone][:3, 3].copy()
        for name in self.below(bone):
            m = self.at[name]
            m[:3, 3] = pivot + rotation @ (m[:3, 3] - pivot)
            m[:3, :3] = rotation @ m[:3, :3]
        return self

    def move(self, by):
        for name in self.below("Body"):
            self.at[name][:3, 3] += by
        return self

    def bend(self, degrees, head=None):
        """Leans the back forward. The head looks ahead again unless told otherwise."""
        for bone in ("Abdomen", "Torso", "Chest"):
            self.turn(bone, around(X, degrees / 3))
        self.turn("Neck", around(X, -degrees * 0.45 if head is None else head * 0.5))
        return self.turn("Head", around(X, -degrees * 0.45 if head is None else head * 0.5))

    def limb(self, upper, lower, end, target, pole, bind_pole, tip):
        """Two bones that reach for a point. `tip` is where the lower one ends in the rest pose."""
        bind = self.rig.bind
        a, k = bind[upper][:3, 3], bind[lower][:3, 3]
        one, two = np.linalg.norm(k - a), np.linalg.norm(tip - k)
        start = self.at[upper][:3, 3].copy()
        reach = np.array(target, float) - start
        far = np.clip(np.linalg.norm(reach), abs(one - two) + 0.01, one + two - 0.002)
        along = unit(reach)
        side = unit(np.array(pole, float) - np.dot(pole, along) * along)
        cos = (one**2 + far**2 - two**2) / (2 * one * far)
        knee = start + along * one * cos + side * one * np.sqrt(max(0, 1 - cos * cos))
        tip_now = start + along * far
        for name, origin, rest, now in ((upper, start, k - a, knee - start), (lower, knee, tip - k, tip_now - knee)):
            self.at[name][:3, :3] = frame(now, side + along * 1e-3) @ frame(rest, bind_pole).T @ bind[name][:3, :3]
            self.at[name][:3, 3] = origin
        return tip_now

    def hand(self, side, target, elbow=(0.6, -0.5, -0.6), fingers=(0, -1, 0.2), palm=(-1, 0, 0)):
        """Puts a hand somewhere. Directions are given for the left and mirrored for the right."""
        s = 1 if side == "L" else -1
        mirror = lambda v: np.array([v[0] * s, v[1], v[2]], float)
        wrist = self.rig.bind[f"Wrist.{side}"]
        at = self.limb(f"UpperArm.{side}", f"LowerArm.{side}", None, mirror(target), mirror(elbow), (0, 0, -1), wrist[:3, 3])
        self.at[f"Wrist.{side}"][:3, 3] = at
        self.at[f"Wrist.{side}"][:3, :3] = frame(mirror(fingers), mirror(palm)) @ frame((s, 0, 0), (0, -1, 0)).T @ wrist[:3, :3]
        self.hold()
        return self

    def foot(self, side, target, knee=(0.15, 0.1, 1), pitch=0, out=8):
        """Puts an ankle somewhere, the sole turned down by `pitch`."""
        s = 1 if side == "L" else -1
        rest = self.rig.bind[f"Foot.{side}"]
        ankle = np.array([self.rig.bind[f"LowerLeg.{side}"][0, 3], 0.09, 0.055])
        at = self.limb(f"UpperLeg.{side}", f"LowerLeg.{side}", None, (target[0] * s, target[1], target[2]), (knee[0] * s, knee[1], knee[2]), (0, 0, 1), ankle)
        r = around(Y, out * s) @ around(X, pitch)
        self.at[f"Foot.{side}"][:3, :3] = r @ rest[:3, :3]
        self.at[f"Foot.{side}"][:3, 3] = at + r @ (rest[:3, 3] - ankle)
        return self


def sit(p, style, phase):
    """On a seat 0.47 high, the root of the figure under the hips. Breathing comes from the standing pose."""
    hip = (p.at["UpperLeg.L"][:3, 3] + p.at["UpperLeg.R"][:3, 3]) / 2
    p.move(np.array([0, 0.56, 0]) - hip)
    p.bend({"lady": 26, "man": 12, "teller": 9, "girl": 7}.get(style, 6), {"lady": -10}.get(style))
    for side in "LR":
        p.foot(side, (0.1, 0.09, 0.42), knee=(0.12, 1, 1), out=6)
        if style == "teller":
            p.hand(side, (0.2, 0.88, 0.36), elbow=(1, -0.5, -0.3), fingers=(-0.35, 0.1, 1), palm=(-0.5, -1, 0.1))
        elif style in ("lady", "girl"):
            p.hand(side, (0.075, 0.72, 0.24), elbow=(1, -0.3, -0.5), fingers=(-0.65, -0.35, 1), palm=(-0.3, -1, 0))
        else:
            p.hand(side, (0.15, 0.71, 0.3), elbow=(1, -0.2, -0.6), fingers=(-0.1, -0.35, 1), palm=(-0.1, -1, 0))
    return p


def crouch(p, phase, creeping):
    """Low enough for a vent of one metre."""
    swing = np.sin(phase * 2 * np.pi) if creeping else 0
    hip = (p.at["UpperLeg.L"][:3, 3] + p.at["UpperLeg.R"][:3, 3]) / 2
    p.move(np.array([0, 0.25 + 0.015 * abs(swing), -0.2]) - hip)
    p.bend(74, -70)
    for side, s in (("L", 1), ("R", -1)):
        lift = max(0, np.cos(phase * 2 * np.pi) * s) * 0.07 if creeping else 0
        ahead = (0.2 * s * swing if creeping else (0.1 if side == "L" else -0.1)) + 0.02
        p.foot(side, (0.12, 0.1 + lift, ahead), knee=(0.16, 0.4, 1), pitch=0 if ahead > 0 else 22, out=14)
    p.hand("R", (0.2, 0.36, 0.44), elbow=(0.9, -0.3, -0.4), fingers=(-0.1, 0, 1), palm=(-1, 0, 0))
    p.hand("L", (0.19, 0.2, 0.42 + 0.08 * swing), elbow=(1, 0.2, -0.4), fingers=(-0.2, -0.7, 1), palm=(-0.2, -1, 0))
    return p


def jump(p):
    p.move(np.array([0, 0.04, 0])).bend(14)
    p.foot("L", (0.12, 0.3, 0.16), pitch=20)
    p.foot("R", (0.12, 0.2, -0.16), pitch=38)
    for side in "LR":
        p.hand(side, (0.42, 1.2, 0.18), elbow=(0.6, -1, -0.3), fingers=(0.4, -0.2, 1), palm=(0, -1, 0))
    return p


def lie(p):
    """On his belly, chin over the root, face forward, his free hand held out along the floor."""
    p.move(np.array([0, 0, 0]))
    pivot = p.rig.bind["Head"][:3, 3] + [0, 0, 0.05]
    r = around(X, 90)
    for m in p.at.values():
        m[:3, 3] = r @ (m[:3, 3] - pivot) + [0, 0.13, -0.05]
        m[:3, :3] = r @ m[:3, :3]
    p.turn("Chest", around(X, -14)).turn("Neck", around(X, -34)).turn("Head", around(X, -40))
    p.hand("L", (0.2, 0.03, 0.3), elbow=(1, 0.1, 0), fingers=(-0.15, 0.03, 1), palm=(0, -1, 0))
    p.hand("R", (0.3, 0.03, -0.02), elbow=(1, 0, -0.4), fingers=(-0.8, 0, 1), palm=(0, -1, 0))
    return p


def carry(p, style, clip, phase):
    """How somebody holds himself while standing and walking."""
    sway = np.sin(phase * 2 * np.pi)
    if style == "nurse":
        p.bend(3, 7)
        for side, up in (("L", 0.02), ("R", 0)):
            p.hand(side, (0.055, 1.05 + up, 0.235 + up), elbow=(1, -0.6, -0.5), fingers=(-1, -0.12, 0.25), palm=(-0.2, -0.4, -1))
    elif style == "doctor":
        # Stooped, his chin leading, the lantern held low in front so that it lights him from beneath.
        p.bend(15, -12)
        p.turn("Head", around(Z, 5))
        p.hand("L", (0.27, 0.95, 0.06 + 0.02 * sway), elbow=(0.7, 0, -1), fingers=(0.05, -1, 0.15), palm=(-1, 0, 0.3))
        p.hand("R", (0.27, 1.06 + 0.008 * sway, 0.33), elbow=(0.7, -1, -0.5), fingers=(-0.15, -0.35, 1), palm=(-0.9, -0.35, 0))
        p.hold(around(X, 5 * sway) @ around(Z, 4 * np.cos(phase * 2 * np.pi)))
    elif style == "strongman":
        if clip == "Idle":
            for side in "LR":
                p.hand(side, (0.24, 1.07, 0.075), elbow=(1, -0.1, -0.35), fingers=(-0.75, -0.55, 0.5), palm=(-0.6, 0.1, -0.7))
        else:
            for side, s in (("L", 1), ("R", -1)):
                p.turn(f"UpperArm.{side}", around(Z, 14 * s))
    elif style == "ringmaster" and clip == "Idle":
        p.bend(-4)
        p.hand("R", (0.075, 1.27, 0.2), elbow=(1, -0.9, -0.2), fingers=(-0.8, 0.55, 0.1), palm=(-0.2, 0, -1))
        p.hand("L", (0.225, 1.03, -0.06), elbow=(1, 0.1, -0.7), fingers=(-1, -0.25, -0.35), palm=(0, 0, 1))
    elif style == "clown":
        p.turn("Head", around(Z, 7))
        for side, s in (("L", 1), ("R", -1)):
            if clip == "Idle":
                p.hand(side, (0.36, 1.0, 0.12), elbow=(0.5, 0, -1), fingers=(0.75, -0.35, 0.6), palm=(0, -1, 0.1))
    elif style == "patient":
        p.bend(8)
    return p


# --- building

class Writer:
    def __init__(self):
        self.blob, self.views, self.accessors = bytearray(), [], []

    def add(self, values, component, kind, target=None, normalized=False, bounds=False):
        """Elements are padded to four bytes, which vertex data must be."""
        values = np.asarray(values, TYPES[component])
        size = values.itemsize * values.shape[1]
        pad = -size % 4 if target == 34962 else 0
        data = b"".join(row.tobytes() + b"\0" * pad for row in values) if pad else values.tobytes()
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
            accessor["min"], accessor["max"] = values.min(0).tolist(), values.max(0).tolist()
        self.accessors.append(accessor)
        return len(self.accessors) - 1


def write(path, doc, out):
    doc = {"asset": {"version": "2.0"}, "scene": 0, **doc, "accessors": out.accessors, "bufferViews": out.views, "buffers": [{"byteLength": len(out.blob)}]}
    doc["extensionsUsed"] = doc["extensionsRequired"] = ["KHR_mesh_quantization"]
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    path.write_bytes(
        struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(text) + 8 + len(out.blob))
        + struct.pack("<I4s", len(text), b"JSON") + text
        + struct.pack("<I4s", len(out.blob), b"BIN\0") + bytes(out.blob)
    )


def smooth(points, normals):
    """Shares the shading between faces that meet at a gentle angle."""
    keys = np.unique(np.round(points * 2000).astype(int), axis=0, return_inverse=True)[1].ravel()
    order = np.argsort(keys, kind="stable")
    out = normals.copy()
    for group in np.split(order, np.flatnonzero(np.diff(keys[order])) + 1):
        near = normals[group] @ normals[group].T > 0.3
        total = near @ normals[group]
        out[group] = total / np.maximum(np.linalg.norm(total, axis=1, keepdims=True), 1e-6)
    return out


def part(file, rig, idle, primitive):
    """Points, normals, bones and weights of a piece of somebody, with the fingers bent the way they hang at rest."""
    at = primitive["attributes"]
    points = file.rows(at["POSITION"]) @ TURN[:3, :3].T
    normals = file.rows(at["NORMAL"]) @ (TURN[:3, :3].T / 100)
    joints, weights = file.rows(at["JOINTS_0"]).astype(int), file.rows(at["WEIGHTS_0"]).astype(float)
    weights /= weights.sum(1, keepdims=True)
    p, n = np.zeros_like(points), np.zeros_like(normals)
    slot = np.zeros_like(joints)
    for index, name in enumerate(rig.names):
        used = (joints == index) & (weights > 0)
        if not used.any():
            continue
        bone, move = name, np.eye(4)
        if name not in BONES:
            assert name[:-3] in ("Index", "Middle", "Ring", "Pinky", "Thumb"), name
            bone = "Wrist" + name[-2:]
            move = rig.bind[bone] @ np.linalg.inv(idle[bone]) @ idle[name] @ np.linalg.inv(rig.bind[name])
        slot[used] = BONES.index(bone)
        rows, columns = np.nonzero(used)
        w = weights[rows, columns][:, None]
        np.add.at(p, rows, w * (points[rows] @ move[:3, :3].T + move[:3, 3]))
        np.add.at(n, rows, w * (normals[rows] @ move[:3, :3].T))
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
    index = file.rows(primitive["indices"])[:, 0]
    return p[index], n[index], slot[index], weights[index]


def bulk(points):
    """The strongman: arms, chest and neck thickened around their bones."""
    x, y, z = points.T
    arm = np.clip((abs(x) - 0.12) / 0.12, 0, 1) * np.clip((0.6 - abs(x)) / 0.08, 0, 1) * (y > 1.25)
    swell = 1 + arm * (0.5 + 0.3 * np.exp(-(((abs(x) - 0.25) / 0.06) ** 2)) + 0.2 * np.exp(-(((abs(x) - 0.42) / 0.06) ** 2)))
    y = 1.425 + (y - 1.425) * swell
    z = 0.055 + (z - 0.055) * swell
    trunk = np.clip((y - 0.98) / 0.2, 0, 1) * np.clip((1.56 - y) / 0.08, 0, 1) * np.clip((0.3 - abs(x)) / 0.1, 0, 1)
    x = x * (1 + 0.3 * trunk)
    z = 0.05 + (z - 0.05) * (1 + 0.32 * trunk)
    neck = np.clip((y - 1.45) / 0.05, 0, 1) * np.clip((1.62 - y) / 0.05, 0, 1) * (abs(x) < 0.1)
    x = x * (1 + 0.28 * neck)
    z = z * (1 + 0.2 * neck)
    leg = np.clip((0.95 - y) / 0.2, 0, 1) * np.clip((y - 0.1) / 0.15, 0, 1)
    x = x + np.sign(x) * (abs(x) - 0.1) * 0.3 * leg
    z = 0.04 + (z - 0.04) * (1 + 0.28 * leg)
    return np.stack([x, y, z], 1)


def tuck(points):
    """Trousers that go into boots."""
    x, y, z = points.T
    inside = np.clip((0.56 - y) / 0.06, 0, 1) * np.clip((y - 0.05) / 0.1, 0, 1)
    middle = np.sign(x) * 0.128
    return np.stack([x + (middle - x) * 0.5 * inside, y, z + (0.045 - z) * 0.5 * inside], 1)


def person(name, style, parts, source, target):
    files = {f: File(source / f) for f, _, _ in parts}
    rigs = {f: Rig(file) for f, file in files.items()}
    main = parts[1][0]
    rig = rigs[main]
    idle = rig.clip("Idle_Neutral")
    out = Writer()
    roles = {}
    for file, which, names in parts:
        node = next(n for n in files[file].nodes if "mesh" in n and n["name"].endswith(which) or "mesh" in n and which == "Legs" and n["name"].endswith("Pants"))
        relaxed = rigs[file].clip("Idle_Neutral")[0]
        for primitive in files[file].doc["meshes"][node["mesh"]]["primitives"]:
            role = names.get(files[file].doc["materials"][primitive["material"]]["name"])
            if role:
                roles.setdefault(role, []).append(part(files[file], rigs[file], relaxed, primitive))
    # Smoothed all together, so no seam shows where two materials meet.
    everything = [np.concatenate(c) for c in zip(*(p for list_ in roles.values() for p in list_))]
    # The originals have the hands of a giant.
    for side, bone in ((1, "Wrist.L"), (-1, "Wrist.R")):
        held = everything[3] * (everything[2] == BONES.index(bone))
        wrist = rig.bind[bone][:3, 3]
        everything[0] += (wrist - everything[0]) * 0.16 * held.sum(1, keepdims=True)
    if style == "strongman":
        everything[0] = bulk(everything[0])
    if style == "ringmaster":
        everything[0] = tuck(everything[0])
    everything[1] = smooth(everything[0], everything[1])
    primitives, start, faces = [], 0, 0
    for role, list_ in roles.items():
        count = sum(len(p[0]) for p in list_)
        points, normals, joints, weights = (c[start : start + count] for c in everything)
        start += count
        faces += count // 3
        packed = np.round(weights * 255).astype(int)
        packed[np.arange(count), packed.argmax(1)] += 255 - packed.sum(1)
        joints = np.where(packed > 0, joints, 0)
        row = np.concatenate([np.round(points * 20000).astype(int), np.clip(np.round(normals * 127), -127, 127).astype(int), joints, packed], 1)
        _, first, index = np.unique(row, axis=0, return_index=True, return_inverse=True)
        primitives.append({
            "material": len(primitives),
            "attributes": {
                "POSITION": out.add(points[first], 5126, "VEC3", 34962, bounds=True),
                "NORMAL": out.add(row[first, 3:6], 5120, "VEC3", 34962, normalized=True),
                "JOINTS_0": out.add(joints[first], 5121, "VEC4", 34962),
                "WEIGHTS_0": out.add(packed[first], 5121, "VEC4", 34962, normalized=True),
            },
            "indices": out.add(index.reshape(-1, 1), 5123, "SCALAR", 34963),
        })

    pose = lambda frame: Pose(rig, frame)
    loop = lambda frames: [(f, i / (len(frames) - 1)) for i, f in enumerate(frames)]
    slow = idle[::4]
    clips = {"Idle": (FPS / 4, [carry(pose(f), style, "Idle", t) for f, t in loop(slow)])}
    if style in ("player", "clown", "strongman", "ringmaster", "doctor", "nurse"):
        clips["Walk"] = (FPS, [carry(pose(f), style, "Walk", t) for f, t in loop(rig.clip("Walk"))])
    if style == "player":
        clips["Run"] = (FPS, [pose(f) for f in rig.clip("Run")])
        clips["Jump"] = (1, [jump(pose(idle[0])), jump(pose(idle[0])).move(np.array([0, 0.01, 0]))])
        clips["Crouch"] = (FPS / 4, [crouch(pose(f), t, False) for f, t in loop(slow)])
        clips["Creep"] = (20, [crouch(pose(idle[0]), i / 20, True) for i in range(21)])
    if style in ("teller", "lady", "man", "girl"):
        clips = {"SitDown": (FPS / 4, [sit(pose(f), style, t) for f, t in loop(slow)])}
    if style == "patient":
        clips["Lie"] = (FPS / 4, [lie(pose(f)) for f in slow])

    up = {b: rig.up[b] if rig.up[b] in BONES else None for b in BONES}
    local = lambda at, bone: np.linalg.inv(at[up[bone]]) @ at[bone] if up[bone] else at[bone]
    nodes = [{"name": b, "translation": [], "rotation": []} for b in BONES]
    for i, bone in enumerate(BONES):
        rest = local(rig.bind, bone)
        nodes[i]["translation"], nodes[i]["rotation"] = rest[:3, 3].round(5).tolist(), quaternion(rest).round(6).tolist()
        children = [BONES.index(b) for b in BONES if up[b] == bone]
        if children:
            nodes[i]["children"] = children
    nodes.append({"name": "Figure", "mesh": 0, "skin": 0})

    animations = []
    for clip, (rate, frames) in clips.items():
        times = out.add([[i / rate] for i in range(len(frames))], 5126, "SCALAR", bounds=True)
        still = out.add([[0]], 5126, "SCALAR", bounds=True)
        samplers, channels = [], []
        for i, bone in enumerate(BONES):
            steps = [local(f.at, bone) for f in frames]
            turns = [quaternion(m) for m in steps]
            for a, b in zip(turns, turns[1:]):
                if np.dot(a, b) < 0:
                    b *= -1
            for path, values, rest in (("rotation", np.array(turns), nodes[i]["rotation"]), ("translation", np.array([m[:3, 3] for m in steps]), nodes[i]["translation"])):
                fixed = np.abs(values - values[0]).max() < 1e-3
                # Every clip has to say where a joint is, or what the clip before it said would stay.
                if path == "translation" and fixed and bone not in ("Root", "Body", "Foot.L", "Foot.R"):
                    continue
                if fixed:
                    values = values[:1]
                sampler = {"input": still if fixed else times, "interpolation": "LINEAR"}
                sampler["output"] = out.add(np.round(values * 32767), 5122, "VEC4", normalized=True) if path == "rotation" else out.add(values, 5126, "VEC3")
                samplers.append(sampler)
                channels.append({"sampler": len(samplers) - 1, "target": {"node": i, "path": path}})
        animations.append({"name": clip, "samplers": samplers, "channels": channels})

    inverse = np.stack([np.linalg.inv(rig.bind[b]).T.ravel() for b in BONES])
    roots = [BONES.index(b) for b in BONES if not up[b]] + [len(nodes) - 1]
    write(target / f"{name}.glb", {
        "scenes": [{"nodes": roots}], "nodes": nodes, "meshes": [{"primitives": primitives}],
        "materials": [{"name": role} for role in roles],
        "skins": [{"joints": list(range(len(BONES))), "inverseBindMatrices": out.add(inverse, 5126, "MAT4")}],
        "animations": animations,
    }, out)
    return faces


def dog(source, target):
    """Only what the game plays of the pug, with normals and weights in bytes."""
    file = File(source / "quaternius-animals/Pug.gltf")
    doc, out = file.doc, Writer()
    for mesh in doc["meshes"]:
        for primitive in mesh["primitives"]:
            old = primitive["attributes"]
            weights = file.rows(old["WEIGHTS_0"])
            packed = np.round(weights / weights.sum(1, keepdims=True) * 255).astype(int)
            packed[np.arange(len(packed)), packed.argmax(1)] += 255 - packed.sum(1)
            primitive["attributes"] = {
                "POSITION": out.add(file.rows(old["POSITION"]), 5126, "VEC3", 34962, bounds=True),
                "NORMAL": out.add(np.clip(np.round(file.rows(old["NORMAL"]) * 127), -127, 127), 5120, "VEC3", 34962, normalized=True),
                "JOINTS_0": out.add(file.rows(old["JOINTS_0"]), 5121, "VEC4", 34962),
                "WEIGHTS_0": out.add(packed, 5121, "VEC4", 34962, normalized=True),
            }
            primitive["indices"] = out.add(file.rows(primitive["indices"]), 5123, "SCALAR", 34963)
    for skin in doc["skins"]:
        skin["inverseBindMatrices"] = out.add(file.rows(skin["inverseBindMatrices"]), 5126, "MAT4")
    doc["animations"] = [a for a in doc["animations"] if a["name"] in ("Idle", "Walk")]
    for animation in doc["animations"]:
        samplers, channels = [], []
        for channel in animation["channels"]:
            sampler = animation["samplers"][channel["sampler"]]
            keys, values = file.rows(sampler["input"]), file.rows(sampler["output"])
            if channel["target"]["path"] == "scale" and np.abs(values - 1).max() < 1e-3:
                continue
            if np.abs(values - values[0]).max() < 1e-5:
                keys, values = keys[:1], values[:1]
            samplers.append({"input": out.add(keys, 5126, "SCALAR", bounds=True), "output": out.add(values, 5126, "VEC4" if values.shape[1] == 4 else "VEC3"), "interpolation": "LINEAR"})
            channels.append({"sampler": len(samplers) - 1, "target": channel["target"]})
        animation["samplers"], animation["channels"] = samplers, channels
    write(target / "pug.glb", {k: doc[k] for k in ("scenes", "nodes", "meshes", "materials", "skins", "animations")}, out)


def build(job):
    name, source, target = job
    faces = dog(source, target) if name == "pug" else person(name, *PEOPLE[name], source, target)
    return f"{name}: {(target / f'{name}.glb').stat().st_size // 1024} KiB, {faces or '-'} triangles"


if __name__ == "__main__":
    source = pathlib.Path(sys.argv[1])
    target = pathlib.Path(__file__).resolve().parent.parent / "public" / "models" / "characters"
    target.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[2:] or [*PEOPLE, "pug"]
    with multiprocessing.Pool(4) as pool:
        for line in pool.imap(build, [(name, source, target) for name in wanted]):
            print(line)
