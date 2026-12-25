"""Écrit des fichiers GLB compacts à partir de mailles Blender : positions et UV sur 16 bits, images WebP ou PNG incluses."""
import json
import struct

import numpy as np

OCTET, COURT, MOT, FLOTTANT = 5120, 5123, 5125, 5126


def tableaux(me, uv=None, couleur=None, repere=None, choix=None):
    """Triangles d'une maille, repère glTF (y vers le haut). choix : numéros de matière à garder. Renvoie un dictionnaire de tableaux."""
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    coins, mats = np.empty(n * 3, np.int64), np.empty(n, np.int32)
    me.loop_triangles.foreach_get("loops", coins)
    me.loop_triangles.foreach_get("material_index", mats)
    if choix is not None:
        coins = coins.reshape(-1, 3)[np.isin(mats, choix)].ravel()
    if not len(coins):
        return None
    som = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get("vertex_index", som)
    pos, nor = np.empty(len(me.vertices) * 3, np.float32), np.empty(len(me.loops) * 3, np.float32)
    me.vertices.foreach_get("co", pos)
    me.corner_normals.foreach_get("vector", nor)
    pos, nor = pos.reshape(-1, 3)[som[coins]], nor.reshape(-1, 3)[coins]
    if repere is not None:
        m = np.array(repere, np.float32)
        pos, nor = pos @ m[:3, :3].T + m[:3, 3], nor @ np.linalg.inv(m[:3, :3])
        nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
    ax = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    cols = [ax(pos), ax(nor)]
    if uv:
        t = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers[uv].data.foreach_get("uv", t)
        t = t.reshape(-1, 2)[coins]
        cols.append(np.stack([t[:, 0], 1 - t[:, 1]], 1))
    if couleur:
        c = np.empty(len(me.loops) * 4, np.float32)
        me.color_attributes[couleur].data.foreach_get("color", c)
        cols.append(c.reshape(-1, 4)[coins][:, :3])
    tout = np.concatenate(cols, 1).astype(np.float32)
    _, prem, inv = np.unique(np.round(tout, 5), axis=0, return_index=True, return_inverse=True)
    # garder l'ordre d'apparition : meilleur pour le cache des cartes graphiques
    ordre = np.argsort(prem)
    rang = np.empty_like(ordre)
    rang[ordre] = np.arange(len(ordre))
    u, out, k = tout[prem[ordre]], {"index": rang[inv.ravel()]}, 6
    out["pos"], out["nor"] = u[:, :3], u[:, 3:6]
    if uv:
        out["uv"], k = u[:, k:k + 2], k + 2
    if couleur:
        out["col"] = u[:, k:k + 3]
    return out


class Glb:
    def __init__(self, auteur="Zarkesh"):
        self.bin, self.ext = bytearray(), set()
        self.j = {"asset": {"version": "2.0", "generator": auteur}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "materials": []}

    def _vue(self, octets, cible=None, pas=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {"buffer": 0, "byteOffset": len(self.bin), "byteLength": len(octets)}
        if cible:
            v["target"] = cible
        if pas:
            v["byteStride"] = pas
        self.bin += octets
        self.j["bufferViews"].append(v)
        return len(self.j["bufferViews"]) - 1

    def _acces(self, a, genre, forme, cible, normalise=False, bornes=False):
        a = np.ascontiguousarray(a)
        x = a
        taille = a.itemsize * (a.shape[1] if a.ndim > 1 else 1)
        if cible == 34962 and taille % 4:  # glTF aligne chaque sommet sur 4 octets
            manque = (4 - taille % 4) // a.itemsize
            x = np.concatenate([a, np.zeros((len(a), manque), a.dtype)], 1)
            taille += manque * a.itemsize
        d = {"bufferView": self._vue(x.tobytes(), cible, taille if cible == 34962 else None), "componentType": genre, "count": len(a), "type": forme}
        if normalise:
            d["normalized"] = True
        if bornes:
            d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
        self.j["accessors"].append(d)
        return len(self.j["accessors"]) - 1

    def image(self, chemin, repete=False):
        """Ajoute une image ; renvoie le numéro de texture."""
        webp = chemin.lower().endswith(".webp")
        self.j.setdefault("images", []).append({"bufferView": self._vue(open(chemin, "rb").read()), "mimeType": "image/webp" if webp else "image/jpeg" if chemin.lower().endswith("jpg") else "image/png"})
        enr = 10497 if repete else 33071
        self.j.setdefault("samplers", []).append({"magFilter": 9729, "minFilter": 9987, "wrapS": enr, "wrapT": enr})
        i, t = len(self.j["images"]) - 1, {"sampler": len(self.j["samplers"]) - 1}
        if webp:
            self.ext.add("EXT_texture_webp")
            t["extensions"] = {"EXT_texture_webp": {"source": i}}
        else:
            t["source"] = i
        self.j.setdefault("textures", []).append(t)
        return len(self.j["textures"]) - 1

    def matiere(self, nom, **p):
        for e in p.get("extensions", {}):
            self.ext.add(e)
        self.j["materials"].append({"name": nom, **p})
        return len(self.j["materials"]) - 1

    def objet(self, nom, parties, normales=True, compact=False):
        """parties : liste de (tableaux, numéro de matière)."""
        parties = [q for q in parties if q[0]]
        prims, noeud = [], {"name": nom, "mesh": len(self.j["meshes"])}
        if compact:
            bas = np.min([t["pos"].min(0) for t, _ in parties], 0)
            etendue = max(float(np.max([t["pos"].max(0) for t, _ in parties], 0).max() * 0 + np.max(np.max([t["pos"].max(0) for t, _ in parties], 0) - bas)), 1e-6)
            noeud["translation"], noeud["scale"] = [float(v) for v in bas], [etendue] * 3
            self.ext.add("KHR_mesh_quantization")
        for t, m in parties:
            a = {}
            if compact:
                a["POSITION"] = self._acces(np.round((t["pos"] - bas) / etendue * 65535).astype(np.uint16), COURT, "VEC3", 34962, True, True)
            else:
                a["POSITION"] = self._acces(t["pos"].astype(np.float32), FLOTTANT, "VEC3", 34962, False, True)
            if normales:
                a["NORMAL"] = self._acces(np.round(np.clip(t["nor"], -1, 1) * 127).astype(np.int8), OCTET, "VEC3", 34962, True) if compact else self._acces(t["nor"].astype(np.float32), FLOTTANT, "VEC3", 34962)
            if "uv" in t:
                a["TEXCOORD_0"] = self._acces(np.round(np.clip(t["uv"], 0, 1) * 65535).astype(np.uint16), COURT, "VEC2", 34962, True) if compact else self._acces(t["uv"].astype(np.float32), FLOTTANT, "VEC2", 34962)
            if "col" in t:
                a["COLOR_0"] = self._acces(np.round(np.clip(t["col"], 0, 1) * 65535).astype(np.uint16), COURT, "VEC3", 34962, True)
            i = t["index"]
            court = len(t["pos"]) < 65535
            prims.append({"attributes": a, "indices": self._acces(i.astype(np.uint16 if court else np.uint32), COURT if court else MOT, "SCALAR", 34963), "material": m})
        self.j["meshes"].append({"name": nom, "primitives": prims})
        self.j["nodes"].append(noeud)
        self.j["scenes"][0]["nodes"].append(len(self.j["nodes"]) - 1)

    def ecrit(self, chemin):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.j["buffers"] = [{"byteLength": len(self.bin)}]
        if self.ext:
            self.j["extensionsUsed"] = sorted(self.ext)
            requis = sorted(self.ext & {"KHR_mesh_quantization", "EXT_texture_webp"})
            if requis:
                self.j["extensionsRequired"] = requis
        t = json.dumps(self.j, separators=(",", ":"), ensure_ascii=False).encode()
        t += b" " * (-len(t) % 4)
        with open(chemin, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(self.bin)))
            f.write(struct.pack("<II", len(t), 0x4E4F534A) + t)
            f.write(struct.pack("<II", len(self.bin), 0x004E4942) + bytes(self.bin))
        return 28 + len(t) + len(self.bin)
