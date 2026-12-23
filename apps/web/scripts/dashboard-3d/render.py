import importlib
import os
import sys
import time
import traceback

import bpy

# Run inside Blender (Cycles). Renders go to OUT, next to this file.
P = os.path.dirname(os.path.abspath(__file__))
if P not in sys.path:
    sys.path.insert(0, P)
import kit
import icons

importlib.reload(kit)
importlib.reload(icons)

FRAMES = 16


def run(names, frame_res=128, hero_res=384):
    t0 = time.time()
    errs = []
    for name in names:
        try:
            kit.studio(res=frame_res, samples=36)
            mo = icons.build(name)
            kit.render_frames(name, f"{P}/out/frames/{name}", FRAMES, mo)
            # hero still: same pose at rest, larger and cleaner
            sc = bpy.context.scene
            sc.render.resolution_x = sc.render.resolution_y = hero_res
            sc.cycles.samples = 96
            mo(0.0)
            bpy.context.view_layer.update()
            sc.render.filepath = f"{P}/out/hero/{name}.png"
            bpy.ops.render.render(write_still=True)
        except Exception:
            errs.append((name, traceback.format_exc()[-500:]))
    print(f"{len(names)} icons in {time.time() - t0:.1f}s", errs)
