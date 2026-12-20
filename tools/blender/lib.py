"""Erzhammer – Hilfsfunktionen für den Modellbau in Blender.

Jedes Modell wird aus einfachen Teilen (Quader, Drehkörper, Prismen, Felsen, Rohre)
zusammengesetzt. Farben liegen als Farbattribut auf den Flächenecken; zum Schluss wird
eine Umgebungsverdeckung (AO) hineingerechnet, damit Kanten und Fugen plastisch wirken.

Achsen in Blender: X rechts, Z oben, Vorderseite zeigt nach -Y.
Im Spiel (three.js) wird daraus (x, z, -y).
"""
import base64
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

SHADOW_TINT = (0.40, 0.33, 0.46)   # wohin die Farbe in Fugen kippt


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def mix(a, b, t):
    a = hexc(a) if isinstance(a, str) else a
    b = hexc(b) if isinstance(b, str) else b
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def shade(c, f):
    c = hexc(c) if isinstance(c, str) else c
    return tuple(max(0.0, min(1.0, v * f)) for v in c)


def srgb_to_lin(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def xf(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Matrix aus Ort, Drehung (Grad, XYZ) und Größe."""
    if isinstance(scale, (int, float)):
        scale = (scale, scale, scale)
    m = Matrix.Translation(Vector(loc)) @ Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()
    return m @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))


# --------------------------------------------------------------------------- Grundkörper

def p_box(sx, sy, sz, bevel=0.0, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    if bevel > 0:
        bevel = min(bevel, min(sx, sy, sz) * 0.499)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, offset_type='OFFSET', segments=seg,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm


def p_lathe(profile, seg=16, cap0=True, cap1=True):
    """Drehkörper um die Z-Achse; profile = [(Radius, Höhe), ...] von unten nach oben."""
    bm = bmesh.new()
    rings = []
    for (r, z) in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((math.cos(i / seg * math.tau) * r, math.sin(i / seg * math.tau) * r, z))
                          for i in range(seg)])
    for a, b in zip(rings[:-1], rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap0 and len(rings[0]) > 1:
        bm.faces.new(list(reversed(rings[0])))
    if cap1 and len(rings[-1]) > 1:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def cyl_profile(r, h, bevel=0.0, z0=0.0, r2=None):
    r2 = r if r2 is None else r2
    if bevel <= 0:
        return [(r, z0), (r2, z0 + h)]
    b = bevel
    return [(r - b, z0), (r, z0 + b), (r2, z0 + h - b), (r2 - b, z0 + h)]


def capsule_profile(r, h, n=4, z0=0.0):
    """Stab mit runden Enden, Gesamthöhe h."""
    pts = []
    for i in range(n + 1):
        a = -math.pi / 2 + (math.pi / 2) * i / n
        pts.append((math.cos(a) * r, z0 + r + math.sin(a) * r))
    for i in range(n + 1):
        a = (math.pi / 2) * i / n
        pts.append((math.cos(a) * r, z0 + h - r + math.sin(a) * r))
    return pts


def dome_profile(r, n=5, z0=0.0, squash=1.0):
    return [(math.cos((math.pi / 2) * i / n) * r, z0 + math.sin((math.pi / 2) * i / n) * r * squash) for i in range(n + 1)]


def p_sphere(r, seg=16, rings=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    return bm


def p_prism(pts, depth, bevel=0.0, seg=2, centered=True):
    """Vieleck (in XY, gegen den Uhrzeigersinn) entlang Z ausgezogen."""
    bm = bmesh.new()
    z0 = -depth / 2 if centered else 0.0
    lo = [bm.verts.new((x, y, z0)) for (x, y) in pts]
    hi = [bm.verts.new((x, y, z0 + depth)) for (x, y) in pts]
    n = len(pts)
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, offset_type='OFFSET', segments=seg,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm


def p_rock(r=1.0, seed=1, subdiv=1, rough=0.3, squash=(1.0, 1.0, 1.0)):
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    for v in bm.verts:
        k = 1.0 - rough / 2 + rnd.random() * rough
        v.co = Vector((v.co.x * k * squash[0], v.co.y * k * squash[1], v.co.z * k * squash[2]))
    return bm


def p_tube(path, r, seg=8, caps=True):
    """Rohr oder Seil entlang einer Punktfolge."""
    bm = bmesh.new()
    pts = [Vector(p) for p in path]
    rings = []
    up = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == len(pts) - 1:
            t = pts[-1] - pts[-2]
        else:
            t = (pts[i + 1] - pts[i]).normalized() + (pts[i] - pts[i - 1]).normalized()
        t.normalize()
        ref = up if abs(t.dot(up)) < 0.95 else Vector((1, 0, 0))
        a = t.cross(ref).normalized()
        b = t.cross(a).normalized()
        rr = r[i] if isinstance(r, (list, tuple)) else r
        rings.append([bm.verts.new(p + (a * math.cos(k / seg * math.tau) + b * math.sin(k / seg * math.tau)) * rr)
                      for k in range(seg)])
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def gear_points(n, r_out, r_in, tooth=0.5):
    pts = []
    for i in range(n):
        a0 = i / n * math.tau
        w = math.tau / n
        for (f, r) in ((-tooth * 0.42, r_in), (-tooth * 0.26, r_out), (tooth * 0.26, r_out), (tooth * 0.42, r_in)):
            pts.append((math.cos(a0 + f * w) * r, math.sin(a0 + f * w) * r))
    return pts


def p_gear(n, r_out, r_in, depth, hole=0.0, hole_seg=10):
    """Zahnrad mit Loch, flach in XY, Dicke entlang Z (mittig)."""
    outer = gear_points(n, r_out, r_in)
    bm = bmesh.new()
    z0, z1 = -depth / 2, depth / 2
    lo = [bm.verts.new((x, y, z0)) for (x, y) in outer]
    hi = [bm.verts.new((x, y, z1)) for (x, y) in outer]
    m = len(outer)
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    if hole > 0:
        k = hole_seg
        hlo = [bm.verts.new((math.cos(i / k * math.tau) * hole, math.sin(i / k * math.tau) * hole, z0)) for i in range(k)]
        hhi = [bm.verts.new((math.cos(i / k * math.tau) * hole, math.sin(i / k * math.tau) * hole, z1)) for i in range(k)]
        for i in range(k):
            j = (i + 1) % k
            bm.faces.new((hlo[j], hlo[i], hhi[i], hhi[j]))
        # Deckflächen als Ringe: jeder Außenpunkt wird mit dem nächsten Lochpunkt verbunden
        for (ring_o, ring_h, flip) in ((lo, hlo, True), (hi, hhi, False)):
            def near(idx):
                a = math.atan2(outer[idx][1], outer[idx][0]) % math.tau
                return int(round(a / math.tau * k)) % k
            for i in range(m):
                j = (i + 1) % m
                hi_i, hi_j = near(i), near(j)
                tri = [ring_o[i], ring_o[j], ring_h[hi_i]]
                bm.faces.new(tri[::-1] if flip else tri)
                if hi_i != hi_j:
                    tri = [ring_o[j], ring_h[hi_j], ring_h[hi_i]]
                    bm.faces.new(tri[::-1] if flip else tri)
    else:
        bm.faces.new(list(reversed(lo)))
        bm.faces.new(hi)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


# --------------------------------------------------------------------------- Modell

class Model:
    def __init__(self, name, tint=False, ground=True, ao=0.62, ao_dist=None, grad=0.07, meta=None):
        self.name = name
        self.tint = tint
        self.ground = ground
        self.ao = ao
        self.ao_dist = ao_dist
        self.grad = grad
        self.meta = meta or {}
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('col')

    def add(self, part, col='#ffffff', M=None, sharp=38.0, flat=False, cut=None):
        """Teil einfärben, verschieben und ins Modell übernehmen. col: Farbe oder Funktion(face).
        cut: Kanten, die länger sind, werden unterteilt – sonst verschmiert die Schattierung über große Flächen."""
        if M is not None:
            part.transform(M)
            if M.determinant() < 0:
                bmesh.ops.reverse_faces(part, faces=part.faces[:])
        if cut:
            long_edges = [e for e in part.edges if e.calc_length() > cut]
            if long_edges:
                k = int(math.ceil(max(e.calc_length() for e in long_edges) / cut)) - 1
                bmesh.ops.subdivide_edges(part, edges=long_edges, cuts=max(1, min(5, k)), use_grid_fill=True)
        layer = part.loops.layers.float_color.new('col')
        fixed = None if callable(col) else (hexc(col) if isinstance(col, str) else tuple(col))
        for f in part.faces:
            c = fixed if fixed is not None else col(f)
            if isinstance(c, str):
                c = hexc(c)
            f.smooth = True
            for lp in f.loops:
                lp[layer] = (c[0], c[1], c[2], 1.0)
        lim = math.radians(sharp)
        for e in part.edges:
            if flat or len(e.link_faces) != 2:
                e.smooth = False
            else:
                e.smooth = e.calc_face_angle(0.0) < lim
        tmp = bpy.data.meshes.new('tmp')
        part.to_mesh(tmp)
        part.free()
        self.bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        return self

    # bequeme Kurzformen -----------------------------------------------------
    def box(self, size, loc=(0, 0, 0), col='#ffffff', bevel=0.0, seg=2, rot=(0, 0, 0), **kw):
        if max(size) >= 56:
            kw.setdefault('cut', max(size) / 4.0)
        return self.add(p_box(size[0], size[1], size[2], bevel, seg), col, xf(loc, rot), **kw)

    def lathe(self, profile, loc=(0, 0, 0), col='#ffffff', seg=16, rot=(0, 0, 0), scale=(1, 1, 1), **kw):
        return self.add(p_lathe(profile, seg), col, xf(loc, rot, scale), **kw)

    def cyl(self, r, h, loc=(0, 0, 0), col='#ffffff', seg=16, bevel=0.0, rot=(0, 0, 0), r2=None, **kw):
        """Zylinder, steht auf loc (Boden bei z=loc.z), Achse Z vor der Drehung."""
        return self.add(p_lathe(cyl_profile(r, h, bevel, 0.0, r2), seg), col, xf(loc, rot), **kw)

    def sphere(self, r, loc=(0, 0, 0), col='#ffffff', scale=(1, 1, 1), seg=16, rings=10, rot=(0, 0, 0), **kw):
        return self.add(p_sphere(r, seg, rings), col, xf(loc, rot, scale), **kw)

    def tube(self, path, r, col='#ffffff', seg=8, **kw):
        return self.add(p_tube(path, r, seg), col, None, **kw)

    def rock(self, r, loc=(0, 0, 0), col='#ffffff', seed=1, subdiv=1, rough=0.3, squash=(1, 1, 1), rot=(0, 0, 0), **kw):
        kw.setdefault('flat', True)
        return self.add(p_rock(r, seed, subdiv, rough, squash), col, xf(loc, rot), **kw)


# --------------------------------------------------------------------------- Fertigstellen

def _ray_dirs(n, seed=7):
    """Kosinus-gewichtete Richtungen in der oberen Halbkugel."""
    rnd = random.Random(seed)
    out = []
    for i in range(n):
        u = (i + rnd.random()) / n
        v = rnd.random()
        r = math.sqrt(u)
        a = math.tau * v
        out.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(max(0.0, 1 - u)))))
    return out


RAYS = _ray_dirs(36)


def corner_normals(bm):
    """Eckennormalen, nach Flächengröße gewichtet: große ebene Flächen bleiben eben, die Fasen runden ab."""
    bm.faces.index_update()
    wn = [f.normal * f.calc_area() for f in bm.faces]
    out = []
    for f in bm.faces:
        for lp in f.loops:
            v = lp.vert
            acc = Vector((0.0, 0.0, 0.0))
            seen = {f.index}
            stack = [f]
            while stack:
                cur = stack.pop()
                acc += wn[cur.index]
                for e in cur.edges:
                    if e.smooth and (e.verts[0] is v or e.verts[1] is v):
                        for nf in e.link_faces:
                            if nf.index not in seen:
                                seen.add(nf.index)
                                stack.append(nf)
            out.append(acc.normalized() if acc.length > 1e-12 else f.normal.copy())
    return out


def finish(model):
    """Mesh erzeugen, AO + Farbe berechnen. Liefert (mesh, Farben je Flächenecke in sRGB)."""
    bm = model.bm
    bm.normal_update()
    me = bpy.data.meshes.new(model.name)
    bm.to_mesh(me)
    n_loops = len(me.loops)
    cn = corner_normals(bm)
    assert len(cn) == n_loops, (len(cn), n_loops)
    normals = np.array([(n.x, n.y, n.z) for n in cn], dtype=np.float32)
    try:
        me.normals_split_custom_set([tuple(n) for n in cn])
    except Exception as exc:  # nur für die Ansicht in Blender wichtig
        print('custom normals:', exc)
    base = np.zeros(n_loops * 4, dtype=np.float32)
    me.color_attributes['col'].data.foreach_get('color', base)
    base = base.reshape(-1, 4)[:, :3].copy()

    co = np.zeros(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    lo, hi = co.min(axis=0), co.max(axis=0)
    size = float(np.linalg.norm(hi - lo))
    maxd = model.ao_dist or max(2.0, size * 0.22)
    eps = max(0.01, size * 0.004)

    # Strahlen gegen das Modell (und den Boden, falls es darauf steht)
    tree_bm = bm.copy()
    if model.ground:
        s = size * 4 + 50
        vs = [tree_bm.verts.new(p) for p in ((-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0))]
        tree_bm.faces.new(vs)
    tree = BVHTree.FromBMesh(tree_bm)
    tree_bm.free()

    occ = np.zeros(n_loops, dtype=np.float32)
    cache = {}
    for poly in me.polygons:
        center = Vector(poly.center)
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            nrm = Vector(normals[li])
            key = (vi, round(nrm.x, 2), round(nrm.y, 2), round(nrm.z, 2))
            if key in cache:
                occ[li] = cache[key]
                continue
            p = Vector(co[vi])
            origin = p + nrm * eps + (center - p) * 0.06
            ref = Vector((0, 0, 1)) if abs(nrm.z) < 0.9 else Vector((1, 0, 0))
            t = nrm.cross(ref).normalized()
            b = nrm.cross(t)
            total = 0.0
            for d in RAYS:
                direction = t * d.x + b * d.y + nrm * d.z
                hit = tree.ray_cast(origin, direction, maxd)
                if hit[0] is not None:
                    total += 1.0 - hit[3] / maxd
            o = total / len(RAYS)
            cache[key] = o
            occ[li] = o

    k = np.clip(occ * 1.35, 0.0, 1.0) * model.ao
    tintc = np.array(SHADOW_TINT, dtype=np.float32)
    col = base * (1.0 - k[:, None]) + base * tintc[None, :] * k[:, None]
    if model.grad and hi[2] > lo[2]:
        loop_v = np.zeros(n_loops, dtype=np.int32)
        me.loops.foreach_get('vertex_index', loop_v)
        h = (co[loop_v, 2] - lo[2]) / (hi[2] - lo[2])
        col *= (1.0 - model.grad + h * model.grad * 1.6)[:, None]
    col = np.clip(col, 0.0, 1.0)

    # in Blender als lineare Farbe ablegen, damit die Vorschau stimmt
    lin = np.where(col <= 0.04045, col / 12.92, ((col + 0.055) / 1.055) ** 2.4)
    rgba = np.ones((n_loops, 4), dtype=np.float32)
    rgba[:, :3] = lin
    me.color_attributes['col'].data.foreach_set('color', rgba.reshape(-1))
    me.update()
    return me, col, normals


def pack(model, me, col, normals):
    """Dreiecke + entdoppelte Ecken als kompaktes Paket (für three.js, Y nach oben)."""
    me.calc_loop_triangles()
    co = np.zeros(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    loop_v = np.zeros(len(me.loops), dtype=np.int32)
    me.loops.foreach_get('vertex_index', loop_v)
    tri_loops = np.zeros(len(me.loop_triangles) * 3, dtype=np.int32)
    me.loop_triangles.foreach_get('loops', tri_loops)

    nq = np.clip(np.round(normals * 127), -127, 127).astype(np.int8)
    cq = np.clip(np.round(col * 255), 0, 255).astype(np.uint8)
    index = {}
    pos, nrm, colr, idx = [], [], [], []
    for li in tri_loops:
        vi = int(loop_v[li])
        key = (vi, nq[li].tobytes(), cq[li].tobytes())
        j = index.get(key)
        if j is None:
            j = len(pos)
            index[key] = j
            x, y, z = co[vi]
            pos.append((x, z, -y))
            nrm.append((nq[li][0], nq[li][2], -nq[li][1]))
            colr.append(tuple(cq[li]))
        idx.append(j)
    pos = np.array(pos, dtype=np.float32)
    lo, hi = pos.min(axis=0), pos.max(axis=0)
    span = np.maximum(hi - lo, 1e-6)
    q = np.round((pos - lo) / span * 65535).astype(np.uint16)
    big = len(pos) > 65535
    data = {
        'n': len(pos),
        'tris': len(idx) // 3,
        'min': [round(float(v), 4) for v in lo],
        'span': [round(float(v), 4) for v in span],
        'p': base64.b64encode(q.tobytes()).decode('ascii'),
        'nrm': base64.b64encode(np.array(nrm, dtype=np.int8).tobytes()).decode('ascii'),
        'c': base64.b64encode(np.array(colr, dtype=np.uint8).tobytes()).decode('ascii'),
        'i': base64.b64encode(np.array(idx, dtype=np.uint32 if big else np.uint16).tobytes()).decode('ascii'),
        'i32': big,
        'tint': model.tint,
    }
    if model.meta:
        data['meta'] = model.meta
    return data
