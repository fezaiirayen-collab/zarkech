"""Motif léopard de Zarkesh, dessiné par calcul : rosettes ouvertes, taches pleines, bords taillés dans le sens du poil.

Le motif est original : aucune image n'est copiée. Même graine, même dessin.
Usage : blender --background --factory-startup --python tools/blender/leopard.py -- [sortie.png] [largeur en px]
Le blanc du fichier est l'encre, le noir laisse voir le verre. Taille réelle : 110 × 60 cm.
"""
import math
import os
import sys

import numpy as np

CM_L, CM_P = 110.0, 60.0
POIL = math.radians(-28)  # sens du poil


def bruit_1d(rng, n=5):
    """Fonction douce et périodique de l'angle, entre -1 et 1 environ."""
    a, ph = rng.normal(0, 1, n) / np.arange(1, n + 1) ** 0.8, rng.uniform(0, 2 * math.pi, n)
    a /= np.abs(a).sum() * 0.62
    return lambda t: sum(a[k] * np.cos((k + 1) * t + ph[k]) for k in range(n))


def bruit_meches(rng, u, v, large, long):
    """Mèches : une valeur au hasard par poil, qui change lentement dans la longueur."""
    i, w = np.floor(v / large).astype(np.int64), long * 1.0
    dec = rng.uniform(0, 1, 4096)[i % 4096]
    q = u / w + dec * 7
    j, f = np.floor(q).astype(np.int64), q - np.floor(q)
    f = f * f * (3 - 2 * f)
    tab = rng.uniform(-1, 1, 65536)
    h = lambda a: tab[(i * 7919 + a * 104729) % 65536]
    return h(j) * (1 - f) + h(j + 1) * f


def semis(rng, ecart, bord):
    """Points bien répartis, d'écart variable, avec une marge hors du plateau."""
    pts, essais = [], 0
    while essais < 9000:
        essais += 1
        p = (rng.uniform(-bord, CM_L + bord), rng.uniform(-bord, CM_P + bord))
        r = ecart * rng.uniform(0.86, 1.14)
        if all((p[0] - a) ** 2 + (p[1] - b) ** 2 > (0.5 * (r + s)) ** 2 for a, b, s in pts):
            pts.append((*p, r))
    return pts


def dessine(largeur_px=4400, graine=11):
    rng = np.random.default_rng(graine)
    k = largeur_px / CM_L
    W, H = largeur_px, int(round(CM_P * k))
    champ = np.full((H, W), -9.0, np.float32)
    cs, sn = math.cos(POIL), math.sin(POIL)

    # dents de poil : on déplace le point lu dans le sens du poil, d'une valeur propre à chaque mèche
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / k
    ondule = 0.55 * np.sin(xx * 0.33 + 1.3) + 0.5 * np.sin(yy * 0.41 + 0.4)
    u, v = xx * cs + yy * sn, -xx * sn + yy * cs + ondule * 0.6
    dent = 0.26 * bruit_meches(rng, u, v, 0.17, 1.7) + 0.13 * bruit_meches(rng, u, v, 0.075, 0.9)
    px, py = xx + dent * cs, yy + dent * sn
    del u, v, ondule

    def pose(cx, cy, r, forme):
        i0, i1 = max(0, int((cx - r) * k)), min(W, int((cx + r) * k) + 1)
        j0, j1 = max(0, int((cy - r) * k)), min(H, int((cy + r) * k) + 1)
        if i0 < i1 and j0 < j1:
            z = champ[j0:j1, i0:i1]
            np.maximum(z, forme(px[j0:j1, i0:i1] - cx, py[j0:j1, i0:i1] - cy).astype(np.float32), out=z)

    def tache(a, b, th, ond=3, relief=0.22):
        """Tache pleine, de contour irrégulier."""
        n, c, s = bruit_1d(rng, ond), math.cos(th), math.sin(th)

        def f(x, y):
            p, q = (x * c + y * s) / a, (-x * s + y * c) / b
            return (1 + relief * n(np.arctan2(q, p)) - np.hypot(p, q)) * min(a, b)
        return f

    def rosette(a, b, th, trait, trous):
        """Anneau irrégulier, ouvert à un ou plusieurs endroits."""
        n1, n2, c, s, moyen = bruit_1d(rng, 4), bruit_1d(rng, 5), math.cos(th), math.sin(th), math.sqrt(a * b)

        def f(x, y):
            p, q = (x * c + y * s) / a, (-x * s + y * c) / b
            t, rho = np.arctan2(q, p), np.hypot(p, q)
            plein = np.ones_like(t)
            for t0, larg in trous:
                d = np.abs((t - t0 + math.pi) % (2 * math.pi) - math.pi)
                plein = np.minimum(plein, np.clip((d - larg / 2) / 0.30, -1.2, 1))
            demi = trait * (0.78 + 0.34 * n2(t)) * np.where(plein > 0, np.sqrt(np.clip(plein, 0, 1) * (2 - np.clip(plein, 0, 1))), plein)
            return demi - np.abs(rho - (1 + 0.13 * n1(t))) * moyen
        return f

    pts = semis(rng, 6.05, 4.0)
    for x, y, e in pts:
        th = POIL + rng.normal(0, 0.55)
        t, g = rng.uniform(), e / 6.05
        if t < 0.66:
            a, b = g * rng.uniform(1.85, 2.25), g * rng.uniform(1.45, 1.85)
            n, d = rng.choice([1, 2, 3], p=[0.45, 0.38, 0.17]), rng.uniform(0, 2 * math.pi)
            trous = [(d + 2 * math.pi * i / n + rng.normal(0, 0.35), rng.uniform(0.30, 0.95 if n == 1 else 0.55)) for i in range(n)]
            pose(x, y, 5.2, rosette(a, b, th, g * rng.uniform(0.86, 1.22), trous))
        elif t < 0.86:
            pose(x, y, 4.4, tache(g * rng.uniform(1.95, 2.6), g * rng.uniform(1.2, 1.65), th, 4))
        else:
            for s in (-1, 1):
                q = th + math.pi / 2
                pose(x + s * 1.4 * math.cos(q), y + s * 1.4 * math.sin(q), 3.6, tache(g * rng.uniform(1.5, 2.1), g * rng.uniform(0.85, 1.1), th + rng.normal(0, 0.3)))

    # petites taches là où il reste du vide
    for essai in range(5200):
        x, y, a = rng.uniform(-1, CM_L + 1), rng.uniform(-1, CM_P + 1), 1.15 if essai < 1500 else 0.85
        i, j, r = int(x * k), int(y * k), int(a * 1.75 * k)
        z = champ[max(0, j - r):max(0, j + r), max(0, i - r):max(0, i + r)]
        if z.size and z.max() < 0:
            a *= rng.uniform(0.86, 1.02)
            pose(x, y, 3.0, tache(a * rng.uniform(1.1, 1.55), a, POIL + rng.normal(0, 0.6), 2, 0.2))
    # bord net sur un pixel
    return np.clip(champ * k * 0.9 + 0.5, 0, 1)


def reduit(m, n):
    H, W = m.shape[0] // n * n, m.shape[1] // n * n
    return m[:H, :W].reshape(H // n, n, W // n, n).mean((1, 3))


def enregistre(masque, chemin, rgb=None):
    """PNG. Sans couleur : gris (blanc = encre). Avec couleur : encre de cette couleur, transparente entre les taches."""
    import bpy
    h, w = masque.shape
    im = bpy.data.images.new("leopard", w, h, alpha=rgb is not None)
    px = np.empty((h, w, 4), np.float32)
    if rgb is None:
        px[..., :3], px[..., 3] = masque[::-1, :, None], 1
    else:
        px[..., :3], px[..., 3] = rgb, masque[::-1]
    im.alpha_mode = "STRAIGHT"
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw, im.file_format = chemin, "PNG"
    im.save()
    bpy.data.images.remove(im)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    sortie = args[0] if args else os.path.join(os.path.dirname(os.path.abspath(__file__)), "leopard.png")
    m = reduit(dessine(int(args[1]) * 2 if len(args) > 1 else 6600), 2)
    enregistre(m, sortie)
    print(f"motif léopard : {m.shape[1]} × {m.shape[0]} px, encre {m.mean() * 100:.0f} % → {sortie}")
