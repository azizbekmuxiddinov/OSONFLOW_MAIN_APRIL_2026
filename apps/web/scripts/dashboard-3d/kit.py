"""Osonflow 3D icon kit — procedural clay/ceramic objects in the brand palette.

Everything lives under one parent empty ("ICON") so the hover motion can be
applied to the whole object. Units: an icon fits roughly inside a 2x2x2 box.
"""
import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

FONT_ROUNDED = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h):
    h = h.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), 1.0)


# ── palette ────────────────────────────────────────────────────────────────
PALETTE = {
    # logo ultramarine, slightly lifted so it keeps its hue under light
    "brand": ("#3a10ff", 0.32, 0.55),
    "brand_soft": ("#9d8cff", 0.4, 0.35),
    "brand_pale": ("#d9d2ff", 0.45, 0.25),
    "paper": ("#f7f2ea", 0.42, 0.3),
    "linen": ("#e9e0d2", 0.5, 0.2),
    "ink": ("#20232e", 0.36, 0.45),
    "ink_soft": ("#4a4f60", 0.42, 0.3),
    "green": ("#1fbf6a", 0.34, 0.45),
    "amber": ("#ffb020", 0.34, 0.45),
    "coral": ("#ff5a4e", 0.34, 0.45),
    "glass": ("#c9c0ff", 0.05, 0.0),
}


def mat(key):
    name = f"oso_{key}"
    m = bpy.data.materials.get(name)
    if m:
        return m
    hexc, rough, coat = PALETTE[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hexc)
    bsdf.inputs["Roughness"].default_value = rough
    for k in ("Coat Weight", "Clearcoat"):
        if k in bsdf.inputs:
            bsdf.inputs[k].default_value = coat
            break
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.18
    if key == "glass":
        bsdf.inputs["Transmission Weight"].default_value = 0.85
        bsdf.inputs["IOR"].default_value = 1.35
    if key in ("paper", "linen", "brand_pale"):
        # a whisper of subsurface makes the light parts read as ceramic
        if "Subsurface Weight" in bsdf.inputs:
            bsdf.inputs["Subsurface Weight"].default_value = 0.08
            bsdf.inputs["Subsurface Radius"].default_value = (0.1, 0.08, 0.06)
    m.diffuse_color = hex_rgba(hexc)
    return m


# ── scene ──────────────────────────────────────────────────────────────────
ROOT = "ICON"
BASE = {}


def _empty(name, parent=None):
    e = bpy.data.objects.get(name)
    if e is None:
        e = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(e)
    e.parent = parent
    e.location = (0, 0, 0)
    e.rotation_euler = (0, 0, 0)
    e.scale = (1, 1, 1)
    return e


def icon_root():
    return bpy.data.objects.get(ROOT) or _empty(ROOT)


def pivot():
    return bpy.data.objects.get("PIVOT")


def root():
    """Default parent for parts (the OFFSET empty)."""
    o = bpy.data.objects.get("OFFSET")
    if o is None:
        clear_icon()
        o = bpy.data.objects["OFFSET"]
    return o


def clear_icon():
    keep = {"OSO_CAM", "OSO_KEY", "OSO_FILL", "OSO_RIM", "OSO_TOP"}
    for o in list(bpy.data.objects):
        if o.name not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.curves):
        for d in list(coll):
            if d.users == 0:
                coll.remove(d)
    BASE.clear()
    ic = _empty(ROOT)
    pv = _empty("PIVOT", ic)
    off = _empty("OFFSET", pv)
    return off


def _finish(o, material, loc, rot, parent):
    o.location = loc
    o.rotation_euler = Euler([math.radians(a) for a in rot])
    if material:
        o.data.materials.clear()
        o.data.materials.append(mat(material) if isinstance(material, str) else material)
    o.parent = parent if parent is not None else root()
    return o


def _link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def _smooth(me):
    for p in me.polygons:
        p.use_smooth = True


def _bevel(o, width, segments=6):
    if width <= 0:
        return o
    b = o.modifiers.new("bevel", "BEVEL")
    b.width = width
    b.segments = segments
    b.limit_method = "ANGLE"
    b.angle_limit = math.radians(30)
    b.harden_normals = False
    b.profile = 0.5
    return o


def _subsurf(o, levels=2):
    s = o.modifiers.new("subsurf", "SUBSURF")
    s.levels = levels
    s.render_levels = levels
    return o


def rbox(name, size, radius=0.08, material="paper", loc=(0, 0, 0), rot=(0, 0, 0), parent=None, segments=6):
    """Rounded box; size is full extents (x, y, z)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    _smooth(me)
    o = _link(bpy.data.objects.new(name, me))
    _bevel(o, min(radius, min(size) * 0.499), segments)
    return _finish(o, material, loc, rot, parent)


def cyl(name, r, depth, radius=0.05, material="paper", loc=(0, 0, 0), rot=(0, 0, 0), parent=None, verts=64, r2=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    bm.to_mesh(me)
    bm.free()
    _smooth(me)
    o = _link(bpy.data.objects.new(name, me))
    _bevel(o, min(radius, depth * 0.49, r * 0.49), 6)
    return _finish(o, material, loc, rot, parent)


def sphere(name, r, material="paper", loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), parent=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r)
    bm.to_mesh(me)
    bm.free()
    _smooth(me)
    o = _link(bpy.data.objects.new(name, me))
    o.scale = scale
    return _finish(o, material, loc, rot, parent)


def torus(name, R, r, material="paper", loc=(0, 0, 0), rot=(0, 0, 0), parent=None, arc=360.0, start=0.0):
    """Torus in the XY plane; arc < 360 makes an open ring with rounded ends."""
    seg_major, seg_minor = 96, 24
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    n = max(4, int(seg_major * arc / 360.0))
    closed = arc >= 359.9
    rings = []
    count = n if closed else n + 1
    for i in range(count):
        a = math.radians(start + arc * i / n)
        c = Vector((math.cos(a) * R, math.sin(a) * R, 0))
        out = Vector((math.cos(a), math.sin(a), 0))
        ring = []
        for j in range(seg_minor):
            b = 2 * math.pi * j / seg_minor
            ring.append(bm.verts.new(c + out * (math.cos(b) * r) + Vector((0, 0, math.sin(b) * r))))
        rings.append(ring)
    for i in range(len(rings) - (0 if closed else 1)):
        a_, b_ = rings[i], rings[(i + 1) % len(rings)]
        for j in range(seg_minor):
            bm.faces.new((a_[j], a_[(j + 1) % seg_minor], b_[(j + 1) % seg_minor], b_[j]))
    bm.to_mesh(me)
    bm.free()
    _smooth(me)
    o = _link(bpy.data.objects.new(name, me))
    o = _finish(o, material, loc, rot, parent)
    if not closed:
        for k, ang in (("a", start), ("b", start + arc)):
            a = math.radians(ang)
            p = Vector((math.cos(a) * R, math.sin(a) * R, 0))
            sphere(f"{name}_cap{k}", r, material, loc=tuple(p), parent=o)
    return o


def tube(name, points, r, material="paper", loc=(0, 0, 0), rot=(0, 0, 0), parent=None, caps=True, smooth=True):
    """A round tube through 3D points, with ball caps."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 8
    cu.resolution_u = 24
    cu.use_fill_caps = True
    if smooth:
        sp = cu.splines.new("BEZIER")
        sp.bezier_points.add(len(points) - 1)
        for bp, p in zip(sp.bezier_points, points):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = "AUTO"
    else:
        sp = cu.splines.new("POLY")
        sp.points.add(len(points) - 1)
        for pt, p in zip(sp.points, points):
            pt.co = (*p, 1)
    o = _link(bpy.data.objects.new(name, cu))
    o = _finish(o, material, loc, rot, parent)
    if caps and not smooth:
        for i, p in enumerate(points[1:-1]):
            sphere(f"{name}_j{i}", r, material, loc=p, parent=o)
    if caps:
        for k, p in (("a", points[0]), ("b", points[-1])):
            sphere(f"{name}_cap{k}", r, material, loc=p, parent=o)
    return o


def slab(name, outline, depth, bevel=0.04, material="paper", loc=(0, 0, 0), rot=(0, 0, 0), parent=None, sharp=None, holes=()):
    """Extruded 2D outline (XY points, closed), lying in XY, thickness along Z.

    `sharp` is a set of point indices with vector handles; others are smooth.
    `holes` is a list of inner outlines.
    """
    sharp = set(range(len(outline))) if sharp is None else set(sharp)
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = max(depth / 2 - bevel, 0.0001)
    cu.bevel_depth = bevel
    cu.bevel_resolution = 6
    cu.resolution_u = 24

    def add(pts, sharp_idx):
        sp = cu.splines.new("BEZIER")
        sp.bezier_points.add(len(pts) - 1)
        for i, (bp, p) in enumerate(zip(sp.bezier_points, pts)):
            bp.co = (p[0], p[1], 0)
            t = "VECTOR" if i in sharp_idx else "AUTO"
            bp.handle_left_type = bp.handle_right_type = t
        sp.use_cyclic_u = True

    add(outline, sharp)
    for h in holes:
        add(h, set())
    o = _link(bpy.data.objects.new(name, cu))
    return _finish(o, material, loc, rot, parent)


def rounded_outline(w, h, r, n=6):
    """Rounded rectangle outline, centred, as points (all sharp-free arcs)."""
    pts = []
    corners = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]
    for cx, cy, a0 in corners:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return pts


def text3d(name, body, size=1.0, depth=0.2, bevel=0.03, material="brand", loc=(0, 0, 0), rot=(90, 0, 0), parent=None, font=FONT_ROUNDED):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    try:
        cu.font = bpy.data.fonts.load(font, check_existing=True)
    except Exception:
        pass
    cu.size = size
    cu.extrude = max(depth / 2 - bevel, 0.0001)
    cu.bevel_depth = bevel
    cu.bevel_resolution = 5
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    o = _link(bpy.data.objects.new(name, cu))
    return _finish(o, material, loc, rot, parent)


def poly_outline(points_xy):
    return [tuple(p) for p in points_xy]


def star4(outer=1.0, inner=0.28, n=4, rot=0.0):
    """Concave 'sparkle' star outline with curved sides."""
    pts = []
    for i in range(n * 2):
        a = math.radians(rot + 90 + i * 180 / n)
        rr = outer if i % 2 == 0 else inner
        pts.append((math.cos(a) * rr, math.sin(a) * rr))
    return pts


# ── studio ─────────────────────────────────────────────────────────────────
VIEW_DIR = Vector((0.40, -1.0, 0.48)).normalized()


def studio(res=112, samples=48, ortho=3.1):
    sc = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    try:
        sc.render.engine = "CYCLES"
    except TypeError as e:
        print("engine", e)
    sc.cycles.device = "GPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.render.film_transparent = True
    sc.render.resolution_x = res
    sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.view_settings.view_transform = "Standard"
    try:
        sc.view_settings.look = "None"
    except TypeError:
        pass
    sc.render.filter_size = 1.2

    cam_data = bpy.data.cameras.new("OSO_CAM")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho
    cam = bpy.data.objects.new("OSO_CAM", cam_data)
    sc.collection.objects.link(cam)
    cam.location = VIEW_DIR * 12
    cam.rotation_euler = (-VIEW_DIR).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam

    def area(name, loc, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lo

    area("OSO_KEY", (-3.5, -4.0, 6.0), 700, 5.0, (1.0, 0.97, 0.93))
    area("OSO_FILL", (5.0, -3.0, 1.5), 260, 6.0, (0.92, 0.94, 1.0))
    area("OSO_RIM", (1.5, 5.0, 3.5), 520, 3.0, (0.85, 0.85, 1.0))
    area("OSO_TOP", (0.0, 0.0, 7.0), 180, 8.0)

    w = sc.world or bpy.data.worlds.new("World")
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = hex_rgba("#f2ede6")
    bg.inputs["Strength"].default_value = 0.55
    root()


def _world_points():
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in icon_root().children_recursive:
        if o.type not in ("MESH", "CURVE", "FONT", "META"):
            continue
        ev = o.evaluated_get(dg)
        try:
            me = ev.to_mesh()
        except Exception:
            continue
        if me is None:
            continue
        mw = ev.matrix_world
        pts.extend(mw @ v.co for v in me.vertices)
        ev.to_mesh_clear()
    return pts


def fit(target=0.76):
    """Centre the model on its pivot and scale it to fill `target` of the frame."""
    ic, pv, off = icon_root(), pivot(), root()
    ic.scale = (1, 1, 1)
    pv.location = (0, 0, 0)
    pv.rotation_euler = (0, 0, 0)
    off.location = (0, 0, 0)
    bpy.context.view_layer.update()
    pts = _world_points()
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    c = (lo + hi) / 2
    off.location = -c
    cam = bpy.data.objects["OSO_CAM"]
    inv = cam.matrix_world.to_3x3().inverted()
    xs = [(inv @ (p - c)).x for p in pts]
    ys = [(inv @ (p - c)).y for p in pts]
    span = max(max(xs) - min(xs), max(ys) - min(ys))
    s = cam.data.ortho_scale * target / span
    # centre the silhouette in the camera plane
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    shift = cam.matrix_world.to_3x3() @ Vector((cx, cy, 0))
    ic.scale = (s, s, s)
    ic.location = -shift * s
    bpy.context.view_layer.update()
    snapshot()


def snapshot():
    BASE.clear()
    for o in icon_root().children_recursive:
        BASE[o.name] = (o.location.copy(), o.rotation_euler.copy(), o.scale.copy())


def P(name):
    """(object, base_loc, base_rot, base_scale) for animating a part from its rest pose."""
    o = bpy.data.objects[name]
    l, r, s = BASE[name]
    return o, l.copy(), r.copy(), s.copy()


def hover(t, yaw=24.0, lift=0.12, tilt=-5.0):
    pv = pivot()
    e = ease_out_back(t, 1.2)
    m = ease_in_out(t)
    pv.rotation_euler = (math.radians(tilt * m), 0, math.radians(yaw * m))
    pv.location = (0, 0, lift * e)


def render_frames(icon, outdir, frames, motion):
    """motion(t) sets the pose for t in [0, 1]; renders `frames` PNGs."""
    os.makedirs(outdir, exist_ok=True)
    sc = bpy.context.scene
    paths = []
    for i in range(frames):
        t = i / (frames - 1)
        motion(t)
        bpy.context.view_layer.update()
        p = os.path.join(outdir, f"{icon}_{i:02d}.png")
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        paths.append(p)
    return paths


def ease_out_back(t, s=1.4):
    t -= 1
    return 1 + t * t * ((s + 1) * t + s)


def ease_in_out(t):
    return 0.5 - 0.5 * math.cos(math.pi * t)
