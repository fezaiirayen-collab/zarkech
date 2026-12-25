"""Modèles 3D de la table Zelie, un fichier GLB par verre.

    blender --background --factory-startup --python tools/blender/exporter.py

Le verre est écrit en transparence simple, comprise par tous les téléphones (réalité augmentée). Sur le site, src/lib/verre.js
lit la teinte notée dans chaque matière (« teinte ») et la transforme en vrai verre teinté.
Un téléphone ne calcule pas la réfraction, qui montre la tranche de la vitre à travers sa face : un fin liseré la remplace.
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import zelie  # noqa: E402
from glb import Glb, tableaux  # noqa: E402

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(os.path.dirname(os.path.dirname(ICI)), "public", "assets", "models", "table-basse-zelie")
TAILLE = "110x60"
zelie.LISERE = 0.0028  # mesuré sur les photos calculées par Cycles
# couleur et opacité du verre quand l'appareil ne sait que superposer : réglées pour approcher la teinte réelle sur fond clair
SIMPLE = {"ambre": ((0.190, 0.057, 0.003), 0.76), "clair": ((0.62, 0.74, 0.70), 0.20)}


def texture_leopard(chemin, couleur, opacite, large=1650):
    """Encre noire opaque, verre entre les taches."""
    src = bpy.data.images.load(os.path.join(ICI, "leopard.png"))
    haut = round(large * zelie.P / zelie.L)
    src.scale(large, haut)
    m = np.empty(large * haut * 4, np.float32)
    src.pixels.foreach_get(m)
    k = m.reshape(-1, 4)[:, :1]
    enc = lambda v: np.where(np.asarray(v) <= 0.0031308, np.asarray(v) * 12.92, 1.055 * np.asarray(v) ** (1 / 2.4) - 0.055)
    px = np.concatenate([enc(couleur)[None] * (1 - k) + enc((0.010, 0.0085, 0.0075))[None] * k, opacite * (1 - k) + k], 1).astype(np.float32)
    im = bpy.data.images.new("t", large, haut, alpha=True)
    im.alpha_mode = "STRAIGHT"
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw, im.file_format = chemin, "PNG"
    im.save()
    bpy.data.images.remove(im), bpy.data.images.remove(src)


if __name__ == "__main__":
    os.makedirs(SORTIE, exist_ok=True)
    for cle, f in zelie.FINITIONS.items():
        bpy.ops.wm.read_factory_settings(use_empty=True)
        v, (coul, alpha) = zelie.VERRES[f["verre"]], SIMPLE[f["verre"]]
        mats = [bpy.data.materials.new(n) for n in ("verre", "chant", "patin")]
        G = Glb()
        base = {"alphaMode": "BLEND", "extras": {"teinte": list(v["T"]), "opacite": alpha}}
        verre = G.matiere(f"verre-{f['verre']}", pbrMetallicRoughness={"baseColorFactor": [*coul, alpha], "metallicFactor": 0, "roughnessFactor": 0.04}, **base)
        chant = G.matiere(f"chant-{f['verre']}", pbrMetallicRoughness={"baseColorFactor": [*v["chant"], 1], "metallicFactor": 0, "roughnessFactor": 0.18})
        patin = G.matiere("patin", pbrMetallicRoughness={"baseColorFactor": [0.25, 0.24, 0.23, 1], "metallicFactor": 0, "roughnessFactor": 0.7})
        dessus = verre
        if f["leopard"]:
            t = os.path.join(bpy.app.tempdir, f"{cle}.png")
            texture_leopard(t, coul, alpha)
            dessus = G.matiere(f"verre-{f['verre']}-leopard", pbrMetallicRoughness={"baseColorTexture": {"index": G.image(t)}, "metallicFactor": 0, "roughnessFactor": 0.04}, **base)
        for o in zelie.pieces(*mats):
            me = o.data
            if o.name.startswith("patin"):
                G.objet(o.name, [(tableaux(me), patin)])
                continue
            plateau = o.name.startswith("plateau")
            if plateau and f["leopard"]:
                uv = me.uv_layers.new(name="UVMap").data
                for b in me.loops:
                    x, y, _ = me.vertices[b.vertex_index].co
                    uv[b.index].uv = (x / zelie.L + 0.5, y / zelie.P + 0.5)
            G.objet(o.name, [(tableaux(me, uv="UVMap" if plateau and f["leopard"] else None, choix=[0]), dessus if plateau else verre), (tableaux(me, choix=[1]), chant)])
        n = G.ecrit(os.path.join(SORTIE, f"{TAILLE}--{cle}.glb"))
        print(f"{TAILLE}--{cle}.glb : {n / 1024:.0f} Ko")
