"""One place: its shapes, its lamps, the baked light, and the file the game reads.

The file (src/client/art/<name>.glb.gz) holds a few meshes, all in one look (ui/place.ts has its material):
  near     what stands round the crowd's floor (it throws and takes the key light's shadow)
  air      what hangs over it (wires, bulbs, paper lanterns): it throws no shadow
  far      the view behind it, only seen when the camera comes down low
  others   what moves (a boat, a wheel, a train), each about its own middle
Every point has its colour (COLOR_0: the square root of linear light, and in the alpha how open the air is
over it) and its light by night (COLOR_1: the square root of what it gives off and what the place's lamps
throw on it, over NIGHT, and in the alpha when it twinkles). The lamps go along too (extras), so the game can light the people with
them, the halos round the lights (points: COLOR_0 is the glow's, its alpha how wide over HALO; TEXCOORD_0
its phase), and a small picture of the floor: the lamps' pools of light, and the soft dark round
everything that stands on it.
"""

from __future__ import annotations

import gzip
import io
import json
import struct
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

import kit as K

HERE = Path(__file__).resolve().parent
ART = HERE.parents[1] / "src" / "client" / "art"
BAKE = Path(tempfile.gettempdir()) / "hide-crowd-bake"
#: the brightest night light a point can have
NIGHT = 4.0
#: the widest halo
HALO = 6.0
#: the floor's picture: from where to where (scene units), and its cells
FLOOR = (-15.0, -13.0, 15.0, 7.0)
CELLS = (240, 160)


class Place:
    def __init__(self, name: str):
        self.name = name
        self.parts: dict[str, list[K.Shape]] = {"near": [], "air": [], "far": []}
        self.pivots: dict[str, tuple[float, float, float]] = {}
        self.lamps: list[dict] = []

    def add(self, *shapes: K.Shape, to="near") -> None:
        self.parts.setdefault(to, []).extend(shapes)

    def mover(self, name: str, pivot, *shapes: K.Shape) -> None:
        """Something that moves by itself: its shapes made about its own middle, standing at `pivot`."""
        self.pivots[name] = tuple(float(v) for v in pivot)
        self.add(*shapes, to=name)

    def lamp(self, x, y, z, color="#ffcf8f", power=6.0, reach=7.0, skip=0.3, soft=0.12, aim=None, wide=(40, 62), people=True) -> None:
        """A light by night. `skip`: its own globe doesn't shade it; `aim` and `wide` (degrees, inner and outer): a spotlight; `people`: strong and near enough to show on the crowd."""
        c = K.light(color) * power
        self.lamps.append({"at": (x, y, z), "color": c, "reach": reach, "skip": skip, "soft": soft, "aim": (0, -1, 0) if aim is None else tuple(K.unit(np.array(aim, float))), "inner": np.cos(np.radians(wide[0])) if aim is not None else -2.0, "outer": np.cos(np.radians(wide[1])) if aim is not None else -2.0, "people": people})

    # ---------- the light ----------
    def bake(self, rays=72, lamp_rays=6, reach=1.7) -> dict:
        if not BAKE.exists() or BAKE.stat().st_mtime < (HERE / "bake.c").stat().st_mtime:
            subprocess.run(["cc", "-O3", "-march=native", "-ffast-math", "-fopenmp", str(HERE / "bake.c"), "-lm", "-o", str(BAKE)], check=True)
        order = list(self.parts)
        shapes = {}
        for name in order:
            shape = K.join(self.parts[name])
            if name in self.pivots:
                shape = shape.at(*self.pivots[name])
            shapes[name] = shape
        whole = K.join([shapes[n] for n in order])
        assert np.isfinite(whole.p).all() and np.isfinite(whole.n).all(), "a shape has a hole in its sums"
        # (the floor itself throws its dark up onto what stands on it)
        ground = np.array([(-60, 0, -9), (60, 0, -9), (60, 0, 30), (-60, 0, 30)], float)
        p = np.concatenate([whole.p, ground]).astype("<f4")
        n = np.concatenate([whole.n, np.tile([0, 1.0, 0], (4, 1))]).astype("<f4")
        m = len(whole.p)
        f = np.concatenate([whole.f, [(m, m + 2, m + 1), (m, m + 3, m + 2)]]).astype("<i4")
        lamps = np.array([[*l["at"], *l["color"], l["reach"], l["skip"], l["soft"], *l["aim"], l["inner"], l["outer"]] for l in self.lamps], "<f4").reshape(-1, 14)
        with tempfile.TemporaryDirectory() as room:
            there, back = Path(room) / "in.bin", Path(room) / "out.bin"
            there.write_bytes(struct.pack("<8i5f", len(p), len(f), len(lamps), *CELLS, rays, lamp_rays, 0, *FLOOR, reach) + p.tobytes() + n.tobytes() + f.tobytes() + lamps.tobytes())
            subprocess.run([str(BAKE), str(there), str(back)], check=True)
            data = np.frombuffer(back.read_bytes(), "<f4")
        cells = CELLS[0] * CELLS[1]
        ao, lit, floor_ao, floor_lit = np.split(data, np.cumsum([len(p), 3 * len(p), cells]))
        lit = lit.reshape(-1, 3)
        at, out = 0, {}
        for name in order:
            count = len(shapes[name].p)
            shape = shapes[name]
            night = shape.g + shape.c * lit[at : at + count]
            out[name] = (shape, ao[at : at + count], night)
            at += count
        return {"meshes": out, "floor_ao": floor_ao.reshape(CELLS[1], CELLS[0]), "floor_lit": floor_lit.reshape(CELLS[1], CELLS[0], 3)}

    # ---------- the file ----------
    def write(self, quick=False) -> Path:
        baked = self.bake(rays=24 if quick else 72, lamp_rays=2 if quick else 6)
        file = File()
        doc = file.json
        children, total = [], 0
        for name, (shape, ao, night) in baked["meshes"].items():
            if not len(shape.p):
                continue
            pivot = np.array(self.pivots.get(name, (0, 0, 0)))
            p = shape.p - pivot
            scale = max(1 / 640, float(np.abs(p).max()) / 32_000)
            # (in steps no eye tells apart: it packs much smaller)
            sq = lambda v, step=1: np.clip(np.round(np.sqrt(np.clip(v, 0, 1)) * 255 / step) * step, 0, 255)  # noqa: E731
            day = np.concatenate([sq(shape.c), np.clip(np.round(np.clip(ao, 0, 1) * 255 / 7) * 7, 0, 255)[:, None]], 1)
            dark = np.concatenate([sq(night / NIGHT, 5), np.round(np.clip(shape.t, 0, 1) * 25)[:, None] * 10], 1)
            q = np.concatenate([np.round(p / scale), np.round(shape.n * 42) * 3, day, dark], 1).astype(np.int64)
            used, first, index = np.unique(q, axis=0, return_index=True, return_inverse=True)
            faces = index.reshape(-1)[shape.f]
            faces = faces[(faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])]
            total += len(faces)
            wide = len(used) >= 65_535
            attributes = {
                "POSITION": file.put(used[:, 0:3], "<i2", "VEC3", target=34962, bounds=True),
                "NORMAL": file.put(used[:, 3:6], "i1", "VEC3", normalized=True, target=34962),
                "COLOR_0": file.put(used[:, 6:10], "u1", "VEC4", normalized=True, target=34962),
                "COLOR_1": file.put(used[:, 10:14], "u1", "VEC4", normalized=True, target=34962),
            }
            doc["meshes"].append({"name": name, "primitives": [{"attributes": attributes, "indices": file.put(faces.reshape(-1), "<u4" if wide else "<u2", "SCALAR", target=34963)}]})
            node = {"name": name, "mesh": len(doc["meshes"]) - 1, "scale": [scale] * 3}
            if pivot.any():
                node["translation"] = [float(v) for v in pivot]
            doc["nodes"].append(node)
            children.append(len(doc["nodes"]) - 1)
            print(f"  {name:12s} {len(used):6d} points {len(faces):6d} faces")
        halos = np.concatenate([np.concatenate([shape.h, np.zeros((len(shape.h), 1))], 1) for name, (shape, _, _) in baked["meshes"].items() if name not in self.pivots])
        if len(halos):
            scale = max(1 / 2000, float(np.abs(halos[:, :3]).max()) / 32_000)
            colors = np.concatenate([np.round(np.sqrt(np.clip(halos[:, 4:7] / NIGHT, 0, 1)) * 255), np.round(np.clip(halos[:, 3:4] / HALO, 0, 1) * 255)], 1)
            attributes = {
                "POSITION": file.put(np.round(halos[:, :3] / scale), "<i2", "VEC3", target=34962, bounds=True),
                "COLOR_0": file.put(colors, "u1", "VEC4", normalized=True, target=34962),
                "TEXCOORD_0": file.put(np.round(np.clip(halos[:, 7:9], 0, 1) * 65535), "<u2", "VEC2", normalized=True, target=34962),
            }
            doc["meshes"].append({"name": "halos", "primitives": [{"mode": 0, "attributes": attributes}]})
            doc["nodes"].append({"name": "halos", "mesh": len(doc["meshes"]) - 1, "scale": [scale] * 3})
            children.append(len(doc["nodes"]) - 1)
        lamps = [{"at": [round(float(v), 3) for v in l["at"]], "color": [round(float(v), 3) for v in l["color"]], "reach": l["reach"], **({"aim": [round(float(v), 3) for v in l["aim"]], "inner": round(float(l["inner"]), 4), "outer": round(float(l["outer"]), 4)} if l["outer"] > -1 else {})} for l in self.lamps if l["people"]]
        doc["nodes"].append({"name": self.name, "children": children, "extras": {"night": NIGHT, "halo": HALO, "lamps": lamps, "floor": {"area": list(FLOOR), "bright": self.floor_bright(baked["floor_lit"])}}})
        doc["scenes"][0]["nodes"] = [len(doc["nodes"]) - 1]
        out = ART / f"{self.name}.glb.gz"
        with tempfile.TemporaryDirectory() as room:
            raw, packed = Path(room) / "raw.glb", Path(room) / "packed.glb"
            file.save(raw)
            subprocess.run(["node", str(HERE / "pack.mjs"), str(raw), str(packed)], check=True)
            # (half the size again; Cloudflare doesn't press a .glb itself, so the page unpacks it: ui/place.ts)
            out.write_bytes(gzip.compress(packed.read_bytes(), 9, mtime=0))
        picture = self.floor_picture(baked)
        print(f"{out.name}: {out.stat().st_size / 1024:.0f} KB, {total} faces; {picture.name}: {picture.stat().st_size / 1024:.0f} KB; {len(self.lamps)} lamps, {len(halos)} halos")
        return out

    @staticmethod
    def floor_bright(lit) -> float:
        return round(float(max(0.5, np.quantile(lit, 0.9995))), 3)

    def floor_picture(self, baked) -> Path:
        """Top half: the lamps' light on the floor (square root, over `bright`); bottom half: how open the air is over it."""
        lit = np.sqrt(np.clip(baked["floor_lit"] / self.floor_bright(baked["floor_lit"]), 0, 1))
        ao = np.repeat(np.clip(baked["floor_ao"], 0, 1)[..., None], 3, -1)
        image = Image.fromarray(np.round(np.concatenate([lit, ao]) * 255).astype(np.uint8))
        out = ART / f"{self.name}-floor.webp"
        store = io.BytesIO()
        image.save(store, "WEBP", quality=84, method=6)
        out.write_bytes(store.getvalue())
        return out


class File:
    """A glTF file, built up piece by piece."""

    def __init__(self):
        self.bin = bytearray()
        self.json = {"asset": {"version": "2.0", "generator": "hide-crowd tools/places"}, "accessors": [], "bufferViews": [], "meshes": [], "nodes": [], "scenes": [{"nodes": [0]}], "scene": 0, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"]}

    def put(self, values, kind: str, size: str, normalized=False, target=None, bounds=False) -> int:
        code = {"i1": 5120, "u1": 5121, "<i2": 5122, "<u2": 5123, "<u4": 5125}[kind]
        rows = np.asarray(values).astype(kind).reshape(len(values), -1)
        width = rows.shape[1] * rows.dtype.itemsize
        pad = (-width) % 4 if target == 34962 else 0
        while len(self.bin) % 4:
            self.bin.append(0)
        start = len(self.bin)
        flat = np.frombuffer(rows.tobytes(), np.uint8).reshape(len(rows), width)
        self.bin += (np.pad(flat, ((0, 0), (0, pad))) if pad else flat).tobytes()
        view = {"buffer": 0, "byteOffset": start, "byteLength": len(self.bin) - start}
        if target:
            view["target"] = target
        if target == 34962:
            view["byteStride"] = width + pad
        self.json["bufferViews"].append(view)
        accessor = {"bufferView": len(self.json["bufferViews"]) - 1, "componentType": code, "count": rows.shape[0], "type": size}
        if normalized:
            accessor["normalized"] = True
        if bounds:
            accessor["min"], accessor["max"] = [x.item() for x in rows.min(0)], [x.item() for x in rows.max(0)]
        self.json["accessors"].append(accessor)
        return len(self.json["accessors"]) - 1

    def save(self, path: Path) -> None:
        while len(self.bin) % 4:
            self.bin.append(0)
        self.json["buffers"] = [{"byteLength": len(self.bin)}]
        text = json.dumps(self.json, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(self.bin)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(self.bin), b"BIN\0") + bytes(self.bin))
