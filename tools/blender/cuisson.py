"""Prépare le salon pour la visite VR : la lumière calculée par Cycles est enregistrée dans des images, la pièce devient un seul fichier léger.

    blender --background --factory-startup --python tools/blender/cuisson.py -- DOSSIER_DE_TRAVAIL [--essai 4] [--fils 6]

--essai 4 : images quatre fois plus petites et très peu de rayons, pour vérifier la pièce en quelques minutes.

Résultat dans public/assets/salons/zelie/ : salon.glb, un tapis par verre (l'ombre de la table change de couleur), reflets.hdr.
Chaque étape est gardée dans le dossier de travail : une cuisson interrompue reprend où elle en était.
"""
import argparse
import math
import os
import re
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import salon  # noqa: E402
import zelie  # noqa: E402
from glb import Glb, tableaux  # noqa: E402
from rendus import table, vide  # noqa: E402

SORTIE = os.path.join(salon.RACINE, "public", "assets", "salons", "zelie")
FINS = re.compile(r"passepoil|branches|cordon|lames|poignee|feuilles|dallage|muret")  # petits détails : lumière portée par les sommets
ART = "panneau-olivier"
#         groupes du salon             couleur (px)  lumière (px)  pli maximal d'un morceau
ATLAS = {"murs": (["murs", "menuiserie"], (2048, 2048), (1024, 1024), 62), "sol": (["sol"], (3072, 2048), (1024, 768), 0),
         "canape": (["canape"], (2048, 2048), (1024, 1024), 78), "mobilier": (["mobilier", "objets"], (2048, 2048), (1024, 1024), 72),
         "voilages": (["voilages"], (1024, 1024), (1024, 1024), 80), "panneau": ([ART], (1024, 1024), (256, 256), 40)}
GRILLE = {"murs": 0.045, "canape": 0.030, "mobilier": 0.024}  # finesse du lissage de la lumière, en mètres
OEIL = (0.45, -1.95, 1.50)  # d'où sont vus les reflets du parquet

p = argparse.ArgumentParser()
p.add_argument("travail"), p.add_argument("--essai", type=int, default=0), p.add_argument("--fils", type=int, default=6), p.add_argument("--qualite", type=int, default=90)
a = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
TRAVAIL = os.path.abspath(a.travail)
os.makedirs(TRAVAIL, exist_ok=True), os.makedirs(SORTIE, exist_ok=True)
DIV, ECH = (a.essai, 0.15) if a.essai else (1, 1.0)
dit = lambda *m: print("·", *m, flush=True)


# ---------- Images ----------
def garde(nom, fabrique):
    """Rend le tableau déjà calculé, ou le calcule et le garde."""
    c = os.path.join(TRAVAIL, nom + ".npy")
    if os.path.exists(c):
        return np.load(c)
    t = time.time()
    v = fabrique()
    np.save(c, v)
    dit(f"{nom} : {time.time() - t:.0f} s")
    return v


def lit(im):
    w, h = im.size
    v = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(v)
    return v.reshape(h, w, 4)[..., :3].copy()


def image(nom, v):
    h, w = v.shape[:2]
    im = bpy.data.images.new(nom, w, h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Linear Rec.709"
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = v
    im.pixels.foreach_set(px.ravel())
    im.update()
    return im


def agrandi(v, w, h):
    """Interpolation bilinéaire."""
    H, W = v.shape[:2]
    if (W, H) == (w, h):
        return v
    x, y = np.clip((np.arange(w) + 0.5) * W / w - 0.5, 0, W - 1), np.clip((np.arange(h) + 0.5) * H / h - 0.5, 0, H - 1)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    x1, y1, fx, fy = np.minimum(x0 + 1, W - 1), np.minimum(y0 + 1, H - 1), (x - x0)[None, :, None], (y - y0)[:, None, None]
    return ((v[y0][:, x0] * (1 - fx) + v[y0][:, x1] * fx) * (1 - fy) + (v[y1][:, x0] * (1 - fx) + v[y1][:, x1] * fx) * fy).astype(np.float32)


def comble(v, plein):
    """Remplit le vide entre les morceaux du dépliage avec la couleur des bords : pas de liseré quand l'image est réduite."""
    h, w = plein.shape
    if plein.all():
        return v
    if h % 2 or w % 2 or min(h, w) < 4:
        return np.where(plein[..., None], v, v[plein].mean(0) if plein.any() else 0)
    n = plein.reshape(h // 2, 2, w // 2, 2).sum((1, 3))
    petit = np.where(plein[..., None], v, 0).reshape(h // 2, 2, w // 2, 2, 3).sum((1, 3)) / np.maximum(n, 1)[..., None]
    return np.where(plein[..., None], v, comble(petit, n > 0).repeat(2, 0).repeat(2, 1)).astype(np.float32)


def rogne(v, plein):
    """Le pixel de bord d'un morceau déborde derrière l'objet voisin, où il fait noir : il prend la valeur de ses voisins de l'intérieur."""
    p = np.pad(plein, 1)
    cases = [(slice(1 + j, p.shape[0] - 1 + j), slice(1 + i, p.shape[1] - 1 + i)) for j in (-1, 0, 1) for i in (-1, 0, 1) if i or j]
    dedans = plein.copy()
    for c in cases:
        dedans &= p[c]
    d, q = np.pad(dedans, 1), np.pad(np.where(dedans[..., None], v, 0), ((1, 1), (1, 1), (0, 0)))
    n, somme = sum(d[c].astype(np.float32) for c in cases), sum(q[c] for c in cases)
    bord = plein & ~dedans & (n > 0)
    return np.where(bord[..., None], somme / np.maximum(n, 1)[..., None], v).astype(np.float32)


def geometrie(objets, w, h, marge=0.8):
    """Ce qui se trouve sous chaque pixel d'une cuisson : position, orientation, numéro de l'objet (0 : rien), et si le centre du pixel est
    bien dans un morceau. Un pixel à cheval sur le bord compte pour son morceau : pas de trait le long des arêtes."""
    pos, nor = np.zeros((h * w, 3), np.float32), np.zeros((h * w, 3), np.float32)
    num, fond = np.zeros(h * w, np.int64), np.full(h * w, -1e9, np.float32)
    croix = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
    for k, o in enumerate(objets, 1):
        t = tableaux(o.data, uv="cuisson", repere=o.matrix_world)
        if not t:
            continue
        tri = t["index"].reshape(-1, 3)
        q = (t["uv"][tri] * (1, -1) + (0, 1)) * (w, h) - 0.5
        aire = croix(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        bon = np.abs(aire) > 1e-6
        tri, q, aire = tri[bon], q[bon], aire[bon]
        bas = np.maximum(np.ceil(q.min(1) - marge), 0).astype(np.int64)
        taille = np.maximum(np.minimum(np.floor(q.max(1) + marge), (w - 1, h - 1)).astype(np.int64) - bas + 1, 0)
        n = taille.prod(1)
        i = np.repeat(np.arange(len(n)), n)
        r = np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n)
        x, y = bas[i, 0] + r % taille[i, 0], bas[i, 1] + r // taille[i, 0]
        p = np.stack([x, y], 1)
        l = np.stack([croix(q[i, (c + 2) % 3] - q[i, (c + 1) % 3], p - q[i, (c + 1) % 3]) / aire[i] for c in range(3)], 1)
        cote = np.stack([np.linalg.norm(q[:, (c + 2) % 3] - q[:, (c + 1) % 3], axis=1) for c in range(3)], 1)
        d = (l * np.abs(aire)[i, None] / np.maximum(cote[i], 1e-6)).min(1)  # distance au bord, en pixels
        c = y * w + x
        g = np.flatnonzero((d > -marge) & (d > fond[c]))
        g = g[np.argsort(d[g], kind="stable")]
        l = np.maximum(l[g], 0)
        l /= l.sum(1, keepdims=True)
        c, v = c[g], tri[i[g]]
        pos[c], nor[c] = (t["pos"][v] * l[..., None]).sum(1), (t["nor"][v] * l[..., None]).sum(1)
        num[c], fond[c] = k, d[g]
    nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
    return pos, nor, num, fond >= 0


def lisse(v, pos, nor, num, source, r):
    """Moyenne de la lumière entre points voisins d'un même objet, tournés dans le même sens. Elle se fait dans l'espace de la pièce et non
    dans l'image : une baguette de quelques pixels de large ne garde pas le grain du calcul. r : pas de la grille, en mètres."""
    def mailles(k):
        p = pos[k] / r + 2048
        b = np.floor(p).astype(np.int64)
        f = p - b
        for e in np.ndindex(2, 2, 2):
            c = ((num[k] << 36) | ((b[:, 0] + e[0]) << 24) | ((b[:, 1] + e[1]) << 12) | (b[:, 2] + e[2])) << 3
            q = np.where(e, f, 1 - f).prod(1)
            for x in range(3):
                yield c | (x << 1) | (nor[k, x] < 0), q * nor[k, x] ** 2

    k = np.flatnonzero(source)
    if not len(k):
        return v
    cles, poids = (np.concatenate(q) for q in zip(*mailles(k)))
    K, i = np.unique(cles, return_inverse=True)
    S = np.stack([np.bincount(i, poids * np.tile(v[k, c], 24)) for c in range(3)] + [np.bincount(i, poids)], 1)

    def lue(c):
        i = np.minimum(np.searchsorted(K, c), len(K) - 1)
        return np.where((K[i] == c)[:, None], S[i], 0)

    for pas in (1 << 27, 1 << 15, 1 << 3):
        S = (2 * S + lue(K - pas) + lue(K + pas)) / 4
    k = np.flatnonzero(num)
    tot = sum(lue(c) * q[:, None] for c, q in mailles(k))
    bon = tot[:, 3] > 1e-7
    out = v.copy()
    out[k[bon]] = tot[bon, :3] / tot[bon, 3:]
    return out


def large(pos, nor, num, w, h):
    """1 au milieu d'une grande surface, 0 près de son bord : le débruiteur travaille bien loin des bords, mal sur une bande étroite."""
    P, N, O = pos.reshape(h, w, 3), nor.reshape(h, w, 3), num.reshape(h, w)
    bord = O == 0
    for a, b in (((slice(None), slice(1, None)), (slice(None), slice(None, -1))), ((slice(1, None), slice(None)), (slice(None, -1), slice(None)))):
        pas, meme = np.linalg.norm(P[a] - P[b], axis=-1), (O[a] == O[b]) & (O[a] > 0)
        saut = ~meme | ((N[a] * N[b]).sum(-1) < 0.7) | (pas > 4 * np.median(pas[meme]))
        bord[a] |= saut
        bord[b] |= saut
    s = np.pad(np.cumsum(np.cumsum(bord, 0, np.int64), 1), ((1, 0), (1, 0)))
    y, x, out = np.arange(h), np.arange(w), 0
    for r in (3, 6, 9, 12):
        y0, y1, x0, x1 = np.maximum(y - r, 0)[:, None], np.minimum(y + r + 1, h)[:, None], np.maximum(x - r, 0), np.minimum(x + r + 1, w)
        out = out + (s[y1, x1] - s[y0, x1] - s[y1, x0] + s[y0, x0] == 0) / 4
    return out[..., None].astype(np.float32)


def net(v):
    """1 où l'image est propre, 0 où il reste des points isolés. Le bord d'une tache de soleil n'est pas du grain : la médiane le garde."""
    h, w = v.shape[:2]
    p = np.pad(v.mean(-1), 1, "edge")
    m = np.median(np.stack([p[1 + j:h + 1 + j, 1 + i:w + 1 + i] for j in (-1, 0, 1) for i in (-1, 0, 1)]), 0)
    e = np.minimum(np.abs(p[1:-1, 1:-1] - m) / np.maximum(m, 1e-4), 1)
    s = np.cumsum(np.cumsum(np.pad(e, ((5, 4), (5, 4)), "edge"), 0, np.float64), 1)
    e = (s[8:, 8:] - s[:-8, 8:] - s[8:, :-8] + s[:-8, :-8]) / 64
    return np.clip((0.045 - e) / 0.025, 0, 1)[:h, :w, None].astype(np.float32)


def debruite(v):
    """Débruiteur OpenImageDenoise, par le compositeur de Blender."""
    h, w = v.shape[:2]
    sc = bpy.data.scenes.new("debruit")
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    c = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    sc.collection.objects.link(c)
    sc.camera = c
    g = bpy.data.node_groups.new("debruit", "CompositorNodeTree")
    g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    im = image("bruit", v)
    n, d, s = g.nodes.new("CompositorNodeImage"), g.nodes.new("CompositorNodeDenoise"), g.nodes.new("NodeGroupOutput")
    n.image = im
    g.links.new(n.outputs[0], d.inputs[0]), g.links.new(d.outputs[0], s.inputs[0])
    sc.compositing_node_group, sc.render.use_compositing = g, True
    f = os.path.join(bpy.app.tempdir, "debruit.exr")
    sc.render.image_settings.file_format, sc.render.image_settings.color_depth, sc.render.filepath = "OPEN_EXR", "32", f
    bpy.ops.render.render(write_still=True, scene=sc.name)
    r = bpy.data.images.load(f)
    out = lit(r)
    for q in (r, im):
        bpy.data.images.remove(q)
    bpy.data.scenes.remove(sc), bpy.data.node_groups.remove(g)
    return out


def developpe(scene, v, chemin, genre="WEBP", qualite=None):
    """Applique le rendu photographique de la scène (AgX, exposition, blancs) et enregistre."""
    s = scene.render.image_settings
    s.file_format, s.color_mode, s.quality = genre, "RGB", qualite or a.qualite
    s.color_depth = "16" if genre == "PNG" else "8"
    im = image("tirage", v)
    im.save_render(chemin, scene=scene)
    bpy.data.images.remove(im)


def couleurs_ecran(scene, v):
    """Couleurs de sommets après développement, en valeurs linéaires (ce qu'attend glTF)."""
    n, w = len(v), 512
    h = math.ceil(n / w)
    b = np.zeros((h * w, 3), np.float32)
    b[:n] = v
    f = os.path.join(bpy.app.tempdir, "sommets.png")
    developpe(scene, b.reshape(h, w, 3), f, "PNG")
    im = bpy.data.images.load(f)
    im.colorspace_settings.name = "Non-Color"
    s = lit(im).reshape(-1, 3)[:n]
    bpy.data.images.remove(im)
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


# ---------- Préparation des formes ----------
def reel(o):
    """Remplace un objet par sa forme finale, sans l'arrondi de finition : la VR n'en a pas besoin."""
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    return o


def coupe(objets, plans):
    """Coupe les faces le long de plans : ce qui passe derrière un autre mur devient une face à part, que elague() retire."""
    for o in objets:
        M = o.matrix_world
        I, T = M.inverted(), M.to_3x3().transposed()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for axe, d in plans:
            n = Vector([float(k == axe) for k in range(3)])
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=I @ (n * d), plane_no=(T @ n).normalized())
        bm.to_mesh(o.data)
        bm.free()


def obstacles(opaques):
    """Tout ce qui arrête le regard, pour voit()."""
    s, f, k = [], [], 0
    for o in opaques:
        M, me = o.matrix_world, o.data
        s += [M @ v.co for v in me.vertices]
        f += [tuple(k + i for i in q.vertices) for q in me.polygons]
        k += len(me.vertices)
    return BVHTree.FromPolygons(s, f)


YEUX = [Vector((x, y, z)) for z in (1.6, 0.55, 2.35, 1.0) for x, y in ((0, -1.6), (-1.0, -2.3), (1.7, -0.6), (2.6, 0.9), (-2.7, -1.0), (2.5, -2.4), (-2.2, 0.95), (0.1, 0.75), (-0.9, 0.4), (3.9, -1.75), (1.1, -1.7), (-1.0, -0.9), (0.9, 0.7), (-2.8, 2.0), (2.8, 2.0), (-2.8, -2.8))]


def voit(arbre, x, n):
    """Un point tourné vers n est-il visible d'un endroit de la pièce ?"""
    x = x + n * 0.0015
    for e in YEUX:
        d = e - x
        if d.dot(n) > 0:
            l = d.length
            if arbre.ray_cast(x, d / l, l - 0.01)[0] is None:
                return True
    return False


def elague(objets, arbre, souples=()):
    """Retire les faces qu'on ne peut voir d'aucun endroit de la pièce. souples : objets qui s'enfoncent l'un dans l'autre, comme les
    coussins ; on y garde aussi les faces voisines des faces visibles, sinon un trou apparaît le long du contact."""
    avant = apres = 0
    for o in objets:
        M, me = o.matrix_world, o.data
        bm = bmesh.new()
        bm.from_mesh(me)
        N, vues = M.to_3x3().inverted().transposed(), set()
        for q in bm.faces:
            n = (N @ q.normal).normalized()
            c = q.calc_center_median()
            if any(voit(arbre, M @ x, n) for x in [c] + ([v.co.lerp(c, 0.12) for v in q.verts] if q.calc_area() > 0.004 else [])):
                vues.add(q)
        if o in souples:
            vues |= {g for q in vues for v in q.verts for g in v.link_faces}
        morts = [q for q in bm.faces if q not in vues]
        avant, apres = avant + len(bm.faces), apres + len(bm.faces) - len(morts)
        bmesh.ops.delete(bm, geom=morts, context="FACES")
        bm.to_mesh(me)
        bm.free()
    dit(f"faces visibles : {apres} sur {avant}")


def choisit(objets):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objets:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objets[0]


def deplie(objets, marge, pli):
    """Dépliage commun à plusieurs objets. Un coussin garde le patron de sa housse."""
    for o in objets:
        patron = o.data.uv_layers.get("patron")
        uv = o.data.uv_layers.new(name="cuisson")
        o.data.uv_layers.active = uv
        if patron:
            v = np.empty(len(o.data.loops) * 2, np.float32)
            o.data.uv_layers["patron"].data.foreach_get("uv", v)
            o.data.uv_layers["cuisson"].data.foreach_set("uv", v)
    bruts = [o for o in objets if not o.data.uv_layers.get("patron")]
    if bruts:
        choisit(bruts)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(pli), island_margin=marge, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode="OBJECT")
    choisit(objets)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=marge, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")


def aplat(o, x0, x1, y0, y1):
    """Dépliage vu de dessus."""
    uv = o.data.uv_layers.new(name="cuisson")
    o.data.uv_layers.active = uv
    M = o.matrix_world
    for b in o.data.loops:
        c = M @ o.data.vertices[b.vertex_index].co
        uv.data[b.index].uv = ((c.x - x0) / (x1 - x0), (c.y - y0) / (y1 - y0))


# ---------- Cuisson ----------
def sol_vu(w, h):
    """Partie du parquet qui se voit : la pièce, le seuil des portes-fenêtres, le passage et le couloir."""
    x, y = np.meshgrid(XS[0] + (np.arange(w) + 0.5) / w * (XS[1] - XS[0]), XS[2] + (np.arange(h) + 0.5) / h * (XS[3] - XS[2]))
    v = (x > salon.X0) & (x < salon.X1) & (y > salon.Y0) & (y < salon.Y1)
    for c, d, _ in salon.FENETRES:
        v |= (x <= salon.X0) & (np.abs(y - c) < d)
    c, d, _ = salon.PORTE
    return v | (x >= salon.X1) & (np.abs(y - c) < d) | (x > salon.X1 + salon.EPM) & (np.abs(y - c) < 1.05)


def cuit(objets, genre, passes, px, ech, noir=0.0, masque=None):
    """Cuit les objets dans une même image. Blender étalerait la marge de chacun sur ses voisins : on la calcule après, avec comble().

    noir : part de la lumière médiane sous laquelle un pixel est tenu pour caché, à l'intérieur d'un autre objet. masque : fonction qui dit
    quels pixels se voient. Un pixel caché prend la lumière de ses voisins : pas de trait clair ou sombre dans les angles de la pièce.
    """
    w, h = px[0] // DIV, px[1] // DIV
    im = bpy.data.images.new("cible", w, h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Linear Rec.709"
    im.pixels.foreach_set(np.full(w * h * 4, -1, np.float32))
    im.update()
    poses = []
    for m in {m for o in objets for m in o.data.materials}:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image, m.node_tree.nodes.active = im, n
        poses.append((m, n))
    choisit(objets)
    s = bpy.context.scene
    s.cycles.samples = max(1, round(ech * (ECH if ech > 8 else 1)))
    b = s.render.bake
    b.use_clear, b.margin = False, 0
    b.view_from = "ACTIVE_CAMERA" if genre == "GLOSSY" else "ABOVE_SURFACE"
    bpy.ops.object.bake(type=genre, pass_filter=passes, target="IMAGE_TEXTURES", save_mode="INTERNAL", use_clear=False, margin=0)
    v = lit(im)
    plein = v.max(-1) > 1e-6  # -1 : hors des morceaux ; 0 : pixel de bord que Blender laisse noir
    if masque:
        plein &= masque(w, h)
    if noir and plein.any():
        clair = v.mean(-1)
        plein &= clair > noir * np.median(clair[plein])
        v = rogne(v, plein)
    v = comble(v, plein)
    for m, n in poses:
        m.node_tree.nodes.remove(n)
    bpy.data.images.remove(im)
    return v


def meme_depliage(nom, objets):
    """Une image déjà calculée ne vaut que pour le dépliage de ce jour-là : s'il a changé, elle est refaite."""
    uv = np.concatenate([np.empty(0, np.float32)] + [t["uv"].ravel() for t in (tableaux(o.data, uv="cuisson") for o in objets) if t])
    f = os.path.join(TRAVAIL, nom + "-depliage.npy")
    if os.path.exists(f):
        avant = np.load(f)
        if avant.shape != uv.shape or np.abs(avant - uv).max() > 3e-4:
            for q in os.listdir(TRAVAIL):
                if q.startswith(nom + "-") or q == nom + ".npy":
                    os.remove(os.path.join(TRAVAIL, q))
            dit(f"{nom} : le dépliage a changé, ses images sont refaites")
    np.save(f, uv)


def lumiere_et_couleur(nom, objets, px, pl, ech, sol=False):
    couleur = garde(nom + "-couleur", lambda: cuit(objets, "DIFFUSE", {"COLOR"}, px, 4))
    lumiere = garde(nom + "-lumiere", lambda: debruite(cuit(objets, "DIFFUSE", {"DIRECT", "INDIRECT"}, pl, ech, *((0, sol_vu) if sol else (0.01,)))))
    if nom in GRILLE:
        h, w = lumiere.shape[:2]
        pos, nor, num, dedans = geometrie(objets, w, h)
        l = lumiere.reshape(-1, 3)
        # un pixel que personne ne voit (derrière un meuble, une moulure, dehors) ne doit ni assombrir ni éclaircir ses voisins
        P, N = np.stack([pos[:, 0], -pos[:, 2], pos[:, 1]], 1).tolist(), np.stack([nor[:, 0], -nor[:, 2], nor[:, 1]], 1).tolist()
        dedans[[i for i in np.flatnonzero(dedans).tolist() if not voit(ARBRE, Vector(P[i]), Vector(N[i]))]] = False
        g, c = large(pos, nor, num, w, h) * net(lumiere), lisse(l, pos, nor, num, dedans, GRILLE[nom] * DIV).reshape(h, w, 3)
        g *= dedans.reshape(h, w, 1)
        lumiere = comble(np.where((num > 0).reshape(h, w, 1), g * lumiere + (1 - g) * c, lumiere).astype(np.float32), (num > 0).reshape(h, w))
    v = couleur * agrandi(lumiere, couleur.shape[1], couleur.shape[0])
    if sol:  # le parquet ciré brille
        r = garde(nom + "-reflets", lambda: debruite(cuit(objets, "GLOSSY", {"DIRECT", "INDIRECT", "COLOR"}, pl, ech, 0, sol_vu)))
        v = v + agrandi(np.minimum(r, 3.0), v.shape[1], v.shape[0])
    return v


def cuit_sommets(objets, ech):
    for o in objets:
        c = o.data.color_attributes.new("lumiere", "FLOAT_COLOR", "CORNER")
        o.data.color_attributes.active_color = c
    choisit(objets)
    bpy.context.scene.cycles.samples = max(1, round(ech * ECH))
    bpy.ops.object.bake(type="COMBINED", pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "TRANSMISSION", "COLOR", "EMIT"}, target="VERTEX_COLORS")
    out = []
    for o in objets:
        c = np.empty(len(o.data.loops) * 4, np.float32)
        o.data.color_attributes["lumiere"].data.foreach_get("color", c)
        c, som = c.reshape(-1, 4)[:, :3], np.empty(len(o.data.loops), np.int64)
        o.data.loops.foreach_get("vertex_index", som)
        # une couleur par sommet, moyenne de ses coins : moins de grain
        n = np.maximum(np.bincount(som, minlength=len(o.data.vertices)), 1)
        moy = np.stack([np.bincount(som, c[:, k], len(o.data.vertices)) / n for k in range(3)], 1)
        out.append(moy[som])
    return np.concatenate(out).astype(np.float32)


# ---------- Tout ----------
s = vide()
t0 = time.time()
A = salon.construire(s)
salon.reglages(s, (64, 64), 64, 0.02, a.fils)
salon.appareil(s, OEIL, (0.0, 0.3, 0.2), 24)
table("ambre", 0.0133)
bpy.context.view_layer.update()
dit(f"salon construit en {time.time() - t0:.0f} s")
for m in bpy.data.materials:  # le relief très fin des étoffes ne se cuit pas : trop petit pour un pixel
    if m.name in ("sofa", "creme", "terre", "sable", "ambre", "lin", "tapis", "parquet", "bois"):
        for n in m.node_tree.nodes:
            if n.type == "BUMP":
                n.inputs["Strength"].default_value = 0.0
    if m.name == "laiton":  # un métal n'a pas de couleur diffuse : il sortirait noir
        next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Metallic"].default_value = 0.0
tous = [reel(o) for l in A.groupes.values() for o in l]
for o in tous:
    if "passepoil" in o.name:  # le coussin allégé est un peu anguleux : le cordon ressort davantage, sinon il apparaît en pointillés
        co, no = np.empty(3 * len(o.data.vertices), np.float32), np.empty(3 * len(o.data.vertices), np.float32)
        o.data.vertices.foreach_get("co", co), o.data.vertex_normals.foreach_get("vector", no)
        o.data.vertices.foreach_set("co", co + 0.002 * no)
        o.data.update()
bpy.context.view_layer.update()
opaques = [o for g, l in A.groupes.items() if g not in ("voilages", "feuilles") for o in l]
R = 0.09  # gorge entre murs et plafond ; les plinthes font 7,5 cm
coupe(A.groupes["murs"], [(k, d) for k, (a_, b_) in enumerate(((salon.X0, salon.X1), (salon.Y0, salon.Y1))) for d in (a_, a_ + R, b_ - R, b_)] + [(2, d) for d in (0.0, 0.075, salon.HP - R, salon.HP)])
ARBRE = obstacles(opaques)
elague([o for g, l in A.groupes.items() if g in ("murs", "menuiserie", "canape", "mobilier", "tapis") for o in l], ARBRE, A.groupes["canape"] + A.groupes["mobilier"])
tous = [o for o in tous if len(o.data.polygons)]
petits = [o for o in tous if FINS.search(o.name)]
o_sol = [o for o in A.groupes["sol"] if o.name.startswith("parquet")]
XS = (salon.X0 - 0.32, salon.X1 + 1.62, salon.Y0 - 0.32, salon.Y1 + 0.05)

G = Glb()
UNI = {"KHR_materials_unlit": {}}
for nom, (groupes, px, pl, pli) in ATLAS.items():
    objs = o_sol if nom == "sol" else [o for o in tous if o.name.startswith(ART)] if groupes == [ART] else [o for g in groupes for o in A.groupes[g] if o in tous and o not in petits and not o.name.startswith(ART)]
    if nom == "sol":
        for o in objs:
            aplat(o, *XS)
    else:
        deplie(objs, 0.004, pli)
        meme_depliage(nom, objs)
    if nom == "voilages":
        v = garde(nom, lambda: debruite(cuit(objs, "COMBINED", {"DIRECT", "INDIRECT", "DIFFUSE", "TRANSMISSION", "COLOR", "EMIT"}, px, 22, 0.01)))
    else:
        v = lumiere_et_couleur(nom, objs, px, pl, 24, nom == "sol")
    f = os.path.join(TRAVAIL, nom + ".webp")
    developpe(s, v, f, qualite=96 if nom in ("murs", "voilages") else None)  # grands dégradés : pas de pavés visibles
    mat = G.matiere(nom, pbrMetallicRoughness={"baseColorTexture": {"index": G.image(f)}, "metallicFactor": 0, "roughnessFactor": 1}, extensions=UNI, doubleSided=nom == "voilages")
    if nom == "sol":  # un seul rectangle suffit : lames et joints sont dans l'image
        x0, x1, y0, y1 = XS
        parts = [{"pos": np.array([(x0, 0, -y0), (x1, 0, -y0), (x1, 0, -y1), (x0, 0, -y1)], np.float32), "nor": np.array([(0, 1, 0)] * 4, np.float32), "uv": np.array([(0, 1), (1, 1), (1, 0), (0, 0)], np.float32), "index": np.array([0, 1, 2, 0, 2, 3])}]
    else:
        parts = [tableaux(o.data, uv="cuisson", repere=o.matrix_world) for o in objs]
    parts = [q for q in parts if q]
    base = np.cumsum([0] + [len(q["pos"]) for q in parts])
    G.objet(nom, [({"pos": np.concatenate([q["pos"] for q in parts]), "nor": np.concatenate([q["nor"] for q in parts]), "uv": np.concatenate([q["uv"] for q in parts]), "index": np.concatenate([q["index"] + b for q, b in zip(parts, base)])}, mat)], normales=False, compact=True)
    dit(f"{nom} : {len(objs)} objets, {base[-1]} sommets, image {os.path.getsize(f) / 1024:.0f} Ko")

# détails fins, feuillage et terrasse : une couleur par sommet
for o in petits:
    if re.search(r"dallage|muret", o.name):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > 0.3], cuts=12, use_grid_fill=True)
        bm.to_mesh(o.data)
        bm.free()
c = garde("sommets", lambda: cuit_sommets(petits, 96))
# baguettes, passepoils et branches : même lissage que les surfaces
som = [np.fromiter((b.vertex_index for b in o.data.loops), np.int64, len(o.data.loops)) for o in petits]
nb = np.cumsum([0] + [len(o.data.vertices) for o in petits])
som = np.concatenate([q + n for q, n in zip(som, nb)])
pos, nor, num = np.zeros((nb[-1], 3), np.float32), np.zeros((nb[-1], 3), np.float32), np.zeros(nb[-1], np.int64)
for i, o in enumerate(petits):
    if not re.search(r"feuilles|dallage|muret", o.name):
        m = np.array(o.matrix_world, np.float32)
        t, n = np.empty(3 * len(o.data.vertices), np.float32), np.empty(3 * len(o.data.vertices), np.float32)
        o.data.vertices.foreach_get("co", t), o.data.vertex_normals.foreach_get("vector", n)
        n = n.reshape(-1, 3) @ np.linalg.inv(m[:3, :3])
        pos[nb[i]:nb[i + 1]], num[nb[i]:nb[i + 1]] = t.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3], i + 1
        nor[nb[i]:nb[i + 1]] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
v = np.zeros((nb[-1], 3), np.float32)
v[som] = c
c = lisse(v, pos, nor, num, num > 0, 0.03)[som]
if "lumiere" not in petits[0].data.color_attributes:
    for o in petits:
        o.data.color_attributes.new("lumiere", "FLOAT_COLOR", "CORNER")
e, k, parts = couleurs_ecran(s, c), 0, []
for o in petits:
    n = len(o.data.loops)
    o.data.color_attributes["lumiere"].data.foreach_set("color", np.concatenate([e[k:k + n], np.ones((n, 1))], 1).astype(np.float32).ravel())
    k += n
    parts.append(tableaux(o.data, couleur="lumiere", repere=o.matrix_world))
# le ciel, loin derrière les fenêtres
na, ne = 40, 40
az, el = np.meshgrid(np.radians(np.linspace(90, 270, na + 1)), np.radians(np.linspace(-32, 62, ne + 1)))
d = np.stack([np.cos(az) * np.cos(el), np.sin(az) * np.cos(el), np.sin(el)], -1).reshape(-1, 3)
rampe = next(n for n in s.world.node_tree.nodes if n.type == "VALTORGB").color_ramp
force = s.world.node_tree.nodes["Background"].inputs[1].default_value
ciel = couleurs_ecran(s, np.array([rampe.evaluate((z + 1) / 2)[:3] for z in d[:, 2]], np.float32) * force)
i = (np.arange(ne)[:, None] * (na + 1) + np.arange(na)[None]).ravel()
q = np.stack([i, i + na + 1, i + 1, i + 1, i + na + 1, i + na + 2], 1).ravel()
fond = d * 30
parts.append({"pos": np.stack([fond[:, 0], fond[:, 2] + 1.4, -fond[:, 1]], 1).astype(np.float32), "nor": -np.stack([d[:, 0], d[:, 2], -d[:, 1]], 1).astype(np.float32), "col": ciel.astype(np.float32), "index": q})
mat = G.matiere("sommets", pbrMetallicRoughness={"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0, "roughnessFactor": 1}, extensions=UNI, doubleSided=True)
ciel_, reste = parts.pop(), [q for q in parts if q]
base = np.cumsum([0] + [len(q["pos"]) for q in reste])
G.objet("details", [({"pos": np.concatenate([q["pos"] for q in reste]), "nor": np.concatenate([q["nor"] for q in reste]), "col": np.concatenate([q["col"] for q in reste]), "index": np.concatenate([q["index"] + b for q, b in zip(reste, base)])}, mat)], normales=False, compact=True)
G.objet("ciel", [(ciel_, mat)], normales=False)
dit(f"details : {len(petits)} objets, {base[-1]} sommets")

# un tapis par verre
o = A.groupes["tapis"][0]
L, P, cx, cy = salon.TAPIS
aplat(o, cx - L / 2, cx + L / 2, cy - P / 2, cy + P / 2)
for f in zelie.FINITIONS:
    table(f, 0.0133)
    bpy.context.view_layer.update()
    couleur = garde("tapis-couleur", lambda: cuit([o], "DIFFUSE", {"COLOR"}, (2048, 2048), 8))
    lum = garde(f"tapis-{f}-lumiere", lambda: debruite(cuit([o], "DIFFUSE", {"DIRECT", "INDIRECT"}, (896, 640), 40)))
    v = couleur * agrandi(lum, couleur.shape[1], couleur.shape[0])
    developpe(s, v, os.path.join(TRAVAIL if f == "ambre" else SORTIE, f"tapis-{f}.webp"), qualite=86)  # le premier est dans salon.glb
mat = G.matiere("tapis", pbrMetallicRoughness={"baseColorTexture": {"index": G.image(os.path.join(TRAVAIL, "tapis-ambre.webp"))}, "metallicFactor": 0, "roughnessFactor": 1}, extensions=UNI)
G.objet("tapis", [(tableaux(o.data, uv="cuisson", repere=o.matrix_world), mat)], normales=False, compact=True)

# ce que la table reflète : la pièce vue depuis le plateau
for q in [q for q in bpy.data.objects if q.name.startswith("Zelie") or (q.parent and q.parent.name.startswith("Zelie"))]:
    bpy.data.objects.remove(q)


def panorama():
    cam = bpy.data.cameras.new("pano")
    cam.type, cam.panorama_type = "PANO", "EQUIRECTANGULAR"
    q = bpy.data.objects.new("pano", cam)
    s.collection.objects.link(q)
    q.location, q.rotation_euler, s.camera = (0.05, 0.0, 0.75), (math.pi / 2, 0, -math.pi / 2), q
    s.render.resolution_x, s.render.resolution_y, s.cycles.samples = 768 // DIV, 384 // DIV, max(8, round(96 * ECH))
    for n in ("coupe", "livre-pages", "livre-plat", "livre-dos"):
        for x in bpy.data.objects:
            if x.name.startswith(n) and x.matrix_world.translation.y > -1:
                x.hide_render = True
    f = os.path.join(bpy.app.tempdir, "pano.exr")
    s.render.image_settings.file_format, s.render.image_settings.color_depth, s.render.filepath = "OPEN_EXR", "32", f
    bpy.ops.render.render(write_still=True)
    r = bpy.data.images.load(f)
    v = lit(r)
    bpy.data.images.remove(r)
    return v


v = garde("panorama", panorama)
gris = v.reshape(-1, 3).mean(0)
v = v * (gris.mean() / gris) ** 0.7 * 2 ** s.view_settings.exposure  # l'appareil photo neutralise la lumière chaude de la pièce : ses reflets aussi
im = image("reflets", np.minimum(v, 60))
im.filepath_raw, im.file_format = os.path.join(SORTIE, "reflets.hdr"), "HDR"
im.save()
n = G.ecrit(os.path.join(SORTIE, "salon.glb"))
dit(f"salon.glb : {n / 1048576:.1f} Mo ; reflets.hdr : {os.path.getsize(im.filepath_raw) / 1024:.0f} Ko ; moyenne des reflets {v.mean():.2f} ; total {time.time() - t0:.0f} s")
