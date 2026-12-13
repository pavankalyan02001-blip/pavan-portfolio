#!/usr/bin/env python3
"""
Blender 4.2 Eevee cinematic background plates for PAVAN KALYAN film (60s cut).
Usage (after --):
  blender --background --python build_scenes.py -- --shot s1 --outdir plates/s1
  blender --background --python build_scenes.py -- --shot s4 --testframe 60 --outdir plates/test
Shots (30fps, frames local to shot):
  s1 180f intro dolly through ring corridor + dust + beams
  s2 210f developer rings/pedestal orbit (portrait composited over in PIL)
  s3 450f tech-world flythrough: data floor, pillars, node network
  s4 390f creations: 3 floating screens with real project screenshots (assets/shots)
  s5 240f education: winding light path + milestone pillars
  s6 150f learning: 4 monoliths igniting one by one
  s7 180f finale: eclipse rings, camera pull-back
"""
import bpy, math, os, sys, random
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))  # repo root (film-production/blender -> up2)
SHOTS_DIR = os.path.join(ROOT, "film-production", "assets", "shots")

# ---------------------------------------------------------------- helpers
def clean():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
        pass

def mat(name, color, metallic=0.0, roughness=0.6, emission=None, estr=0.0, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    ekey = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
    if emission is not None:
        bsdf.inputs[ekey].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = estr
    if alpha < 1.0:
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            try:
                m.blend_method = 'BLEND'
            except Exception:
                pass
    return m

def img_mat(name, path, emission_strength=0.55):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(path)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    ekey = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
    nt.links.new(tex.outputs["Color"], bsdf.inputs[ekey])
    bsdf.inputs["Emission Strength"].default_value = emission_strength
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.65
    return m

def add_obj(obj, material=None, bevel=0.0):
    if material:
        obj.data.materials.append(material)
    if bevel > 0 and obj.type == 'MESH':
        mod = obj.modifiers.new("bev", 'BEVEL')
        mod.width = bevel
        mod.segments = 2
    bpy.context.collection.objects.link(obj)
    return obj

def box(name, loc, scale, material, rot=(0, 0, 0), bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.dimensions = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if material:
        o.data.materials.append(material)
    if bevel > 0:
        mod = o.modifiers.new("bev", 'BEVEL'); mod.width = bevel; mod.segments = 2
    if parent:
        o.parent = parent
    return o

def plane(name, loc, size, material, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.dimensions = (size[0], size[1], 0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if material:
        o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o

def torus(name, loc, major, minor, material, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_torus_add(location=loc, rotation=rot, major_radius=major, minor_radius=minor,
                                     major_segments=64, minor_segments=12)
    o = bpy.context.active_object
    o.name = name
    if material:
        o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o

def cyl(name, loc, radius, depth, material, rot=(0, 0, 0), parent=None, vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(location=loc, rotation=rot, radius=radius, depth=depth, vertices=vertices)
    o = bpy.context.active_object
    o.name = name
    if material:
        o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o

def sphere(name, loc, radius, material, parent=None):
    bpy.ops.mesh.primitive_ico_sphere_add(location=loc, radius=radius, subdivisions=2)
    o = bpy.context.active_object
    o.name = name
    if material:
        o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o

def cone_beam(name, loc, r1, r2, depth, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(location=loc, rotation=rot, radius1=r1, radius2=r2, depth=depth, vertices=16)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    try:
        o.data.materials[0].surface_render_method = 'BLENDED'
    except Exception:
        pass
    return o

def beam_between(p1, p2, radius, material, name="link"):
    p1, p2 = Vector(p1), Vector(p2)
    mid = (p1 + p2) / 2
    d = p2 - p1
    length = d.length
    bpy.ops.mesh.primitive_cylinder_add(location=mid, radius=radius, depth=length, vertices=8)
    o = bpy.context.active_object
    o.name = name
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    o.data.materials.append(material)
    return o

def empty(name, loc):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    bpy.context.collection.objects.link(e)
    return e

def key_loc(obj, frame, loc):
    obj.location = loc
    obj.keyframe_insert(data_path="location", frame=frame)

def key_rot(obj, frame, rot):
    obj.rotation_euler = rot
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)

def camera_setup(keys):
    """keys: [(frame, cam_loc, target_loc), ...]"""
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 30
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    tgt = empty("CamTarget", keys[0][2])
    con = cam.constraints.new('TRACK_TO')
    con.target = tgt
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    for f, loc, tloc in keys:
        key_loc(cam, f, loc)
        key_loc(tgt, f, tloc)
    return cam

def light_point(name, loc, color, energy, radius=0.4):
    d = bpy.data.lights.new(name, 'POINT')
    d.color = color; d.energy = energy
    try:
        d.shadow_soft_size = radius
    except Exception:
        pass
    o = bpy.data.objects.new(name, d)
    o.location = loc
    bpy.context.collection.objects.link(o)
    return o

def light_spot(name, loc, color, energy, angle=0.7, target=(0, 5, 2)):
    d = bpy.data.lights.new(name, 'SPOT')
    d.color = color; d.energy = energy; d.spot_size = angle; d.spot_blend = 0.6
    o = bpy.data.objects.new(name, d)
    o.location = loc
    bpy.context.collection.objects.link(o)
    tgt = empty(name + "T", target)
    con = o.constraints.new('TRACK_TO')
    con.target = tgt; con.track_axis = 'TRACK_NEGATIVE_Z'; con.up_axis = 'UP_Y'
    return o

def dust_field(count, bounds, seed, mats, parent_loc=(0, 0, 0)):
    rng = random.Random(seed)
    grp = empty("Dust", parent_loc)
    (x0, x1), (y0, y1), (z0, z1) = bounds
    for i in range(count):
        loc = (rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(z0, z1))
        r = rng.uniform(0.008, 0.028)
        s = sphere(f"dust{i}", loc, r, mats[i % len(mats)], parent=grp)
    return grp

def setup_render(frames, resx, resy, samples):
    sc = bpy.context.scene
    sc.frame_start = 1
    sc.frame_end = frames
    sc.render.fps = 30
    sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.render.resolution_x = resx
    sc.render.resolution_y = resy
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.render.image_settings.compression = 15
    sc.render.film_transparent = False
    try:
        sc.eevee.taa_render_samples = samples
        sc.eevee.use_raytracing = False
        sc.eevee.use_shadows = False
    except Exception:
        pass
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.look = 'Medium High Contrast'
    except Exception:
        pass
    w = bpy.data.worlds.new("World") if not sc.world else sc.world
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.008, 0.008, 0.010, 1.0)
        bg.inputs[1].default_value = 0.55
    return sc

# ---------------------------------------------------------------- shared mats
def shared_mats():
    return dict(
        floor=mat("floor", (0.020, 0.020, 0.024), metallic=0.35, roughness=0.38),
        dark_metal=mat("dark_metal", (0.030, 0.030, 0.036), metallic=0.45, roughness=0.42),
        gold=mat("gold_emit", (0.05, 0.035, 0.012), metallic=0.2, roughness=0.4, emission=(1.0, 0.62, 0.22), estr=1.9),
        gold_dim=mat("gold_dim", (0.05, 0.035, 0.012), metallic=0.2, roughness=0.5, emission=(1.0, 0.62, 0.22), estr=1.1),
        ivory=mat("ivory_emit", (0.06, 0.055, 0.045), metallic=0.0, roughness=0.5, emission=(1.0, 0.93, 0.80), estr=1.05),
        teal=mat("teal_emit", (0.01, 0.04, 0.045), metallic=0.0, roughness=0.5, emission=(0.35, 0.85, 0.75), estr=1.4),
        beam=mat("beam", (0.10, 0.07, 0.03), metallic=0.0, roughness=1.0, emission=(1.0, 0.72, 0.35), estr=0.55, alpha=0.16),
        dust_gold=mat("dust_gold", (0.08, 0.05, 0.02), emission=(1.0, 0.68, 0.30), estr=1.35),
        dust_ivory=mat("dust_ivory", (0.08, 0.07, 0.06), emission=(1.0, 0.95, 0.85), estr=0.85),
    )

# ---------------------------------------------------------------- shots
def shot_s1(M):
    plane("floor", (0, 6, 0), (50, 50), M["floor"])
    # corridor columns with light strips
    for side in (-1, 1):
        for i, y in enumerate(range(-2, 14, 4)):
            box(f"col{side}_{i}", (side * 4.2, y, 3.0), (0.55, 0.55, 6.0), M["dark_metal"])
            box(f"strip{side}_{i}", (side * 3.90, y, 3.2), (0.06, 0.10, 4.6), M["gold_dim"])
    # hero rings + orbiting beads
    ring_grp = empty("RingGrp", (0, 6, 3.1))
    torus("ring1", (0, 6, 3.1), 2.9, 0.028, M["gold"], rot=(math.radians(90), 0, 0))
    torus("ring2", (0, 7.2, 3.1), 4.0, 0.018, M["ivory"], rot=(math.radians(90), 0, 0))
    for k in range(3):
        a = k * 2.1
        sphere(f"bead{k}", (math.cos(a) * 2.9, 6, 3.1 + math.sin(a) * 2.9), 0.13, M["ivory"])
    # beads animated around ring centre in XZ plane
    beads = [o for o in bpy.context.scene.objects if o.name.startswith("bead")]
    for idx, b in enumerate(beads):
        for f in (1, 90, 180):
            a = idx * 2.1 + (f - 1) / 180 * 1.2
            key_loc(b, f, (math.cos(a) * 2.9, 6, 3.1 + math.sin(a) * 2.9))
    # glowing runway strip on floor leading to the ring (beam cones removed: they render as opaque slabs in Eevee)
    box("runway", (0, 1.5, 0.05), (0.22, 15.0, 0.05), M["gold_dim"])
    dust = dust_field(90, ((-4, 4), (-3, 10), (0.3, 6.0)), 11, [M["dust_gold"], M["dust_ivory"]])
    key_loc(dust, 1, (0, 0, 0)); key_loc(dust, 180, (0.5, 0.8, 0.45))
    light_point("warm_key", (3.2, -1.5, 6.0), (1.0, 0.72, 0.38), 900)
    light_point("rim", (-3.5, 7.5, 4.5), (0.85, 0.88, 1.0), 500)
    light_spot("top_spot", (0, 1.5, 8.5), (1.0, 0.80, 0.50), 1400, 0.9, (0, 6, 2.5))
    camera_setup([(1, (0, -9.0, 2.3), (0, 6, 2.9)), (180, (0.6, -4.2, 2.9), (0, 6, 3.1))])
    return 180

def shot_s2(M):
    plane("floor", (0, 5, 0), (50, 50), M["floor"])
    cx, cy = 2.6, 4.0
    cyl("pedestal", (cx, cy, 0.18), 3.0, 0.36, M["dark_metal"])
    cyl("pedestal_glow", (cx, cy, 0.38), 3.05, 0.045, M["gold_dim"])
    rings = []
    for i, (r, tube, tilt) in enumerate([(2.3, 0.055, 12), (2.85, 0.035, -18), (3.4, 0.045, 6)]):
        g = empty(f"Orbit{i}", (cx, cy, 2.3))
        t = torus(f"oring{i}", (cx, cy, 2.3), r, tube, M["gold"] if i != 1 else M["ivory"],
                  rot=(math.radians(90 + tilt), 0, math.radians(i * 24)), parent=g)
        # beads on ring 0
        if i == 0:
            for k in range(2):
                a = k * 3.14 + 0.6
                sphere(f"obead{k}", (cx + math.cos(a) * r, cy, 2.3 + math.sin(a) * r), 0.11, M["ivory"])
        rings.append(g)
    # rotate orbit groups slowly (visual via beads/rings tilt wobble)
    for i, g in enumerate(rings):
        sgn = 1 if i % 2 == 0 else -1
        key_rot(g, 1, (0, 0, 0))
        key_rot(g, 210, (0, sgn * 0.55, sgn * 0.18))
    # backdrop pillars left
    for i, x in enumerate((-5.5, -4.2, -6.8)):
        box(f"back{i}", (x, 6.5 + i, 3.2), (0.6, 0.6, 6.4), M["dark_metal"])
    # floating shards
    shard_grp = empty("Shards", (0, 0, 0))
    rng = random.Random(4)
    for i in range(10):
        loc = (rng.uniform(-4, 6), rng.uniform(0, 8), rng.uniform(0.8, 4.5))
        s = box(f"shard{i}", loc, (rng.uniform(0.08, 0.3), rng.uniform(0.08, 0.3), rng.uniform(0.3, 0.9)),
                M["gold_dim"] if i % 3 else M["dark_metal"], rot=(0.4, 0.3, rng.uniform(0, 3)), parent=shard_grp)
    key_rot(shard_grp, 1, (0, 0, 0)); key_rot(shard_grp, 210, (0, 0, 0.35))
    key_loc(shard_grp, 1, (0, 0, 0)); key_loc(shard_grp, 210, (0, 0.4, 0.25))
    dust = dust_field(70, ((-5, 6), (-2, 9), (0.3, 5.5)), 7, [M["dust_gold"], M["dust_ivory"]])
    key_loc(dust, 1, (0, 0, 0)); key_loc(dust, 210, (-0.4, 0.6, 0.35))
    light_point("key", (1.5, -2.5, 5.5), (1.0, 0.74, 0.40), 850)
    light_point("rim2", (6.0, 7.0, 4.0), (0.9, 0.92, 1.0), 450)
    camera_setup([(1, (-2.6, -5.2, 2.3), (1.9, cy, 2.1)), (210, (-0.9, -4.0, 2.8), (2.0, cy, 2.2))])
    return 210

def shot_s3(M):
    plane("floor", (0, 14, 0), (60, 70), M["floor"])
    # data grid strips
    for i, x in enumerate(range(-12, 13, 3)):
        box(f"gridx{i}", (x, 14, 0.03), (0.05, 56, 0.03), M["gold_dim"])
    for i, y in enumerate(range(-8, 38, 3)):
        box(f"gridy{i}", (0, y, 0.03), (26, 0.05, 0.03), M["gold_dim"])
    rng = random.Random(23)
    caps = [M["gold"], M["teal"], M["ivory"]]
    pillar_grp = empty("Pillars", (0, 0, 0))
    for i in range(38):
        side = -1 if i % 2 == 0 else 1
        x = side * rng.uniform(3.2, 9.5)
        y = rng.uniform(-6, 34)
        h = rng.uniform(1.2, 5.2)
        w = rng.uniform(0.35, 0.8)
        box(f"pillar{i}", (x, y, h / 2), (w, w, h), M["dark_metal"], parent=pillar_grp)
        box(f"cap{i}", (x, y, h + 0.06), (w * 1.02, w * 1.02, 0.12), caps[i % 3], parent=pillar_grp)
    # node network above
    nodes = []
    for i in range(24):
        loc = (rng.uniform(-6, 6), rng.uniform(-2, 32), rng.uniform(4.2, 7.0))
        nodes.append(loc)
        sphere(f"node{i}", loc, rng.uniform(0.06, 0.12), caps[i % 3])
    for i, a in enumerate(nodes):
        for b in nodes[i + 1:]:
            d = Vector(a).length if False else (Vector(b) - Vector(a)).length
            if d < 6.5:
                beam_between(a, b, 0.018, M["gold_dim"], name=f"link{i}")
    dust = dust_field(80, ((-6, 6), (-4, 30), (0.4, 6.5)), 31, [M["dust_gold"], M["dust_ivory"]])
    key_loc(dust, 1, (0, 0, 0)); key_loc(dust, 450, (0.3, 3.0, 0.3))
    light_point("travel_key", (0, 2, 7), (1.0, 0.78, 0.45), 1100)
    light_point("travel_rim", (0, 26, 6), (0.85, 0.9, 1.0), 700)
    camera_setup([(1, (0, -6.5, 3.0), (0, 8, 3.0)), (450, (0.6, 20.0, 3.6), (0, 34, 3.2))])
    return 450

def shot_s4(M):
    plane("floor", (0, 6, 0), (60, 40), M["floor"])
    # backdrop wall far behind screens
    box("backdrop", (0, 10.5, 3.2), (26, 0.4, 7.5), M["dark_metal"])
    xs = [-7.2, 0, 7.2]
    for i, x in enumerate(xs, start=1):
        sm = img_mat(f"screen{i}", os.path.join(SHOTS_DIR, f"project{i}.png"))
        # frame plate behind, screen in front (toward camera at -Y)
        box(f"sframe{i}", (x, 6.35, 3.1), (6.85, 0.10, 3.30), M["dark_metal"], bevel=0.03)
        scr = plane(f"screen{i}", (x, 6.28, 3.1), (6.6, 3.15), sm, rot=(math.radians(90), 0, 0))
        # thin gold under-glow attached to frame bottom
        box(f"sglow{i}", (x, 6.15, 1.42), (6.85, 0.06, 0.06), M["gold_dim"])
        light_point(f"screen_light{i}", (x, 1.8, 3.2), (1.0, 0.80, 0.50), 120)
    dust = dust_field(55, ((-10, 10), (-2, 7), (0.3, 5.5)), 9, [M["dust_gold"], M["dust_ivory"]])
    key_loc(dust, 1, (0, 0, 0)); key_loc(dust, 390, (0.4, 0.5, 0.3))
    camera_setup([
        (1,   (-7.2, -6.8, 2.7), (-7.2, 6.3, 2.3)),
        (115, (-7.2, -4.7, 2.8), (-7.2, 6.3, 2.3)),
        (145, (-3.4, -5.7, 2.7), (-3.0, 6.3, 2.3)),
        (185, (0, -5.5, 2.75), (0, 6.3, 2.3)),
        (245, (0, -4.5, 2.8), (0, 6.3, 2.3)),
        (275, (3.6, -5.7, 2.7), (3.4, 6.3, 2.3)),
        (315, (7.2, -5.5, 2.75), (7.2, 6.3, 2.3)),
        (390, (7.2, -4.5, 2.8), (7.2, 6.3, 2.3)),
    ])
    return 390

def shot_s5(M):
    plane("floor", (0, 8, 0), (60, 60), M["floor"])
    # winding light path: segmented emissive strip following sine curve
    prev = None
    for i in range(42):
        y = -4 + i * 0.55
        x = math.sin(y * 0.32) * 2.2
        if prev is not None:
            px, py = prev
            mx, my = (x + px) / 2, (y + py) / 2
            ang = math.atan2(x - px, y - py)
            seg = box(f"path{i}", (mx, my, 0.07), (1.25, 0.62, 0.06), M["gold"], rot=(0, 0, -ang))
        prev = (x, y)
    # milestone pillars at path points y=3 and y=10
    for j, (my, mh) in enumerate([(3.0, 3.4), (10.0, 4.2)]):
        mx = math.sin(my * 0.32) * 2.2
        cyl(f"mile{j}", (mx + 1.3, my, mh / 2), 0.34, mh, M["dark_metal"])
        torus(f"mile_ring{j}", (mx + 1.3, my, mh - 0.4), 0.52, 0.05, M["gold"], rot=(math.radians(90), 0, 0))
        sphere(f"mile_top{j}", (mx + 1.3, my, mh + 0.25), 0.20, M["ivory"])
        light_point(f"mile_light{j}", (mx + 1.3, my - 1.2, mh + 0.4), (1.0, 0.75, 0.4), 500)
    rng = random.Random(12)
    for i in range(16):
        loc = (rng.uniform(-9, 9), rng.uniform(-3, 18), 0.35)
        bpy.ops.mesh.primitive_cone_add(location=loc, radius1=rng.uniform(0.4, 1.1), radius2=0.05,
                                        depth=rng.uniform(0.5, 1.2), vertices=7)
        o = bpy.context.active_object; o.name = f"rock{i}"; o.data.materials.append(M["dark_metal"])
    dust = dust_field(60, ((-6, 6), (-3, 16), (0.4, 6.0)), 17, [M["dust_gold"], M["dust_ivory"]])
    key_loc(dust, 1, (0, 0, 0)); key_loc(dust, 240, (0.3, 1.2, 0.4))
    light_point("path_key", (-3, -3, 6), (1.0, 0.78, 0.45), 900)
    camera_setup([(1, (-3.2, -5.5, 2.4), (0, 4, 1.2)), (240, (2.6, 5.5, 5.2), (0.4, 12, 1.6))])
    return 240

def shot_s6(M):
    plane("floor", (0, 5, 0), (50, 40), M["floor"])
    xs = [-4.8, -1.6, 1.6, 4.8]
    halo_mats = []
    for i, x in enumerate(xs):
        hm = mat(f"halo{i}", (0.04, 0.03, 0.01), emission=(1.0, 0.62, 0.22), estr=0.25)
        halo_mats.append(hm)
        box(f"halo{i}", (x, 5.25, 1.85), (2.15, 0.08, 3.75), hm, bevel=0.05)
        box(f"mono{i}", (x, 5.05, 1.85), (1.85, 0.30, 3.45), M["dark_metal"], bevel=0.06)
        box(f"monotop{i}", (x, 4.88, 3.35), (1.2, 0.06, 0.10), M["gold_dim"])
        f_ignite = 30 + i * 20
        bsdf = hm.node_tree.nodes["Principled BSDF"]
        inp = bsdf.inputs["Emission Strength"]
        inp.default_value = 0.25; inp.keyframe_insert("default_value", frame=1)
        inp.default_value = 0.25; inp.keyframe_insert("default_value", frame=max(2, f_ignite - 6))
        inp.default_value = 3.2; inp.keyframe_insert("default_value", frame=f_ignite + 6)
        inp.default_value = 3.2; inp.keyframe_insert("default_value", frame=150)
        light_point(f"mono_light{i}", (x, 2.6, 2.4), (1.0, 0.78, 0.45), 260)
    dust = dust_field(50, ((-6, 6), (-2, 6), (0.4, 5.0)), 5, [M["dust_gold"], M["dust_ivory"]])
    key_loc(dust, 1, (0, 0, 0)); key_loc(dust, 150, (0.3, 0.5, 0.3))
    camera_setup([(1, (0, -5.5, 2.3), (0, 5, 1.9)), (150, (0, -2.6, 2.7), (0, 5, 1.9))])
    return 150

def shot_s7(M):
    plane("floor", (0, 6, 0), (50, 50), M["floor"])
    # eclipse core disc + rings
    core = cyl("core", (0, 7, 3.2), 2.15, 0.18, M["ivory"], rot=(math.radians(90), 0, 0))
    torus("eclipse", (0, 6.9, 3.2), 3.3, 0.10, M["gold"], rot=(math.radians(90), 0, 0))
    torus("outer", (0, 7.6, 3.2), 4.35, 0.045, M["ivory"], rot=(math.radians(90), 0, 0))
    beads = []
    for k in range(4):
        beads.append(sphere(f"fbead{k}", (0, 6.9, 3.2), 0.13, M["gold"]))
    for idx, b in enumerate(beads):
        for f in (1, 90, 180):
            a = idx * 1.7 + (f - 1) / 180 * 2.0
            key_loc(b, f, (math.cos(a) * 3.3, 6.9, 3.2 + math.sin(a) * 3.3))
    for side in (-1, 1):
        for i, y in enumerate(range(-1, 12, 4)):
            box(f"fcol{side}_{i}", (side * 5.2, y, 3.0), (0.5, 0.5, 6.0), M["dark_metal"])
            box(f"fstrip{side}_{i}", (side * 4.92, y, 3.2), (0.06, 0.10, 4.4), M["gold_dim"])
    dust = dust_field(90, ((-5, 5), (-3, 10), (0.3, 6.5)), 21, [M["dust_gold"], M["dust_ivory"]])
    key_loc(dust, 1, (0, 0, 0)); key_loc(dust, 180, (-0.4, -0.8, 0.4))
    key = light_point("finale_key", (2.5, 2.5, 6.5), (1.0, 0.78, 0.45), 800)
    key.data.energy = 800; key.data.keyframe_insert("energy", frame=1)
    key.data.energy = 1700; key.data.keyframe_insert("energy", frame=150)
    key.data.energy = 1700; key.data.keyframe_insert("energy", frame=180)
    light_point("finale_rim", (-4, 9, 4.5), (0.9, 0.92, 1.0), 550)
    camera_setup([(1, (0, 1.8, 2.7), (0, 7, 3.2)), (180, (0, -4.5, 3.3), (0, 7, 3.2))])
    return 180

SHOTS = {"s1": shot_s1, "s2": shot_s2, "s3": shot_s3, "s4": shot_s4, "s5": shot_s5, "s6": shot_s6, "s7": shot_s7}

def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = {}
    i = 0
    while i < len(argv):
        if argv[i].startswith("--") and i + 1 < len(argv):
            args[argv[i][2:]] = argv[i + 1]; i += 2
        else:
            i += 1
    if "root" in args:
        globals()["SHOTS_DIR"] = os.path.join(args["root"], "film-production", "assets", "shots")
    shot = args.get("shot", "s1")
    outdir = args.get("outdir", os.path.join(HERE, "plates", shot))
    if "root" in args and not os.path.isabs(outdir):
        outdir = os.path.join(args["root"], outdir)
    resx = int(args.get("resx", 1920)); resy = int(args.get("resy", 1080))
    samples = int(args.get("samples", 32))
    os.makedirs(outdir, exist_ok=True)
    clean()
    M = shared_mats()
    frames = SHOTS[shot](M)
    sc = setup_render(frames, resx, resy, samples)
    if args.get("half") == "1":
        # 15fps plates: time-remap 30fps animation (frame_map_old -> new), same duration, half the frames
        sc.render.fps = 15
        sc.render.frame_map_old = frames
        sc.render.frame_map_new = max(1, frames // 2)
        sc.frame_end = max(1, frames // 2)
    if "endframe" in args:
        sc.frame_end = int(args["endframe"])
    sc.render.filepath = os.path.join(outdir, "frame_")
    if "testframe" in args:
        f = int(args["testframe"])
        sc.frame_set(f)
        sc.render.filepath = os.path.join(outdir, f"test_{shot}_{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        print(f"[test] {sc.render.filepath}")
    else:
        bpy.ops.render.render(animation=True)
        print(f"[done] shot {shot} frames 1-{frames} -> {outdir}")

if __name__ == "__main__":
    main()
