"""Erzhammer – baut alle Modelle, speichert die .blend-Datei und schreibt assets/models.js.

Aufruf:  blender --background --factory-startup --python tools/blender/build.py
"""
import json
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import lib      # noqa: E402
import models   # noqa: E402


def material():
    mat = bpy.data.materials.new('Erzhammer Farben')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'col'
    attr.location = (-320, 200)
    if bsdf:
        nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
        for name, val in (('Roughness', 0.75), ('Metallic', 0.0)):
            if name in bsdf.inputs:
                bsdf.inputs[name].default_value = val
    return mat


def main():
    only = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    mat = material()
    out, stats = {}, []
    x, row_h, y = 0.0, 0.0, 0.0
    t0 = time.time()
    for m in models.build_all():
        if only and m.name not in only:
            continue
        t1 = time.time()
        me, col, normals = lib.finish(m)
        data = lib.pack(m, me, col, normals)
        out[m.name] = data
        me.materials.append(mat)
        ob = bpy.data.objects.new(m.name, me)
        scene.collection.objects.link(ob)
        # in Reihen aufstellen, damit man in Blender alles nebeneinander sieht
        w = data['span'][0] + 30
        d = data['span'][2] + 30
        if x + w > 900:
            x, y, row_h = 0.0, y - row_h - 20, 0.0
        ob.location = (x - data['min'][0] + 15, y + data['min'][2] - 15, 0)
        x += w
        row_h = max(row_h, d)
        stats.append((m.name, data['n'], data['tris'], time.time() - t1))
        m.bm.free()

    for name, n, tris, dt in stats:
        print('%-16s %6d Ecken %6d Dreiecke  %.1fs' % (name, n, tris, dt))
    print('gesamt: %d Modelle, %d Ecken, %d Dreiecke, %.1fs' % (
        len(stats), sum(s[1] for s in stats), sum(s[2] for s in stats), time.time() - t0))

    if not only:
        os.makedirs(os.path.join(ROOT, 'assets'), exist_ok=True)
        js = os.path.join(ROOT, 'assets', 'models.js')
        with open(js, 'w', encoding='utf-8', newline='\n') as fh:
            fh.write('/* Erzeugt mit tools/blender/build.py – nicht von Hand ändern. */\n')
            fh.write('window.G = window.G || {};\nwindow.G.MODELDATA = ')
            json.dump(out, fh, separators=(',', ':'))
            fh.write(';\n')
        print('geschrieben:', js, os.path.getsize(js) // 1024, 'KB')
        blend = os.path.join(HERE, 'erzhammer-modelle.blend')
        bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
        print('gespeichert:', blend)


main()
