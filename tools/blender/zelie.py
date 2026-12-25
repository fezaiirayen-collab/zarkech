"""Table basse Zelie : verre trempé de 10 mm, 110 × 60 × 40 cm.

Un plateau aux angles arrondis, deux grands panneaux de 80 cm décalés, une ailette de 18 cm au milieu de chacun.
Mètres, z vers le haut, centrée, posée au sol en z = 0. La longueur suit x, comme les autres tables du site.

    import zelie; zelie.construire("ambre", rendu=True)
"""
import math
import os

import bpy

L, P, H, EP = 1.10, 0.60, 0.40, 0.010          # longueur, profondeur, hauteur, épaisseur du verre
PANNEAU, AILETTE = 0.80, 0.18                  # longueur des panneaux, largeur des ailettes
RAYON = 0.10                                   # arrondi du plateau et du bas des pieds
PATIN, JEU, CHANFREIN = 0.003, 0.0004, 0.0008  # patins sous les pieds, joint de colle, arête adoucie
LISERE = CHANFREIN                             # largeur du bord sombre vu de face ; exporter.py l'élargit pour la 3D du site

# Part de lumière qui traverse 10 mm de verre (rouge, vert, bleu), relevée là où une, deux et trois épaisseurs se superposent
VERRES = {
    "ambre": {"T": (0.59, 0.335, 0.152), "chant": (0.012, 0.012, 0.012)},
    "clair": {"T": (0.955, 0.985, 0.970), "chant": (0.075, 0.170, 0.145)},
}
# Finitions vendues : couleur du verre, motif imprimé sous le plateau
FINITIONS = {
    "ambre": {"nom": "Marron ambré", "verre": "ambre", "leopard": False},
    "leopard-ambre": {"nom": "Léopard ambré", "verre": "ambre", "leopard": True},
    "leopard-clair": {"nom": "Léopard transparent", "verre": "clair", "leopard": True},
}


# ---------- Formes ----------
def contour(x0, y0, x1, y1, rayons, pas=18):
    """Rectangle, un rayon par angle : bas gauche, bas droit, haut droit, haut gauche. Sens direct."""
    pts = []
    for (cx, cy, sx, sy, a0), r in zip(((x0, y0, 1, 1, 180), (x1, y0, -1, 1, 270), (x1, y1, -1, -1, 0), (x0, y1, 1, -1, 90)), rayons):
        if r <= 0:
            pts.append((cx, cy))
            continue
        for k in range(pas + 1):
            a = math.radians(a0 + 90 * k / pas)
            pts.append((cx + sx * r + r * math.cos(a), cy + sy * r + r * math.sin(a)))
    return pts


def rentre(pts, d):
    """Contour décalé vers l'intérieur de d."""
    n, out = len(pts), []
    for i, (x, y) in enumerate(pts):
        (xa, ya), (xb, yb) = pts[i - 1], pts[(i + 1) % n]
        u, v = (x - xa, y - ya), (xb - x, yb - y)
        lu, lv = math.hypot(*u) or 1, math.hypot(*v) or 1
        n1, n2 = (-u[1] / lu, u[0] / lu), (-v[1] / lv, v[0] / lv)
        bx, by = n1[0] + n2[0], n1[1] + n2[1]
        k = d * 2 / (bx * bx + by * by)
        out.append((x + bx * k, y + by * k))
    return out


def vitre(nom, pts, place, matieres, chanfrein=CHANFREIN):
    """Plaque de verre. place(u, v, t) → point 3D ; t va de 0 à EP dans l'épaisseur. Matière 0 : faces, 1 : chants."""
    n, dedans = len(pts), rentre(pts, LISERE)
    niveaux = [(dedans, 0), (pts, chanfrein), (pts, EP - chanfrein), (dedans, EP)]
    sommets = [place(u, v, t) for c, t in niveaux for u, v in c]
    faces, mats = [list(range(n))[::-1], [3 * n + i for i in range(n)]], [0, 0]
    for k in range(3):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
            mats.append(1)
    # le repère (u, v, t) peut être gauche une fois placé : on remet les faces vers l'extérieur
    a, b, c, o = (place(*q) for q in ((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0)))
    e = [[q[i] - o[i] for i in range(3)] for q in (a, b, c)]
    det = sum(e[0][i] * (e[1][(i + 1) % 3] * e[2][(i + 2) % 3] - e[1][(i + 2) % 3] * e[2][(i + 1) % 3]) for i in range(3))
    if det < 0:
        faces = [list(f)[::-1] for f in faces]
    me = bpy.data.meshes.new(nom)
    me.from_pydata(sommets, [], faces)
    for m in matieres:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", mats)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(25))
    me.validate()
    return bpy.data.objects.new(nom, me)


def boite(nom, x0, x1, y0, y1, z0, z1, matiere):
    me = bpy.data.meshes.new(nom)
    s = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    me.from_pydata(s, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    me.materials.append(matiere)
    return bpy.data.objects.new(nom, me)


# ---------- Matières pour les images calculées (Cycles) ----------
def _matiere(nom):
    m = bpy.data.materials.get(nom)
    if m:
        bpy.data.materials.remove(m)
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m, m.node_tree.nodes, m.node_tree.links


def verre_teinte(nom, T):
    """Verre teinté dans la masse : l'absorption suit l'épaisseur traversée. Les ombres et la lumière diffuse le traversent en ligne droite."""
    m, N, K = _matiere(nom)
    sortie, melange = N.new("ShaderNodeOutputMaterial"), N.new("ShaderNodeMixShader")
    verre, passe = N.new("ShaderNodeBsdfGlass"), N.new("ShaderNodeBsdfTransparent")
    verre.inputs["Color"].default_value, verre.inputs["Roughness"].default_value, verre.inputs["IOR"].default_value = (1, 1, 1, 1), 0.0, 1.52
    passe.inputs["Color"].default_value = (0.96, 0.96, 0.96, 1)
    trajet, ou = N.new("ShaderNodeLightPath"), N.new("ShaderNodeMath")
    ou.operation = "MAXIMUM"
    K.new(trajet.outputs["Is Shadow Ray"], ou.inputs[0])
    K.new(trajet.outputs["Is Diffuse Ray"], ou.inputs[1])
    K.new(ou.outputs[0], melange.inputs[0])
    K.new(verre.outputs[0], melange.inputs[1])
    K.new(passe.outputs[0], melange.inputs[2])
    K.new(melange.outputs[0], sortie.inputs["Surface"])
    sigma = [-math.log(t) / EP for t in T]
    densite = max(sigma) * 1.15
    vol = N.new("ShaderNodeVolumeAbsorption")
    vol.inputs["Color"].default_value, vol.inputs["Density"].default_value = (*[1 - s / densite for s in sigma], 1), densite
    K.new(vol.outputs[0], sortie.inputs["Volume"])
    return m


def brillant(nom, couleur, rugosite=0.16):
    m, N, K = _matiere(nom)
    b, s = N.new("ShaderNodeBsdfPrincipled"), N.new("ShaderNodeOutputMaterial")
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (*couleur, 1), rugosite
    K.new(b.outputs[0], s.inputs["Surface"])
    return m


def encre(nom, masque):
    """Encre noire du motif : opaque dans les taches, rien entre elles."""
    m, N, K = _matiere(nom)
    b, vide, mel, s, im = (N.new(t) for t in ("ShaderNodeBsdfPrincipled", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader", "ShaderNodeOutputMaterial", "ShaderNodeTexImage"))
    im.image = bpy.data.images.load(masque, check_existing=True)
    im.image.colorspace_settings.name = "Non-Color"
    im.extension = "EXTEND"
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (0.010, 0.0085, 0.0075, 1), 0.45
    K.new(im.outputs["Color"], mel.inputs[0])
    K.new(vide.outputs[0], mel.inputs[1])
    K.new(b.outputs[0], mel.inputs[2])
    K.new(mel.outputs[0], s.inputs["Surface"])
    return m


def film(matiere, z=H - EP - JEU / 2):
    """Surface imprimée, juste sous le plateau. UV : 0 à 1 sur la longueur et la profondeur."""
    pts = contour(-L / 2 + 0.0012, -P / 2 + 0.0012, L / 2 - 0.0012, P / 2 - 0.0012, [RAYON - 0.0012] * 4)
    me = bpy.data.meshes.new("motif")
    me.from_pydata([(x, y, z) for x, y in pts], [], [list(range(len(pts)))])
    uv = me.uv_layers.new(name="UVMap")
    for b in me.loops:
        x, y, _ = me.vertices[b.vertex_index].co
        uv.data[b.index].uv = (x / L + 0.5, y / P + 0.5)
    me.materials.append(matiere)
    return bpy.data.objects.new("motif", me)


# ---------- Assemblage ----------
def pieces(faces, chant, patin):
    """Les cinq plaques et les huit patins."""
    bas, haut, y = PATIN, H - EP - JEU, P / 2 - AILETTE
    out = [vitre("plateau", contour(-L / 2, -P / 2, L / 2, P / 2, [RAYON] * 4, 24), lambda u, v, t: (u, v, H - EP + t), (faces, chant))]
    for nom, s in (("avant", -1), ("arriere", 1)):
        x0, x1 = (-L / 2, -L / 2 + PANNEAU) if s < 0 else (L / 2 - PANNEAU, L / 2)
        # grand panneau : sa face extérieure est à 18 cm du bord du plateau
        out.append(vitre(f"panneau-{nom}", contour(x0, bas, x1, haut, [RAYON, RAYON, 0, 0]), lambda u, v, t, s=s: (u, s * (y - t), v), (faces, chant)))
        out.append(vitre(f"ailette-{nom}", contour(y + JEU, bas, P / 2, haut, [0, RAYON, 0, 0]), lambda u, v, t, s=s: (t - EP / 2, s * u, v), (faces, chant)))
        for x in (x0 + RAYON + 0.02, x1 - RAYON - 0.02):
            yc = s * (y - EP / 2)
            out.append(boite(f"patin-{nom}-{'g' if x < (x0 + x1) / 2 else 'd'}", x - 0.017, x + 0.017, yc - 0.0042, yc + 0.0042, 0, bas, patin))
        ya = s * (P / 2 - RAYON - 0.02)
        out.append(boite(f"patin-ailette-{nom}", -0.0042, 0.0042, ya - 0.017, ya + 0.017, 0, bas, patin))
    return out


def construire(finition, masque=None, collection=None, nom="Zelie"):
    """Table prête pour Cycles ; renvoie l'objet parent."""
    f, v = FINITIONS[finition], VERRES[FINITIONS[finition]["verre"]]
    teinte = f["verre"]
    objets = pieces(verre_teinte(f"verre-{teinte}", v["T"]), brillant(f"chant-{teinte}", v["chant"]), brillant("patin", (0.25, 0.24, 0.23), 0.6))
    if f["leopard"]:
        objets.append(film(encre("encre-leopard", masque or os.path.join(os.path.dirname(os.path.abspath(__file__)), "leopard.png"))))
    col = collection or bpy.context.scene.collection
    parent = bpy.data.objects.new(nom, None)
    parent.empty_display_size = 0.1
    col.objects.link(parent)
    for o in objets:
        col.objects.link(o)
        o.parent = parent
    return parent
