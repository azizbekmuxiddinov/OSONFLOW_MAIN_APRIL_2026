"""Osonflow dashboard 3D icon set. Each builder models the object around the
origin (Z up, front = -Y) and returns an optional extra motion f(t)."""
import math

import bmesh
import bpy
from mathutils import Vector

import kit as K
from kit import P, cyl, ease_in_out, ease_out_back, rbox, slab, sphere, text3d, torus, tube

R = math.radians


# ── shape helpers ──────────────────────────────────────────────────────────
def sparkle(n=72, R_=1.0, p=2.6):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        c, s = math.cos(a), math.sin(a)
        pts.append((R_ * math.copysign(abs(c) ** p, c), R_ * math.copysign(abs(s) ** p, s)))
    return pts


def circle(r, n=48, cx=0.0, cy=0.0):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def lathe(name, profile, material, loc=(0, 0, 0), rot=(0, 0, 0), steps=64, solid=0.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=verts + edges, angle=2 * math.pi, steps=steps, axis=(0, 0, 1), cent=(0, 0, 0))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if solid:
        s = o.modifiers.new("solid", "SOLIDIFY")
        s.thickness = solid
    sub = o.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 1
    return K._finish(o, material, loc, rot, None)


def person(prefix, material="brand", x=0.0, y=0.0, z=0.0, s=1.0):
    sphere(f"{prefix}_head", 0.36 * s, material, loc=(x, y, z + 1.12 * s))
    cyl(f"{prefix}_body", 0.62 * s, 0.72 * s, 0.3 * s, material, loc=(x, y, z + 0.36 * s), r2=0.5 * s)


def badge(prefix, material, glyph, loc, r=0.36):
    cyl(f"{prefix}_disc", r, 0.2, 0.08, material, loc=loc, rot=(90, 0, 0))
    x, y, z = loc
    fy = y - 0.12
    if glyph == "plus":
        rbox(f"{prefix}_h", (r * 1.1, 0.08, r * 0.3), 0.04, "paper", loc=(x, fy, z))
        rbox(f"{prefix}_v", (r * 0.3, 0.08, r * 1.1), 0.04, "paper", loc=(x, fy, z))
    elif glyph == "x":
        rbox(f"{prefix}_h", (r * 1.1, 0.08, r * 0.28), 0.04, "paper", loc=(x, fy, z), rot=(0, 45, 0))
        rbox(f"{prefix}_v", (r * 1.1, 0.08, r * 0.28), 0.04, "paper", loc=(x, fy, z), rot=(0, -45, 0))


def arrow_outline(flip=False, L=1.65, shaft=0.13, head=0.4, head_len=0.6):
    x0, x1 = -L / 2, L / 2
    xh = x1 - head_len
    pts = [(x0, shaft), (xh, shaft), (xh, head), (x1, 0), (xh, -head), (xh, -shaft), (x0, -shaft)]
    if flip:
        pts = [(-x, y) for x, y in reversed(pts)]
    return pts


def gear_outline(teeth=8, ro=1.0, ri=0.8, tip=0.42, root_=0.58):
    pts = []
    step = 2 * math.pi / teeth
    for i in range(teeth):
        a = i * step
        for frac, r in ((-root_ / 2, ri), (-tip / 2, ro), (tip / 2, ro), (root_ / 2, ri)):
            aa = a + frac * step
            pts.append((r * math.cos(aa), r * math.sin(aa)))
    return pts


# ── icons ──────────────────────────────────────────────────────────────────
def home():
    rbox("body", (1.4, 1.15, 1.15), 0.13, "paper", loc=(0, 0, 0.57))
    slab("roof", [(-0.9, 0), (0.9, 0), (0, 0.72)], 1.3, 0.1, "brand", loc=(0, 0, 1.08), rot=(90, 0, 0))
    rbox("chim", (0.2, 0.2, 0.42), 0.06, "ink", loc=(0.45, 0.2, 1.45))
    rbox("door", (0.36, 0.1, 0.6), 0.08, "brand", loc=(0.18, -0.58, 0.32))
    rbox("win", (0.3, 0.08, 0.28), 0.06, "brand_pale", loc=(-0.36, -0.58, 0.6))
    sphere("knob", 0.035, "paper", loc=(0.27, -0.64, 0.32))

    def m(t):
        o, l, r, s = P("door")
        o.rotation_euler.z = r.z - R(55) * ease_in_out(t)
        o.location.x = l.x - 0.12 * ease_in_out(t)
        o.location.y = l.y - 0.1 * ease_in_out(t)

    return m


def inbox():
    rbox("floor", (1.9, 1.35, 0.18), 0.08, "brand", loc=(0, 0, 0.09))
    rbox("front", (1.9, 0.2, 0.55), 0.09, "brand", loc=(0, -0.58, 0.28))
    rbox("back", (1.9, 0.2, 0.62), 0.09, "brand", loc=(0, 0.58, 0.31))
    rbox("left", (0.2, 1.35, 0.55), 0.09, "brand", loc=(-0.85, 0, 0.28))
    rbox("right", (0.2, 1.35, 0.55), 0.09, "brand", loc=(0.85, 0, 0.28))
    rbox("letter2", (1.3, 0.07, 0.95), 0.05, "brand_pale", loc=(0.08, 0.2, 0.62), rot=(-10, 0, 3))
    rbox("letter", (1.3, 0.07, 0.95), 0.05, "paper", loc=(-0.05, -0.12, 0.55), rot=(-8, 0, -4))
    slab("flap", [(-0.6, 0.0), (0.6, 0.0), (0.0, -0.4)], 0.04, 0.012, "brand_soft", loc=(-0.05, -0.17, 0.98), rot=(82, 0, -4))

    def m(t):
        e = ease_out_back(t, 1.6)
        for nm in ("letter", "flap"):
            o, l, r, s = P(nm)
            o.location.z = l.z + 0.42 * e
        o, l, r, s = P("letter2")
        o.location.z = l.z + 0.18 * e

    return m


def sparkles():
    slab("star", sparkle(R_=1.0), 0.32, 0.1, "brand", loc=(-0.2, 0, 0), rot=(90, 0, 0))
    slab("star2", sparkle(R_=0.46), 0.22, 0.07, "brand_soft", loc=(0.78, 0.1, 0.72), rot=(90, 0, 0))
    slab("star3", sparkle(R_=0.28), 0.18, 0.06, "amber", loc=(0.72, -0.05, -0.62), rot=(90, 0, 0))

    def m(t):
        e = ease_out_back(t, 1.4)
        o, l, r, s = P("star")
        o.rotation_euler.y = r.y + R(90) * ease_in_out(t)
        for nm, k in (("star2", 0.35), ("star3", 0.5)):
            o, l, r, s = P(nm)
            o.scale = s * (1 + k * math.sin(math.pi * t))
            o.rotation_euler.y = r.y - R(45) * e

    return m


def contacts():
    person("b", "brand_soft", x=0.42, y=0.35, z=0.1, s=0.85)
    person("a", "brand", x=-0.22, y=-0.1, z=0.0, s=1.0)

    def m(t):
        e = ease_out_back(t, 1.6)
        for nm in ("b_head", "b_body"):
            o, l, r, s = P(nm)
            o.location.x = l.x + 0.18 * e
            o.location.z = l.z + 0.12 * e

    return m


def analytics():
    rbox("plate", (1.95, 0.95, 0.14), 0.06, "paper", loc=(0, 0, 0.07))
    for i, (x, h, mm) in enumerate(((-0.6, 0.6, "brand_pale"), (0.0, 1.05, "brand_soft"), (0.6, 1.55, "brand"))):
        rbox(f"bar{i}", (0.42, 0.42, h), 0.1, mm, loc=(x, 0, 0.14 + h / 2))
    target = (1.15, 0.7, 1.75)

    def m(t):
        e = ease_out_back(t, 1.5)
        for i, h1 in enumerate(target):
            o, l, r, s = P(f"bar{i}")
            h0 = o.dimensions.z / o.scale.z * s.z if False else None
            base_h = (0.6, 1.05, 1.55)[i]
            h = base_h + (h1 - base_h) * e
            o.scale.z = s.z * h / base_h
            o.location.z = 0.14 + h / 2

    return m


def channels():
    rbox("frame", (1.75, 0.14, 1.2), 0.1, "ink", loc=(-0.15, 0.2, 0.95))
    rbox("screen", (1.55, 0.04, 1.0), 0.06, "brand", loc=(-0.15, 0.11, 0.95))
    cyl("neck", 0.1, 0.4, 0.03, "ink", loc=(-0.15, 0.25, 0.25))
    rbox("foot", (0.7, 0.4, 0.08), 0.04, "ink", loc=(-0.15, 0.25, 0.04))
    rbox("phone", (0.6, 0.12, 1.08), 0.12, "paper", loc=(0.72, -0.35, 0.54))
    rbox("pscreen", (0.48, 0.04, 0.88), 0.07, "brand_pale", loc=(0.72, -0.42, 0.56))
    rbox("pbubble", (0.3, 0.03, 0.16), 0.06, "brand", loc=(0.68, -0.45, 0.72))

    def m(t):
        e = ease_out_back(t, 1.6)
        for nm in ("phone", "pscreen", "pbubble"):
            o, l, r, s = P(nm)
            o.location.x = l.x + 0.12 * e
            o.location.y = l.y - 0.2 * e
            o.location.z = l.z + 0.1 * e

    return m


def settings():
    slab("gear", gear_outline(), 0.4, 0.07, "brand", rot=(90, 0, 0), holes=[circle(0.32)])
    cyl("hub", 0.2, 0.46, 0.06, "paper", rot=(90, 0, 0))

    def m(t):
        o, l, r, s = P("gear")
        o.rotation_euler.y = r.y + R(90) * ease_in_out(t)

    return m


def search():
    torus("ring", 0.58, 0.14, "brand", loc=(-0.18, 0, 0.2), rot=(90, 0, 0))
    cyl("lens", 0.56, 0.05, 0.02, "glass", loc=(-0.18, 0, 0.2), rot=(90, 0, 0))
    cyl("handle", 0.13, 0.75, 0.06, "ink", loc=(0.5, 0, -0.48), rot=(0, 135, 0))

    def m(t):
        e = ease_in_out(t)
        pv = K.pivot()
        for nm in ("ring", "lens", "handle"):
            o, l, r, s = P(nm)
            o.location.x = l.x + 0.12 * math.sin(math.pi * 2 * t) * 0.6
            o.location.z = l.z + 0.08 * math.sin(math.pi * t)

    return m


def open_view():
    torus("ring", 0.78, 0.16, "brand", rot=(90, 0, 0))
    sphere("dot", 0.32, "amber", scale=(1, 0.75, 1))

    def m(t):
        o, l, r, s = P("dot")
        o.scale = s * (1 + 0.28 * math.sin(math.pi * t))

    return m


def waiting():
    rbox("palm", (0.95, 0.38, 0.9), 0.3, "amber", loc=(0, 0, 0.45))
    for i, (x, h) in enumerate(((-0.33, 0.62), (-0.11, 0.75), (0.11, 0.72), (0.32, 0.58))):
        tube(f"f{i}", [(x, 0, 0.75), (x * 1.12, 0, 0.75 + h)], 0.12, "amber")
    tube("thumb", [(0.4, -0.02, 0.4), (0.62, -0.06, 0.62), (0.74, -0.08, 0.86)], 0.12, "amber")
    rbox("cuff", (1.0, 0.44, 0.3), 0.12, "brand", loc=(0, 0, -0.08))

    def m(t):
        K.pivot().rotation_euler.y += R(14) * math.sin(2 * math.pi * t)

    return m


def mine():
    text3d("at", "@", size=2.0, depth=0.34, bevel=0.06, material="brand")

    def m(t):
        o, l, r, s = P("at")
        o.rotation_euler.z = r.z + R(30) * math.sin(math.pi * t)

    return m


def unassigned():
    person("p", "brand_soft", x=-0.15)
    badge("bd", "coral", "x", (0.48, -0.25, 0.42))

    def m(t):
        e = ease_out_back(t, 2.0)
        for nm in ("bd_disc", "bd_h", "bd_v"):
            o, l, r, s = P(nm)
            o.scale = s * (1 + 0.22 * math.sin(math.pi * t))
            o.rotation_euler.y = r.y + R(90) * ease_in_out(t)

    return m


def resolved():
    cyl("coin", 0.9, 0.24, 0.09, "green", rot=(90, 0, 0))
    tube("check", [(-0.4, -0.14, 0.02), (-0.1, -0.14, -0.28), (0.44, -0.14, 0.32)], 0.1, "paper", smooth=False)

    def m(t):
        e = ease_in_out(t)
        for nm in ("coin", "check"):
            o, l, r, s = P(nm)
        K.pivot().rotation_euler.z += R(336) * e

    return m


def workflows():
    for i, (x, z) in enumerate(((-0.55, 0.85), (-0.55, -0.75), (0.65, 0.2))):
        cyl(f"n{i}", 0.3, 0.26, 0.09, "brand" if i != 2 else "amber", loc=(x, 0, z), rot=(90, 0, 0))
    tube("trunk", [(-0.55, 0.05, 0.6), (-0.55, 0.05, -0.5)], 0.09, "ink_soft", caps=False)
    tube("branch", [(-0.55, 0.05, -0.2), (-0.3, 0.05, 0.2), (0.4, 0.05, 0.2)], 0.09, "ink_soft", caps=False)

    def m(t):
        for i in range(3):
            o, l, r, s = P(f"n{i}")
            ph = max(0.0, min(1.0, t * 1.8 - i * 0.35))
            o.scale = s * (1 + 0.3 * math.sin(math.pi * ph))

    return m


def priority():
    cyl("pole", 0.07, 2.1, 0.03, "ink", loc=(-0.62, 0, 0.0))
    sphere("tip", 0.12, "paper", loc=(-0.62, 0, 1.08))
    slab("flag", [(0, 0.95), (0.6, 1.08), (1.35, 0.9), (1.35, 0.05), (0.6, 0.22), (0, 0.1)], 0.12, 0.04, "coral",
         loc=(-0.58, 0, -0.05), rot=(90, 0, 0), sharp={0, 3, 5, 2})

    def m(t):
        o, l, r, s = P("flag")
        o.rotation_euler.z = r.z - R(28) * math.sin(math.pi * 2 * t) * (1 - t * 0.3)

    return m


def phone():
    torus("bar", 1.12, 0.19, "brand", loc=(-0.6, 0, -0.6), rot=(90, 0, 0), arc=90, start=0)
    rbox("ear", (0.88, 0.56, 0.5), 0.2, "brand", loc=(-0.72, 0, 0.36))
    rbox("mouth", (0.5, 0.56, 0.88), 0.2, "brand", loc=(0.36, 0, -0.72))
    torus("w1", 0.42, 0.055, "amber", loc=(0.05, -0.05, 0.05), rot=(90, 0, 0), arc=80, start=5)
    torus("w2", 0.72, 0.055, "amber", loc=(0.05, -0.05, 0.05), rot=(90, 0, 0), arc=80, start=5)

    def m(t):
        K.pivot().rotation_euler.y += R(9) * math.sin(4 * math.pi * t) * (1 - 0.6 * t)
        for i, nm in enumerate(("w1", "w2")):
            o, l, r, s = P(nm)
            o.scale = s * (1 + 0.2 * math.sin(math.pi * max(0, min(1, t * 1.4 - i * 0.25))))

    return m


def followups():
    cyl("cone", 0.3, 1.25, 0.06, "brand", loc=(-0.15, 0, 0.1), rot=(0, 90, 0), r2=0.72)
    torus("rim", 0.72, 0.09, "paper", loc=(0.48, 0, 0.1), rot=(0, 90, 0))
    rbox("back", (0.3, 0.5, 0.5), 0.12, "ink", loc=(-0.85, 0, 0.1))
    rbox("grip", (0.2, 0.22, 0.55), 0.08, "ink", loc=(-0.35, 0, -0.42), rot=(0, -12, 0))
    torus("s1", 0.45, 0.06, "amber", loc=(0.75, 0, 0.1), rot=(0, 90, 0), arc=100, start=-50)

    def m(t):
        o, l, r, s = P("s1")
        o.location.x = l.x + 0.3 * ease_out_back(t)
        o.scale = s * (1 + 0.35 * ease_in_out(t))
        for nm in ("cone", "rim", "back", "grip"):
            o, l, r, s = P(nm)
            o.location.x = l.x - 0.06 * math.sin(math.pi * t * 2)

    return m


def _book(prefix, cover, x, y, z, rz=0.0, ry=0.0, s=1.0):
    W, H, T = 1.1 * s, 1.45 * s, 0.34 * s
    rbox(f"{prefix}_front", (W, 0.07 * s, H), 0.035, cover, loc=(x, y - T / 2, z), rot=(0, ry, rz))
    rbox(f"{prefix}_back", (W, 0.07 * s, H), 0.035, cover, loc=(x, y + T / 2, z), rot=(0, ry, rz))
    rbox(f"{prefix}_spine", (0.12 * s, T + 0.07 * s, H), 0.05, cover, loc=(x - W / 2 + 0.02, y, z), rot=(0, ry, rz))
    rbox(f"{prefix}_pages", (W - 0.1, T - 0.04, H - 0.1), 0.03, "paper", loc=(x + 0.02, y, z), rot=(0, ry, rz))


def knowledge():
    _book("b2", "ink", 0.35, 0.35, 0.72, ry=-14)
    _book("b1", "brand", -0.25, -0.15, 0.72)
    rbox("ribbon", (0.1, 0.02, 0.6), 0.01, "amber", loc=(-0.1, -0.33, 0.0))
    rbox("label", (0.6, 0.03, 0.22), 0.06, "paper", loc=(-0.2, -0.36, 0.95))

    def m(t):
        e = ease_out_back(t, 1.5)
        for nm in ("b1_front", "b1_back", "b1_spine", "b1_pages", "ribbon", "label"):
            o, l, r, s = P(nm)
            o.location.z = l.z + 0.18 * e
            o.location.x = l.x - 0.08 * e

    return m


def answers():
    cyl("cap", 0.6, 0.55, 0.12, "ink", loc=(0, 0, 0.3), r2=0.62)
    rbox("board", (1.6, 1.6, 0.12), 0.05, "brand", loc=(0, 0, 0.62), rot=(0, 0, 45))
    sphere("button", 0.1, "amber", loc=(0, 0, 0.72))
    cord = tube("cord", [(0, 0, 0), (0.55, -0.55, -0.02), (0.62, -0.62, -0.37)], 0.04, "amber", loc=(0, 0, 0.72))
    cyl("tassel", 0.09, 0.32, 0.04, "amber", loc=(0.62, -0.62, -0.54), r2=0.05, parent=cord)

    def m(t):
        o, l, r, s = P("cord")
        sw = R(16) * math.sin(2 * math.pi * t) * (1 - 0.5 * t)
        o.rotation_euler.x = r.x + sw
        o.rotation_euler.y = r.y - sw

    return m


def magic():
    cyl("wand", 0.09, 1.9, 0.04, "ink", loc=(-0.25, 0, -0.25), rot=(0, 45, 0))
    cyl("tip", 0.1, 0.4, 0.05, "paper", loc=(0.3, 0, 0.3), rot=(0, 45, 0))
    slab("star", sparkle(R_=0.6), 0.24, 0.07, "brand", loc=(0.55, -0.05, 0.62), rot=(90, 0, 0))
    slab("s2", sparkle(R_=0.3), 0.16, 0.05, "amber", loc=(-0.25, -0.05, 0.75), rot=(90, 0, 0))
    slab("s3", sparkle(R_=0.24), 0.14, 0.05, "brand_soft", loc=(0.95, -0.05, -0.15), rot=(90, 0, 0))

    def m(t):
        for nm in ("wand", "tip"):
            o, l, r, s = P(nm)
        e = ease_out_back(t, 1.8)
        for nm, k in (("star", 0.25), ("s2", 0.5), ("s3", 0.5)):
            o, l, r, s = P(nm)
            o.scale = s * (1 + k * math.sin(math.pi * t))
            o.rotation_euler.y = r.y + R(60) * e

    return m


def tools():
    head = [(0.52 * math.cos(R(a)), 0.52 * math.sin(R(a))) for a in range(42, 319, 8)]
    head += [(0.02, -0.19), (0.02, 0.19)]
    slab("head", head, 0.26, 0.06, "brand", loc=(0.42, 0, 0.42), rot=(90, -45, 0), sharp={len(head) - 2, len(head) - 1, 0, len(head) - 3})
    rbox("handle", (0.3, 0.24, 1.5), 0.12, "brand", loc=(-0.2, 0, -0.2), rot=(0, 45, 0))
    rbox("grip", (0.36, 0.3, 0.7), 0.14, "ink", loc=(-0.62, 0, -0.62), rot=(0, 45, 0))

    def m(t):
        e = ease_in_out(t)
        K.pivot().rotation_euler.y += R(-20) * math.sin(math.pi * t)

    return m


def leads():
    person("p", "brand", x=-0.2)
    badge("bd", "green", "plus", (0.5, -0.3, 0.42))

    def m(t):
        for nm in ("bd_disc", "bd_h", "bd_v"):
            o, l, r, s = P(nm)
            o.scale = s * (1 + 0.28 * ease_out_back(t, 2.0) - 0.0)
            o.location.z = l.z + 0.15 * ease_out_back(t)

    return m


def memory():
    rbox("card2", (1.5, 0.08, 1.05), 0.14, "brand_pale", loc=(0.22, 0.25, 0.3), rot=(0, -10, 0))
    rbox("card", (1.5, 0.1, 1.05), 0.14, "paper", loc=(-0.1, -0.05, 0.0))
    cyl("av", 0.26, 0.08, 0.03, "brand", loc=(-0.42, -0.12, 0.12), rot=(90, 0, 0))
    sphere("avh", 0.1, "paper", loc=(-0.42, -0.17, 0.17), scale=(1, 0.5, 1))
    rbox("ln0", (0.6, 0.04, 0.11), 0.05, "brand", loc=(0.25, -0.12, 0.2))
    rbox("ln1", (0.45, 0.04, 0.09), 0.04, "brand_soft", loc=(0.17, -0.12, 0.0))
    rbox("ln2", (0.95, 0.04, 0.09), 0.04, "brand_pale", loc=(-0.05, -0.12, -0.26))
    slab("spark", sparkle(R_=0.26), 0.14, 0.045, "amber", loc=(0.66, -0.25, 0.6), rot=(90, 0, 0))

    def m(t):
        e = ease_out_back(t, 1.6)
        o, l, r, s = P("card2")
        o.location.z = l.z + 0.14 * e
        o.location.x = l.x + 0.08 * e
        o, l, r, s = P("spark")
        o.scale = s * (1 + 0.3 * math.sin(math.pi * t))
        o.rotation_euler.y = r.y + R(90) * ease_in_out(t)

    return m


def widget():
    slab("bubble", K.rounded_outline(1.9, 1.35, 0.45), 0.34, 0.1, "brand", loc=(0, 0, 0.25), rot=(90, 0, 0))
    slab("tail", [(-0.72, -0.2), (-0.22, -0.2), (-0.82, -0.95)], 0.3, 0.09, "brand", loc=(0, 0.015, 0.25), rot=(90, 0, 0), sharp={2})
    for i, x in enumerate((-0.45, 0, 0.45)):
        sphere(f"d{i}", 0.13, "paper", loc=(x, -0.2, 0.25), scale=(1, 0.6, 1))

    def m(t):
        for i in range(3):
            o, l, r, s = P(f"d{i}")
            ph = max(0.0, min(1.0, t * 1.6 - i * 0.3))
            o.location.z = l.z + 0.16 * math.sin(math.pi * ph)

    return m


def integrations():
    for i, (x, z, mm) in enumerate(((-0.45, 0.45, "paper"), (0.45, -0.45, "paper"), (-0.45, -0.45, "brand_pale"), (0.45, 0.45, "brand"))):
        rbox(f"c{i}", (0.78, 0.6, 0.78), 0.2, mm, loc=(x, 0 if i < 3 else -0.18, z))

    def m(t):
        e = ease_out_back(t, 1.5)
        o, l, r, s = P("c3")
        o.location.y = l.y - 0.2 * e
        o.location.z = l.z + 0.12 * e
        o.rotation_euler.y = r.y + R(90) * ease_in_out(t)

    return m


def bell():
    top = 1.1
    b = lathe("bell", [(0.0, 1.05 - top), (0.25, 1.02 - top), (0.42, 0.88 - top), (0.5, 0.6 - top), (0.6, 0.25 - top), (0.82, 0.05 - top), (0.84, 0.0 - top), (0.0, 0.0 - top)], "brand", loc=(0, 0, top))
    sphere("knob", 0.13, "brand", loc=(0, 0, 0.02), parent=b)
    torus("lip", 0.8, 0.07, "brand_soft", loc=(0, 0, 0.04 - top), parent=b)
    clap = sphere("clapper", 0.17, "amber", loc=(0, 0, -0.1))

    def m(t):
        sw = R(24) * math.sin(3 * math.pi * t) * (1 - 0.7 * t)
        o, l, r, s = P("bell")
        o.rotation_euler.y = r.y + sw
        o, l, r, s = P("clapper")
        o.location.x = l.x - 0.2 * math.sin(3 * math.pi * t - 0.7) * (1 - 0.7 * t)

    return m


def organization():
    rbox("tower", (0.85, 0.85, 1.95), 0.1, "paper", loc=(-0.3, 0.2, 0.97))
    for r_ in range(5):
        for c in range(2):
            rbox(f"w{r_}{c}", (0.2, 0.04, 0.17), 0.04, "brand_soft", loc=(-0.47 + c * 0.34, -0.24, 0.35 + r_ * 0.33))
    rbox("annex", (0.75, 0.75, 1.1), 0.1, "brand", loc=(0.55, -0.15, 0.55))
    rbox("door", (0.26, 0.04, 0.38), 0.05, "paper", loc=(0.55, -0.54, 0.2))
    rbox("aw", (0.42, 0.04, 0.16), 0.04, "brand_pale", loc=(0.55, -0.54, 0.75))

    def m(t):
        e = ease_out_back(t, 1.6)
        for nm in ("annex", "door", "aw"):
            o, l, r, s = P(nm)
            o.location.y = l.y - 0.12 * e

    return m


def billing():
    rbox("card2", (1.7, 0.08, 1.08), 0.12, "brand_pale", loc=(0.2, 0.25, 0.35), rot=(0, -12, 0))
    rbox("card", (1.7, 0.1, 1.08), 0.12, "brand", loc=(-0.12, -0.1, 0.0))
    rbox("stripe", (1.72, 0.03, 0.2), 0.02, "ink", loc=(-0.12, -0.15, 0.25))
    rbox("chip", (0.3, 0.03, 0.22), 0.05, "amber", loc=(-0.55, -0.16, -0.08))
    for i in range(3):
        rbox(f"num{i}", (0.24, 0.03, 0.08), 0.03, "paper", loc=(-0.05 + i * 0.3, -0.16, -0.3))

    def m(t):
        e = ease_out_back(t, 1.6)
        for nm in ("card", "stripe", "chip", "num0", "num1", "num2"):
            o, l, r, s = P(nm)
            o.location.x = l.x - 0.15 * e
            o.location.z = l.z - 0.12 * e
        o, l, r, s = P("card2")
        o.location.z = l.z + 0.12 * e

    return m


def transfer():
    slab("a1", arrow_outline(), 0.3, 0.08, "brand", loc=(0.05, 0, 0.38), rot=(90, 0, 0))
    slab("a2", arrow_outline(flip=True), 0.3, 0.08, "brand_soft", loc=(-0.05, 0.1, -0.38), rot=(90, 0, 0))

    def m(t):
        e = math.sin(math.pi * t)
        o, l, r, s = P("a1")
        o.location.x = l.x + 0.28 * e
        o, l, r, s = P("a2")
        o.location.x = l.x - 0.28 * e

    return m


def developers():
    text3d("bl", "{", size=2.0, depth=0.32, bevel=0.05, material="brand", loc=(-0.48, 0, 0))
    text3d("br", "}", size=2.0, depth=0.32, bevel=0.05, material="brand", loc=(0.48, 0, 0))
    sphere("dot", 0.14, "amber", loc=(0, 0, -0.05))

    def m(t):
        e = ease_out_back(t, 1.6)
        o, l, r, s = P("bl")
        o.location.x = l.x - 0.15 * e
        o, l, r, s = P("br")
        o.location.x = l.x + 0.15 * e
        o, l, r, s = P("dot")
        o.scale = s * (1 + 0.4 * math.sin(math.pi * t))

    return m


def account():
    cyl("coin", 1.0, 0.22, 0.09, "brand_pale", loc=(0, 0.15, 0.5), rot=(90, 0, 0))
    person("p", "brand", x=0, y=-0.15, z=-0.2, s=0.86)

    def m(t):
        for nm in ("p_head", "p_body"):
            o, l, r, s = P(nm)
            o.location.z = l.z + 0.08 * ease_out_back(t)

    return m


def sun():
    sphere("core", 0.55, "amber")
    for i in range(8):
        a = 2 * math.pi * i / 8
        rbox(f"ray{i}", (0.16, 0.16, 0.32), 0.07, "amber", loc=(0.92 * math.cos(a), 0, 0.92 * math.sin(a)), rot=(0, -math.degrees(a) + 90, 0))

    def m(t):
        K.pivot().rotation_euler.y += R(45) * ease_in_out(t)

    return m


def moon():
    outer = circle(0.95, 64)
    slab("moon", [(x, y) for x, y in outer if (x - 0.42) ** 2 + (y - 0.32) ** 2 > 0.72 ** 2] +
         [(0.42 + 0.72 * math.cos(a), 0.32 + 0.72 * math.sin(a)) for a in [R(d) for d in range(250, 70, -6)]
          if (0.42 + 0.72 * math.cos(a)) ** 2 + (0.32 + 0.72 * math.sin(a)) ** 2 < 0.95 ** 2],
         0.42, 0.12, "brand_soft", rot=(90, 0, 0))
    slab("st", sparkle(R_=0.24), 0.12, 0.04, "amber", loc=(0.62, -0.05, 0.55), rot=(90, 0, 0))

    def m(t):
        o, l, r, s = P("moon")
        o.rotation_euler.y = r.y - R(25) * math.sin(math.pi * t)
        o, l, r, s = P("st")
        o.scale = s * (1 + 0.6 * math.sin(math.pi * t))

    return m


def panel():
    rbox("frame", (1.9, 0.18, 1.5), 0.16, "paper", rot=(0, 0, 0))
    rbox("side", (0.55, 0.06, 1.25), 0.1, "brand", loc=(-0.58, -0.1, 0))
    for i in range(3):
        rbox(f"l{i}", (0.85, 0.04, 0.12), 0.05, "brand_pale", loc=(0.3, -0.1, 0.35 - i * 0.3))

    def m(t):
        o, l, r, s = P("side")
        o.scale.x = s.x * (1 - 0.35 * ease_in_out(t))
        o.location.x = l.x - 0.1 * ease_in_out(t)

    return m


def arrow():
    slab("a", arrow_outline(L=1.8, shaft=0.18, head=0.5, head_len=0.7), 0.36, 0.1, "brand", rot=(90, 0, 0))

    def m(t):
        o, l, r, s = P("a")
        o.location.x = l.x + 0.25 * math.sin(math.pi * t)

    return m


def language():
    sphere("globe", 0.85, "brand")
    torus("eq", 0.86, 0.045, "brand_pale", rot=(0, 0, 0))
    torus("mer", 0.86, 0.045, "brand_pale", rot=(90, 0, 0))
    torus("mer2", 0.86, 0.045, "brand_pale", rot=(90, 0, 60))
    torus("orbit", 1.12, 0.05, "amber", rot=(70, 20, 0))

    def m(t):
        for nm in ("globe", "eq", "mer", "mer2"):
            o, l, r, s = P(nm)
            o.rotation_euler.z = r.z + R(90) * ease_in_out(t)

    return m


def poly_mesh(name, verts, faces, material, thickness=0.06, bevel=0.02, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    s = o.modifiers.new("solid", "SOLIDIFY")
    s.thickness = thickness
    s.offset = 0
    K._bevel(o, bevel, 4)
    return K._finish(o, material, loc, rot, None)


def shield():
    out = [(0, 0.95), (0.78, 0.72), (0.74, 0.0), (0.0, -0.98), (-0.74, 0.0), (-0.78, 0.72)]
    slab("shield", out, 0.36, 0.1, "brand", rot=(90, 0, 0), sharp={0, 3})
    tube("check", [(-0.3, -0.22, 0.08), (-0.06, -0.22, -0.18), (0.36, -0.22, 0.3)], 0.09, "paper", smooth=False)

    def m(t):
        o, l, r, s = P("check")
        o.scale = s * (1 + 0.15 * math.sin(math.pi * t))

    return m


def send():
    N = (0.95, 0.0, 0.55)
    C = (-0.55, 0.0, -0.1)
    L = (-0.8, -0.62, -0.3)
    Rr = (-0.8, 0.5, 0.05)
    Kk = (-0.5, -0.05, -0.55)
    poly_mesh("wing_l", [N, C, L], [(0, 1, 2)], "brand")
    poly_mesh("wing_r", [N, Rr, C], [(0, 1, 2)], "brand_soft")
    poly_mesh("keel", [N, C, Kk], [(0, 1, 2)], "brand_pale")

    def m(t):
        e = ease_out_back(t, 1.5)
        pv = K.pivot()
        pv.location.x += 0.25 * e
        pv.location.z += 0.12 * e
        pv.rotation_euler.y += R(-8) * e

    return m


def mail():
    rbox("env", (1.75, 0.18, 1.2), 0.12, "paper")
    slab("flap", [(-0.8, 0.0), (0.8, 0.0), (0.0, -0.6)], 0.06, 0.02, "brand", loc=(0, -0.1, 0.52), rot=(90, 0, 0), sharp={0, 1})
    cyl("seal", 0.16, 0.06, 0.02, "amber", loc=(0, -0.15, -0.04), rot=(90, 0, 0))

    def m(t):
        o, l, r, s = P("flap")
        o.rotation_euler.x = r.x - R(150) * ease_in_out(t)
        o.location.y = l.y - 0.05 * ease_in_out(t)

    return m


def calendar():
    rbox("page", (1.6, 0.3, 1.45), 0.16, "paper", loc=(0, 0, -0.08))
    rbox("band", (1.6, 0.32, 0.42), 0.14, "brand", loc=(0, 0, 0.55))
    for i, x in enumerate((-0.42, 0.42)):
        cyl(f"ring{i}", 0.07, 0.4, 0.03, "ink", loc=(x, -0.02, 0.8))
    for r_ in range(2):
        for c in range(3):
            mm = "amber" if (r_, c) == (0, 2) else "brand_pale"
            rbox(f"d{r_}{c}", (0.3, 0.04, 0.24), 0.06, mm, loc=(-0.42 + c * 0.42, -0.16, 0.08 - r_ * 0.38))

    def m(t):
        o, l, r, s = P("d02")
        o.scale = s * (1 + 0.35 * math.sin(math.pi * t))
        o.location.y = l.y - 0.08 * math.sin(math.pi * t)

    return m


def key():
    torus("bow", 0.36, 0.14, "amber", loc=(-0.55, 0, 0.32), rot=(90, 0, 0))
    rbox("shaft", (1.25, 0.2, 0.22), 0.09, "amber", loc=(0.28, 0, 0.32))
    rbox("t1", (0.16, 0.2, 0.34), 0.06, "amber", loc=(0.62, 0, 0.12))
    rbox("t2", (0.16, 0.2, 0.24), 0.06, "amber", loc=(0.36, 0, 0.16))
    cyl("tag", 0.2, 0.08, 0.03, "brand", loc=(-0.55, -0.02, 0.32), rot=(90, 0, 0))

    def m(t):
        K.pivot().rotation_euler.y += R(-22) * ease_out_back(t, 1.4)
        K.pivot().location.x += 0.15 * ease_in_out(t)

    return m


def mic():
    cyl("head", 0.42, 1.05, 0.4, "brand", loc=(0, 0, 0.45))
    for i in range(3):
        torus(f"g{i}", 0.42, 0.025, "brand_soft", loc=(0, 0, 0.32 + i * 0.16))
    torus("yoke", 0.62, 0.07, "ink", loc=(0, 0, 0.35), rot=(90, 0, 0), arc=180, start=180)
    cyl("stem", 0.07, 0.42, 0.03, "ink", loc=(0, 0, -0.45))
    rbox("base", (0.8, 0.5, 0.12), 0.06, "ink", loc=(0, 0, -0.68))

    def m(t):
        for i in range(3):
            o, l, r, s = P(f"g{i}")
            ph = max(0.0, min(1.0, t * 1.6 - i * 0.25))
            o.scale = s * (1 + 0.1 * math.sin(math.pi * ph))

    return m


def bulb():
    sphere("glass", 0.68, "amber", loc=(0, 0, 0.35))
    cyl("neck", 0.34, 0.28, 0.08, "amber", loc=(0, 0, -0.32))
    for i in range(3):
        cyl(f"th{i}", 0.3, 0.1, 0.04, "ink_soft" if i % 2 else "ink", loc=(0, 0, -0.52 - i * 0.11))
    sphere("tip", 0.12, "ink", loc=(0, 0, -0.84))
    tube("fil", [(-0.18, -0.02, 0.15), (-0.08, -0.02, 0.38), (0.08, -0.02, 0.22), (0.18, -0.02, 0.42)], 0.035, "paper")

    def m(t):
        o, l, r, s = P("glass")
        o.scale = s * (1 + 0.06 * math.sin(math.pi * t))

    return m


def bot():
    rbox("head", (1.55, 1.05, 1.1), 0.36, "paper", loc=(0, 0, 0.1))
    rbox("visor", (1.15, 0.1, 0.55), 0.24, "ink", loc=(0, -0.5, 0.12))
    for i, x in enumerate((-0.25, 0.25)):
        sphere(f"eye{i}", 0.1, "brand_soft", loc=(x, -0.56, 0.14), scale=(1, 0.5, 1.25))
    cyl("ant", 0.04, 0.32, 0.015, "ink", loc=(0, 0, 0.8))
    sphere("antb", 0.11, "brand", loc=(0, 0, 0.98))
    for i, x in enumerate((-0.82, 0.82)):
        cyl(f"ear{i}", 0.15, 0.14, 0.04, "brand", loc=(x, 0, 0.1), rot=(0, 90, 0))

    def m(t):
        for i in range(2):
            o, l, r, s = P(f"eye{i}")
            blink = 1 - 0.85 * max(0.0, math.sin(math.pi * min(1, max(0, (t - 0.4) / 0.3))))
            o.scale.z = s.z * blink
        o, l, r, s = P("antb")
        o.location.x = l.x + 0.08 * math.sin(2 * math.pi * t)

    return m


def palette():
    # a painter's palette: a rounded slab with a thumb hole and paint wells
    outline = []
    for i in range(48):
        a = 2 * math.pi * i / 48
        r = 1.0 + 0.08 * math.sin(3 * a)
        outline.append((r * math.cos(a) * 1.1, r * math.sin(a) * 0.85))
    slab("board", outline, 0.2, 0.07, "paper", rot=(90, 0, 0), holes=[circle(0.17, 32, -0.5, -0.32)])
    wells = [(-0.45, 0.35, "brand"), (0.05, 0.55, "amber"), (0.55, 0.38, "coral"), (0.62, -0.15, "green"), (0.2, -0.42, "brand_soft")]
    for i, (x, z, m) in enumerate(wells):
        sphere(f"w{i}", 0.17, m, loc=(x, -0.12, z), scale=(1, 0.55, 1))
    cyl("brush", 0.06, 1.3, 0.03, "ink", loc=(0.75, -0.25, -0.55), rot=(0, -50, 0))
    sphere("tip", 0.11, "brand", loc=(0.25, -0.25, -0.13))

    def m(t):
        for i in range(5):
            o, l, r, s = P(f"w{i}")
            ph = max(0.0, min(1.0, t * 1.7 - i * 0.18))
            o.location.y = l.y - 0.12 * math.sin(math.pi * ph)

    return m


def text():
    text3d("A", "A", size=1.7, depth=0.34, bevel=0.06, material="brand", loc=(-0.38, 0, 0.05))
    text3d("a", "a", size=1.25, depth=0.3, bevel=0.05, material="ink", loc=(0.55, 0.05, -0.12))
    rbox("caret", (0.07, 0.07, 1.0), 0.03, "amber", loc=(1.05, -0.05, 0.05))

    def m(t):
        o, l, r, s = P("caret")
        o.scale.z = s.z * (1.0 if (t < 0.25 or 0.5 < t < 0.75) else 0.15)
        o, l, r, s = P("A")
        o.rotation_euler.z = r.z + R(14) * math.sin(math.pi * t)

    return m


def cursor():
    pts = [(0, 0), (0, -1.25), (0.32, -0.95), (0.55, -1.42), (0.75, -1.33), (0.53, -0.87), (0.92, -0.87)]
    slab("arrow", pts, 0.26, 0.07, "brand", loc=(-0.25, 0, 0.75), rot=(90, 0, 0), sharp=set(range(7)))
    torus("r1", 0.28, 0.045, "amber", loc=(-0.25, 0.05, 0.75), rot=(90, 0, 0), arc=270, start=120)
    torus("r2", 0.5, 0.04, "brand_soft", loc=(-0.25, 0.08, 0.75), rot=(90, 0, 0), arc=270, start=120)

    def m(t):
        e = math.sin(math.pi * t)
        o, l, r, s = P("arrow")
        o.location.y = l.y + 0.12 * e
        o.location.z = l.z - 0.05 * e
        for i, nm in enumerate(("r1", "r2")):
            o, l, r, s = P(nm)
            o.scale = s * (1 + (0.25 + 0.15 * i) * ease_out_back(t, 1.2))

    return m


def doc():
    sheet = [(-0.62, 0.8), (0.3, 0.8), (0.62, 0.48), (0.62, -0.8), (-0.62, -0.8)]
    slab("sheet", sheet, 0.12, 0.04, "paper", rot=(90, 0, 0), sharp=set(range(len(sheet))))
    slab("fold", [(0.3, 0.8), (0.3, 0.48), (0.62, 0.48)], 0.13, 0.03, "brand_pale", loc=(0, -0.01, 0), rot=(90, 0, 0), sharp={0, 1, 2})
    for i, w in enumerate((0.8, 0.95, 0.7, 0.9)):
        rbox(f"ln{i}", (w, 0.04, 0.1), 0.045, "brand" if i == 0 else "brand_pale", loc=(-0.6 + w / 2 + 0.1, -0.08, 0.35 - i * 0.28))
    rbox("ln_tag", (0.32, 0.04, 0.16), 0.06, "amber", loc=(0.28, -0.08, -0.6))

    def m(t):
        o, l, r, s = P("fold")
        o.location.y = l.y - 0.06 * math.sin(math.pi * t)
        o, l, r, s = P("ln_tag")
        o.scale = s * (1 + 0.25 * math.sin(math.pi * t))

    return m


ICONS = {
    "home": home,
    "inbox": inbox,
    "sparkles": sparkles,
    "contacts": contacts,
    "analytics": analytics,
    "channels": channels,
    "settings": settings,
    "search": search,
    "open": open_view,
    "waiting": waiting,
    "mine": mine,
    "unassigned": unassigned,
    "resolved": resolved,
    "workflows": workflows,
    "priority": priority,
    "phone": phone,
    "followups": followups,
    "knowledge": knowledge,
    "answers": answers,
    "magic": magic,
    "tools": tools,
    "leads": leads,
    "memory": memory,
    "widget": widget,
    "integrations": integrations,
    "bell": bell,
    "organization": organization,
    "billing": billing,
    "transfer": transfer,
    "developers": developers,
    "account": account,
    "sun": sun,
    "moon": moon,
    "panel": panel,
    "arrow": arrow,
    "language": language,
    "shield": shield,
    "send": send,
    "mail": mail,
    "calendar": calendar,
    "key": key,
    "mic": mic,
    "bulb": bulb,
    "bot": bot,
    "palette": palette,
    "text": text,
    "cursor": cursor,
    "doc": doc,
}


def build(name, target=0.74):
    K.clear_icon()
    extra = ICONS[name]()
    K.fit(target)

    def motion(t):
        K.hover(t)
        if extra:
            extra(t)

    return motion
