"""Outils de construction pour Blender 5.3 : graphes de matière, formes simples, tissus gonflés. Aucun fichier extérieur."""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector


# ---------- Matières ----------
class Matiere:
    """Écrit un graphe de matière en peu de lignes. Une entrée reçoit une valeur, un nœud ou une prise."""

    def __init__(self, nom):
        self.m = bpy.data.materials.new(nom)
        self.m.use_nodes = True
        self.N, self.K = self.m.node_tree.nodes, self.m.node_tree.links
        self.N.clear()
        self.sortie = self.N.new("ShaderNodeOutputMaterial")

    def relie(self, v, prise):
        if isinstance(v, bpy.types.Node):
            v = v.outputs[0]
        if isinstance(v, bpy.types.NodeSocket):
            self.K.new(v, prise)
            return
        if hasattr(prise.default_value, "__len__") and len(prise.default_value) == 4 and len(v) == 3:
            v = (*v, 1)
        prise.default_value = v

    def n(self, genre, entrees=None, **attributs):
        o = self.N.new("ShaderNode" + genre)
        for k, v in attributs.items():
            setattr(o, k, v)
        for k, v in (entrees or {}).items():
            self.relie(v, o.inputs[k])
        return o

    def calc(self, op, *v):
        return self.n("Math", dict(enumerate(v)), operation=op)

    def entre(self, v, a, b, c=0.0, d=1.0):
        return self.n("MapRange", {0: v, 1: a, 2: b, 3: c, 4: d})

    def rampe(self, v, *pas):
        r = self.n("ValToRGB", {0: v})
        e = r.color_ramp.elements
        while len(e) < len(pas):
            e.new(0.5)
        for x, (p, c) in zip(e, pas):
            x.position, x.color = p, (*c, 1) if hasattr(c, "__len__") else (c, c, c, 1)
        return r

    def melange(self, v, a, b, mode="MIX"):
        o = self.n("Mix", data_type="RGBA", blend_type=mode)
        self.relie(v, o.inputs[0]), self.relie(a, o.inputs[6]), self.relie(b, o.inputs[7])
        return o.outputs[2]

    def bruit(self, coord, echelle, detail=3.0, rugosite=0.5, distorsion=0.0):
        return self.n("TexNoise", {"Vector": coord, "Scale": echelle, "Detail": detail, "Roughness": rugosite, "Distortion": distorsion})

    def relief(self, hauteur, distance, force=1.0, normale=None):
        e = {"Height": hauteur, "Distance": distance, "Strength": force}
        if normale is not None:
            e["Normal"] = normale
        return self.n("Bump", e)

    def coord(self, sorte="Object", echelle=(1, 1, 1), rotation=(0, 0, 0)):
        t = self.n("TexCoord").outputs[sorte]
        return self.n("Mapping", {"Vector": t, "Scale": echelle, "Rotation": rotation}) if echelle != (1, 1, 1) or rotation != (0, 0, 0) else t

    def principal(self, couleur, rugosite, normale=None, **autres):
        e = {"Base Color": couleur, "Roughness": rugosite, **{k.replace("_", " "): v for k, v in autres.items()}}
        if normale is not None:
            e["Normal"] = normale
        return self.fin(self.n("BsdfPrincipled", e))

    def fin(self, surface):
        self.relie(surface, self.sortie.inputs["Surface"])
        return self.m


# ---------- Objets ----------
class Atelier:
    """Range les objets créés par groupe, pour la cuisson de la pièce."""

    def __init__(self, scene):
        self.scene, self.groupes = scene, {}

    def pose(self, groupe, o, place=None, rot=None, parent=None):
        if o.name not in self.scene.collection.all_objects:
            self.scene.collection.objects.link(o)
        if place is not None:
            o.location = place
        if rot is not None:
            o.rotation_euler = rot
        if parent is not None:
            o.parent = parent
        self.groupes.setdefault(groupe, []).append(o)
        return o


def objet(nom, me, *matieres, lisse=None):
    for m in matieres:
        me.materials.append(m)
    if lisse is not None:
        me.shade_smooth()
        if lisse < 180:
            me.set_sharp_from_angle(angle=math.radians(lisse))
    return bpy.data.objects.new(nom, me)


def maille(nom, sommets, faces):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(s) for s in sommets], [], faces)
    me.validate()
    return me


def bloc(nom, dims, r, *matieres, seg=4, lisse=40):
    """Boîte aux arêtes arrondies, centrée."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=dims, verts=bm.verts)
    if r > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(dims) * 0.499), segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    return objet(nom, me, *matieres, lisse=lisse)


def galbe(profil, par=4, vif=50):
    """Courbe douce qui passe par les points d'un profil et garde ses arêtes vives (spline centripète : ni boucle ni débordement)."""
    P = [Vector(p) for p in profil]
    arretes = [0, *(i for i in range(1, len(P) - 1) if (P[i] - P[i - 1]).angle(P[i + 1] - P[i], 0) > math.radians(vif)), len(P) - 1]
    out = []
    for a, b in zip(arretes, arretes[1:]):
        Q = P[a:b + 1]
        if len(Q) < 3:
            out += Q[:-1]
            continue
        Q = [Q[0] * 2 - Q[1], *Q, Q[-1] * 2 - Q[-2]]
        for i in range(1, len(Q) - 2):
            p = Q[i - 1:i + 3]
            t = [0.0]
            for u, v in zip(p, p[1:]):
                t.append(t[-1] + max((v - u).length, 1e-6) ** 0.5)
            mele = lambda u, v, c, d, x: (u * (d - x) + v * (x - c)) / (d - c)
            n = par if (p[2] - p[1]).length > 0.012 else 1
            for k in range(n):
                x = t[1] + (t[2] - t[1]) * k / n
                A = [mele(p[j], p[j + 1], t[j], t[j + 1], x) for j in range(3)]
                out.append(mele(mele(A[0], A[1], t[0], t[2], x), mele(A[1], A[2], t[1], t[3], x), t[1], t[2], x))
    return [(max(r, 0.0), z) for r, z in out + [P[-1]]]


def tour(nom, profil, *matieres, seg=64, lisse=50):
    """Forme tournée autour de z. profil : liste de (rayon, hauteur), du bas vers le haut."""
    profil = galbe(profil)
    s, f, n = [], [], len(profil)
    for r, z in profil:
        s += [(r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z) for k in range(seg)]
    for i in range(n - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            f.append((a, b, b + seg, a + seg))
    if profil[0][0] > 1e-4:
        f.append(list(range(seg))[::-1])
    if profil[-1][0] > 1e-4:
        f.append([(n - 1) * seg + k for k in range(seg)])
    me = maille(nom, s, f)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    return objet(nom, me, *matieres, lisse=lisse)


def courbe_lisse(pts, par=8):
    """Points d'une courbe qui passe par tous les points donnés."""
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1], *P, P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(par):
            t = k / par
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]


def tubes(nom, chemins, *matieres, seg=8, lisse=60):
    """Plusieurs tubes dans une maille. Chaque chemin : (points, rayon de début, rayon de fin, fermé)."""
    s, f = [], []
    for pts, r0, r1, ferme in chemins:
        pts, base, n = [Vector(p) for p in pts], len(s), len(pts)
        haut = Vector((0.13, 0.21, 0.97)).normalized()
        for i, p in enumerate(pts):
            av = (pts[(i + 1) % n] - pts[i - 1]) if ferme else (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
            av.normalize()
            u = av.cross(haut)
            if u.length < 0.05:
                u = av.cross(Vector((1, 0, 0)))
            u.normalize()
            v = av.cross(u).normalized()
            haut = u.cross(av).normalized() if abs(av.dot(haut)) < 0.98 else haut
            r = r0 + (r1 - r0) * i / max(1, n - 1)
            s += [p + (u * math.cos(2 * math.pi * k / seg) + v * math.sin(2 * math.pi * k / seg)) * r for k in range(seg)]
        for i in range(n if ferme else n - 1):
            for k in range(seg):
                a, b = base + i * seg, base + ((i + 1) % n) * seg
                f.append((a + k, b + k, b + (k + 1) % seg, a + (k + 1) % seg))
        if not ferme:
            f += [[base + k for k in range(seg)], [base + (n - 1) * seg + k for k in range(seg)][::-1]]
    me = maille(nom, s, f)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return objet(nom, me, *matieres, lisse=lisse)


def arc(cy, demi, naissance, z0=0.0, pas=28):
    """Contour d'une ouverture en plein cintre : (y, z)."""
    pts = [(cy - demi, z0), (cy + demi, z0)]
    return pts + [(cy + demi * math.cos(math.pi * k / pas), naissance + demi * math.sin(math.pi * k / pas)) for k in range(pas + 1)]


def mur(nom, contour, trous, epaisseur, repere, matiere, arrondi=0.010):
    """Mur percé d'ouvertures. repere : matrice qui place le plan (u, v, épaisseur) dans la pièce."""
    c = bpy.data.curves.new(nom, "CURVE")
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution = "2D", "BOTH", epaisseur / 2 - arrondi, arrondi, 3
    for pts in (contour, *trous):
        s = c.splines.new("POLY")
        s.points.add(len(pts) - 1)
        s.points.foreach_set("co", [v for p in pts for v in (p[0], p[1], 0, 1)])
        s.use_cyclic_u = True
    o = bpy.data.objects.new(nom, c)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    bpy.data.curves.remove(c)
    me.transform(repere)
    if repere.determinant() < 0:
        me.flip_normals()
    me.materials.clear()
    return objet(nom, me, matiere, lisse=35)


# ---------- Tissus ----------
def simule(o, pression, raideur, plis, images, tenus=(), masse=0.25, gravite=0.0):
    """Gonfle une housse avec le moteur de tissu de Blender ; renvoie la maille obtenue. tenus : sommets qui ne bougent pas."""
    sc = bpy.context.scene
    m = o.modifiers.new("tissu", "CLOTH")
    s = m.settings
    s.quality, s.mass, s.air_damping = 6, masse, 3.0
    if tenus:
        o.vertex_groups.new(name="couture").add(list(tenus), 1.0, "REPLACE")
        s.vertex_group_mass = "couture"
    s.tension_stiffness = s.compression_stiffness = raideur
    s.shear_stiffness, s.bending_stiffness = raideur * 0.45, plis
    s.tension_damping = s.compression_damping = s.shear_damping = 12
    s.use_pressure, s.uniform_pressure_force = True, pression
    s.effector_weights.gravity = gravite
    m.collision_settings.use_collision = False
    m.point_cache.frame_start, m.point_cache.frame_end = 1, images
    for f in range(1, images + 1):
        sc.frame_set(f)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    sc.frame_set(1)
    return me


def coussin(atelier, groupe, nom, l, h, matiere, soufflet=0.0, gonfle=5.0, raideur=14, plis=0.6, n=40, images=42, passepoil=0.0035, subdiv=1):
    """Coussin cousu puis gonflé, à plat dans le plan xy. soufflet : hauteur de la bande de côté (0 pour un coussin à deux faces)."""
    nx, ny = n, max(6, round(n * h / l))
    nz = max(1, round(soufflet / (l / nx))) if soufflet else 0
    s, idx = [], {}

    def pt(i, j, k):
        c = (i, j, k)
        if c not in idx:
            z = -soufflet / 2 + soufflet * k / nz if nz else (0 if i in (0, nx) or j in (0, ny) else (0.006 if k else -0.006))
            if not nz and (i in (0, nx) or j in (0, ny)):
                c = (i, j, 0)
                if c in idx:
                    idx[(i, j, k)] = idx[c]
                    return idx[c]
            idx[c] = len(s)
            s.append((-l / 2 + l * i / nx, -h / 2 + h * j / ny, z))
            idx[(i, j, k)] = idx[c]
        return idx[(i, j, k)]

    kt = nz if nz else 1
    f, piece = [], []  # piece : dessus, dessous, puis les quatre bandes de côté
    for i in range(nx):
        for j in range(ny):
            f.append((pt(i, j, kt), pt(i + 1, j, kt), pt(i + 1, j + 1, kt), pt(i, j + 1, kt)))
            f.append((pt(i, j, 0), pt(i, j + 1, 0), pt(i + 1, j + 1, 0), pt(i + 1, j, 0)))
            piece += [0, 1]
    for k in range(nz):
        for i in range(nx):
            f.append((pt(i, 0, k), pt(i + 1, 0, k), pt(i + 1, 0, k + 1), pt(i, 0, k + 1)))
            f.append((pt(i, ny, k), pt(i, ny, k + 1), pt(i + 1, ny, k + 1), pt(i + 1, ny, k)))
            piece += [2, 3]
        for j in range(ny):
            f.append((pt(0, j, k), pt(0, j, k + 1), pt(0, j + 1, k + 1), pt(0, j + 1, k)))
            f.append((pt(nx, j, k), pt(nx, j + 1, k), pt(nx, j + 1, k + 1), pt(nx, j, k + 1)))
            piece += [4, 5]
    plat = list(s)
    bord = [(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)] + [(i, ny) for i in range(nx, 0, -1)] + [(0, j) for j in range(ny, 0, -1)]
    coutures = [[pt(i, j, k) for i, j in bord] for k in ((0, kt) if nz else (0,))]
    if nz:  # mousse : les bords bombent un peu, puis restent en place
        s = [(x + 0.007 * (2 * x / l) * (1 - (2 * y / h) ** 2), y + 0.007 * (2 * y / h) * (1 - (2 * x / l) ** 2),
              z + 0.35 * abs(z) * 0.06 * math.sin(3.1 * x / l + 2.0 * y / h + len(nom))) for x, y, z in s]
    brut = objet(nom, maille(nom, s, f))
    atelier.scene.collection.objects.link(brut)
    me = simule(brut, gonfle, raideur, plis, images, {i for c in coutures for i in c} if nz else ())
    # patron de la housse, en mètres : un dépliage régulier, sans morceaux minuscules dans les plis (cuisson de la lumière)
    uv = me.uv_layers.new(name="patron").data
    for q, c in zip(me.polygons, piece):
        for b in q.loop_indices:
            x, y, z = plat[me.loops[b].vertex_index]
            uv[b].uv = [(x, y), (x + 1.2 * l, y), (x, z + 2 * h), (x + 1.2 * l, z + 2 * h), (y, z + 3 * h), (y + 1.2 * l, z + 3 * h)][c]
    if nz:  # légères marques d'usage
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        g, marge = len(nom) * 1.7, np.clip((1 - np.abs(2 * co[:, 0] / l)) * (1 - np.abs(2 * co[:, 1] / h)) * 6, 0, 1)
        co[:, 2] += marge * np.sign(co[:, 2]) * 0.0045 * (np.sin(co[:, 0] * 9 + g) * np.cos(co[:, 1] * 8 - g) + 0.5 * np.sin(co[:, 0] * 21 - g + co[:, 1] * 13))
        me.vertices.foreach_set("co", co.ravel())
        me.update()
    bpy.data.objects.remove(brut)
    lignes = [[me.vertices[i].co.copy() for i in c] for c in coutures]
    o = objet(nom, me, matiere, lisse=180)
    if subdiv:
        o.modifiers.new("lisse", "SUBSURF").levels = subdiv
        o.modifiers["lisse"].render_levels = subdiv
    atelier.pose(groupe, o)
    if passepoil:
        p = tubes(nom + "-passepoil", [(courbe_lisse(c + c[:1], 2)[:-1], passepoil, passepoil, True) for c in lignes], matiere, seg=6)
        atelier.pose(groupe, p, parent=o)
    return o


def rideau(nom, y0, y1, z0, z1, matiere, pli=0.095, creux=0.034, graine=0, par=12, rangs=16):
    """Voilage tombant, dans le plan (y, z) ; les plis s'ouvrent vers le bas."""
    rng = np.random.default_rng(graine)
    np_ = max(3, round((y1 - y0) / pli))
    m = np_ * par
    ph = np.cumsum(np.r_[0, rng.normal(1, 0.10, np_)])
    ph = np.interp(np.linspace(0, np_, m + 1), np.arange(np_ + 1), ph / ph[-1] * np_)
    amp = np.interp(np.linspace(0, np_, m + 1), np.arange(np_ + 1), rng.uniform(0.7, 1.25, np_ + 1))
    derive = np.interp(np.linspace(0, np_, m + 1), np.arange(np_ + 1), rng.normal(0, 1, np_ + 1))
    s = []
    for j in range(rangs + 1):
        t = j / rangs  # 0 en haut
        ouvre = 0.45 + 0.55 * min(1, t * 2.2) ** 0.7
        for i in range(m + 1):
            a = 2 * math.pi * ph[i]
            x = creux * amp[i] * ouvre * (math.sin(a) + 0.22 * math.sin(2 * a + 0.8)) + 0.010 * derive[i] * t
            y = y0 + (y1 - y0) * i / m + 0.012 * derive[i] * t + 0.20 * creux * ouvre * math.sin(2 * a)
            s.append((x, y, z1 + (z0 - z1) * t))
    f = [(j * (m + 1) + i, (j + 1) * (m + 1) + i, (j + 1) * (m + 1) + i + 1, j * (m + 1) + i + 1) for j in range(rangs) for i in range(m)]
    return objet(nom, maille(nom, s, f), matiere, lisse=180)
