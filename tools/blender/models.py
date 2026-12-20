"""Erzhammer – alle Modelle des Spiels. Maße in Spiel-Einheiten, Vorderseite = -Y."""
import math
import random

import bmesh
from mathutils import Vector

from lib import (Model, capsule_profile, cyl_profile, dome_profile, hexc, mix, p_box, p_gear, p_lathe,
                 p_prism, p_rock, p_sphere, p_tube, shade, xf)

MODELS = []


def model(name, **kw):
    m = Model(name, **kw)
    MODELS.append(m)
    return m


STEEL = '#8a98a8'
STEEL_D = '#566273'
STEEL_L = '#b4c0cc'
DARK = '#2b2f3a'
WOOD = '#b98550'
WOOD_D = '#8f6238'
WOOD_L = '#d7a56a'
GOLD = '#f0c24b'
SAND = '#c59665'


def three(p):
    """Blender-Punkt -> Spiel-Koordinaten."""
    return [round(p[0], 3), round(p[2], 3), round(-p[1], 3)]


def top_light(base, lite, dark=None):
    """Flächen nach oben heller, nach unten dunkler (für Felsen)."""
    b, l = hexc(base), hexc(lite)
    d = hexc(dark) if dark else shade(base, 0.86)

    def fn(f):
        nz = f.normal.z
        if nz > 0.55:
            return l
        if nz < -0.1:
            return d
        return b
    return fn


def ore_colors(seed, base, lite, ore, spots=3, spread=0.74):
    """Gestein mit Erznestern: Flächen in der Nähe einiger Richtungen leuchten orange."""
    rnd = random.Random(seed)
    axes = []
    for _ in range(spots):
        v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.4, 1)))
        axes.append(v.normalized())
    b, l, o, o2 = hexc(base), hexc(lite), hexc(ore), shade(ore, 1.15)

    def fn(f):
        c = f.calc_center_median().normalized()
        for a in axes:
            d = c.dot(a)
            if d > spread:
                return o2 if d > spread + 0.12 else o
        return l if rnd.random() < 0.35 else b
    return fn


def ribbed(bm, seg, depth=0.88):
    """Jede zweite Längsreihe eines Drehkörpers einziehen (Kaktusrippen)."""
    for v in bm.verts:
        if abs(v.co.x) < 1e-6 and abs(v.co.y) < 1e-6:
            continue
        i = int(round((math.atan2(v.co.y, v.co.x) % math.tau) / math.tau * seg)) % seg
        if i % 2:
            v.co.x *= depth
            v.co.y *= depth
    return bm


def taper_box(sx, sy, sz, tx, ty, bevel=0.0, seg=1):
    bm = p_box(sx, sy, sz)
    for v in bm.verts:
        if v.co.z > 0:
            v.co.x *= tx
            v.co.y *= ty
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, offset_type='OFFSET', segments=seg,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm


# =========================================================================== Waren

def build_items():
    m = model('ore', ground=False, ao=0.5, grad=0.16)
    m.rock(1.0, col=ore_colors(5, '#7d899b', '#98a4b5', '#f2913d', 3, 0.70), seed=77, subdiv=2, rough=0.34)

    m = model('ingot', ground=False, ao=0.45, grad=0.22)
    m.add(taper_box(13, 7.5, 5, 0.82, 0.72, 0.7, 1), '#d3dce7')
    m.box((5.4, 2.6, 0.5), (0, 0, 2.45), '#aab6c4', bevel=0.2, seg=1)

    m = model('gear', ground=False, ao=0.5, grad=0.2)
    m.add(p_gear(8, 7.0, 5.2, 3.2, hole=0), '#cf8532', sharp=30)
    m.lathe([(0, -2.0), (3.4, -2.0), (3.8, -1.6), (3.8, 1.6), (3.4, 2.0), (1.5, 2.0), (1.5, 1.2), (0, 1.2)], col='#e09a48', seg=10)

    m = model('motor', ground=False, ao=0.5, grad=0.15)
    m.box((10.5, 8.2, 4.6), (0.4, 0, -1.1), '#e25555', bevel=0.8, seg=1)
    m.box((8.6, 6.2, 2.0), (0.4, 0, 2.2), '#55606e', bevel=0.5, seg=1)
    for x in (-2.0, 0.6, 3.2):
        m.cyl(0.9, 1.1, (x, 0, 2.9), STEEL_L, seg=6)
    m.cyl(2.6, 1.3, (-6.0, 0, -0.8), STEEL_L, seg=10, rot=(0, 90, 0), bevel=0.3)
    m.cyl(1.2, 2.2, (-5.2, 0, -0.8), DARK, seg=6, rot=(0, -90, 0))
    m.box((11.0, 3.0, 1.2), (0.4, 0, -3.2), '#8e2f2f', bevel=0.3, seg=1)

    m = model('coin', ground=False, ao=0.4, grad=0.0)
    gold, gold_d = hexc('#ffcb3d'), hexc('#eaa91e')
    m.lathe([(0, -1), (4.4, -1), (5, -0.5), (5, 0.5), (4.4, 1), (3.5, 1), (3.3, 0.55), (0, 0.55)],
            col=lambda f: gold_d if (f.normal.z > 0.5 and f.calc_center_median().length < 3.3) else gold, seg=14)


def prism6(m, r, h, loc, col, tip, rot=(0, 0, 0), seg=6):
    """Sechskant-Kristall mit Spitze; col = Schaft, tip = Spitze."""
    c, t = hexc(col), hexc(tip)
    z_tip = loc[2] + h * 0.62
    m.add(p_lathe([(r * 0.8, 0), (r, h * 0.12), (r, h * 0.7), (0, h)], seg), lambda f: t if f.calc_center_median().z > z_tip else c,
          xf(loc, rot), flat=True)


def build_crystal_items():
    """Waren der Kristallmine: Rohkristall, Edelstein, Ring, Krone."""
    m = model('crystal', ground=False, ao=0.3, grad=0.2)
    m.rock(0.62, (0, 0, -0.5), '#7d86a0', seed=12, subdiv=1, rough=0.3, squash=(1.3, 1.2, 0.6))
    prism6(m, 0.34, 1.7, (0.05, 0, -0.55), '#c64fd8', '#f0a8f6')
    prism6(m, 0.26, 1.25, (-0.42, 0.1, -0.5), '#a63fc6', '#e58af0', rot=(0, -28, 0))
    prism6(m, 0.24, 1.15, (0.45, -0.08, -0.5), '#3fc2dc', '#a8f0f8', rot=(0, 26, 20))
    prism6(m, 0.2, 0.9, (0.05, -0.42, -0.45), '#c64fd8', '#f0a8f6', rot=(30, 0, 0))

    m = model('gem', ground=False, ao=0.25, grad=0.15)
    lite, mid, deep = hexc('#c9f7fc'), hexc('#5fdcee'), hexc('#2aa9c4')
    m.add(p_lathe([(0, -2.5), (4.8, 0.5), (3.1, 2.5), (0, 2.5)], 8),
          lambda f: lite if f.normal.z > 0.9 else (deep if f.normal.z < 0 else mid), flat=True)

    m = model('ring', ground=False, ao=0.4, grad=0.1)
    m.add(p_lathe([(3.3, -1.5), (5.4, -1.5), (5.9, -0.8), (5.9, 0.8), (5.4, 1.5), (3.3, 1.5), (3.3, -1.5)], 14, cap0=False, cap1=False), '#f0c24b')
    m.cyl(1.9, 1.2, (4.6, 0, 1.3), '#d9a531', seg=8)
    m.add(p_lathe([(1.5, 0), (2.1, 0.9), (0, 2.2)], 6), '#e27af0', xf((4.6, 0, 2.3)), flat=True)

    m = model('crown', ground=False, ao=0.45, grad=0.1)
    m.lathe([(0, -3.6), (5.0, -3.6), (5.4, -3.0), (5.4, -1.4), (5.0, -0.8), (0, -0.8)], col='#f0c24b', seg=12)
    m.cyl(5.6, 0.9, (0, 0, -3.0), '#d9a531', seg=12)
    m.sphere(1.0, (0, 0, -0.9), '#c93a4f', scale=(3.8, 3.8, 2.2), seg=10, rings=6)
    for i in range(5):
        a = math.radians(i * 72 + 18)
        x, y = math.cos(a) * 4.2, math.sin(a) * 4.2
        m.add(p_lathe([(1.5, 0), (0.5, 2.6), (0, 3.2)], 4), '#f0c24b', xf((x, y, -0.9)), flat=True)
        m.sphere(0.75, (x, y, 2.6), '#57d7ea' if i % 2 else '#e2453a', seg=6, rings=4)


def build_crystal_decor():
    """Kristallgruppen als Landschaft der Kristallmine (statt Kakteen)."""
    rock = top_light('#8088a8', '#a3abc8', '#646c8c')
    m = model('crystal_a', ao=0.35, grad=0.25)
    m.rock(9, (0, 0, 2.5), rock, seed=81, subdiv=2, rough=0.3, squash=(1.3, 1.1, 0.5))
    prism6(m, 4.6, 36, (0, 0, 1), '#b44fd0', '#f0a8f6')
    prism6(m, 3.4, 24, (-6, 2, 1), '#9a3fc0', '#e58af0', rot=(0, -24, 0))
    prism6(m, 3.2, 21, (6.5, -1, 1), '#3fb8d8', '#a8f0f8', rot=(0, 24, 10))
    prism6(m, 2.4, 14, (1, -6, 1), '#b44fd0', '#f0a8f6', rot=(32, 0, 0))
    prism6(m, 2.2, 12, (-2, 6.5, 1), '#3fb8d8', '#a8f0f8', rot=(-30, 0, 0))

    m = model('crystal_b', ao=0.35, grad=0.25)
    m.rock(6.5, (0, 0, 1.6), rock, seed=82, subdiv=1, rough=0.3, squash=(1.3, 1.1, 0.5))
    prism6(m, 3.0, 16, (0, 0, 0.5), '#3fb8d8', '#a8f0f8', rot=(0, 8, 0))
    prism6(m, 2.2, 11, (-4.5, 1, 0.5), '#57c9a8', '#b8f5e0', rot=(0, -30, 0))
    prism6(m, 2.0, 9.5, (4.5, -1.5, 0.5), '#b44fd0', '#f0a8f6', rot=(10, 30, 0))


# =========================================================================== Figuren

PIV = {'head': (0, 0, 27.4), 'armL': (-10.9, 0, 24.6), 'armR': (10.9, 0, 24.6),
       'legL': (-4.3, 0, 11.0), 'legR': (4.3, 0, 11.0)}


def face_y(x, z):
    """Vorderseite des Kopfes (Kugel mit Radien 8.6 / 8.26 / 8.08 um z=8.2)."""
    k = 1 - (x / 8.6) ** 2 - ((z - 8.2) / 8.08) ** 2
    return -8.26 * math.sqrt(max(0.0, k))


def build_person(prefix, shirt, overall, strap, skin, glove, boot, frame):
    t = model(prefix + '_torso', ground=False, ao=0.55, grad=0.05,
              meta={'pivots': {k: three(v) for k, v in PIV.items()}})
    t.box((17.4, 12.6, 12.5), (0, 0, 21.4), shirt, bevel=5.2, seg=4)
    t.box((18.0, 13.2, 9.6), (0, 0, 14.2), overall, bevel=4.2, seg=4)
    t.box((10.4, 1.6, 8.5), (0, -6.3, 20.6), overall, bevel=0.7)
    t.box((3.4, 1.0, 2.6), (0, -7.0, 21.6), shade(overall, 0.82), bevel=0.4, seg=1)
    for sx in (-4.4, 4.4):
        t.box((2.5, 13.6, 1.3), (sx, 0, 27.2), strap, bevel=0.5, seg=1)
        t.box((2.5, 1.3, 6.2), (sx, -6.6, 24.6), strap, bevel=0.5, seg=1)
        t.box((2.5, 1.3, 6.2), (sx, 6.6, 24.6), strap, bevel=0.5, seg=1)
        t.cyl(0.8, 0.5, (sx, -7.3, 23.4), GOLD, seg=8, rot=(90, 0, 0))
    t.box((18.5, 13.7, 2.1), (0, 0, 17.4), '#3b2f2f', bevel=0.8, seg=1)
    t.box((3.2, 1.2, 2.8), (0, -6.9, 17.4), GOLD, bevel=0.5, seg=1)
    # Tragegestell auf dem Rücken: Brett mit Auflage für die Ladung
    t.box((15.5, 2.2, 17.5), (0, 8.2, 20.6), frame, bevel=0.9, seg=1)
    t.box((16.2, 9.0, 2.0), (0, 12.2, 11.8), shade(frame, 0.86), bevel=0.8, seg=1)
    for sx in (-6.6, 6.6):
        t.box((1.5, 8.6, 1.5), (sx, 11.4, 15.6), shade(frame, 0.75), rot=(42, 0, 0), bevel=0.4, seg=1)
    t.cyl(3.3, 2.6, (0, 0, 26.2), skin, seg=10)

    h = model(prefix + '_head', ground=False, ao=0.42, grad=0.0)
    h.sphere(1.0, (0, 0, 8.2), skin, scale=(8.6, 8.26, 8.08), seg=20, rings=14)
    for sx in (-1, 1):
        h.sphere(1.0, (sx * 8.3, 0.4, 7.0), shade(skin, 0.95), scale=(1.1, 1.8, 2.2), seg=8, rings=6)
        ey = face_y(3.2, 8.5)
        h.sphere(1.0, (sx * 3.2, ey + 0.15, 8.5), '#2b2b3a', scale=(1.25, 0.6, 1.8), seg=10, rings=8)
        h.sphere(0.5, (sx * 3.2 - 0.45, ey - 0.35, 9.3), '#ffffff', seg=6, rings=4)
        h.sphere(1.0, (sx * 5.7, face_y(5.7, 5.4) + 0.2, 5.4), '#f2a48e', scale=(1.5, 0.4, 1.0), seg=8, rings=6)
        h.box((2.9, 0.7, 0.8), (sx * 3.3, face_y(3.3, 11.2) - 0.1, 11.2), shade(skin, 0.6), bevel=0.3, seg=1,
              rot=(0, sx * 10, 0))
    smile = []
    for i in range(7):
        a = math.radians(-60 + 20 * i)
        x, z = 2.5 * math.sin(a), 5.9 - 1.25 * math.cos(a)
        smile.append((x, face_y(x, z) - 0.1, z))
    h.tube(smile, 0.36, '#7a3b2a', seg=6)
    # Stirnlampe (sitzt vorn am Helm)
    h.box((4.0, 2.2, 3.4), (0, -9.2, 13.6), '#55606e', bevel=0.7, seg=1)
    h.cyl(1.35, 0.8, (0, -10.2, 13.6), '#fff6c2', seg=10, rot=(90, 0, 0))

    a = model(prefix + '_arm', ground=False, ao=0.4, grad=0.0)
    a.lathe(capsule_profile(3.0, 8.4, 3, -5.8), col=shirt, seg=10)
    a.lathe(capsule_profile(2.4, 7.2, 3, -11.4), col=skin, seg=10)
    a.sphere(1.0, (0, -0.2, -12.2), glove, scale=(3.1, 3.3, 3.0), seg=10, rings=8)
    a.cyl(3.0, 1.3, (0, -0.1, -10.2), shade(glove, 0.8), seg=10, bevel=0.3)

    g = model(prefix + '_leg', ground=False, ao=0.45, grad=0.0)
    g.lathe(capsule_profile(3.7, 10.6, 3, -8.8), col='#39405a', seg=10)
    g.box((6.9, 9.8, 4.6), (0, -1.5, -8.2), boot, bevel=2.0, seg=3)
    g.box((7.2, 10.2, 1.3), (0, -1.5, -10.35), '#2a2220', bevel=0.5, seg=1)


def build_hat():
    m = model('hat', tint=True, ground=False, ao=0.5, grad=0.0)
    prof = [(11.9, 10.0), (11.9, 11.2)]
    for i in range(1, 8):
        a = math.radians(6 + 12 * i)
        prof.append((9.55 * math.cos(a), 9.4 + 9.55 * math.sin(a)))
    prof.append((0, 18.95))
    m.lathe([(0, 10.0)] + prof, loc=(0, -0.9, 0), seg=18)
    ridge = []
    for i in range(9):
        a = math.radians(14 + 19 * i)
        ridge.append((0, -0.9 - 9.75 * math.cos(a), 9.4 + 9.75 * math.sin(a)))
    m.tube(ridge, 1.25, seg=6)
    m.box((6.5, 3.4, 1.4), (0, -11.6, 10.6), bevel=0.6, seg=1)


def build_people():
    build_person('worker', '#f3ead6', '#2a9d8f', '#e76f51', '#f2c7a0', '#f4a259', '#7a4a2a', '#b98550')
    build_person('helper', '#f4a259', '#5b6878', '#3d4657', '#e8b890', '#f3ead6', '#4a3a30', '#9a8a70')
    build_hat()


# =========================================================================== LKW

def build_truck():
    m = model('truck_body', ao=0.6, grad=0.05)
    m.box((146, 17, 4.5), (-2, 0, 13.5), DARK, bevel=0.9, seg=1)
    for x in (-62, -41, -20, 8):
        m.box((4, 36, 3), (x, 0, 17.5), '#3a3f4b', bevel=0.6, seg=1)
    m.box((4.5, 42, 4.5), (-76.5, 0, 12.5), '#4a5060', bevel=1.0, seg=1)
    for sy in (-1, 1):
        m.box((1.6, 5.5, 3.2), (-79.0, sy * 15, 13.0), '#e2453a', bevel=0.5, seg=1)
        m.box((48, 5.5, 2.4), (-41, sy * 19.6, 21.2), '#3a3f4b', bevel=0.8, seg=1)      # Kotflügel hinten
        m.box((2.4, 5.5, 7), (-66, sy * 19.6, 17.6), '#3a3f4b', bevel=0.8, seg=1)
        m.box((2.4, 5.5, 7), (-16, sy * 19.6, 17.6), '#3a3f4b', bevel=0.8, seg=1)
    m.box((17, 8, 7.5), (7, 16.5, 15.2), '#566273', bevel=1.2, seg=1)                    # Werkzeugkasten
    m.cyl(4.6, 17, (-1.5, -16.5, 14.8), STEEL_L, seg=12, rot=(0, 90, 0), bevel=0.8)       # Tank
    for x in (2, 11):
        m.cyl(4.85, 1.0, (x, -16.5, 14.8), STEEL_D, seg=12, rot=(0, 90, 0))
    # Fahrerhaus: Seitenriss als Prisma
    cab = [(30, 15), (73.5, 15), (76.5, 19), (76.5, 33), (69.5, 52), (35, 52), (30, 47)]
    m.add(p_prism(cab, 42, bevel=2.6, seg=3), '#f6f0e0', xf(rot=(90, 0, 0)))
    m.box((45.5, 42.6, 5), (53.5, 0, 18.2), '#d3cab4', bevel=1.2, seg=1)
    slope = math.degrees(math.atan2(-7.0, 19.0))
    m.box((1.2, 35, 15.5), (73.5, 0, 42.6), '#35506e', bevel=0.5, seg=1, rot=(0, slope, 0))
    m.box((1.3, 5, 13), (73.75, 8.5, 42.8), '#6f93bd', bevel=0.4, seg=1, rot=(0, slope, 0))
    for sy in (-1, 1):
        m.box((22, 1.2, 13.5), (53, sy * 21.0, 41.5), '#35506e', bevel=0.5, seg=1)
        m.box((3.2, 1.0, 1.1), (44.5, sy * 21.3, 31.5), '#55606e', bevel=0.3, seg=1)
        m.box((1.2, 2.2, 5.5), (71.5, sy * 24.2, 41.0), DARK, bevel=0.5, seg=1)
        m.box((1.0, 3.6, 1.0), (71.5, sy * 22.3, 40.0), DARK)
        m.box((1.8, 6.5, 4.6), (76.9, sy * 14.5, 23.5), '#ffe07a', bevel=0.8, seg=1)
        m.box((1.6, 3.0, 2.2), (76.9, sy * 15.5, 28.6), '#ffa94d', bevel=0.5, seg=1)
        m.box((11, 5.6, 2.4), (52, sy * 19.6, 21.4), '#3a3f4b', bevel=0.8, seg=1)        # Kotflügel vorn
    m.box((1.6, 20, 8), (76.7, 0, 24.5), '#3a3f4b', bevel=0.5, seg=1)
    for z in (22, 24.5, 27):
        m.box((1.9, 18.6, 0.9), (76.8, 0, z), '#8a93a3')
    m.box((6, 44.5, 5.5), (76, 0, 14.5), '#8a93a3', bevel=1.6, seg=2)
    m.box((30, 30, 1.2), (52, 0, 52.4), '#e6dfcb', bevel=0.5, seg=1)
    for y in (-12, 0, 12):
        m.box((2.4, 3.2, 1.6), (66, y, 52.9), '#ffa94d', bevel=0.5, seg=1)
    m.cyl(1.7, 30, (31.5, -17.5, 26), STEEL_L, seg=8)
    m.cyl(2.2, 3.5, (31.5, -17.5, 55), STEEL_D, seg=8, bevel=0.4)

    b = model('truck_bed', tint=True, ao=0.62, grad=0.06)
    b.box((104, 44, 2.6), (-25, 0, 22.1), bevel=0.6, seg=1)
    for sy in (-1, 1):
        b.box((104, 2.2, 15), (-25, sy * 20.9, 30.6), bevel=0.5, seg=1)
        b.box((105, 3.2, 1.8), (-25, sy * 20.9, 38.6), bevel=0.6, seg=1)
        for i in range(7):
            b.box((2.6, 1.3, 14.6), (-73 + i * 16, sy * 22.4, 30.6), bevel=0.4, seg=1)
    b.box((2.4, 44, 20), (25.8, 0, 33.2), bevel=0.6, seg=1)
    b.box((3.4, 45, 2), (25.8, 0, 43.6), bevel=0.6, seg=1)
    b.box((2.2, 44, 15), (-75.9, 0, 30.6), bevel=0.5, seg=1)
    for y in (-14, 0, 14):
        b.box((1.2, 2.6, 14.6), (-77.3, y, 30.6), bevel=0.4, seg=1)

    w = model('wheel', ground=False, ao=0.55, grad=0.0)
    w.lathe([(5.2, -3.6), (8.7, -3.6), (9.6, -2.7), (9.6, 2.7), (8.7, 3.6), (5.2, 3.6)], col='#23252e', seg=16, rot=(90, 0, 0))
    w.lathe([(0, -4.0), (5.2, -4.0), (6.3, -3.3), (6.3, 3.3), (5.2, 4.0), (0, 4.0)], col='#c9ced6', seg=12, rot=(90, 0, 0))
    w.lathe([(0, -4.9), (1.6, -4.9), (2.2, -4.0), (2.2, 4.0), (1.6, 4.9), (0, 4.9)], col='#6f7886', seg=8, rot=(90, 0, 0))


# =========================================================================== Maschinen

MW, MD, MH = 160.0, 90.0, 56.0


def machine_base(m, top, dark, lite, stone):
    fy = -MD / 2
    m.box((MW + 7, MD + 7, 8), (0, 0, 4), dark, bevel=1.6, seg=2)
    m.box((MW, MD, MH - 6), (0, 0, 6 + (MH - 6) / 2), top, bevel=2.6, seg=2)
    m.box((MW + 3.5, MD + 3.5, 3.2), (0, 0, MH - 0.2), dark, bevel=1.1, seg=1)
    m.box((MW - 14, MD - 14, 1.4), (0, 0, MH + 1.2), lite, bevel=0.5, seg=1)
    # Tor: Pfosten + Sturz, dahinter dunkel
    for sx in (-1, 1):
        m.box((5.5, 5, 38.5), (sx * 28.7, fy - 1.0, 19.25), stone, bevel=1.0, seg=1)
    m.box((63, 5.4, 4.6), (0, fy - 1.0, 39.6), stone, bevel=1.0, seg=1)
    m.box((52, 2, 37.5), (0, fy - 0.6, 18.75), '#261a17')
    # Rutsche für die fertige Ware
    m.box((44, 25, 2.4), (0, fy - 10.5, 6.6), STEEL, rot=(20, 0, 0), bevel=0.5, seg=1)
    for sx in (-1, 1):
        m.box((2.2, 25, 5.5), (sx * 22.5, fy - 10.5, 8.2), STEEL_D, rot=(20, 0, 0), bevel=0.6, seg=1)
    for i in range(5):
        m.cyl(1.3, 43, (-21.5, fy - 2.5 - i * 4.4, 10.6 - i * 1.62), STEEL_L, seg=6, rot=(0, 90, 0))
    # Tafel für den Namen, Lampenfassung
    m.box((118, 1.4, 16.6), (0, fy - 0.4, 47.6), dark, bevel=0.5, seg=1)
    m.box((9.5, 2.0, 9.5), (-66, fy - 0.6, 14), '#3a3f4b', bevel=1.4, seg=2)


def hopper(m, loc, col=STEEL):
    c, dk = hexc(col), hexc('#262c36')
    prof = [(12, 0), (14, 2), (26, 21.5), (28, 21.5), (28, 25), (24.6, 25), (13, 5), (0, 5)]
    o = Vector(loc)
    m.lathe(prof, loc=loc, seg=16,
            col=lambda f: dk if (f.normal.z > 0.15 and (f.calc_center_median() - o).to_2d().length < 24.5) else c)
    for i in range(4):
        a = math.radians(45 + i * 90)
        x, y = loc[0] + math.cos(a) * 21, loc[1] + math.sin(a) * 21
        m.box((2.6, 2.6, 17), (x, y, loc[2] + 8.5), STEEL_D, bevel=0.5, seg=1)


def build_machines():
    fy = -MD / 2
    hop = (-52, 27, MH + 1.4)

    # --- Schmelzofen ---
    top, dark = '#cf7f5f', '#8a432e'
    m = model('kiln', ao=0.62, grad=0.06)
    machine_base(m, top, dark, '#dc9273', '#e8d5b5')
    for z in (15, 23, 31, 39, 47):
        m.box((MW + 0.7, MD + 0.7, 0.9), (0, 0, z), shade(top, 0.8))
    for (cx, cy) in ((-MW / 2, fy), (MW / 2, fy), (-MW / 2, -fy)):
        for i in range(6):
            w = 9.5 if i % 2 else 7.0
            m.box((w, w, 6.6), (cx, cy, 11.5 + i * 8), '#e8d5b5', bevel=0.8, seg=1)
    for sx in (-1, 1):
        m.box((8, 1.6, 15), (sx * 50, fy - 0.3, 24), '#3a2019', bevel=0.8, seg=1)
        m.box((5, 1.8, 12), (sx * 50, fy - 0.5, 24), '#ffb347', bevel=0.6, seg=1)
    # Westwand: Ofenklappe und Rohr
    m.cyl(10.5, 2.2, (-MW / 2, 12, 24), '#5a2c1f', seg=14, rot=(0, -90, 0), bevel=0.6)
    m.cyl(7.2, 2.8, (-MW / 2, 12, 24), '#ffb347', seg=14, rot=(0, -90, 0))
    m.box((3.2, 1.4, 17), (-MW / 2 - 2.4, 12, 24), '#5a2c1f')
    m.box((3.2, 17, 1.4), (-MW / 2 - 2.4, 12, 24), '#5a2c1f')
    m.tube([(-MW / 2 - 3, -24, 6), (-MW / 2 - 3, -24, 60), (-MW / 2 + 12, -24, 66), (-MW / 2 + 24, -24, 58)], 2.6, STEEL_D, seg=8)
    for z in (20, 44):
        m.cyl(3.6, 2.2, (-MW / 2 - 3, -24, z), STEEL, seg=8)
    # Schornstein
    m.lathe([(16, 0), (16, 4), (13, 7), (11, 43), (11, 46)], loc=(50, 19, MH), col='#a85c43', seg=14)
    m.lathe([(13.8, 43), (14.4, 44), (14.4, 51), (13.2, 52), (9.5, 52), (9.5, 47), (0, 47)], loc=(50, 19, MH),
            col=lambda f: hexc('#2a1a16') if f.normal.z > 0.5 and (f.calc_center_median().to_2d() - Vector((50, 19))).length < 9.6 else hexc('#7a3b2a'), seg=14)
    for z in (16, 30):
        m.lathe([(12.6 - z * 0.05, z), (13.4 - z * 0.05, z + 0.8), (13.4 - z * 0.05, z + 2.6), (12.6 - z * 0.05, z + 3.4)],
                loc=(50, 19, MH), col='#55606e', seg=14)
    hopper(m, hop)

    # --- Zahnradpresse ---
    top, dark = '#86a2bd', '#48627c'
    m = model('press', ao=0.62, grad=0.06)
    machine_base(m, top, dark, '#9db6cf', '#c9d6e2')
    for x in (-76, -48, 48, 76):
        m.box((3.2, MD + 1.8, MH - 14), (x, 0, 6 + (MH - 14) / 2 + 1), shade(top, 0.88), bevel=0.6, seg=1)
    for y in (-28, 0, 28):
        m.box((MW + 1.8, 3.2, MH - 14), (0, y, 6 + (MH - 14) / 2 + 1), shade(top, 0.88), bevel=0.6, seg=1)
    m.box((MW + 1.0, MD + 1.0, 2.4), (0, 0, 30), '#f0c24b', bevel=0.4, seg=1)
    for sx in (-1, 1):
        m.box((13, 1.6, 12), (sx * 62, fy - 0.3, 22), '#33475c', bevel=0.8, seg=1)
        m.box((10.5, 1.8, 9.5), (sx * 62, fy - 0.5, 22), '#bfe6f5', bevel=0.6, seg=1)
    # Westwand: Schaltkasten mit Anzeige
    m.box((2.6, 22, 18), (-MW / 2 - 1.0, 14, 24), '#33475c', bevel=0.9, seg=1)
    m.cyl(5.2, 1.2, (-MW / 2 - 2.2, 18, 26), '#f3ead6', seg=12, rot=(0, -90, 0))
    m.box((0.8, 0.9, 4.2), (-MW / 2 - 3.5, 18, 27.4), '#e2453a', rot=(25, 0, 0))
    for (yy, c) in ((7.5, '#e2453a'), (11.5, '#7dd87d')):
        m.cyl(1.5, 1.4, (-MW / 2 - 2.2, yy, 20), c, seg=8, rot=(0, -90, 0))
    m.tube([(-MW / 2 - 2.5, -22, 6), (-MW / 2 - 2.5, -22, 48), (-MW / 2 - 2.5, 4, 48), (-MW / 2 - 2.5, 4, 33)], 2.0, STEEL_L, seg=8)
    # Pressengestell auf dem Dach
    px, py = 38, 9
    m.box((44, 30, 5.5), (px, py, MH + 2.75), '#3b5068', bevel=1.2, seg=2)
    m.box((30, 20, 1.6), (px, py, MH + 6.0), '#55606e', bevel=0.4, seg=1)
    for sx in (-1, 1):
        m.cyl(3.4, 44, (px + sx * 21, py, MH + 4), STEEL_L, seg=10)
        m.cyl(5.0, 3.5, (px + sx * 21, py, MH + 5), STEEL_D, seg=10, bevel=0.6)
    m.box((56, 16, 9), (px, py, MH + 47.5), '#5f7b97', bevel=1.8, seg=2)
    m.cyl(7.0, 14, (px, py, MH + 51), '#48627c', seg=12, bevel=1.0)
    m.cyl(8.2, 2.2, (px, py, MH + 51.5), STEEL_L, seg=12, bevel=0.5)
    hopper(m, hop)

    r = model('press_ram', ground=False, ao=0.5, grad=0.05)
    r.box((30, 22, 18), (0, 0, 0), GOLD, bevel=1.8, seg=2)
    for i in range(4):
        r.box((4.2, 22.5, 3.0), (-11.2 + i * 7.5, 0, -5.6), '#2b2f3a', rot=(0, 0, 0), bevel=0.3, seg=1)
    r.box((26, 18, 2.4), (0, 0, -9.6), '#55606e', bevel=0.6, seg=1)
    r.cyl(3.4, 23, (0, 0, 8.5), STEEL_L, seg=10)
    r.cyl(5.2, 3, (0, 0, 8.6), STEEL_D, seg=10, bevel=0.5)

    # --- Motorenwerk ---
    top, dark = '#78b98a', '#3b724c'
    m = model('engine', ao=0.62, grad=0.06)
    machine_base(m, top, dark, '#93cba2', '#d9e6c8')
    m.box((MW + 1.0, MD + 1.0, 7), (0, 0, 12.5), shade(top, 0.84), bevel=0.5, seg=1)
    for sx in (-1, 1):
        m.box((17, 1.6, 15), (sx * 55, fy - 0.3, 26), '#2f5a3c', bevel=0.8, seg=1)
        m.box((14, 1.8, 12), (sx * 55, fy - 0.5, 26), '#bfe6f5', bevel=0.6, seg=1)
        m.box((1.0, 2.0, 12), (sx * 55, fy - 0.6, 26), '#2f5a3c')
    # Westwand: Lüfter und Fenster
    m.cyl(13, 2.4, (-MW / 2, 16, 30), '#2f5a3c', seg=16, rot=(0, -90, 0), bevel=0.7)
    m.cyl(10.4, 2.8, (-MW / 2, 16, 30), '#1f2a24', seg=16, rot=(0, -90, 0))
    for i in range(4):
        m.box((1.0, 3.0, 19.5), (-MW / 2 - 3.0, 16, 30), STEEL_L, rot=(45 * i, 0, 0))
    m.cyl(2.6, 1.6, (-MW / 2 - 2.6, 16, 30), STEEL_D, seg=8, rot=(0, -90, 0))
    m.box((1.8, 15, 12), (-MW / 2 - 0.3, -20, 28), '#2f5a3c', bevel=0.8, seg=1)
    m.box((2.0, 12, 9.5), (-MW / 2 - 0.5, -20, 28), '#bfe6f5', bevel=0.6, seg=1)
    # Dach: Achse fürs große Zahnrad, Tank, Auspuffrohre
    m.cyl(9, 3, (34, 5, MH + 1), '#2f5a3c', seg=12, bevel=0.8)
    m.cyl(3.2, 12, (34, 5, MH + 1), STEEL_D, seg=8)
    m.lathe([(9.5, 0), (9.5, 24)] + [(9.5 * math.cos(math.radians(a)), 24 + 5.5 * math.sin(math.radians(a))) for a in (25, 50, 75, 90)],
            loc=(8, 26, MH + 1), col='#4f8f63', seg=12)
    for z in (6, 16):
        m.cyl(10.1, 1.8, (8, 26, MH + z), '#2f5a3c', seg=12)
    for dx in (0, 11):
        m.tube([(60 + dx, 30, MH), (60 + dx, 30, MH + 26), (60 + dx, 22, MH + 33), (60 + dx, 12, MH + 33)], 2.6, STEEL_L, seg=8)
        m.cyl(3.4, 2.5, (60 + dx, 30, MH + 1), STEEL_D, seg=8)
    hopper(m, hop)

    g = model('big_gear', ground=False, ao=0.5, grad=0.0)
    g.add(p_gear(10, 25, 19.5, 8, hole=0), GOLD, sharp=30)
    g.lathe([(0, -5.5), (7, -5.5), (8, -4.5), (8, 4.5), (7, 5.5), (0, 5.5)], col='#a8761a', seg=12)
    for i in range(5):
        a = math.radians(i * 72)
        g.cyl(3.4, 8.6, (math.cos(a) * 13.5, math.sin(a) * 13.5, -4.3), '#d9a531', seg=8)
        g.cyl(1.2, 9.6, (math.cos(a) * 4.8, math.sin(a) * 4.8, -4.8), '#5c4410', seg=6)

    # Plattform für die fertige Ware
    p = model('platform', ao=0.5, grad=0.0)
    p.box((160, 114, 3.2), (0, 0, 1.6), '#a79d8b', bevel=1.0, seg=1)
    p.box((153, 107, 1.2), (0, 0, 3.5), '#ddd5c5', bevel=0.5, seg=1)
    for (sx, sy) in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        p.cyl(2.4, 1.4, (sx * 72, sy * 49, 3.6), STEEL_D, seg=8, bevel=0.4)

    # Bauplatz für noch nicht gebaute Maschinen
    s = model('site', ao=0.55, grad=0.03)
    for (sx, sy) in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        x, y = sx * 76, sy * 96
        s.cyl(2.2, 22, (x, y, 0), '#f3ead6', seg=8)
        for z in (5, 13):
            s.cyl(2.4, 4, (x, y, z), '#e2453a', seg=8)
        s.cyl(4.5, 2, (x, y, 0), '#3a3f4b', seg=8, bevel=0.5)
    for sy in (-1, 1):
        for i in range(12):
            s.box((12.7, 1.0, 5), (-69.8 + i * 12.7, sy * 96, 16), GOLD if i % 2 else DARK)
    for sx in (-1, 1):
        for i in range(15):
            s.box((1.0, 12.8, 5), (sx * 76, -89.6 + i * 12.8, 16), GOLD if i % 2 else DARK)
    rnd = random.Random(11)
    for i in range(14):
        s.box((11, 5.4, 4), (-48 + (i % 4) * 11.6 + (i // 4 % 2) * 5, 58 + rnd.uniform(-0.6, 0.6), 2 + (i // 4) * 4.1),
              ('#cf7f5f', '#c2704f', '#d98b6b')[i % 3], bevel=0.5, seg=1)
    s.rock(15, (40, 44, 2), top_light('#e2c08c', '#efd5a2'), seed=4, subdiv=2, rough=0.25, squash=(1.3, 1.1, 0.6))
    s.box((40, 6, 1.6), (18, 78, 0.8), WOOD_L, rot=(0, 0, 12), bevel=0.4, seg=1)
    s.box((40, 6, 1.6), (22, 86, 0.8), WOOD, rot=(0, 0, 4), bevel=0.4, seg=1)
    s.box((40, 6, 1.6), (20, 82, 2.4), WOOD_D, rot=(0, 0, -20), bevel=0.4, seg=1)


# =========================================================================== Hammerwerk (Hof)

def build_mill_house():
    W, D, H = 176.0, 84.0, 52.0
    fy = -D / 2
    top, dark = '#5d7890', '#44596d'
    m = model('mill_house', ao=0.62, grad=0.06)
    m.box((W + 7, D + 7, 8), (0, 0, 4), dark, bevel=1.6, seg=2)
    m.box((W, D, H - 6), (0, 0, 6 + (H - 6) / 2), top, bevel=2.4, seg=2)
    for i in range(14):
        m.box((2.6, D + 1.4, H - 18), (-78 + i * 12, 0, 8 + (H - 18) / 2), shade(top, 0.9), bevel=0.5, seg=1)
    for i in range(6):
        m.box((W + 1.4, 2.6, H - 18), (0, -30 + i * 12, 8 + (H - 18) / 2), shade(top, 0.9), bevel=0.5, seg=1)
    m.box((W + 3.5, D + 3.5, 4), (0, 0, H - 1), dark, bevel=1.2, seg=1)
    m.box((W + 4, D + 4, 2.2), (0, 0, H - 5.5), '#ffcb3d', bevel=0.5, seg=1)
    m.box((W - 14, D - 14, 1.4), (0, 0, H + 1.4), '#6d8aa3', bevel=0.5, seg=1)
    m.box((140, 1.6, 21), (0, fy - 0.4, 34.5), dark, bevel=0.6, seg=1)          # Namenstafel
    # Schütte zum Erzhaufen
    m.box((38, 9, 16), (0, fy - 3.5, 15), '#3a4a5a', bevel=1.4, seg=2)
    m.box((30, 4, 11), (0, fy - 6.5, 13.5), '#1f2630')
    m.box((30, 34, 2.6), (0, fy - 19, 8.6), STEEL, rot=(22, 0, 0), bevel=0.6, seg=1)
    for sx in (-1, 1):
        m.box((2.4, 34, 6.5), (sx * 16, fy - 19, 10.6), STEEL_D, rot=(22, 0, 0), bevel=0.6, seg=1)
    # Tür und Fenster
    m.box((22, 1.6, 31), (-64, fy - 0.3, 21.5), '#33475c', bevel=0.8, seg=1)
    m.box((17.5, 1.9, 26.5), (-64, fy - 0.5, 20.5), '#8a5c32', bevel=0.6, seg=1)
    m.cyl(1.1, 1.2, (-58, fy - 1.3, 20), GOLD, seg=8, rot=(90, 0, 0))
    m.box((9.5, 2.0, 9.5), (72, fy - 0.6, 30), '#3a3f4b', bevel=1.4, seg=2)
    for y in (-20, 12):
        m.box((1.8, 20, 13), (-W / 2 - 0.3, y, 28), '#33475c', bevel=0.8, seg=1)
        m.box((2.0, 16.5, 10), (-W / 2 - 0.5, y, 28), '#bfe6f5', bevel=0.6, seg=1)
    # Dach: Lager für den Zierhammer, Lüfter, Rohr
    m.box((14, 16, 9), (-48, 0, H + 5.5), '#e76f51', bevel=1.6, seg=2)
    m.cyl(3.0, 20, (-48, 10, H + 8), STEEL_D, seg=8, rot=(90, 0, 0))
    m.box((26, 20, 8), (40, 14, H + 5), '#44596d', bevel=1.2, seg=1)
    m.box((22, 16, 1.6), (40, 14, H + 9.6), STEEL_L, bevel=0.5, seg=1)
    m.lathe([(6, 0), (6, 16), (8, 18), (8, 21), (5, 21), (5, 18), (0, 18)], loc=(70, 22, H + 1), col=STEEL_D, seg=10)

    h = model('roof_hammer', ground=False, ao=0.5, grad=0.0)
    h.cyl(2.8, 34, (0, -2, 0), '#d7a05c', seg=8, rot=(90, 0, 0))
    h.lathe(cyl_profile(9.5, 21, 1.6, -10.5), loc=(0, -36, 0), col='#b8c3cf', seg=14)
    h.cyl(10.0, 5, (0, -36, -2.5), '#55606e', seg=14)


# =========================================================================== Hammerwerk (Nahansicht)

GY = -34.0


def housing(m, cx, w, h, d, mouth_x, mouth_h, stripe=True):
    top, dark = '#5d7890', '#44596d'
    m.box((w + 6, d + 6, 7), (cx, 0, GY + 3.5), dark, bevel=1.6, seg=2)
    m.box((w, d, h - 5), (cx, 0, GY + 5 + (h - 5) / 2), top, bevel=2.8, seg=2)
    n = int(w // 24)
    for i in range(n + 1):
        m.box((3, d + 1.6, h - 20), (cx - w / 2 + 8 + i * (w - 16) / n, 0, GY + 9 + (h - 20) / 2), shade(top, 0.9), bevel=0.6, seg=1)
    for y in (-36, -12, 12, 36):
        m.box((w + 1.6, 3, h - 20), (cx, y, GY + 9 + (h - 20) / 2), shade(top, 0.9), bevel=0.6, seg=1)
    m.box((w + 3.5, d + 3.5, 4.5), (cx, 0, GY + h - 1.5), dark, bevel=1.3, seg=1)
    m.box((w - 16, d - 16, 1.6), (cx, 0, GY + h + 1.4), '#6d8aa3', bevel=0.5, seg=1)
    if stripe:
        m.box((w + 4, d + 4, 2.6), (cx, 0, GY + h - 7), '#ffcb3d', bevel=0.5, seg=1)
    # Durchlass fürs Band
    sgn = 1 if mouth_x > cx else -1
    m.box((2.6, 76, mouth_h), (mouth_x, 0, -1 + mouth_h / 2), '#1b212a')
    m.box((5, 84, 5), (mouth_x + sgn * 0.8, 0, mouth_h + 1.2), '#3a4250', bevel=1.0, seg=1)
    for sy in (-1, 1):
        m.box((5, 5, mouth_h + 4), (mouth_x + sgn * 0.8, sy * 41, mouth_h / 2 - 1), '#3a4250', bevel=1.0, seg=1)
    for i in range(10):
        m.box((1.0, 7.6, 4.2), (mouth_x + sgn * 3.4, -34.2 + i * 7.6, mouth_h + 1.2), GOLD if i % 2 else DARK)
    for i in range(9):
        m.box((0.8, 7.6, 9 + (i * 5) % 4), (mouth_x + sgn * 1.8, -30.4 + i * 7.6, mouth_h - 5.5), '#2d3542', bevel=0.3, seg=1)


def build_mill():
    m = model('mill_frame', ground=False, ao=0.6, grad=0.0, ao_dist=40)
    m.box((440, 86, 14), (182, 0, -7.2), '#3a4250', bevel=1.2, seg=1)
    for sy in (-1, 1):
        m.box((440, 6, 7), (182, sy * 41, 1.5), '#8492a3', bevel=1.4, seg=2)
        m.box((440, 2.4, 4), (182, sy * 44.6, -6), '#55606e', bevel=0.6, seg=1)
    for i in range(12):
        m.cyl(3.6, 3.2, (10 + i * 34, -43.4, -6), STEEL_L, seg=10, rot=(90, 0, 0), bevel=0.6)
        m.cyl(1.4, 4.2, (10 + i * 34, -43.4, -6), DARK, seg=6, rot=(90, 0, 0))
    for x in (60, 170, 280):
        for sy in (-1, 1):
            m.box((9, 9, 21), (x, sy * 33, GY + 10.4), '#4a5563', bevel=1.2, seg=1)
            m.box((17, 17, 3.2), (x, sy * 33, GY + 1.6), '#3a4250', bevel=1.0, seg=1)
        m.box((6, 60, 5), (x, 0, GY + 10), '#566273', bevel=0.8, seg=1)

    f = model('mill_feeder', ground=False, ao=0.6, grad=0.05, ao_dist=45)
    housing(f, -119, 190, 74, 116, -23.2, 34, stripe=False)
    # offener Vorratsbehälter mit Brocken
    f.box((92, 82, 14), (-84, 0, GY + 81), '#44596d', bevel=1.6, seg=2)
    f.box((82, 72, 2), (-84, 0, GY + 88.2), '#2d3542')
    cols = ore_colors(9, '#7d899b', '#98a4b5', '#f2913d', 3, 0.72)
    rnd = random.Random(3)
    for i in range(7):
        f.rock(13 + rnd.random() * 6, (-112 + (i % 4) * 19 + rnd.uniform(-4, 4), -22 + (i // 4) * 30 + rnd.uniform(-6, 6), GY + 93 + rnd.random() * 5),
               cols, seed=40 + i, subdiv=2, rough=0.3, squash=(1, 1, 0.8))

    o = model('mill_outlet', ground=False, ao=0.6, grad=0.05, ao_dist=45)
    housing(o, 488, 200, 66, 116, 392.2, 31)
    o.lathe([(9, 0), (9, 20), (12, 23), (12, 27), (8, 27), (8, 23), (0, 23)], loc=(430, 26, GY + 67), col=STEEL_D, seg=12)
    o.box((34, 26, 9), (440, -22, GY + 71.5), '#44596d', bevel=1.4, seg=1)
    o.box((29, 21, 1.8), (440, -22, GY + 76.6), STEEL_L, bevel=0.5, seg=1)

    g = model('mill_gantry', ground=False, ao=0.55, grad=0.0, ao_dist=30)
    for px in (16, 388):
        g.box((12, 12, 100), (px, 88, 16), '#4a5563', bevel=1.6, seg=2)
        g.box((24, 24, 5), (px, 88, GY + 2.5), '#3a4250', bevel=1.2, seg=1)
        g.box((17, 17, 6), (px, 88, 58), '#3a4250', bevel=1.4, seg=1)
        g.box((14, 14, 3), (px, 88, 67.5), '#3a4250', bevel=1.0, seg=1)
        g.box((7, 7, 62), (px, 108, GY + 27), '#566273', rot=(34, 0, 0), bevel=1.0, seg=1)
    g.cyl(6.5, 396, (4, 88, 58), '#7f8c9c', seg=12, rot=(0, 90, 0))
    for px in (4, 396):
        g.cyl(8.2, 4, (px, 88, 58), '#566273', seg=12, rot=(0, 90, 0), bevel=0.8)

    b = model('hammer_base', ground=False, ao=0.5, grad=0.0)
    b.lathe(cyl_profile(11.8, 17, 1.8, -8.5), col='#e76f51', seg=16, rot=(0, 90, 0))
    b.lathe(cyl_profile(8.0, 19.6, 1.0, -9.8), col='#b9482f', seg=12, rot=(0, 90, 0))
    b.cyl(4.8, 92, (0, -6, 0), '#d7a05c', seg=10, rot=(90, 0, 0))
    b.cyl(6.4, 9, (0, -70, 0), '#55606e', seg=10, rot=(90, 0, 0), bevel=0.8)
    b.lathe(cyl_profile(18.0, 10, 1.0, -5), loc=(0, -98, 0), col='#55606e', seg=18)
    for sz in (-1, 1):
        b.lathe(cyl_profile(15.0, 1.4, 0.4, -0.7), loc=(0, -98, sz * 18.3), col='#3a4250', seg=18)

    h = model('hammer_head', tint=True, ground=False, ao=0.5, grad=0.0)
    h.lathe(cyl_profile(17.0, 36, 2.6, -18), loc=(0, -98, 0), seg=18)

    for i in range(4):
        r = model('boulder%d' % i, ground=False, ao=0.55, grad=0.14)
        bm = p_rock(1.0, 100 + i * 17, 3, 0.2)
        rnd = random.Random(500 + i)
        lobes = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized(), rnd.uniform(0.08, 0.2)) for _ in range(5)]
        for v in bm.verts:
            d = v.co.normalized()
            k = 1.0
            for (ax, amp) in lobes:
                k += amp * max(0.0, d.dot(ax)) ** 2
            v.co = v.co * (k * 0.9)
        r.add(bm, ore_colors(300 + i, '#8793a5', '#a3aebd', '#f2913d', 4, 0.76), flat=True)


# =========================================================================== Natur, Brücken, Kleinteile

def cactus_trunk(m, r, h, loc, col, seg=12):
    bm = ribbed(p_lathe(capsule_profile(r, h, 4), seg), seg, 0.86)
    m.add(bm, col, xf(loc), sharp=62)


def build_nature():
    green, green_l = '#3f9463', '#58ad74'
    m = model('cactus_a', ao=0.55, grad=0.22)
    cactus_trunk(m, 5.2, 38, (0, 0, 0), green)
    m.tube([(-4, 0, 14), (-10.5, 0, 14.4), (-12.6, 0, 17), (-12.6, 0, 27)], 3.1, green, seg=8)
    m.sphere(3.1, (-12.6, 0, 27), green, seg=8, rings=6)
    m.tube([(4, 0, 19.5), (10.5, 0, 20), (12.6, 0, 22.6), (12.6, 0, 32.5)], 3.1, green, seg=8)
    m.sphere(3.1, (12.6, 0, 32.5), green, seg=8, rings=6)
    m.sphere(1.0, (0, 0, 38.2), '#ff7aa8', scale=(2.6, 2.6, 1.6), seg=8, rings=6)
    m.sphere(1.0, (12.6, 0, 35.8), '#ffd86b', scale=(1.8, 1.8, 1.2), seg=8, rings=6)

    m = model('cactus_b', ao=0.55, grad=0.2)
    for (x, y, r, h) in ((0, 0, 8.5, 15), (10.5, -4, 5.6, 10), (-8.5, 5, 4.6, 8.5)):
        bm = ribbed(p_lathe([(r * 0.55, 0)] + [(r * math.cos(math.radians(a)), h * 0.42 + h * 0.58 * math.sin(math.radians(a)))
                                              for a in (-30, 0, 30, 60, 80)] + [(0, h)], 12), 12, 0.87)
        m.add(bm, green_l if r < 6 else green, xf((x, y, 0)), sharp=62)
        m.sphere(1.0, (x, y, h + 0.4), '#ffd86b' if r < 6 else '#ff7aa8', scale=(r * 0.3, r * 0.3, 1.3), seg=8, rings=6)

    sand = top_light('#c59665', '#dcb586', '#a87b4d')
    m = model('rock_a', ao=0.6, grad=0.1)
    m.rock(11, (0, 0, 6), sand, seed=21, subdiv=2, rough=0.32, squash=(1.15, 1.0, 0.8))
    m.rock(5.5, (11, -5, 3), sand, seed=22, subdiv=1, rough=0.35, squash=(1.1, 1.0, 0.8))
    m.rock(3.6, (-10, -6, 2), sand, seed=23, subdiv=1, rough=0.35, squash=(1, 1, 0.8))

    m = model('rock_b', ao=0.6, grad=0.1)
    m.rock(9, (0, 0, 9), sand, seed=31, subdiv=2, rough=0.3, squash=(0.9, 0.85, 1.5))
    m.rock(6, (8, 3, 4), sand, seed=32, subdiv=1, rough=0.35, squash=(1.0, 1.0, 1.0))

    slab = top_light('#b98657', '#d6ab7a', '#9c6c42')
    m = model('rock_c', ao=0.6, grad=0.08)
    m.rock(12, (0, 0, 3.5), slab, seed=41, subdiv=2, rough=0.22, squash=(1.2, 0.95, 0.38))
    m.rock(8.5, (2, 1, 9), slab, seed=42, subdiv=2, rough=0.22, squash=(1.1, 0.95, 0.36), rot=(0, 0, 40))
    m.rock(4, (-12, -7, 2), sand, seed=43, subdiv=1, rough=0.35, squash=(1, 1, 0.8))

    m = model('grass', ao=0.0, grad=0.3)
    rnd = random.Random(8)
    for i in range(7):
        a = i / 7 * 360 + rnd.uniform(-20, 20)
        tilt = rnd.uniform(12, 38)
        m.add(p_lathe([(1.15, 0), (0.8, 4), (0, 8 + rnd.random() * 4)], 4), ('#d9c47c', '#c7b066', '#e6d596')[i % 3],
              xf((math.cos(math.radians(a)) * 1.2, math.sin(math.radians(a)) * 1.2, 0), (tilt, 0, a)), flat=True)

    m = model('pebbles', ao=0.5, grad=0.0)
    peb = top_light('#d0ab74', '#e3c592', '#b8915c')
    for (x, y, r, sd) in ((0, 0, 2.6, 1), (5, 2, 1.7, 2), (-3, 4, 1.3, 3)):
        m.rock(r, (x, y, r * 0.3), peb, seed=60 + sd, subdiv=1, rough=0.3, squash=(1.2, 1, 0.55))


def cliff(name, seed):
    m = model(name, ground=False, ao=0.6, grad=0.0, ao_dist=26)
    rnd = random.Random(seed)
    pal = ['#dcb27a', '#c7965c', '#b9864e', '#a97643', '#99683a']
    z = 0.0
    heights = [9, 16, 17, 15, 13]
    for li, h in enumerate(heights):
        x = -80.0
        while x < 80 - 1e-6:
            w = min(rnd.uniform(34, 62), 80 - x)
            if 80 - (x + w) < 20:
                w = 80 - x
            depth = rnd.uniform(9, 16) + (3 if li == 0 else 0)
            col = shade(pal[li], rnd.uniform(0.94, 1.06))
            m.box((w + 1.2, depth, h + 0.8), (x + w / 2, -depth / 2 + 3, z - h / 2), col, bevel=2.4, seg=2,
                  rot=(0, 0, rnd.uniform(-1.5, 1.5)))
            x += w
        z -= h
    base = top_light('#a87b4d', '#c59665', '#8a6238')
    for i in range(4):
        m.rock(rnd.uniform(7, 12), (-66 + i * 42 + rnd.uniform(-8, 8), -13 - rnd.uniform(0, 5), -66), base,
               seed=seed * 10 + i, subdiv=1, rough=0.35, squash=(1.2, 1.0, 0.9))


def build_cliffs():
    cliff('cliff_a', 5)
    cliff('cliff_b', 9)


def sag_rope(m, x, y0, y1, z_ends, z_mid, r, col, n=10):
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append((x, y0 + (y1 - y0) * t, z_ends - (z_ends - z_mid) * math.sin(math.pi * t)))
    m.tube(pts, r, col, seg=6)
    return pts


def build_bridges():
    # Hängebrücke: Ursprung in der Mitte (Spiel: x=320, z=461), Länge entlang Y
    m = model('bridge_rope', ground=False, ao=0.55, grad=0.0, ao_dist=14)
    rnd = random.Random(2)
    for i in range(14):
        y = 64 - i * 10.2
        t = (70 - y - 1) / 138
        sag = -6 * math.sin(math.pi * t)
        col = (WOOD, '#ad7841', WOOD_L)[(i * 5) % 3]
        m.box((58 + rnd.uniform(-3, 3), 8.6, 2.6), (rnd.uniform(-2, 2), y, sag - 1.2), col, bevel=0.7, seg=1,
              rot=(rnd.uniform(-2, 2), 0, rnd.uniform(-3, 3)))
    for sx in (-1, 1):
        sag_rope(m, sx * 24, 70, -70, -1.5, -8.6, 1.1, '#7b5a36')
        rope = sag_rope(m, sx * 31, 70, -70, 21, 8, 1.0, '#a8875a')
        for (px, py) in ((sx * 31, 70), (sx * 31, -70)):
            m.box((5.6, 5.6, 30), (px, py, 10), '#8a6238', bevel=1.2, seg=2, rot=(0, 0, rnd.uniform(-6, 6)))
            m.cyl(3.6, 2.2, (px, py, 19.5), '#a8875a', seg=8)
            m.rock(5, (px + sx * 4, py, 0.5), top_light('#c59665', '#dcb586'), seed=int(px + py) % 97, subdiv=1, rough=0.3, squash=(1, 1, 0.6))
        for k in (2, 4, 6, 8):
            p = rope[k]
            t = k / 10
            m.tube([p, (sx * 28.5, p[1], -6 * math.sin(math.pi * t) - 0.5)], 0.5, '#7b5a36', seg=4)

    # Holzbrücke (Ausbau)
    m = model('bridge_wood', ground=False, ao=0.6, grad=0.0, ao_dist=18)
    m.box((78, 152, 6.5), (0, 0, -3.4), WOOD_D, bevel=1.0, seg=1)
    for i in range(12):
        m.box((71, 11.6, 1.8), (0, 67.1 - i * 12.2, 0.6), (WOOD_L, '#c28b50')[i % 2], bevel=0.6, seg=1)
    for sx in (-1, 1):
        x = sx * 37
        m.box((5, 154, 4), (x, 0, 18), '#a57444', bevel=1.0, seg=1)
        m.box((3, 150, 2.6), (x, 0, 9.5), '#a57444', bevel=0.6, seg=1)
        for i in range(5):
            y = 71 - i * 35.5
            m.box((5.6, 5.6, 21), (x, y, 9.5), '#7a5230', bevel=1.0, seg=1)
            m.box((7, 7, 2), (x, y, 20.6), '#5f3f24', bevel=0.6, seg=1)
        for y in (71, -71):
            m.box((3.6, 3.6, 5), (x, y, 24), '#ffd86b', bevel=0.8, seg=1)
            m.box((4.6, 4.6, 1.2), (x, y, 27), '#5f3f24', bevel=0.4, seg=1)
        for y in (29, -35):
            m.box((9, 9, 64), (sx * 28, y, -37), '#6d4a2a', bevel=1.2, seg=1)
    for y in (29, -35):
        m.box((66, 6, 6), (0, y, -14), '#7a5230', bevel=1.0, seg=1)
        m.box((70, 4, 5), (0, y - 0.2, -36), '#7a5230', rot=(0, 34, 0), bevel=0.8, seg=1)
        m.box((70, 4, 5), (0, y + 0.2, -36), '#6d4a2a', rot=(0, -34, 0), bevel=0.8, seg=1)


def build_props():
    m = model('fence_post', ao=0.55, grad=0.05)
    m.box((6, 6, 21), (0, 0, 10.5), WOOD_D, bevel=1.1, seg=1, rot=(0, 0, 4))
    m.box((7.4, 7.4, 2), (0, 0, 21.4), '#6d4a2a', bevel=0.7, seg=1, rot=(0, 0, 4))

    m = model('fence_rail', ao=0.5, grad=0.0)
    m.box((3, 31.5, 3.4), (0, -15, 15), WOOD, bevel=0.8, seg=1, rot=(1.2, 0, 0))
    m.box((3, 31.5, 3.4), (0, -15, 7.5), WOOD_L, bevel=0.8, seg=1, rot=(-1.4, 0, 0))

    m = model('sign_post', ao=0.55, grad=0.0)
    m.box((3.6, 3.6, 32), (0, 0, 16), '#7a5230', bevel=0.8, seg=1, rot=(0, 0, 45))
    m.rock(4.2, (2.5, -2, 1), top_light('#c59665', '#dcb586'), seed=71, subdiv=1, rough=0.3, squash=(1, 1, 0.6))
    m.rock(3.0, (-3, 1.5, 0.6), top_light('#c59665', '#dcb586'), seed=72, subdiv=1, rough=0.3, squash=(1, 1, 0.6))

    m = model('pallet', ao=0.6, grad=0.0)
    for x in (-36, 0, 36):
        m.box((7, 62, 3.2), (x, 0, 1.6), WOOD_D, bevel=0.6, seg=1)
    for i in range(7):
        m.box((82, 7.6, 1.7), (0, -27 + i * 9, 4.0), (WOOD, WOOD_L, '#c9945a')[i % 3], bevel=0.5, seg=1)

    # Förderband im Hof: Stütze und Antriebskasten
    m = model('belt_leg', ao=0.55, grad=0.0)
    for sy in (-1, 1):
        m.box((4.5, 4.5, 8), (0, sy * 9, 4), '#4a5563', bevel=0.8, seg=1)
        m.box((8, 8, 1.6), (0, sy * 9, 0.8), '#3a4250', bevel=0.5, seg=1)
    m.box((3.5, 20, 3), (0, 0, 4.6), '#566273', bevel=0.6, seg=1)

    m = model('belt_drive', ao=0.6, grad=0.04)
    m.box((34, 28, 15), (0, 0, 7.5), STEEL, bevel=1.8, seg=2)
    m.box((30, 24, 1.4), (0, 0, 15.4), '#566273', bevel=0.4, seg=1)
    m.cyl(5, 2, (-8, -14, 8), GOLD, seg=10, rot=(90, 0, 0), bevel=0.5)
    m.box((10, 1.4, 6), (8, -14.3, 8), '#2d3542', bevel=0.5, seg=1)


# =========================================================================== vierte Stufe, dritte Mine

def wheel_y(m, r, w, x, z, y_in, col, seg=12):
    """Radpaar mit Achse entlang Y; y_in = Abstand der Innenseite von der Mitte."""
    for sy in (-1, 1):
        y = y_in + w if sy > 0 else -y_in
        m.cyl(r, w, (x, y, z), col, seg=seg, rot=(90, 0, 0), bevel=min(0.4, w * 0.3))


def build_final_items():
    """Waren der vierten Stufe für Erz- und Kristallmine."""
    red, red_d = '#e0453a', '#a82f28'
    m = model('tractor', ground=False, ao=0.5, grad=0.12)
    m.box((7.6, 4.4, 3.0), (1.8, 0, -0.7), red, bevel=0.7, seg=1)             # Motorhaube
    m.box((5.0, 5.4, 5.6), (-3.2, 0, 0.9), red, bevel=0.8, seg=1)             # Kabine
    m.box((5.3, 5.7, 2.2), (-3.2, 0, 2.0), '#bfe6f5', bevel=0.3, seg=1)       # Scheiben
    m.box((6.0, 6.2, 0.9), (-3.2, 0, 3.9), '#55606e', bevel=0.3, seg=1)       # Dach
    m.box((0.7, 3.4, 2.0), (5.7, 0, -0.7), '#3a3f4b', bevel=0.2, seg=1)       # Kühler
    m.box((8.5, 3.2, 1.0), (1.0, 0, -2.4), red_d, bevel=0.3, seg=1)
    m.cyl(0.5, 3.4, (3.4, 1.2, 0.6), STEEL_L, seg=6)
    wheel_y(m, 3.4, 2.0, -3.3, -0.6, 2.9, '#23252e')
    wheel_y(m, 1.5, 2.4, -3.3, -0.6, 2.8, '#ffcb3d', seg=8)
    wheel_y(m, 2.2, 1.6, 3.7, -1.8, 2.3, '#23252e')
    wheel_y(m, 1.0, 2.0, 3.7, -1.8, 2.2, '#ffcb3d', seg=8)

    wood, wood_l = '#9a6234', '#b67a44'
    m = model('chest', ground=False, ao=0.5, grad=0.1)
    m.box((11.4, 7.4, 4.4), (0, 0, -1.8), wood, bevel=0.5, seg=1)
    m.cyl(3.7, 11.4, (-5.7, 0, 0.4), wood_l, seg=14, rot=(0, 90, 0))
    for x in (-3.7, 3.7):
        m.box((1.3, 7.9, 4.7), (x, 0, -1.75), GOLD, bevel=0.25, seg=1)
        m.cyl(3.98, 1.3, (x - 0.65, 0, 0.4), GOLD, seg=14, rot=(0, 90, 0))
    m.box((11.8, 7.8, 0.8), (0, 0, 0.35), '#d9a531', bevel=0.25, seg=1)
    m.box((2.0, 0.9, 2.4), (0, -3.9, 0.0), '#ffe27a', bevel=0.35, seg=1)
    m.cyl(0.45, 0.5, (0, -4.3, -0.3), '#5c4410', seg=6, rot=(90, 0, 0))
    m.box((11.8, 7.8, 0.9), (0, 0, -3.55), '#6d4423', bevel=0.3, seg=1)


def build_jungle_items():
    """Waren der Dschungelmine: Drahtrolle, Platine, Radio, Roboter (das Kupfererz ist das umgefärbte Erz)."""
    cu, cu_l = '#e0793a', '#f4a15c'
    m = model('spool', ground=False, ao=0.45, grad=0.1)
    m.cyl(5.7, 0.95, (0, 0, -2.5), WOOD, seg=14, bevel=0.25)
    m.cyl(5.7, 0.95, (0, 0, 1.55), WOOD_L, seg=14, bevel=0.25)
    m.cyl(4.2, 3.3, (0, 0, -1.65), cu, seg=14)
    for z in (-1.35, -0.3, 0.75):
        m.cyl(4.55, 0.55, (0, 0, z), cu_l, seg=14, bevel=0.2)
    m.cyl(1.5, 0.3, (0, 0, 2.3), '#5f3f24', seg=8)

    m = model('board', ground=False, ao=0.45, grad=0.1)
    m.box((12.4, 9.0, 1.0), (0, 0, -1.5), '#2f9e62', bevel=0.3, seg=1)
    m.box((4.4, 4.2, 1.5), (-1.2, 0.6, -0.4), '#2b2f3a', bevel=0.3, seg=1)
    m.box((2.6, 2.6, 0.3), (-1.2, 0.6, 0.45), '#8a93a3')
    m.box((2.6, 3.4, 1.1), (3.9, -1.9, -0.6), '#2b2f3a', bevel=0.25, seg=1)
    m.cyl(1.05, 2.7, (4.0, 2.6, -1.1), '#3a86ff', seg=8, bevel=0.25)
    m.cyl(0.85, 2.1, (-4.7, -2.6, -1.1), '#ffb347', seg=8, bevel=0.2)
    m.box((1.0, 1.0, 0.9), (-4.7, 2.9, -0.7), '#e2453a', bevel=0.25, seg=1)
    m.box((1.0, 1.0, 0.9), (-3.0, 3.4, -0.7), '#7dffa0', bevel=0.25, seg=1)
    m.box((8.6, 0.9, 0.35), (0, -3.9, -0.9), GOLD)
    for x in (-5.4, 5.4):
        m.cyl(0.45, 0.25, (x, -3.7 if x < 0 else 3.7, -1.0), '#d7dbe2', seg=6)

    teal, teal_d = '#2fa5a0', '#1f7672'
    m = model('radio', ground=False, ao=0.5, grad=0.1)
    m.box((11.2, 5.6, 6.6), (0, 0, -0.3), teal, bevel=0.9, seg=2)
    m.box((9.4, 0.6, 4.8), (0, -2.75, -0.3), '#f3ead6', bevel=0.25, seg=1)
    m.cyl(2.0, 0.5, (-2.3, -2.9, -0.3), '#3a3f4b', seg=12, rot=(90, 0, 0))
    m.cyl(1.2, 0.35, (-2.3, -3.3, -0.3), '#55606e', seg=8, rot=(90, 0, 0))
    m.cyl(1.25, 0.6, (2.6, -2.9, 0.7), GOLD, seg=10, rot=(90, 0, 0))
    for x in (1.6, 3.6):
        m.cyl(0.55, 0.6, (x, -2.9, -1.7), teal_d, seg=6, rot=(90, 0, 0))
    m.box((11.6, 6.0, 0.8), (0, 0, -3.2), teal_d, bevel=0.3, seg=1)
    m.tube([(-3.2, 0, 2.8), (-3.2, 0, 3.9), (3.2, 0, 3.9), (3.2, 0, 2.8)], 0.45, '#3a3f4b', seg=6)

    body, cop = '#dfe6ee', '#f08a3c'
    m = model('robot', ground=False, ao=0.5, grad=0.1)
    m.box((5.4, 4.2, 3.4), (0, 0, -1.5), body, bevel=0.6, seg=1)
    m.box((2.6, 0.5, 1.6), (0, -2.1, -1.4), '#3a86ff', bevel=0.2, seg=1)
    for sx in (-1, 1):
        m.box((1.9, 2.6, 1.1), (sx * 1.5, -0.2, -3.45), '#3a3f4b', bevel=0.3, seg=1)
        m.box((1.3, 1.8, 3.0), (sx * 3.4, 0, -1.3), cop, bevel=0.4, seg=1)
        m.cyl(0.85, 0.5, (sx * 1.6, -2.5, 2.0), '#7df0ff', seg=8, rot=(90, 0, 0))
        m.cyl(0.6, 0.8, (sx * 3.4 + (0.8 if sx < 0 else 0), 0, 2.0), '#8a93a3', seg=6, rot=(0, 90, 0))
    m.box((6.4, 4.9, 3.3), (0, 0, 1.85), cop, bevel=0.7, seg=1)
    m.box((3.0, 0.4, 0.5), (0, -2.5, 0.9), '#5c2f12')
    m.cyl(0.28, 0.9, (0, 0, 3.4), STEEL_L, seg=6)
    m.sphere(0.6, (0, 0, 4.5), '#e2453a', seg=8, rings=6)


def frond(m, loc, length, width, tilt, turn, col):
    """Palmwedel: flacher, spitz zulaufender Körper, der von loc schräg nach außen hängt."""
    m.add(p_lathe([(width * 0.45, 0), (width, length * 0.3), (width * 0.7, length * 0.7), (0, length)], 4), col,
          xf(loc, (tilt, 0, turn), (1, 0.16, 1)), flat=True)


def build_jungle_decor():
    """Landschaft der Dschungelmine: Palme und Busch (statt Kakteen)."""
    greens = ('#2f9e58', '#48b86b', '#257f48')
    m = model('palm_a', ao=0.5, grad=0.15)
    trunk = [(0, 0, 0), (1.0, 0, 12), (3.2, 0, 24), (6.6, 0, 36), (9.5, 0, 47)]
    m.tube(trunk, 2.7, '#a3733f', seg=8)
    for i in range(1, 9):
        t = i / 9.0
        k = t * (len(trunk) - 1)
        a, b = trunk[int(k)], trunk[min(len(trunk) - 1, int(k) + 1)]
        f = k - int(k)
        m.cyl(3.15, 1.3, (a[0] + (b[0] - a[0]) * f, 0, a[2] + (b[2] - a[2]) * f), '#8a5c30', seg=8, bevel=0.3)
    m.rock(5, (0, 0, 0.5), top_light('#8a8f86', '#a9aea3'), seed=91, subdiv=1, rough=0.3, squash=(1.2, 1.1, 0.5))
    top = (9.5, 0, 47)
    for i in range(7):
        frond(m, top, 27, 4.6, 78 + (i % 2) * 14, i * 360 / 7 + 10, greens[i % 3])
    for i in range(5):
        frond(m, (top[0], top[1], top[2] + 1), 18, 3.8, 42, i * 72 + 40, greens[(i + 1) % 3])
    for (dx, dy) in ((2.2, 0.6), (-1.6, 1.8), (-0.4, -2.2)):
        m.sphere(2.1, (top[0] + dx, top[1] + dy, top[2] - 2.6), '#7a4a2a', seg=8, rings=6)

    m = model('palm_b', ao=0.5, grad=0.2)
    rnd = random.Random(17)
    for i in range(9):
        frond(m, (rnd.uniform(-1.5, 1.5), rnd.uniform(-1.5, 1.5), 0), rnd.uniform(15, 21), 5.2, rnd.uniform(34, 62),
              i * 40 + rnd.uniform(-12, 12), greens[i % 3])
    for i in range(4):
        frond(m, (0, 0, 0), 12, 3.6, 14, i * 90 + 20, greens[(i + 2) % 3])
    m.cyl(0.7, 15, (1.5, -1.0, 0), '#3f8f4f', seg=6)
    for i in range(5):
        a = math.radians(i * 72)
        m.sphere(1.0, (1.5 + math.cos(a) * 2.3, -1.0 + math.sin(a) * 2.3, 15.2), '#ff5d8f', scale=(2.0, 2.0, 0.9), seg=8, rings=6)
    m.sphere(1.5, (1.5, -1.0, 15.9), '#ffd86b', seg=8, rings=6)


def build_assembly():
    """Vierte Maschine: Werkhalle mit Sheddach und Greifarm auf dem Dach."""
    fy = -MD / 2
    top, dark = '#dba63f', '#8f651d'
    m = model('assembly', ao=0.62, grad=0.06)
    machine_base(m, top, dark, '#e8bd62', '#efe2c4')
    for x in (-76, -40, 40, 76):
        m.box((3.2, MD + 1.8, MH - 14), (x, 0, 6 + (MH - 14) / 2 + 1), shade(top, 0.86), bevel=0.6, seg=1)
    m.box((MW + 1.0, MD + 1.0, 4.5), (0, 0, 11.5), '#4a4f5c', bevel=0.4, seg=1)
    for sx in (-1, 1):
        m.box((13, 1.6, 13), (sx * 58, fy - 0.3, 26), '#6b4a12', bevel=0.8, seg=1)
        m.box((10.5, 1.8, 10.5), (sx * 58, fy - 0.5, 26), '#bfe6f5', bevel=0.6, seg=1)
        m.box((10.9, 2.0, 1.0), (sx * 58, fy - 0.6, 26), '#6b4a12')
    # Westwand: Rolltor mit Warnstreifen, Rohr
    m.box((1.8, 36, 30), (-MW / 2 - 0.3, 6, 23), '#4a4f5c', bevel=0.8, seg=1)
    for i in range(6):
        m.box((2.2, 32, 3.6), (-MW / 2 - 0.5, 6, 11.5 + i * 4.4), '#c9ced6' if i % 2 else '#aeb5c0', bevel=0.4, seg=1)
    for i in range(8):
        m.box((2.4, 4.0, 3.0), (-MW / 2 - 0.6, -8 + i * 4.0, 36.8), '#ffcb3d' if i % 2 else DARK)
    m.tube([(-MW / 2 - 2.5, -30, 6), (-MW / 2 - 2.5, -30, 50), (-MW / 2 + 10, -30, 58)], 2.2, STEEL_L, seg=8)
    # Sheddach mit Oberlichtern
    for x0 in (-6, 21, 48):
        m.add(p_prism([(0, 0), (25, 0), (25, 2.5), (3, 14), (0, 14)], 38, bevel=0.6, seg=1), '#b9862b',
              xf((x0, 23, MH + 1.6), (90, 0, 0)))
        m.box((0.9, 32, 8.5), (x0 - 0.3, 23, MH + 8.4), '#bfe6f5', bevel=0.3, seg=1)
    # Sockel für den Greifarm
    m.cyl(10, 4, (40, -22, MH + 1), '#4a4f5c', seg=14, bevel=0.8)
    m.cyl(7.5, 1.6, (40, -22, MH + 5), '#ffcb3d', seg=14, bevel=0.4)
    hopper(m, (-52, 27, MH + 1.4))

    org, org_d = '#f08a3c', '#b85f1f'
    a = model('robo_arm', ground=False, ao=0.5, grad=0.03)
    a.cyl(6.2, 4.5, (0, 0, 0), '#3a3f4b', seg=12, bevel=0.8)
    a.cyl(3.8, 15, (0, 0, 4), org, seg=10, bevel=0.6)
    a.cyl(4.8, 9.4, (-4.7, 0, 19.5), '#3a3f4b', seg=10, rot=(0, 90, 0), bevel=0.6)
    s35, c35 = math.sin(math.radians(35)), math.cos(math.radians(35))
    a.box((5.2, 5.2, 23), (0, -11.5 * s35, 19.5 + 11.5 * c35), org, bevel=1.0, seg=1, rot=(35, 0, 0))
    ex, ez = -23 * s35, 19.5 + 23 * c35
    a.cyl(4.0, 7.8, (-3.9, ex, ez), '#3a3f4b', seg=10, rot=(0, 90, 0), bevel=0.5)
    s2, c2 = math.sin(math.radians(112)), math.cos(math.radians(112))
    a.box((4.2, 4.2, 19), (0, ex - 9.5 * s2, ez + 9.5 * c2), org_d, bevel=0.8, seg=1, rot=(112, 0, 0))
    hx, hz = ex - 19 * s2, ez + 19 * c2
    a.box((8.4, 3.4, 3.2), (0, hx, hz), '#3a3f4b', bevel=0.7, seg=1)
    for sx in (-1, 1):
        a.box((1.7, 2.6, 6.5), (sx * 3.3, hx, hz - 4.2), STEEL_L, bevel=0.4, seg=1, rot=(0, sx * 10, 0))


def build_all():
    build_items()
    build_crystal_items()
    build_final_items()
    build_jungle_items()
    build_people()
    build_truck()
    build_machines()
    build_assembly()
    build_mill_house()
    build_mill()
    build_nature()
    build_crystal_decor()
    build_jungle_decor()
    build_cliffs()
    build_bridges()
    build_props()
    return MODELS
