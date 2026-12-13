#!/usr/bin/env python3
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import produce_ultra_film as F

W, H, U, fps = 1280, 720, 1.0, 30
print("building sprites...", flush=True)
S = F.build_sprites(W, H, U)
print("sprites done; portrait source check:", S.portrait.size, flush=True)
total = int(90 * fps)
offs = F.particle_offsets(total, fps, U) * 2.2
off_far, off_near = offs / 2.2, offs
outdir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_qc")
os.makedirs(outdir, exist_ok=True)
for t in [3.5, 10.5, 14.2, 20.0, 34.0, 46.5, 52.5, 58.8]:
    i = int(t * fps)
    frame = F.render_frame(S, float(t), float(off_far[i]), float(off_near[i]))
    path = os.path.join(outdir, f"t{int(t):02d}.jpg")
    frame.convert("RGB").save(path, quality=88)
    print("wrote", path, flush=True)
print("ALL FRAMES OK")
