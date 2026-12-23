"""Abstract 3D compositions for behind dashboard cards.

Same clay/ultramarine vocabulary as the icons, but shot with a perspective lens
and shallow depth of field, composed to spill out of the bottom-right corner of
a wide frame so a card can show them cropped in its corner.
"""
import math
import os

import bpy
from mathutils import Vector

import kit as K
from icons import sparkle
from kit import cyl, rbox, slab, sphere, torus, tube

R = math.radians


def stage(res=(1200, 800), samples=96):
    K.studio(res=res[0], samples=samples)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = res
    cam = bpy.data.objects["OSO_CAM"]
    cam.data.type = "PERSP"
    cam.data.lens = 55
    cam.location = (0.6, -13.5, 2.4)
    cam.rotation_euler = (R(80), 0, 0)
    # push the subject toward the bottom-right of the frame
    cam.data.shift_x = -0.12
    cam.data.shift_y = 0.1
    cam.data.dof.use_dof = True
    cam.data.dof.aperture_fstop = 0.5
    # softer, wider light for large surfaces
    bpy.data.objects["OSO_KEY"].data.energy = 1600
    bpy.data.objects["OSO_KEY"].data.size = 9
    bpy.data.objects["OSO_FILL"].data.energy = 600
    bpy.data.objects["OSO_RIM"].data.energy = 900
    return cam


def focus_on(name):
    cam = bpy.data.objects["OSO_CAM"]
    cam.data.dof.focus_object = bpy.data.objects[name]


def orbit():
    torus("ring", 1.6, 0.26, "brand", loc=(1.2, 0.8, 0.2), rot=(68, 18, 0))
    sphere("ball", 0.85, "paper", loc=(2.4, -0.6, -0.9))
    sphere("pea", 0.28, "amber", loc=(0.15, -1.5, 0.95))
    torus("ring2", 0.9, 0.12, "brand_pale", loc=(3.4, 1.8, 1.4), rot=(20, -40, 10))
    sphere("far", 0.5, "brand_soft", loc=(-0.6, 3.5, -0.6))
    focus_on("ring")


def blocks():
    specs = [
        ((1.4, 1.4, 1.4), "brand", (1.6, 0.2, -0.9), (12, 8, 24)),
        ((1.1, 1.1, 1.1), "paper", (0.3, -0.6, 0.2), (-14, 20, -12)),
        ((0.9, 0.9, 0.9), "brand_pale", (2.9, 1.5, 0.9), (30, -10, 35)),
        ((0.55, 0.55, 0.55), "amber", (-0.7, -1.2, 1.1), (18, 30, 8)),
        ((1.2, 1.2, 1.2), "linen", (3.8, -0.4, -1.6), (-8, 14, -20)),
    ]
    for i, (size, m, loc, rot) in enumerate(specs):
        rbox(f"b{i}", size, 0.26, m, loc=loc, rot=rot)
    focus_on("b0")


def ribbon():
    tube(
        "band",
        [(-1.5, 2.5, 2.2), (0.2, 0.4, 1.0), (1.6, -0.8, -0.2), (2.4, 0.6, -1.4), (4.5, 1.5, -1.2)],
        0.42,
        "brand",
        caps=True,
    )
    tube("thread", [(-0.5, 1.0, -1.6), (1.2, -0.6, -1.0), (3.0, -1.2, 0.6), (4.2, 0.2, 1.8)], 0.12, "brand_pale")
    sphere("bead", 0.36, "paper", loc=(0.9, -1.6, 0.8))
    focus_on("band")


def pills():
    specs = [
        (0.38, 1.6, "brand", (1.4, -0.2, -0.4), (70, 0, 35)),
        (0.3, 1.2, "paper", (0.1, -1.0, 0.7), (60, 20, -40)),
        (0.34, 1.4, "brand_soft", (2.9, 1.0, 0.9), (20, 50, 10)),
        (0.24, 0.9, "amber", (2.3, -1.4, -1.5), (80, -30, 60)),
        (0.4, 1.8, "linen", (3.9, 0.4, -1.1), (40, 0, -20)),
    ]
    for i, (r, L, m, loc, rot) in enumerate(specs):
        cyl(f"p{i}", r, L, r * 0.98, m, loc=loc, rot=rot)
    focus_on("p0")


def arches():
    def arch(name, R_, w, depth, m, loc, rot):
        outer = [(R_ * math.cos(R(a)), R_ * math.sin(R(a))) for a in range(0, 181, 6)]
        inner = [((R_ - w) * math.cos(R(a)), (R_ - w) * math.sin(R(a))) for a in range(180, -1, -6)]
        slab(name, outer + inner, depth, 0.08, m, loc=loc, rot=rot, sharp={0, len(outer) - 1, len(outer), len(outer) * 2 - 1})

    arch("a0", 1.8, 0.62, 0.7, "paper", (1.6, 0.6, -1.6), (90, 0, -18))
    arch("a1", 1.1, 0.42, 0.6, "brand", (0.6, -0.6, -1.4), (90, 0, -18))
    arch("a2", 0.9, 0.36, 0.5, "brand_pale", (3.6, 1.6, -0.2), (90, 0, 10))
    sphere("sun", 0.45, "amber", loc=(1.7, 0.4, 0.9))
    rbox("step", (2.2, 1.2, 0.3), 0.12, "linen", loc=(2.0, 0.4, -1.95))
    focus_on("a1")


def stars():
    slab("s0", sparkle(R_=1.5), 0.45, 0.14, "brand", loc=(1.6, 0.0, 0.0), rot=(84, 12, -16))
    slab("s1", sparkle(R_=0.75), 0.3, 0.1, "brand_soft", loc=(3.3, 1.3, 1.3), rot=(80, -20, 22))
    slab("s2", sparkle(R_=0.5), 0.24, 0.08, "amber", loc=(0.0, -1.3, 1.2), rot=(86, 10, 30))
    sphere("o1", 0.5, "paper", loc=(3.0, -0.8, -1.4))
    sphere("o2", 0.22, "brand_pale", loc=(-0.4, 1.0, -1.0))
    focus_on("s0")


BACKDROPS = {"orbit": orbit, "blocks": blocks, "ribbon": ribbon, "pills": pills, "arches": arches, "stars": stars}


def run(names=None, out=None):
    out = out or os.path.join(os.path.dirname(os.path.abspath(__file__)), "out", "backdrops")
    os.makedirs(out, exist_ok=True)
    for name in names or BACKDROPS:
        stage()
        K.clear_icon()
        BACKDROPS[name]()
        bpy.context.view_layer.update()
        sc = bpy.context.scene
        sc.render.filepath = os.path.join(out, f"{name}.png")
        bpy.ops.render.render(write_still=True)
    print("rendered", names or list(BACKDROPS))
