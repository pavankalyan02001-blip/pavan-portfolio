# PAVAN KALYAN — Ultra-Cinematic Developer Film · Production Plan

**Deliverable:** `Pavan_Kalyan_Cinematic_Portfolio_4K.mp4` — 3840×2160, 30 fps, ~90 s, H.264 + AAC, faststart. (60 fps at native 4K was not feasible in this environment; 4K/30 is the highest genuinely supported quality. The 4K masters are drawn natively at output resolution — no upscaled rasters are passed off as native.)

**Pipeline (tools actually used):** Python + PIL procedural compositing (frame-by-frame renderer `produce_film.py`) → FFmpeg x264; score synthesized in NumPy (no samples, no licensing issues). Blender/Unreal Engine are **not installed** in this environment, and no AI video-generation service was used — the film is deterministic procedural cinematography: layered particle depth fields, volumetric-style light beams/fog, orbit-ring HUD graphics, code-environment parallax, kinetic typography, perspective project panels with reflections, journey path, film grain + warm grade.

**Palette/grade:** warm ink `#0B0B0D`, ivory `#F4F1EA`, champagne `#C8A15A` — consistent with the portfolio identity; subtle saturation/contrast grade + temporal grain in the final encode.

## Scene-by-scene (each scene has a distinct visual system)

| # | Timing | Visual type | Content (all facts from the portfolio, nothing invented) |
|---|--------|-------------|------------------------------------------------------------|
| 01 Awakening | 0–10s | Volumetric fog + dust, light beam sweep, emergence from darkness | Monumental **PAVAN / Kalyan** letter-by-letter reveal; Hyderabad, Telangana · India |
| 02 Identity | 10–22s | Futuristic HUD — rotating elliptical orbit rings + scanline sweep, particle push-in | **FULL STACK DEVELOPER** letter reveal; "Clean, reliable software — from database to interface." |
| 03 Mind of a Developer | 22–35s | Layered code environments at 3 depths (blur/dim/scroll parallax) + constellation network | "Engineered *end to end.*" over living code strata |
| 04 Technology | 35–48s | Kinetic typography festival — every skill has its own motif glyph (atom, frames, database cylinders, chart bars, branch nodes…) and its own entrance (zoom / slide / rotate / stretch) | The 12 real skills: Python, Django, HTML, CSS, JavaScript, React, SQL, MySQL, PostgreSQL, Excel, Power BI, Git |
| 05 Creations | 48–65s | Product-reveal perspective panels with floor reflections; a different camera move per project (dolly / lateral tracking / push-rise) | Real screenshots of the 3 actual projects: Loyola Academy Alumni Connect, CollegeConnect, Personal Portfolio |
| 06 Journey | 65–77s | Glowing winding path the light travels, milestones igniting as they are reached | MCA — Loyola Academy (2025–2027), BSc MPC — AV College, Infosys certifications: Python · SQL · Java · Artificial Intelligence; Hyderabad, India |
| 07 Signature | 77–90s | Eclipse orbit-ring finale, pull-back into the particle field, final beam sweep | **PAVAN KALYAN — FULL STACK DEVELOPER**, github.com/pavankalyan02001-blip |

## Sound design (synthesized, 48 kHz stereo)
Deep 55 Hz drone bed · per-scene pad chords (Am progression movement) · sub-bass impacts + noise risers on every scene transition · pentatonic arpeggio synced to the 12 skill reveals · finale shimmer cluster. Mastered with soft-clip, normalized to −1 dB peak, gentle fade-out (no hard black tail).

## Camera language
Particle-field velocity profiles act as the dolly/tracking rig (slow drift → identity push-in → pull-back finale); project panels use per-project dolly/tracking/push-rise moves; journey path is a travelling light. Text reveals use staggered letter easing (no CSS — these are rendered frames).

## QC checklist
- [x] ffprobe: 3840×2160, 30 fps, exactly 90.0 s, h264 + aac (deliverable: 77.8 MB @ ~6.9 Mbps; 1.5 GB lossless-grain master kept locally in `_master/`)
- [x] Frame grabs at every scene midpoint inspected (no black frames except intentional 0–2 s emergence, no distorted/overflowing type)
- [x] Playback + seek test in browser (Range streaming; seek to 30 s plays through, videoWidth 3840)
- [x] Audio present (mean −14.7 dB, peak −0.9 dB), transitions synced, no clipping; full-decode integrity test passed

## Reproduce
```
python3 film-production/produce_film.py --preview          # 720p QC render
python3 film-production/produce_film.py                    # 4K30 final -> Pavan_Kalyan_Cinematic_Portfolio_4K.mp4
```
Requires: Python 3 + Pillow + NumPy, FFmpeg on PATH, site screenshots in `film-production/assets/shots/` (regenerate with the capture step in `produce_film.py`'s history / Playwright against the running site).
