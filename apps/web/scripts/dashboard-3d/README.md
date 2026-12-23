# Dashboard 3D objects

Source for the Blender-rendered objects in `public/dashboard-3d/` (rendered by
`modules/dashboard/ui/components/object-3d.tsx`).

- `kit.py` — palette, studio (camera, lights, Cycles settings) and modelling helpers.
- `icons.py` — one builder per object; each returns its hover motion.
- `render.py` — in Blender: `import render; render.run(["home", "inbox"])` renders
  16 motion frames at 128px and a 384px still into `out/`.
- `pack.py` — `python3 pack.py [names…]` packs frames into the WebP strips.

New objects: add a builder to `ICONS` in `icons.py`, render, pack, then add the
name to `OBJECT_NAMES` (and a lucide mapping if it stands in for one) in `object-3d.tsx`.
