"""Salon méditerranéen : la pièce où la table Zelie est photographiée, puis visitée en VR.

Murs à la chaux, deux portes-fenêtres en arc, voilages de lin, parquet de chêne, tapis de laine, olivier.
Tout est construit par calcul. La table est à l'origine ; x va vers la droite, y vers le canapé, z vers le haut. Mètres.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

from formes import Atelier, Matiere, arc, bloc, courbe_lisse, coussin, maille, mur, objet, rideau, tour, tubes

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
X0, X1, Y0, Y1, HP, EPM = -3.10, 3.10, -3.05, 2.25, 2.80, 0.30
FENETRES = [(1.05, 0.60, 1.72), (-1.15, 0.60, 1.72)]   # centre en y, demi-largeur, naissance de l'arc
PORTE = (-1.75, 0.50, 1.65)
NICHE = (0.75, 0.42, 1.55, 0.72)                        # la quatrième valeur est la hauteur de l'appui
TAPIS = (2.70, 1.95, 0.0, 0.12)                         # longueur, largeur, centre


# ---------- Matières ----------
def teinte(c, k):
    return tuple(min(1, v * k) for v in c)


def enduit(nom, c=(0.80, 0.764, 0.690)):
    M = Matiere(nom)
    P = M.coord()
    nuage, passe, grain = M.bruit(P, 0.9, 5, 0.55, 0.5), M.bruit(P, 4.5, 7, 0.62, 1.3), M.bruit(P, 170, 2)
    couleur = M.rampe(nuage, (0.30, teinte(c, 0.95)), (0.72, teinte(c, 1.03)))
    h = M.calc("ADD", passe, M.calc("MULTIPLY", grain, 0.10))
    return M.principal(couleur, 0.93, M.relief(h, 0.006, 0.45))


def chene(nom, uv=False, ton=1.0):
    """Chêne clair mat. Le fil suit x (coordonnées de l'objet) ou u (UV en mètres, une valeur « hasard » par lame)."""
    M = Matiere(nom)
    alea = M.n("Attribute", attribute_name="hasard").outputs["Fac"] if uv else M.n("ObjectInfo").outputs["Random"]
    v = M.n("VectorMath", {0: M.coord("UV" if uv else "Object")}, operation="ADD")
    M.relie(M.n("VectorMath", {0: (37.0, 11.0, 5.0), "Scale": alea}, operation="SCALE"), v.inputs[1])
    vers = lambda e: M.n("Mapping", {"Vector": v, "Scale": e})
    large = M.bruit(vers((0.55, 5.0, 5.0)), 1, 3, 0.5, 0.5)
    fibre = M.bruit(vers((1.1, 30.0, 30.0)), 1, 7, 0.66, 0.35)
    pores = M.bruit(vers((10.0, 430.0, 430.0)), 1, 2, 0.5)
    y = M.n("SeparateXYZ", {0: v}).outputs[1]
    cernes = M.calc("SINE", M.calc("ADD", M.calc("MULTIPLY", y, 120.0), M.calc("MULTIPLY", large, 26.0)))
    cernes = M.calc("POWER", M.entre(cernes, -1, 1), 2.6)
    g = M.calc("ADD", M.calc("MULTIPLY", fibre, 0.66), M.calc("MULTIPLY", cernes, 0.085))
    couleur = M.rampe(g, (0.22, teinte((0.590, 0.462, 0.330), ton)), (0.42, teinte((0.520, 0.396, 0.270), ton)), (0.72, teinte((0.400, 0.290, 0.186), ton)))
    couleur = M.melange(M.entre(pores, 0.56, 0.72, 0, 0.28), couleur, teinte((0.27, 0.185, 0.112), ton))
    nuance = M.rampe(alea, (0.0, (0.80, 0.80, 0.80)), (0.5, (0.96, 0.95, 0.93)), (1.0, (1.10, 1.08, 1.05)))
    couleur = M.melange(1.0, couleur, nuance, "MULTIPLY")
    h = M.calc("ADD", M.calc("MULTIPLY", pores, -0.7), M.calc("MULTIPLY", fibre, -0.3))
    return M.principal(couleur, M.entre(fibre, 0.2, 0.8, 0.36, 0.52), M.relief(h, 0.0005, 0.35), Specular_IOR_Level=0.42)


def toile(nom, c, relief=0.0007, chine=0.055):
    """Lin tissé : fils croisés et léger chiné."""
    M = Matiere(nom)
    P = M.coord()
    vers = lambda e: M.n("Mapping", {"Vector": P, "Scale": e})
    a, b = M.bruit(vers((1050, 130, 330)), 1, 2, 0.6), M.bruit(vers((130, 1050, 330)), 1, 2, 0.6)
    fils, nuage = M.calc("MAXIMUM", a, b), M.bruit(P, 95, 3, 0.6)
    t = M.calc("ADD", M.calc("MULTIPLY", fils, 0.6), M.calc("MULTIPLY", nuage, 0.4))
    couleur = M.rampe(t, (0.36, teinte(c, 1 - chine * 1.5)), (0.64, teinte(c, 1 + chine * 0.6)))
    return M.principal(couleur, 0.95, M.relief(fils, relief, 0.55), Sheen_Weight=0.22, Sheen_Roughness=0.45, Specular_IOR_Level=0.2)


def bouclette(nom, c, maille_m=0.0068, relief=0.0035, liseré=None):
    """Laine bouclée. liseré : (demi-longueur, demi-largeur, distance au bord) trace un sillon."""
    M = Matiere(nom)
    P = M.coord()
    trouble = M.n("VectorMath", {0: P}, operation="ADD")
    M.relie(M.n("VectorMath", {0: M.bruit(P, 60, 2).outputs["Color"], "Scale": 0.010}, operation="SCALE"), trouble.inputs[1])
    boucle = M.n("TexVoronoi", {"Vector": trouble, "Scale": 1 / maille_m, "Randomness": 0.85}, feature="F1").outputs["Distance"]
    fibre, nuage = M.bruit(P, 900, 2), M.bruit(P, 3.2, 4, 0.6)
    creux = M.entre(boucle, 0.15, 0.75)
    couleur = M.melange(creux, teinte(c, 1.06), teinte(c, 0.70))
    couleur = M.melange(1.0, couleur, M.rampe(nuage, (0.32, (0.93, 0.925, 0.92)), (0.70, (1.04, 1.04, 1.04))), "MULTIPLY")
    h = M.calc("ADD", M.calc("MULTIPLY", creux, -1.0), M.calc("MULTIPLY", fibre, 0.22))
    N = M.relief(h, relief, 0.8)
    if liseré:
        x, y, _ = M.n("SeparateXYZ", {0: P}).outputs
        d = M.calc("MAXIMUM", M.calc("SUBTRACT", M.calc("ABSOLUTE", x), liseré[0]), M.calc("SUBTRACT", M.calc("ABSOLUTE", y), liseré[1]))
        sillon = M.entre(M.calc("ABSOLUTE", M.calc("ADD", d, liseré[2])), 0.006, 0.013, 1, 0)
        couleur = M.melange(sillon, couleur, liseré[3])
        N = M.relief(M.calc("MULTIPLY", sillon, -1.0), 0.006, 1.0, N)
    return M.principal(couleur, 0.97, N, Sheen_Weight=0.35, Sheen_Roughness=0.6, Specular_IOR_Level=0.12)


def voile(nom, c=(0.90, 0.875, 0.83), ouvert=0.40):
    """Lin transparent : plus serré quand on le voit de biais."""
    M = Matiere(nom)
    P = M.coord()
    trame = M.bruit(M.n("Mapping", {"Vector": P, "Scale": (60, 60, 900)}), 1, 2)
    fil = M.bruit(M.n("Mapping", {"Vector": P, "Scale": (700, 700, 22)}), 1, 3)
    couleur = M.rampe(M.calc("MULTIPLY", M.calc("ADD", trame, fil), 0.5), (0.35, teinte(c, 0.93)), (0.65, teinte(c, 1.03)))
    etoffe = M.n("MixShader", {0: 0.52, 1: M.n("BsdfDiffuse", {"Color": couleur}), 2: M.n("BsdfTranslucent", {"Color": couleur})})
    biais = M.n("LayerWeight", {"Blend": 0.5}).outputs["Facing"]
    passe = M.calc("MULTIPLY", M.calc("SUBTRACT", 1.0, biais), M.entre(fil, 0.3, 0.7, ouvert * 0.8, ouvert * 1.15))
    return M.fin(M.n("MixShader", {0: passe, 1: etoffe, 2: M.n("BsdfTransparent")}))


def lisse(nom, c, rug, **autres):
    return Matiere(nom).principal(c, rug, **autres)


def gres(nom, c, rug=0.62, email=0.0):
    """Céramique tournée : mouchetis discret, fines traces de doigts."""
    M = Matiere(nom)
    P = M.coord()
    points, tours = M.bruit(P, 260, 2, 0.6), M.bruit(M.n("Mapping", {"Vector": P, "Scale": (3, 3, 160)}), 1, 3)
    couleur = M.rampe(points, (0.36, teinte(c, 0.80)), (0.47, c), (0.70, teinte(c, 1.05)))
    return M.principal(couleur, rug, M.relief(tours, 0.0012, 0.35), Coat_Weight=email, Coat_Roughness=0.08)


def feuillage(nom):
    M = Matiere(nom)
    alea = M.n("Attribute", attribute_name="hasard").outputs["Fac"]
    dessus = M.rampe(alea, (0.0, (0.060, 0.082, 0.036)), (0.6, (0.105, 0.130, 0.062)), (1.0, (0.175, 0.195, 0.100)))
    dessous = M.rampe(alea, (0.0, (0.250, 0.285, 0.215)), (1.0, (0.370, 0.400, 0.310)))
    couleur = M.melange(M.n("NewGeometry").outputs["Backfacing"], dessus, dessous)
    f = M.n("BsdfPrincipled", {"Base Color": couleur, "Roughness": 0.48, "Specular IOR Level": 0.35})
    return M.fin(M.n("MixShader", {0: 0.28, 1: f, 2: M.n("BsdfTranslucent", {"Color": M.rampe(alea, (0, (0.16, 0.22, 0.05)), (1, (0.27, 0.33, 0.10)))})}))


def imprime(nom, chemin):
    """Panneau de verre Zarkesh : image sous un verre satiné."""
    M = Matiere(nom)
    im = M.n("TexImage", {"Vector": M.coord("UV")})
    im.image = bpy.data.images.load(chemin, check_existing=True)
    return M.principal(im.outputs["Color"], 0.30, Coat_Weight=0.8, Coat_Roughness=0.10, Coat_IOR=1.5)


# ---------- Pièce ----------
def parquet(A, mat, noir):
    rng = random.Random(3)
    larg, joint, chan, prof = 0.182, 0.0007, 0.0016, 0.0012
    s, f, uv, alea = [], [], [], []
    y, rang = Y0 - EPM, 0
    while y < Y1 + 0.02:
        x = X0 - EPM - rng.uniform(0, 1.6)
        while x < X1 + 1.6:
            l = rng.uniform(1.25, 2.15)
            a, b, c, d = max(x + joint, X0 - EPM - 0.02), min(x + l - joint, X1 + 1.62), y + joint, y + larg - joint  # rien ne dépasse sur la terrasse
            n, h, o = len(s), rng.random(), (rng.uniform(0, 50), rng.uniform(0, 50))
            x0, x = x, x + l
            if b - a < 0.01:
                continue
            s += [(a, c, -prof), (b, c, -prof), (b, d, -prof), (a, d, -prof), (a + chan, c + chan, 0), (b - chan, c + chan, 0), (b - chan, d - chan, 0), (a + chan, d - chan, 0)]
            for q in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
                f.append(tuple(n + i for i in q))
                uv += [(s[n + i][0] - x0 + o[0], s[n + i][1] - y + o[1]) for i in q]
                alea.append(h)
        y += larg
        rang += 1
    me = maille("parquet", s, f)
    me.uv_layers.new(name="bois").data.foreach_set("uv", [v for p in uv for v in p])
    me.attributes.new("hasard", "FLOAT", "FACE").data.foreach_set("value", alea)
    A.pose("sol", objet("parquet", me, mat))
    A.pose("sol", bloc("sous-couche", (X1 - X0 + EPM + 1.72, Y1 - Y0 + 2 * EPM, 0.02), 0, noir)).location = ((1.7 - EPM - 0.02) / 2, (Y0 + Y1) / 2, -0.0135)


def murs(A, M):
    E = EPM
    # repères : (u, v, épaisseur) → pièce ; le mur est posé à l'extérieur de la pièce
    gauche = Matrix(((0, 0, -1, X0 - E / 2), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    droite = Matrix(((0, 0, 1, X1 + E / 2), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    b = 0.03  # les murs descendent un peu sous le sol
    plein = [(Y0 - E, -b), (Y1 + E, -b), (Y1 + E, HP + b), (Y0 - E, HP + b)]
    A.pose("murs", mur("mur-fenetres", plein, [arc(c, d, n, -0.02) for c, d, n in FENETRES], E, gauche, M["mur"]))
    A.pose("murs", mur("mur-niche", plein, [arc(*PORTE, -0.02), arc(NICHE[0], NICHE[1], NICHE[2], NICHE[3])], E, droite, M["mur"]))
    A.pose("murs", bloc("fond-niche", (0.02, 1.1, 1.6), 0, M["mur"])).location = (X1 + E - 0.03, NICHE[0], 1.35)
    A.pose("murs", bloc("mur-canape", (X1 - X0 + 2 * E, E, HP + 0.1), 0, M["mur"])).location = (0, Y1 + E / 2, HP / 2)
    A.pose("murs", bloc("mur-entree", (X1 - X0 + 2 * E, E, HP + 0.1), 0, M["mur"])).location = (0, Y0 - E / 2, HP / 2)
    A.pose("murs", bloc("plafond", (X1 - X0 + 2 * E, Y1 - Y0 + 2 * E, 0.1), 0, M["plafond"])).location = (0, (Y0 + Y1) / 2, HP + 0.05)
    # gorge arrondie entre murs et plafond
    r, pas = 0.09, 6
    pts = [(r * (1 - math.sin(math.pi / 2 * k / pas)), r * (1 - math.cos(math.pi / 2 * k / pas))) for k in range(pas + 1)]  # (retrait du mur, descente)
    coins = [(X0, Y0, 1, 1), (X1, Y0, -1, 1), (X1, Y1, -1, -1), (X0, Y1, 1, -1)]
    s = [(x + sx * a, y + sy * a, HP - d) for x, y, sx, sy in coins for a, d in pts]
    f = [((i * (pas + 1) + k), ((i + 1) % 4) * (pas + 1) + k, ((i + 1) % 4) * (pas + 1) + k + 1, i * (pas + 1) + k + 1) for i in range(4) for k in range(pas)]
    A.pose("murs", objet("gorge", maille("gorge", s, f), M["plafond"], lisse=180))
    # plinthes
    for nom, x, y, lx, ly in [("canape", 0, Y1 - 0.007, X1 - X0, 0.014), ("entree", 0, Y0 + 0.007, X1 - X0, 0.014)]:
        A.pose("murs", bloc("plinthe-" + nom, (lx, ly, 0.075), 0.003, M["blanc"], seg=2)).location = (x, y, 0.0375)
    coupes = sorted((c - d, c + d) for c, d, _ in FENETRES)
    for x, bouts in ((X0 + 0.007, coupes), (X1 - 0.007, [(PORTE[0] - PORTE[1], PORTE[0] + PORTE[1])])):
        a = Y0
        for d, g in bouts + [(Y1, Y1)]:
            A.pose("murs", bloc("plinthe", (0.014, d - a, 0.075), 0.003, M["blanc"], seg=2)).location = (x, (a + d) / 2, 0.0375)
            a = g
    # couloir derrière la porte en arc
    A.pose("murs", bloc("couloir", (0.1, 3.0, HP), 0, M["mur"])).location = (X1 + E + 1.25, PORTE[0], HP / 2)
    for y in (PORTE[0] - 1.1, PORTE[0] + 1.1):
        A.pose("murs", bloc("couloir-cote", (1.3, 0.1, HP), 0, M["mur"])).location = (X1 + E + 0.62, y, HP / 2)


def fenetre(A, M, cy, demi, nais, k):
    """Porte-fenêtre à deux battants : cadre en arc, montants, petits bois."""
    x, r = X0 - 0.17, 0.0
    chemin = lambda d: [(x, cy - d, 0.0)] + [(x, cy + d * math.cos(math.pi - math.pi * i / 32), nais + d * math.sin(math.pi * i / 32)) for i in range(33)] + [(x, cy + d, 0.0)]
    out = []

    def profil(pts, lx, ly):
        """Cadre à section rectangulaire le long d'un chemin plan."""
        n, s, f = len(pts), [], []
        for i, p in enumerate(pts):
            a, b = Vector(pts[max(0, i - 1)]), Vector(pts[min(n - 1, i + 1)])
            t = (b - a).normalized()
            nn = Vector((0, -t.z, t.y))
            c = Vector(p)
            s += [c + Vector((sx * lx / 2, 0, 0)) + nn * sy * ly / 2 for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for i in range(n - 1):
            for q in range(4):
                a, b = i * 4, i * 4 + 4
                f.append((a + q, a + (q + 1) % 4, b + (q + 1) % 4, b + q))
        return s, f
    for d, lx, ly in ((demi - 0.022, 0.075, 0.045), (demi - 0.066, 0.052, 0.050)):
        s, f = profil(chemin(d), lx, ly)
        me = maille(f"cadre-{k}", s, f)
        me.validate()
        o = objet(f"cadre-{k}", me, M["blanc"], lisse=40)
        out.append(A.pose("menuiserie", o))
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    dd = demi - 0.09
    barres = [((0.053, 0.092, nais), (x, cy, nais / 2)), ((0.060, 2 * dd, 0.060), (x, cy, nais)), ((0.057, 2 * dd, 0.110), (x, cy, 0.0562)), ((0.036, 0.026, dd), (x, cy, nais + dd / 2))]
    for z in (0.62, 1.17):
        barres.append(((0.036, 2 * dd, 0.024), (x, cy, z)))
    for d, p in barres:
        A.pose("menuiserie", bloc(f"bois-{k}", d, 0.005, M["blanc"], seg=2)).location = p
    # poignée
    A.pose("objets", tubes(f"poignee-{k}", [([(x + 0.045, cy + 0.02, 1.02), (x + 0.075, cy + 0.02, 1.02)], 0.007, 0.007, False), ([(x + 0.075, cy + 0.02, 1.025), (x + 0.075, cy + 0.02, 0.915)], 0.0065, 0.0065, False)], M["laiton"], seg=12))


def terrasse(A, M):
    """Dehors : dallage clair et muret blanc, baignés de soleil."""
    A.pose("dehors", bloc("dallage", (3.2, 9, 0.04), 0, M["dalle"])).location = (X0 - EPM - 1.6, 0, -0.03)
    A.pose("dehors", bloc("muret", (0.22, 9, 0.92), 0.03, M["chaux"])).location = (X0 - EPM - 2.4, 0, 0.46)


# ---------- Mobilier ----------
def canape(A, M, place=(0.42, 1.62, 0)):
    p = bpy.data.objects.new("canape", None)
    A.scene.collection.objects.link(p)
    p.location = place
    L, P, bras = 2.42, 0.96, 0.17
    pose = lambda o, pl, rot=None, g="canape": A.pose(g, o, pl, rot, p)
    t = M["sofa"]
    pose(bloc("canape-socle", (L - 0.02, P - 0.03, 0.17), 0.035, t, seg=5), (0, 0, 0.165))
    for s in (-1, 1):
        pose(bloc("canape-bras", (bras, P, 0.48), 0.058, t, seg=7), (s * (L - bras) / 2, 0, 0.31))
    pose(bloc("canape-dos", (L - 2 * bras + 0.03, 0.20, 0.60), 0.062, t, seg=7), (0, P / 2 - 0.115, 0.40), (math.radians(-5), 0, 0))
    for x in (-L / 2 + 0.12, L / 2 - 0.12):
        for y in (-P / 2 + 0.12, P / 2 - 0.12):
            pose(tour("canape-pied", [(0.018, 0), (0.026, 0.085)], M["bois"], seg=24), (x, y, 0), g="mobilier")
    w = (L - 2 * bras) / 2
    for i, s in enumerate((-1, 1)):
        o = coussin(A, "canape", f"assise-{i}", w - 0.004, 0.74, t, soufflet=0.135, gonfle=5.0, raideur=16, plis=1.0, n=34, images=34)
        o.parent, o.location = p, (s * w / 2, -0.095, 0.332)
        d = coussin(A, "canape", f"dossier-{i}", w - 0.03, 0.50, t, soufflet=0.10, gonfle=8.0, raideur=12, plis=0.6, n=34, images=36)
        d.parent, d.location, d.rotation_euler = p, (s * w / 2, 0.215, 0.605), (math.radians(74), 0, math.radians(s * -1.5))
    # coussins décoratifs
    for i, (x, y, z, dim, mat, rx, rz, ry) in enumerate([(-0.76, 0.05, 0.62, 0.50, "terre", 63, 13, 3), (-0.50, -0.055, 0.585, 0.40, "sable", 60, -7, -4), (0.80, 0.045, 0.615, 0.48, "ambre", 64, -15, -5)]):
        c = coussin(A, "canape", f"deco-{i}", dim, dim, M[mat], gonfle=5.5, raideur=12, plis=0.35, n=36, images=42)
        c.parent, c.location, c.rotation_euler = p, (x, y, z), Euler((math.radians(rx), math.radians(ry), math.radians(rz)))
    return p


def fauteuil(A, M, place=(-1.72, 0.02, 0), angle=-72):
    """Fauteuil bas : châssis de chêne, coussins de lin. L'avant regarde vers -y avant rotation."""
    p = bpy.data.objects.new("fauteuil", None)
    A.scene.collection.objects.link(p)
    p.location, p.rotation_euler = place, (0, 0, math.radians(angle))
    pose = lambda o, pl=(0, 0, 0), rot=None: A.pose("mobilier", o, pl, rot, p)
    B, lx, y0, y1 = M["bois"], 0.335, -0.34, 0.33
    for s in (-1, 1):
        x = s * lx
        pose(tubes("fauteuil-pieds", [
            (courbe_lisse([(x, y0, 0), (x, y0 + 0.012, 0.30), (x, y0 + 0.02, 0.575)], 4), 0.0135, 0.0205, False),
            (courbe_lisse([(x, y1 + 0.10, 0), (x, y1 + 0.015, 0.30), (x, y1 + 0.02, 0.56)], 4), 0.0135, 0.0205, False),
            ([(x, y0 + 0.01, 0.265), (x, y1 + 0.02, 0.235)], 0.0165, 0.0165, False)], B, seg=16))
        b = bloc("fauteuil-bras", (0.80, 0.066, 0.026), 0.0125, B, seg=4)
        pose(b, (x, -0.005, 0.585), (0, math.radians(1.6), math.radians(90)))
    trav = [([(-lx, y, z), (lx, y, z)], 0.0155, 0.0155, False) for y, z in ((y0 + 0.02, 0.262), (y1, 0.236))]
    pose(tubes("fauteuil-traverses", trav, B, seg=16))
    # dossier incliné
    haut, bas = (y1 + 0.20, 0.80), (y1 + 0.005, 0.245)
    lattes = [([(s * 0.285, bas[0], bas[1]), (s * 0.285, haut[0], haut[1])], 0.0155, 0.0135, False) for s in (-1, 1)]
    lattes += [([(-0.285, bas[0] + (haut[0] - bas[0]) * t, bas[1] + (haut[1] - bas[1]) * t), (0.285, bas[0] + (haut[0] - bas[0]) * t, bas[1] + (haut[1] - bas[1]) * t)], 0.0125, 0.0125, False) for t in (0.30, 0.52, 0.74, 0.97)]
    pose(tubes("fauteuil-dossier", lattes, B, seg=14))
    a = coussin(A, "mobilier", "fauteuil-assise", 0.60, 0.64, M["creme"], soufflet=0.085, gonfle=5.0, raideur=16, plis=1.0, n=30, images=34)
    a.parent, a.location, a.rotation_euler = p, (0, -0.015, 0.335), (math.radians(-2.4), 0, 0)
    d = coussin(A, "mobilier", "fauteuil-coussin", 0.58, 0.50, M["creme"], soufflet=0.07, gonfle=6.0, raideur=14, plis=0.8, n=30, images=34)
    d.parent, d.location, d.rotation_euler = p, (0, 0.335, 0.63), (math.radians(70), 0, 0)
    return p


def olivier(A, M, place=(-2.52, 1.70, 0), graine=7):
    rng = random.Random(graine)
    p = bpy.data.objects.new("olivier", None)
    A.scene.collection.objects.link(p)
    p.location = place
    pot = [(0.150, 0), (0.158, 0.008), (0.196, 0.20), (0.212, 0.375), (0.224, 0.383), (0.226, 0.415), (0.219, 0.422), (0.206, 0.420), (0.200, 0.375), (0.198, 0.355)]
    A.pose("mobilier", tour("pot", pot, M["terre-cuite"], seg=72), parent=p)
    A.pose("mobilier", tour("terreau", [(0.199, 0.358), (0.10, 0.368), (0.0, 0.372)], M["terreau"], seg=32), parent=p)
    chemins, feuilles = [], []
    va = lambda d, e: (d + Vector((rng.gauss(0, e), rng.gauss(0, e), rng.gauss(0, e)))).normalized()

    def branche(o, d, l, r, niveau):
        pas, pts = 6, [o.copy()]
        for i in range(pas):
            d = va(d + Vector((0, 0, 0.10 if niveau < 3 else -0.05)), 0.13 + 0.05 * niveau)
            pts.append(pts[-1] + d * l / pas)
        chemins.append((courbe_lisse(pts, 2), r, r * 0.45, False))
        if niveau == 3:
            n = max(8, int(l / 0.021))
            for i in range(n):
                t = 0.10 + 0.90 * i / n
                k = min(pas - 1, int(t * pas))
                q, ax = pts[k].lerp(pts[k + 1], t * pas - k), (pts[k + 1] - pts[k]).normalized()
                cote = ax.cross(Vector((0.3, 0.1, 1))).normalized()
                cote.rotate(Matrix.Rotation(math.pi / 2 * (i % 2) + rng.gauss(0, 0.35), 3, ax))
                for s in (-1, 1):
                    feuilles.append((q, (ax * rng.uniform(0.45, 0.95) + cote * s + Vector((0, 0, rng.uniform(-0.15, 0.25)))).normalized(), rng.uniform(0.040, 0.066), rng.uniform(-0.9, 0.9)))
            return
        for i in range((5, 6, 6)[niveau]):
            t = rng.uniform(0.38, 1.0) if niveau else 0.70 + 0.30 * i / 4
            k = min(pas - 1, int(t * pas * 0.999))
            q = pts[k].lerp(pts[k + 1], t * pas - k)
            ax = (pts[k + 1] - pts[k]).normalized()
            az, ecart = (2.4 * i + rng.gauss(0, 0.4)), (0.75, 0.8, 0.85)[niveau] + rng.gauss(0, 0.12)
            u = ax.cross(Vector((0.2, 0.9, 0.1))).normalized()
            u.rotate(Matrix.Rotation(az, 3, ax))
            branche(q, (ax * math.cos(ecart) + u * math.sin(ecart)).normalized(), l * (0.66, 0.60, 0.62)[niveau] * rng.uniform(0.75, 1.15), r * (0.50, 0.46, 0.42)[niveau], niveau + 1)

    branche(Vector((0.01, 0, 0.34)), Vector((0.05, -0.02, 1)).normalized(), 0.82, 0.020, 0)
    A.pose("mobilier", tubes("branches", chemins, M["ecorce"], seg=6), parent=p)
    s, f, alea = [], [], []
    for q, d, l, tw in feuilles:
        u = d.cross(Vector((0, 0, 1)))
        u = u.normalized() if u.length > 0.05 else Vector((1, 0, 0))
        u.rotate(Matrix.Rotation(tw, 3, d))
        w, n = u * l * 0.115, u.cross(d) * l
        b = len(s)
        s += [q, q + d * l * 0.42 + w + n * 0.045, q + d * l * 0.45 + n * 0.005, q + d * l * 0.42 - w + n * 0.045, q + d * l - n * 0.06]
        f += [(b, b + 1, b + 2), (b, b + 2, b + 3), (b + 1, b + 4, b + 2), (b + 2, b + 4, b + 3)]
        alea += [rng.random()] * 4
    me = maille("feuilles", s, f)
    me.attributes.new("hasard", "FLOAT", "FACE").data.foreach_set("value", alea)
    A.pose("feuilles", objet("feuilles", me, M["feuille"], lisse=180), parent=p)
    return len(feuilles)


def livre(A, M, dims, place, angle, couverture, groupe="objets"):
    l, w, h = dims
    p = bpy.data.objects.new("livre", None)
    A.scene.collection.objects.link(p)
    p.location, p.rotation_euler = place, (0, 0, math.radians(angle))
    e = 0.0026
    A.pose(groupe, bloc("livre-pages", (l - 0.008, w - 0.007, h - 2 * e), 0.0008, M["pages"], seg=1), (0.002, 0, h / 2), parent=p)
    for z in (e / 2, h - e / 2):
        A.pose(groupe, bloc("livre-plat", (l, w, e), 0.0009, M[couverture], seg=2), (0, 0, z), parent=p)
    A.pose(groupe, bloc("livre-dos", (e, w, h), 0.0011, M[couverture], seg=2), (-l / 2 + e / 2, 0, h / 2), parent=p)


def panneau_mural(A, M, place, l, h):
    """Un panneau Zarkesh, motif « Olivier », décollé du mur."""
    o = bloc("panneau-olivier", (l, 0.010, h), 0.0012, M["olivier"], M["tranche"], seg=2)
    me, (x, y, z) = o.data, place
    uv = me.uv_layers.new(name="UVMap")
    k = 0.93 * l  # l'image est carrée : on garde sa partie haute
    for pg in me.polygons:
        pg.material_index = 0 if abs(pg.normal.y) > 0.9 else 1
        for i in pg.loop_indices:
            c = me.vertices[me.loops[i].vertex_index].co
            uv.data[i].uv = (0.5 + c.x / l * 0.99, 0.995 - (h / 2 - c.z) / l * 0.99)
    A.pose("objets", o, place)


def suspension(A, M, place=(0.15, 0.25, 0), z=2.26, r=0.235):
    pts, n = [], 96
    for i in range(n + 1):
        a = -math.pi / 2 + math.pi * (0.045 + 0.91 * i / n)
        c = 1 - 0.011 * abs(math.sin(math.pi * 15 * i / n)) ** 0.5 * -1
        pts.append((r * c * math.cos(a), z + r * 0.94 * c * math.sin(a)))
    A.pose("mobilier", tour("lanterne", pts, M["papier"], seg=72, lisse=60)).location = place
    A.pose("mobilier", tubes("cordon", [([(0, 0, z + r * 0.9), (0, 0, HP)], 0.0022, 0.0022, False)], M["noir"], seg=8)).location = place
    A.pose("mobilier", tour("rosace", [(0.045, HP - 0.022), (0.048, HP - 0.018), (0.048, HP)], M["blanc"], seg=40)).location = place


def enfilade(A, M, place=(0.35, Y0 + 0.235, 0)):
    p = bpy.data.objects.new("enfilade", None)
    A.scene.collection.objects.link(p)
    p.location = place
    L, P, H = 1.90, 0.42, 0.70
    pose = lambda o, pl, rot=None: A.pose("mobilier", o, pl, rot, p)
    B = M["bois"]
    pose(bloc("enfilade-dessus", (L, P, 0.028), 0.005, B, seg=3), (0, 0, H - 0.014))
    pose(bloc("enfilade-dessous", (L - 0.02, P - 0.01, 0.024), 0.004, B, seg=2), (0, 0, 0.152))
    for s in (-1, 1):
        pose(bloc("enfilade-cote", (H - 0.17, P, 0.026), 0.004, B, seg=2), (s * (L / 2 - 0.013), 0, (H + 0.12) / 2), (0, math.radians(90), 0))
        for y in (-0.13, 0.13):
            pose(tour("enfilade-pied", [(0.012, 0), (0.019, 0.145)], B, seg=20), (s * (L / 2 - 0.16), y, 0))
    pose(bloc("enfilade-fond", (L - 0.06, 0.02, H - 0.18), 0, B), (0, -P / 2 + 0.03, 0.42))
    n, l = 104, L - 0.058
    lames = [([(-l / 2 + l * (i + 0.5) / n, P / 2 - 0.018, 0.166), (-l / 2 + l * (i + 0.5) / n, P / 2 - 0.018, H - 0.030)], l / n * 0.46, l / n * 0.46, False) for i in range(n)]
    pose(tubes("enfilade-lames", lames, B, seg=8), (0, 0, 0))
    # lampe, vase, livres
    pose(tour("lampe-pied", [(0.062, 0), (0.066, 0.006), (0.105, 0.09), (0.112, 0.15), (0.092, 0.225), (0.040, 0.285), (0.018, 0.305), (0.016, 0.34)], M["gres-clair"]), (-0.66, 0, H))
    pose(tour("abat-jour", [(0, 0.329), (0.181, 0.329), (0.1835, 0.315), (0.186, 0.316), (0.148, 0.555), (0.146, 0.555), (0, 0.547)], M["papier"], seg=72), (-0.66, 0, H))
    pose(tour("vase-petrole", [(0.045, 0), (0.05, 0.004), (0.088, 0.07), (0.096, 0.13), (0.076, 0.20), (0.034, 0.255), (0.030, 0.30), (0.038, 0.318), (0.034, 0.316), (0.026, 0.30), (0.026, 0.26)], M["gres-petrole"]), (0.62, 0.02, H))
    livre(A, M, (0.27, 0.20, 0.028), (place[0] + 0.12, place[1], H), 4, "lin", "mobilier")


def niche(A, M):
    y, d, n, z0 = NICHE
    x = X1 + 0.13
    for z in (1.12, 1.50):
        A.pose("mobilier", bloc("etagere", (2 * d + 0.02, 0.20, 0.022), 0.003, M["bois"], seg=2), (x + 0.02, y, z), (0, 0, math.radians(90)))
    pieces = [("gres-clair", [(0.05, 0), (0.054, 0.004), (0.086, 0.06), (0.084, 0.12), (0.050, 0.175), (0.036, 0.20), (0.042, 0.222), (0.037, 0.22), (0.030, 0.20)], (x, y - 0.20, z0)),
              ("terre-cuite", [(0.055, 0), (0.06, 0.005), (0.10, 0.04), (0.128, 0.085), (0.124, 0.087), (0.095, 0.045), (0.03, 0.012), (0, 0.010)], (x, y + 0.16, z0)),
              ("gres-fonce", [(0.040, 0), (0.043, 0.004), (0.060, 0.05), (0.062, 0.11), (0.047, 0.165), (0.043, 0.175), (0.039, 0.173), (0.040, 0.15)], (x, y + 0.20, 1.131)),
              ("gres-clair", [(0.048, 0), (0.052, 0.004), (0.082, 0.032), (0.103, 0.068), (0.099, 0.07), (0.076, 0.035), (0.02, 0.012), (0, 0.011)], (x, y - 0.15, 1.131)),
              ("gres-petrole", [(0.036, 0), (0.039, 0.003), (0.058, 0.045), (0.050, 0.10), (0.022, 0.145), (0.019, 0.19), (0.026, 0.205), (0.022, 0.204), (0.014, 0.19)], (x, y + 0.02, 1.511))]
    for i, (m, prof, pl) in enumerate(pieces):
        A.pose("mobilier", tour(f"ceramique-{i}", prof, M[m], seg=56), pl)


def tapis(A, M):
    L, P, cx, cy = TAPIS
    o = bloc("tapis", (L, P, 0.013), 0.0055, M["tapis"], seg=3, lisse=180)
    A.pose("tapis", o, (cx, cy, 0.0067))


def sur_la_table(A, M, z=0.40):
    """Deux livres et une coupe, dans un angle : le motif du plateau reste visible."""
    livre(A, M, (0.285, 0.215, 0.031), (-0.315, 0.095, z), 9, "lin")
    livre(A, M, (0.245, 0.180, 0.023), (-0.305, 0.100, z + 0.031), -6, "terre")
    A.pose("objets", tour("coupe", [(0.030, 0), (0.033, 0.003), (0.034, 0.010), (0.056, 0.026), (0.072, 0.052), (0.0745, 0.058), (0.0715, 0.058), (0.053, 0.030), (0.02, 0.016), (0, 0.0150)], M["gres-clair"], seg=72), (-0.30, 0.098, z + 0.054))


# ---------- Lumière ----------
def lumiere(scene, soleil=8.0, ciel=1.6, appoint=32.0):
    w = bpy.data.worlds.new("ciel")
    scene.world = w
    w.use_nodes = True
    N, K = w.node_tree.nodes, w.node_tree.links
    N.clear()
    g, sep, r, f, s = (N.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeSeparateXYZ", "ShaderNodeValToRGB", "ShaderNodeBackground", "ShaderNodeOutputWorld"))
    e = r.color_ramp.elements
    e.new(0.5), e.new(0.5)
    for x, (p, c) in zip(e, [(0.44, (0.50, 0.56, 0.60, 1)), (0.505, (1.05, 1.03, 1.0, 1)), (0.60, (0.80, 0.90, 1.05, 1)), (1.0, (0.36, 0.56, 0.95, 1))]):
        x.position, x.color = p, c
    m = N.new("ShaderNodeMapRange")
    m.inputs[1].default_value, m.inputs[2].default_value = -1, 1
    K.new(g.outputs["Incoming"], sep.inputs[0])
    inv = N.new("ShaderNodeMath")
    inv.operation = "MULTIPLY"
    inv.inputs[1].default_value = -1
    K.new(sep.outputs[2], inv.inputs[0]), K.new(inv.outputs[0], m.inputs[0]), K.new(m.outputs[0], r.inputs[0])
    K.new(r.outputs[0], f.inputs[0]), K.new(f.outputs[0], s.inputs[0])
    f.inputs[1].default_value = ciel

    def lampe(nom, genre, place, vers, **p):
        l = bpy.data.lights.new(nom, genre)
        for k, v in p.items():
            setattr(l, k, v)
        o = bpy.data.objects.new(nom, l)
        o.location = place
        o.rotation_euler = Vector(vers).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
        return o
    lampe("soleil", "SUN", (-6, 2, 5), (0.80, -0.285, -0.50), energy=soleil, angle=math.radians(1.1), color=(1.0, 0.905, 0.77))
    for i, (cy, d, n) in enumerate(FENETRES):
        o = lampe(f"portail-{i}", "AREA", (X0 - 0.31, cy, (n + d) / 2), (1, 0, 0), shape="RECTANGLE", size=2 * d, size_y=n + d)
        o.data.cycles.is_portal = True
    # grand réflecteur doux derrière l'appareil photo, comme sur un plateau de prise de vue
    o = lampe("reflecteur", "AREA", (0.9, Y0 + 0.25, 2.1), (-0.25, 1, -0.45), shape="RECTANGLE", size=3.2, size_y=1.3, energy=appoint, color=(1.0, 0.955, 0.90))
    o.visible_camera = o.visible_glossy = o.visible_transmission = False
    o = lampe("couloir", "AREA", (X1 + EPM + 0.62, PORTE[0], 2.6), (0, 0, -1), shape="RECTANGLE", size=0.9, size_y=1.6, energy=14, color=(1.0, 0.94, 0.86))
    o.visible_camera = False


def matieres():
    pal = os.path.join(RACINE, "public", "assets", "motifs", "grand", "olivier.webp")
    return {
        "mur": enduit("mur"), "plafond": enduit("plafond", (0.845, 0.815, 0.765)), "chaux": enduit("chaux", (0.82, 0.80, 0.76)), "dalle": enduit("dalle", (0.62, 0.55, 0.45)),
        "blanc": lisse("blanc", (0.80, 0.775, 0.725), 0.42), "parquet": chene("parquet", uv=True), "bois": chene("bois", ton=0.92),
        "tapis": bouclette("tapis", (0.745, 0.688, 0.592), liseré=(TAPIS[0] / 2, TAPIS[1] / 2, 0.135, (0.56, 0.395, 0.255))),
        "sofa": toile("sofa", (0.735, 0.672, 0.575), 0.0010), "creme": toile("creme", (0.755, 0.70, 0.61)), "terre": toile("terre", (0.40, 0.175, 0.095)),
        "sable": toile("sable", (0.60, 0.475, 0.33)), "ambre": toile("ambre", (0.355, 0.190, 0.085)), "lin": toile("lin", (0.70, 0.62, 0.50), 0.0004),
        "voile": voile("voile"), "papier": lisse("papier", (0.86, 0.825, 0.745), 0.9, Subsurface_Weight=0.0), "pages": lisse("pages", (0.80, 0.76, 0.67), 0.9),
        "gres-clair": gres("gres-clair", (0.74, 0.69, 0.60)), "gres-fonce": gres("gres-fonce", (0.105, 0.075, 0.055), 0.5), "terre-cuite": gres("terre-cuite", (0.56, 0.36, 0.245), 0.80),
        "gres-petrole": gres("gres-petrole", (0.018, 0.115, 0.150), 0.35, 0.6), "terreau": lisse("terreau", (0.045, 0.032, 0.024), 1.0), "ecorce": gres("ecorce", (0.225, 0.175, 0.130), 0.9),
        "feuille": feuillage("feuille"), "laiton": lisse("laiton", (0.78, 0.57, 0.30), 0.28, Metallic=1.0), "noir": lisse("noir", (0.02, 0.02, 0.02), 0.5), "joint": lisse("joint", (0.075, 0.048, 0.028), 1.0),
        "olivier": imprime("olivier", pal), "tranche": lisse("tranche", (0.42, 0.56, 0.50), 0.12),
    }


def construire(scene=None):
    A = Atelier(scene or bpy.context.scene)
    M = matieres()
    parquet(A, M["parquet"], M["joint"])
    murs(A, M)
    for i, (c, d, n) in enumerate(FENETRES):
        fenetre(A, M, c, d, n, i)
    terrasse(A, M)
    for i, (a, b) in enumerate([(1.34, 2.12), (-0.78, 0.76), (-2.15, -1.52)]):
        A.pose("voilages", rideau(f"voilage-{i}", a, b, 0.012, HP - 0.004, M["voile"], graine=i + 2)).location.x = X0 + 0.155
    tapis(A, M)
    canape(A, M)
    fauteuil(A, M)
    olivier(A, M)
    panneau_mural(A, M, (0.42, Y1 - 0.024, 1.62), 1.10, 0.75)
    suspension(A, M)
    enfilade(A, M)
    niche(A, M)
    sur_la_table(A, M)
    lumiere(A.scene)
    return A


def appareil(scene, place, vise, focale, decentre=0.0, ouverture=None):
    """Appareil photo aux verticales droites : le cadrage vertical passe par le décentrement, comme en photo d'intérieur."""
    c = bpy.data.cameras.new("photo")
    c.sensor_width, c.lens, c.clip_start = 36, focale, 0.05
    o = bpy.data.objects.new("photo", c)
    scene.collection.objects.link(o)
    o.location = place
    d = Vector(vise) - Vector(place)
    o.rotation_euler = (math.pi / 2, 0, math.atan2(-d.x, d.y))
    dist = math.hypot(d.x, d.y)
    c.shift_y = d.z / dist * focale / 36 + decentre
    if ouverture:
        c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop = True, dist, ouverture
    scene.camera = o
    return o


def reglages(scene, px, echantillons, bruit=0.02, fils=6):
    r, c = scene.render, scene.cycles
    r.engine, c.device = "CYCLES", "CPU"
    r.threads_mode, r.threads = "FIXED", fils
    r.resolution_x, r.resolution_y, r.resolution_percentage = *px, 100
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = echantillons, True, bruit
    c.use_denoising, c.denoiser, c.denoising_input_passes, c.denoising_prefilter = True, "OPENIMAGEDENOISE", "RGB_ALBEDO_NORMAL", "ACCURATE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 24, 6, 6, 20, 32
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect, c.blur_glossy = 8.0, 0.5
    r.use_persistent_data = True
    v = scene.view_settings
    v.view_transform, v.look, v.exposure, v.gamma = "AgX", "AgX - Medium High Contrast", 1.32, 1.0
    v.use_white_balance, v.white_balance_temperature, v.white_balance_tint = True, 5700, 8
