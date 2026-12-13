#!/usr/bin/env python3
"""Render all Blender plates (1080p, 30fps, Eevee samples 8) sequentially. Skips shots already complete."""
import os, subprocess, sys, time, glob

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
BLENDER_CANDIDATES = [
    r"C:\Users\PAVAN KALYAN\AppData\Local\Temp\opencode\blender420\blender-4.2.0-windows-x64\blender.exe",
    shutil_blender := os.environ.get("BLENDER_EXE", ""),
]
BLENDER = next((p for p in BLENDER_CANDIDATES if p and os.path.exists(p)), "blender")
SHOTS = [("s1", 180), ("s2", 210), ("s3", 450), ("s4", 390), ("s5", 240), ("s6", 150), ("s7", 180)]

def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    print(f"[render-all] blender={BLENDER} root={ROOT}", flush=True)
    for shot, nframes in SHOTS:
        if only and shot != only:
            continue
        outdir = os.path.join(ROOT, "film-production", "blender", "plates", shot)
        os.makedirs(outdir, exist_ok=True)
        existing = glob.glob(os.path.join(outdir, "frame_*.png"))
        if len(existing) >= nframes:
            print(f"[skip] {shot} complete ({len(existing)} frames)", flush=True)
            continue
        if existing:
            print(f"[warn] {shot} has {len(existing)}/{nframes} frames; re-rendering shot from scratch", flush=True)
            for f in existing:
                os.remove(f)
        t0 = time.time()
        cmd = [BLENDER, "--background", "--python", os.path.join(HERE, "build_scenes.py"), "--",
               "--shot", shot, "--resx", "1920", "--resy", "1080", "--samples", "8",
               "--root", ROOT, "--outdir", outdir]
        print(f"[start] {shot} ({nframes} frames) ...", flush=True)
        r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="ignore")
        tail = "\n".join(r.stdout.splitlines()[-4:])
        print(f"[done] {shot} in {time.time()-t0:.0f}s rc={r.returncode}\n{tail}", flush=True)
        if r.returncode != 0:
            print(f"[FAIL] {shot} rc={r.returncode}; stopping", flush=True)
            sys.exit(1)
    print("[render-all] ALL PLATES DONE", flush=True)

if __name__ == "__main__":
    main()
