"""Stellt die 3D-Ansicht so ein, dass die Modelle mit ihren Farben zu sehen sind.

Aufruf:  blender tools/blender/erzhammer-modelle.blend --python tools/blender/open_view.py
"""
import bpy


def setup():
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type != 'VIEW_3D':
                continue
            space = area.spaces.active
            space.clip_start = 1.0
            space.clip_end = 30000.0
            try:
                space.shading.type = 'SOLID'
                space.shading.light = 'STUDIO'
                space.shading.color_type = 'VERTEX'
                space.shading.show_shadows = True
                space.shading.show_cavity = True
            except Exception as exc:
                print('Ansicht:', exc)
            region = next((r for r in area.regions if r.type == 'WINDOW'), None)
            if region:
                try:
                    with bpy.context.temp_override(window=win, area=area, region=region):
                        bpy.ops.view3d.view_all()
                except Exception as exc:
                    print('Ansicht:', exc)
    return None


bpy.app.timers.register(setup, first_interval=0.6)
