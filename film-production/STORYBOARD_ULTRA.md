# PAVAN KALYAN — BEYOND THE CODE · Ultra-Cinematic Developer Identity Film (60s cut)

**Deliverable:** `Pavan_Kalyan_Ultra_Cinematic_Film.mp4` — 3840×2160 (4K UHD), 16:9, 30 fps, 60 s, H.264 video + AAC audio, faststart, no watermark.
30 fps at native 4K is the highest genuinely supported quality in this environment (60 fps native 4K frame rendering was not feasible here); all typography/environment sprites are drawn natively at output resolution.

**Structure (user direction):** Introduction first, then information one-by-one, each section with a different design format.

**Pipeline (tools actually available/used):** Python + PIL procedural compositing (`produce_ultra_film.py`, frame-by-frame) → FFmpeg x264; score synthesized in NumPy (no samples). Blender and Unreal Engine are **not installed** in this environment (`blender`/`UnrealEditor` not on PATH), and no AI video-generation service was used — the film is deterministic procedural cinematography: layered particle depth fields, volumetric-style light beams/fog, orbit-ring HUD graphics, code-environment parallax, kinetic typography, perspective project panels with reflections, portrait push-in, journey path, film grain + warm grade.

**Portrait note:** Scene 2 uses `images/pk_images.png`. The renderer automatically prefers `images/pk_3d_anime.png` if that file is present at build time. A 3D-anime version was requested during production but every image-generation service available in the session failed (OpenCode image credential invalid; Google image free-tier quota = 0), so no anime image exists in the repo. Drop a `pk_3d_anime.png` into `images/` and re-run the renderer to swap it in.

**Palette/grade:** warm ink `#0B0B0D`, ivory `#F4F1EA`, champagne `#C8A15A`; subtle saturation/contrast grade + temporal grain in the encode.

## Scene-by-scene — one-by-one, different format each (facts from brief + portfolio; nothing invented)

| # | Timing | Design format | Content (exact) |
|---|--------|---------------|-----------------|
| 01 Grand Introduction | 0–6 s | Monumental name reveal from darkness/fog/light beam, letter-by-letter | **Y. PAVAN** (bold ivory) / **Kalyan** (serif gold italic); card **BEYOND THE CODE** |
| 02 The Developer | 6–13 s | Editorial split: stacked monumental role left, portrait card with push-in + reflection right, orbit rings | **INTRODUCING / FULL STACK / DEVELOPER**; portrait `pk_images.png`, caption *Y. PAVAN KALYAN — Full Stack Developer*; **"Building ideas into meaningful digital experiences."** |
| 03 My Technical World | 13–28 s | Scrolling code environments (3 depths) + constellation; then 12 sequential monumental reveals, each own motif glyph + entrance (zoom/slide/rotate/stretch) | Intro card *MY TECHNICAL WORLD — One stack, end to end.* Then one-by-one: Python, Django, React, JavaScript, HTML, CSS, SQL, MySQL, PostgreSQL, Git, Power BI, Excel — each with category + portfolio descriptor; 12 progress ticks. |
| 04 My Creations | 28–41 s | Product-reveal perspective panels (different camera move per project: dolly / lateral tracking / push-rise), genuine screenshots | **01 Loyola Academy Alumni Connect** — Python · Django · PostgreSQL — Alumni directory · Connections · Mentorship · Community posts · Events · Job opportunities. **02 CollegeConnect** — Full Stack Web Application — a college-focused project for the college community (no invented features). **03 Personal Portfolio** — Dynamic 3D Animated Website — developer identity & professional work showcase; WebGL/Three.js · GSAP Motion · Creative Development. |
| 05 My Educational Journey | 41–49 s | Journey/timeline: travelling light path, igniting milestones, ghost numerals | **MCA — Master of Computer Applications — LOYOLA ACADEMY — 2025–2027 \| EXPECTED JUNE 2027** (ghost *2027*), then **B.Sc. MPC — AV College — CGPA: 7.49** (ghost *7.49*). |
| 06 My Learning Journey | 49–54 s | Four pillar cards igniting one-by-one left→right | *Infosys learning and certification topics*; **01 Python · 02 SQL · 03 Java · 04 Artificial Intelligence**. Wording follows brief + portfolio Infosys records; no certificate assets exist in repo. |
| 07 Final Signature | 54–60 s | Eclipse orbit-ring finale, beam sweep, particle pull-back | **BEYOND THE CODE**; **Y. PAVAN KALYAN** letter reveal; **FULL STACK DEVELOPER**; *"Building ideas into meaningful digital experiences."*; **github.com/pavankalyan02001-blip** |

## Sound design (synthesized 48 kHz stereo, `make_audio`, 60 s)
55 Hz drone bed · per-scene pads · sub impacts + risers at 6/13/28/41/49/54/58 s · pentatonic arpeggio synced to skill reveals (from ~15.6 s) · shimmer from 58 s. Peak ≈ −0.9 dB (preview verified), gentle fade-out.

## QC
- [ ] ffprobe final: 3840×2160, 30 fps, 60 s, h264 + aac
- [ ] Frame grabs at scene midpoints inspected (60s stills verified in `film-production/_qc/`)
- [ ] Preview verified: 1280×720, 60.0 s, mean −14.1 dB / max −0.9 dB
- [ ] Playback/seek test of final MP4

## Reproduce
```
python3 film-production/produce_ultra_film.py --preview --crf 24 --preset medium   # 720p QC -> preview_ultra.mp4
python3 film-production/produce_ultra_film.py --crf 24 --preset medium             # 4K30 final -> Pavan_Kalyan_Ultra_Cinematic_Film.mp4
```
Requires Python 3 + Pillow + NumPy, FFmpeg on PATH, screenshots in `film-production/assets/shots/`, portrait `images/pk_images.png` (or optional `images/pk_3d_anime.png`).
