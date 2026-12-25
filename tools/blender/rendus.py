"""Photos de la table Zelie, calculées avec Cycles (processeur).

    blender --background --factory-startup --python tools/blender/rendus.py -- DOSSIER [vue ...] [--finition ambre,...] [--px 1200] [--ech 160] [--fils 6]

Vues : scene, studio, face, detail. Chaque image est enregistrée en PNG dans DOSSIER ; une image déjà faite n'est pas recalculée.
La scène complète n'est calculée qu'une fois : pour les autres verres, seule la zone autour de la table est refaite.
En studio, le plateau est aussi photographié vide : en divisant l'une par l'autre, le fond devient le gris uni du site et l'ombre reste.
"""
import argparse
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import salon  # noqa: E402
import zelie  # noqa: E402
from formes import Matiere, maille, objet  # noqa: E402

VUE_SCENE = dict(place=(1.36, -2.02, 1.20), vise=(-0.17, 0.30, 0.535), focale=30, ouverture=2.8)
FOND = (0.855, 0.879, 0.879)  # #eef1f1, le fond des photos studio du site
ZONE = (0.22, 0.78, 0.10, 0.56)  # part de l'image refaite pour chaque verre : gauche, droite, bas, haut
VUES_STUDIO = {
    "studio": dict(place=(1.98, -2.62, 1.62), vise=(0.0, 0.0, 0.205), focale=74),
    "face": dict(place=(0.0, -3.55, 1.02), vise=(0.0, 0.0, 0.19), focale=86),
    "detail": dict(place=(-0.86, -1.02, 0.70), vise=(-0.145, -0.17, 0.262), focale=62, ouverture=9.0),
}


def vide():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def table(finition, z=0.0):
    for o in [o for o in bpy.data.objects if o.name.startswith("Zelie") or (o.parent and o.parent.name.startswith("Zelie"))]:
        bpy.data.objects.remove(o)
    zelie.construire(finition).location.z = z


def plateau_photo(scene):
    """Fond continu gris très clair, boîtes à lumière douces : les tables du catalogue ont toutes ce décor."""
    n, r, pts = 14, 2.6, [(-9.0, 0.0)]
    pts += [(4.2 + r * math.sin(math.pi / 2 * k / n), r - r * math.cos(math.pi / 2 * k / n)) for k in range(n + 1)] + [(4.2 + r, 12.0)]
    s = [(x, y, z) for y, z in pts for x in (-16, 16)]
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)]
    M = Matiere("fond")
    scene.collection.objects.link(objet("fond", maille("fond", s, f), M.principal((0.80, 0.812, 0.812), 0.85, Specular_IOR_Level=0.2), lisse=180))
    w = bpy.data.worlds.new("studio")
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value, w.node_tree.nodes["Background"].inputs[1].default_value = (0.965, 0.99, 1.0, 1), 0.93

    def boite(nom, place, vers, lx, ly, watts, teinte=(1, 1, 1)):
        l = bpy.data.lights.new(nom, "AREA")
        l.shape, l.size, l.size_y, l.energy, l.color = "RECTANGLE", lx, ly, watts, teinte
        o = bpy.data.objects.new(nom, l)
        o.location = place
        o.rotation_euler = (Vector(vers) - Vector(place)).to_track_quat("-Z", "Y").to_euler()
        o.visible_camera = False
        scene.collection.objects.link(o)
    boite("cle", (-2.5, 1.3, 2.5), (0, 0, 0.1), 1.7, 1.7, 34, (1.0, 0.985, 0.96))
    boite("dessus", (0.5, -0.4, 3.4), (0, 0, 0), 3.2, 2.4, 14)


def calcule(scene, chemin):
    scene.render.filepath, scene.render.image_settings.file_format, scene.render.image_settings.color_depth = chemin, "PNG", "16"
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"{os.path.basename(chemin)} : {time.time() - t:.0f} s", flush=True)


def pixels(scene, chemin):
    """Calcule la vue et rend ses valeurs de lumière, avant tout réglage de contraste."""
    scene.render.filepath, scene.render.image_settings.file_format, scene.render.image_settings.color_depth = chemin, "OPEN_EXR", "32"
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(chemin)
    l, h = im.size
    v = np.empty(l * h * 4, np.float32)
    im.pixels.foreach_get(v)
    bpy.data.images.remove(im)
    return v.reshape(h, l, 4)[..., :3].copy()


def plateau_vide(scene, px):
    """Le même cadrage sans la table, en petit : ce n'est qu'un dégradé."""
    tables = [o for o in bpy.data.objects if o.name.startswith("Zelie") or (o.parent and o.parent.name.startswith("Zelie"))]
    for o in tables:
        o.hide_render = True
    scene.render.resolution_x = scene.render.resolution_y = n = px // 5
    v = pixels(scene, os.path.join(bpy.app.tempdir, "vide.exr"))
    scene.render.resolution_x = scene.render.resolution_y = px
    for o in tables:
        o.hide_render = False
    for _ in range(3):  # adouci, puis agrandi
        b = np.pad(v, ((2, 2), (2, 2), (0, 0)), "edge")
        v = sum(b[2 + i:2 + i + n, 2 + j:2 + j + n] for i in range(-2, 3) for j in range(-2, 3)) / 25
    t = np.clip((np.arange(px) + 0.5) / 5 - 0.5, 0, n - 1)
    a = np.floor(t).astype(int)
    c, f = np.minimum(a + 1, n - 1), (t - a).astype(np.float32)
    v = v[a] * (1 - f)[:, None, None] + v[c] * f[:, None, None]
    return v[:, a] * (1 - f)[None, :, None] + v[:, c] * f[None, :, None]


def photo_studio(scene, chemin, vide_):
    t = time.time()
    v = pixels(scene, os.path.join(bpy.app.tempdir, "photo.exr")) * np.array(FOND, np.float32) / vide_
    h, l = v.shape[:2]
    im = bpy.data.images.new("photo", l, h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Linear Rec.709"
    im.pixels.foreach_set(np.concatenate([v, np.ones((h, l, 1))], 2).astype(np.float32).ravel())
    im.update()
    scene.render.image_settings.file_format, scene.render.image_settings.color_depth = "PNG", "16"
    im.save_render(chemin, scene=scene)
    bpy.data.images.remove(im)
    print(f"{os.path.basename(chemin)} : {time.time() - t:.0f} s", flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("dossier"), p.add_argument("vues", nargs="*", default=["scene", "studio", "face", "detail"])
    p.add_argument("--finition", default=",".join(zelie.FINITIONS)), p.add_argument("--px", type=int, default=1200)
    p.add_argument("--ech", type=int, default=160), p.add_argument("--fils", type=int, default=6), p.add_argument("--bruit", type=float, default=0.02)
    a = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
    os.makedirs(a.dossier, exist_ok=True)
    fins, fait = a.finition.split(","), lambda v, f: os.path.join(os.path.abspath(a.dossier), f"{f}-{v}.png")

    if "scene" in a.vues and not all(os.path.exists(fait("scene", f)) for f in fins):
        s = vide()
        salon.construire(s)
        salon.reglages(s, (a.px * 4 // 3, a.px), a.ech, a.bruit, a.fils)
        salon.appareil(s, **VUE_SCENE)
        for f in fins:
            if os.path.exists(fait("scene", f)):
                continue
            table(f, 0.0133)
            zone = f != fins[0]
            r = s.render
            r.use_border = r.use_crop_to_border = zone
            r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = ZONE if zone else (0, 1, 0, 1)
            calcule(s, fait("scene", f))

    vues = [v for v in a.vues if v in VUES_STUDIO]
    if vues:
        s = vide()
        plateau_photo(s)
        salon.reglages(s, (a.px, a.px), a.ech, a.bruit, a.fils)
        v = s.view_settings
        v.view_transform, v.look, v.exposure, v.use_white_balance = "Standard", "None", 0.0, False
        s.cycles.max_bounces, s.cycles.transmission_bounces = 32, 28
        plateaux = {}
        for f in fins:
            if all(os.path.exists(fait(q, f)) for q in vues):
                continue
            table(f)
            for q in vues:
                if not os.path.exists(fait(q, f)):
                    salon.appareil(s, **VUES_STUDIO[q])
                    if q not in plateaux:
                        plateaux[q] = plateau_vide(s, a.px)
                    photo_studio(s, fait(q, f), plateaux[q])
