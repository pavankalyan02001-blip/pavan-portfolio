#!/usr/bin/env python3
"""
PAVAN KALYAN — Ultra-Cinematic Developer Film (production renderer).

Genuinely rendered frame-by-frame with PIL procedural compositing and piped
into FFmpeg (x264 + AAC). Native resolution output (default 3840x2160 @30fps;
--preview renders 1280x720 for QC). No upscaling of raster sources is passed
off as native: all typography/environment sprites are drawn at output res.

Scenes (60s):
  01 Grand Introduction 0-6    Y. PAVAN KALYAN monumental reveal in fog/light
  02 The Developer 6-13        FULL STACK DEVELOPER + portrait push-in + exact tagline
  03 Technical World 13-28     code environments, then the 12 real skills one by one
  04 My Creations 28-41        real project screenshots, product-reveal panels one by one
  05 Educational Journey 41-49 MCA Loyola Academy 2025-2027 Expected June 2027; B.Sc. MPC AV College CGPA 7.49
  06 Learning Journey 49-54    Infosys learning/certification topics: Python, SQL, Java, Artificial Intelligence
  07 Final Signature 54-60     Y. PAVAN KALYAN, role, tagline, GitHub, eclipse finale
Audio: fully synthesized score (drone/pads/risers/impacts/arpeggio), no samples.
"""
import argparse, os, subprocess, sys, time, math, wave, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets")
FD = r"C:\Windows\Fonts"

INK = (11, 11, 13)
PAPER = (244, 241, 234)
SOFT = (222, 216, 202)
MUTED = (163, 157, 145)
CHAMP = (200, 161, 90)
CHAMP_B = (232, 197, 134)
SAGE = (156, 178, 150)
CODEDIM = (112, 108, 100)

FONT_FILES = {"bold": "segoeuib.ttf", "reg": "segoeui.ttf", "serif": "georgiai.ttf", "mono": "consolas.ttf"}
_font_cache = {}
def F(kind, px):
    px = max(8, int(round(px)))
    key = (kind, px)
    if key not in _font_cache:
        path = os.path.join(FD, FONT_FILES[kind])
        if not os.path.exists(path):
            path = os.path.join(FD, "arial.ttf")
        _font_cache[key] = ImageFont.truetype(path, px)
    return _font_cache[key]

def clamp(v, a=0.0, b=1.0):
    return a if v < a else (b if v > b else v)
def smooth(a, b, x):
    t = clamp((x - a) / (b - a)) if b > a else (1.0 if x >= b else 0.0)
    return t * t * (3 - 2 * t)
def ease_out(t):
    t = clamp(t); return 1 - (1 - t) ** 3
def alpha_env(t, t_in0, t_in1, t_out0, t_out1):
    return smooth(t_in0, t_in1, t) * (1 - smooth(t_out0, t_out1, t))
def lerp(a, b, f):
    return a + (b - a) * f

# alpha fade LUTs (51 levels) + mask cache
LUTS = [[min(255, int(i * k / 50)) for i in range(256)] for k in range(51)]
_mask_cache = {}
def faded_mask(sprite, f):
    """Alpha mask for `sprite` scaled by f. Cache is keyed by the persistent
    sprite object (never by a temporary channel object, whose id can be
    recycled by the GC and collide with a different image)."""
    alpha = sprite.getchannel("A")
    idx = max(0, min(50, int(round(f * 50))))
    if idx >= 50:
        return alpha
    key = (id(sprite), idx)
    hit = _mask_cache.get(key)
    if hit is not None and hit.size == sprite.size:
        return hit
    if len(_mask_cache) > 160:
        _mask_cache.clear()
    m = alpha.point(LUTS[idx])
    _mask_cache[key] = m
    return m

def paste_faded(frame, sprite, x, y, f):
    if f <= 0.003:
        return
    x, y = int(round(x)), int(round(y))
    if x + sprite.width <= 0 or y + sprite.height <= 0 or x >= frame.width or y >= frame.height:
        return
    if f >= 0.999:
        frame.paste(sprite, (x, y), sprite.getchannel("A"))
    else:
        frame.paste(sprite, (x, y), faded_mask(sprite, f))

# ---------------------------------------------------------------- sprites
class Sprites:
    pass

def build_background(W, H, U):
    # vertical gradient + warm radial glow + baked vignette
    strip = Image.new("RGB", (1, H))
    sp = strip.load()
    top, bot = (16, 14, 13), (8, 8, 10)
    for yy in range(H):
        f = yy / max(1, H - 1)
        sp[0, yy] = tuple(int(lerp(top[i], bot[i], f)) for i in range(3))
    im = strip.resize((W, H))
    glow = Image.new("L", (320, 180), 0)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([110, -60, 420, 240], fill=110)
    glow = glow.resize((W, H)).filter(ImageFilter.GaussianBlur(70 * max(1, int(U))))
    warm = Image.new("RGB", (W, H), (42, 33, 22))
    im = Image.composite(warm, im, glow.point(lambda v: int(v * 0.5)))
    # vignette (baked)
    vig = Image.new("L", (320, 180), 0)
    vd = ImageDraw.Draw(vig)
    vd.ellipse([-90, -70, 410, 250], fill=255)
    vig = vig.resize((W, H)).filter(ImageFilter.GaussianBlur(60 * max(1, int(U))))
    black = Image.new("RGB", (W, H), (0, 0, 0))
    im = Image.composite(im, black, vig)
    return im

def particle_layer(W, H, U, count, rmin, rmax, colors, seed, blur_r):
    M = int(260 * U)
    layer = Image.new("RGBA", (W + 2 * M, H + 2 * M), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    rng = np.random.default_rng(seed)
    xs = rng.uniform(0, W + 2 * M, count)
    ys = rng.uniform(0, H + 2 * M, count)
    rs = rng.uniform(rmin, rmax, count)
    for i in range(count):
        c = colors[i % len(colors)]
        r = rs[i]
        d.ellipse([xs[i] - r, ys[i] - r, xs[i] + r, ys[i] + r], fill=c)
    if blur_r > 0:
        layer = layer.filter(ImageFilter.GaussianBlur(blur_r))
    return layer, M

def beam_sprite(W, H, U):
    bw, bh = int(W * 0.34), int(H * 1.5)
    small = Image.new("L", (max(2, bw // 8), 8), 0)
    sd = small.load()
    sw = small.width
    for x in range(sw):
        f = 1 - abs(x / max(1, sw - 1) - 0.5) * 2
        for y in range(8):
            sd[x, y] = int(255 * (f ** 2))
    band = small.resize((bw, bh), Image.BILINEAR).filter(ImageFilter.GaussianBlur(int(18 * U) + 2))
    rgba = Image.new("RGBA", (bw, bh), (255, 230, 190, 0))
    rgba.putalpha(band.point(lambda v: int(v * 0.55)))
    rot = rgba.rotate(24, expand=True, resample=Image.BILINEAR)
    return rot

def orb_sprite(U, rgb=(232, 197, 134)):
    s = int(700 * U)
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    steps = 24
    for i in range(steps, 0, -1):
        f = i / steps
        r = s / 2 * f
        a = int(46 * (1 - f) ** 1.5) + 4
        d.ellipse([s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r], fill=rgb + (a,))
    return im.filter(ImageFilter.GaussianBlur(int(30 * U) + 2))

def fog_sprite(W, H, U, seed):
    fw, fh = int(W * 0.72), int(H * 0.42)
    im = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(seed)
    for _ in range(9):
        cx, cy = rng.uniform(0.15, 0.85) * fw, rng.uniform(0.25, 0.75) * fh
        rx, ry = rng.uniform(0.18, 0.38) * fw, rng.uniform(0.10, 0.22) * fh
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(228, 222, 208, int(rng.uniform(16, 34))))
    return im.filter(ImageFilter.GaussianBlur(int(34 * U) + 4))

def draw_orbit_rings(frame, cx, cy, rx, ry, t, U, reverse=False):
    """Dashed elliptical HUD rings rotating around a centre (Scene 2 / 7)."""
    d = ImageDraw.Draw(frame)
    speed = -1 if reverse else 1
    for ring, (rxr, ryr, col, wd, segs) in enumerate([
            (rx, ry, (150, 124, 78), max(1, int(2 * U)), 14),
            (rx * 1.16, ry * 1.16, (96, 88, 70), max(1, int(1.5 * U)), 18)]):
        rot = (t * 26 * speed + ring * 40) % 360
        for k in range(segs):
            start = rot + k * (360 / segs)
            d.arc([cx - rxr, cy - ryr, cx + rxr, cy + ryr], start, start + 360 / segs * 0.55, fill=col, width=wd)

SKILL_MOTIFS = {
    "Python": "atom2", "Django": "frame", "HTML": "angle", "CSS": "layers",
    "JavaScript": "braces", "React": "atom3", "SQL": "db1", "MySQL": "db2",
    "PostgreSQL": "db3", "Excel": "grid", "Power BI": "bars", "Git": "branch",
}

def skill_motif(name, U):
    s = int(150 * U) + 6
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    col = CHAMP_B
    w = max(2, int(3.5 * U))
    kind = SKILL_MOTIFS[name]
    c = s / 2
    if kind == "atom2":
        d.ellipse([c - 34 * U, c - 34 * U, c + 34 * U, c + 34 * U], outline=col, width=w)
        d.ellipse([c - 52 * U, c - 16 * U, c + 52 * U, c + 16 * U], outline=col, width=w)
        d.ellipse([c - 6 * U, c - 6 * U, c + 6 * U, c + 6 * U], fill=PAPER)
    elif kind == "atom3":
        for ang in (0, 60, 120):
            tmp = Image.new("RGBA", (s, s), (0, 0, 0, 0))
            td = ImageDraw.Draw(tmp)
            td.ellipse([c - 58 * U, c - 20 * U, c + 58 * U, c + 20 * U], outline=col, width=w)
            im.alpha_composite(tmp.rotate(ang, center=(c, c)))
        d = ImageDraw.Draw(im)
        d.ellipse([c - 7 * U, c - 7 * U, c + 7 * U, c + 7 * U], fill=PAPER)
    elif kind == "frame":
        d.rounded_rectangle([c - 46 * U, c - 46 * U, c + 46 * U, c + 46 * U], radius=int(10 * U), outline=col, width=w)
        d.ellipse([c - 10 * U, c - 10 * U, c + 10 * U, c + 10 * U], outline=PAPER, width=w)
    elif kind == "angle":
        d.text((c, c), "</>", font=F("bold", 44 * U), fill=col, anchor="mm")
    elif kind == "braces":
        d.text((c, c), "{}", font=F("bold", 58 * U), fill=col, anchor="mm")
    elif kind == "layers":
        for i, dy in enumerate((-26, 0, 26)):
            pts = [(c, c + dy * U - 20 * U), (c + 48 * U, c + dy * U), (c, c + dy * U + 20 * U), (c - 48 * U, c + dy * U)]
            d.line(pts + [pts[0]], fill=col, width=w)
    elif kind in ("db1", "db2", "db3"):
        n = {"db1": 1, "db2": 2, "db3": 3}[kind]
        x0, x1 = c - 40 * U, c + 40 * U
        hh = 30 * U
        y0 = c - (n * hh) / 2
        for i in range(n):
            y = y0 + i * hh
            d.rectangle([x0, y, x1, y + hh], outline=col, width=w)
            d.ellipse([x0, y - 13 * U, x1, y + 13 * U], outline=col, width=w)
        if kind == "db3":
            for i, xx in enumerate((x0 + 14 * U, x0 + 30 * U, x0 + 46 * U, x0 + 62 * U)):
                d.rectangle([xx, y0 - 26 * U, xx + 8 * U, y0], fill=PAPER)
    elif kind == "grid":
        x0, y0, cell = c - 45 * U, c - 45 * U, 30 * U
        for i in range(4):
            d.line([(x0, y0 + i * cell), (x0 + 3 * cell, y0 + i * cell)], fill=col, width=w)
            d.line([(x0 + i * cell, y0), (x0 + i * cell, y0 + 3 * cell)], fill=col, width=w)
        d.rectangle([x0, y0, x0 + cell, y0 + cell], fill=col)
    elif kind == "bars":
        base = c + 44 * U
        for i, hgt in enumerate((34, 56, 44, 78)):
            x = c - 52 * U + i * 32 * U
            d.rectangle([x, base - hgt * U, x + 20 * U, base], fill=col if i == 3 else PAPER + (210,))
        d.line([(c - 58 * U, base), (c + 58 * U, base)], fill=col, width=w)
    elif kind == "branch":
        x1, x2, yt, yb = c - 38 * U, c + 38 * U, c - 36 * U, c + 36 * U
        d.line([(x1, yt), (x1, yb)], fill=col, width=w)
        d.line([(x1, c), (x2, c)], fill=col, width=w)
        d.arc([x1, yt - 34 * U, x2 + 20 * U, c + 30 * U], 270, 90, fill=col, width=w)
        for (px, py) in [(x1, yt), (x1, yb), (x2, c), (x2, yt)]:
            r = 10 * U
            d.ellipse([px - r, py - r, px + r, py + r], fill=PAPER, outline=col, width=w)
    return im

def constellation(W, H, U, seed=7):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(seed)
    n = 26
    pts = [(rng.uniform(W * 0.42, W * 0.97), rng.uniform(H * 0.08, H * 0.92)) for _ in range(n)]
    for i, p in enumerate(pts):
        for q in pts[i + 1:]:
            dist = math.hypot(p[0] - q[0], p[1] - q[1])
            if dist < 330 * U:
                a = int(120 * (1 - dist / (330 * U)))
                d.line([p, q], fill=(200, 161, 90, a), width=max(1, int(U)))
    for p in pts:
        r = rng.uniform(2.5, 5.5) * U
        d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=(232, 197, 134, 220))
    return im

def line_width(d, segs, tracking):
    w = 0.0
    for (txt, fnt, col) in segs:
        for ch in txt:
            w += d.textlength(ch, font=fnt) + tracking
    return w - (tracking if segs else 0)

def text_sprite(lines, U, tracking_scale=1.0, line_gap=0.32):
    """lines: list of (segments, tracking, size_base) ; segment=(text, fontkind, size, color)"""
    dummy = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    total_w, total_h = 0.0, 0.0
    prepared = []
    for segs, tracking, size_base in lines:
        tr = tracking * U * tracking_scale
        conv = [(txt, F(kind, size * U), col) for (txt, kind, size, col) in segs]
        lw = line_width(dummy, conv, tr)
        lh = size_base * U * (1 + line_gap)
        prepared.append((conv, tr, lw, lh))
        total_w = max(total_w, lw)
        total_h += lh
    pad = int(20 * U) + 4
    canvas = Image.new("RGBA", (int(total_w) + pad * 2, int(total_h) + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    y = pad
    for conv, tr, lw, lh in prepared:
        x = pad
        for txt, fnt, col in conv:
            for ch in txt:
                d.text((x, y), ch, font=fnt, fill=col)
                x += d.textlength(ch, font=fnt) + tr
        y += lh
    bbox = canvas.getchannel("A").getbbox()
    if bbox:
        canvas = canvas.crop(bbox)
    return canvas

def char_slices(line_segs, U, tracking):
    """Render one line, return (per-char (sprite, alpha, x_offset), line_height, total_width, pad)."""
    tr = tracking * U
    conv = [(txt, F(kind, size * U), col) for (txt, kind, size, col) in line_segs]
    size_base = max(s for (_, _, s, _) in line_segs)
    dummy = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    xs = []
    x = 0.0
    for txt, fnt, col in conv:
        for ch in txt:
            w = dummy.textlength(ch, font=fnt)
            xs.append((ch, x, w, fnt, col))
            x += w + tr
    total_w = x - tr
    lh = int(size_base * U * 1.45) + int(30 * U)
    pad = int(16 * U) + 4
    canvas = Image.new("RGBA", (int(total_w) + pad * 2, lh + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    for ch, x0, w, fnt, col in xs:
        d.text((pad + x0, pad), ch, font=fnt, fill=col)
    alpha = canvas.getchannel("A")
    out = []
    for ch, x0, w, fnt, col in xs:
        if ch == " ":
            out.append((None, None, x0, w))
            continue
        box = (int(pad + x0 - pad * 0.4), 0, int(pad + x0 + w + pad * 0.4), canvas.height)
        spr = canvas.crop(box)
        out.append((spr, spr.getchannel("A"), x0 - pad * 0.4, w + pad * 0.8))
    return out, lh + pad * 2, total_w, pad

CODE = {
    "py": [
        [("def ", "kw"), ("build_network", "fn"), ("(directory):", "base")],
        [("    members = ", "base"), ("database", "fn"), (".query(", "base"), ('"alumni"', "str"), (")", "base")],
        [("    return ", "kw"), ("render", "fn"), ("(members)", "base")],
        [("", "base")],
        [("class ", "kw"), ("Server", "type"), (":", "base")],
        [("    def ", "kw"), ("handle", "fn"), ("(self, request):", "base")],
        [("        data = ", "base"), ("validate", "fn"), ("(request)", "base")],
        [("        return ", "kw"), ("respond", "fn"), ("(data)", "base")],
        [("", "base")],
        [("# clean architecture, reliable by design", "com")],
        [("for ", "kw"), ("city ", "base"), ("in ", "kw"), ("cities:", "base")],
        [("    insights = ", "base"), ("dashboard", "fn"), ("(data)", "base")],
    ],
    "web": [
        [("const ", "kw"), ("app = ", "base"), ("createApp", "fn"), ("()", "base")],
        [("app.", "base"), ("use", "fn"), ("(", "base"), ('"/api/members"', "str"), (")", "base")],
        [("export ", "kw"), ("default ", "kw"), ("function ", "kw"), ("Home", "type"), ("() {", "base")],
        [("  return ", "kw"), ("<", "base"), ("main className", "attr"), ("=", "base"), ('"hero"', "str"), (" />", "base")],
        [("}", "base")],
        [("", "base")],
        [("type ", "kw"), ("Profile = {", "base")],
        [("  name: ", "attr"), ("string", "type"), (";", "base")],
        [("  skills: ", "attr"), ("string[]", "type"), (";", "base")],
        [("};", "base")],
        [("", "base")],
        [("// structured data, dependable logic", "com")],
    ],
    "sql": [
        [("SELECT ", "kw"), ("name, skills", "base")],
        [("FROM ", "kw"), ("alumni", "type")],
        [("WHERE ", "kw"), ("graduated >= ", "base"), ("2020", "num")],
        [("ORDER ", "kw"), ("BY name;", "base")],
        [("", "base")],
        [("CREATE ", "kw"), ("TABLE ", "kw"), ("projects (", "base")],
        [("  id ", "attr"), ("SERIAL", "type"), (" PRIMARY KEY,", "base")],
        [("  title ", "attr"), ("TEXT", "type"), (" NOT NULL", "base")],
        [(");", "base")],
        [("", "base")],
        [("-- relational integrity, always", "com")],
        [("git ", "base"), ("commit", "kw"), (" -m ", "base"), ('"ship clean software"', "str")],
    ],
}
CODE_COLORS = {"kw": CHAMP_B, "fn": PAPER, "base": (196, 190, 176), "str": SAGE, "com": CODEDIM, "type": (178, 198, 214), "attr": (216, 201, 166), "num": CHAMP_B}

def code_strip(kind, U, seed_lines=None):
    lines = CODE[kind]
    fnt = F("mono", 25 * U)
    d0 = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    lh = int(38 * U)
    maxw = 0
    for ln in lines:
        w = sum(d0.textlength(t, font=fnt) for t, _ in ln)
        maxw = max(maxw, w)
    tile_w = int(maxw + 72 * U)
    tile_h = lh * len(lines) + int(64 * U)
    tile = Image.new("RGBA", (tile_w, tile_h), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    d.rounded_rectangle([1, 1, tile_w - 2, tile_h - 2], radius=int(14 * U), fill=(14, 14, 16, 238), outline=(244, 241, 234, 44), width=max(1, int(U)))
    for i, col in enumerate([(200, 161, 90), (244, 241, 234), (120, 118, 110)]):
        r = int(7 * U)
        d.ellipse([int(22 * U) + i * int(26 * U), int(20 * U), int(22 * U) + i * int(26 * U) + 2 * r, int(20 * U) + 2 * r], fill=col + (200,))
    y = int(58 * U)
    for ln in lines:
        x = int(30 * U)
        for txt, role in ln:
            d.text((x, y), txt, font=fnt, fill=CODE_COLORS[role])
            x += d.textlength(txt, font=fnt)
        y += lh
    # tile vertically x3 for seamless scroll wrap
    strip = Image.new("RGBA", (tile_w, tile_h * 3), (0, 0, 0, 0))
    for i in range(3):
        strip.alpha_composite(tile, (0, i * tile_h))
    return strip, tile_h

def project_panel(path, W, U):
    shot = Image.open(path).convert("RGB")
    pw = int(W * 0.56)
    ph = int(pw * shot.height / shot.width)
    shot = shot.resize((pw, ph), Image.LANCZOS)
    # gentle perspective warp via homography (dst panel corners -> src corners)
    out_w, out_h = pw, ph
    src_quad = [(0, 0), (pw, 0), (pw, ph), (0, ph)]
    dst_quad = [(pw * 0.035, 0), (pw * 0.965, ph * 0.045), (pw, ph * 0.96), (0, ph)]
    _A, _b = [], []
    for (_x, _y), (_u, _v) in zip(dst_quad, src_quad):
        _A.append([_x, _y, 1, 0, 0, 0, -_u * _x, -_u * _y]); _b.append(_u)
        _A.append([0, 0, 0, _x, _y, 1, -_v * _x, -_v * _y]); _b.append(_v)
    _coeffs = tuple(np.linalg.solve(np.array(_A, float), np.array(_b, float)))
    panel = shot.convert("RGBA").transform((out_w, out_h), Image.PERSPECTIVE, _coeffs, Image.BILINEAR, fillcolor=(0, 0, 0, 0))
    # rounded corners alpha
    mask = Image.new("L", (out_w, out_h), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, out_w - 1, out_h - 1], radius=int(18 * U), fill=255)
    panel.putalpha(ImageChops_multiply(panel.getchannel("A"), mask))
    d = ImageDraw.Draw(panel)
    d.rounded_rectangle([1, 1, out_w - 2, out_h - 2], radius=int(18 * U), outline=(200, 161, 90, 110), width=max(1, int(1.5 * U)))
    # reflection
    refl_h = int(out_h * 0.20)
    refl = panel.transpose(Image.FLIP_TOP_BOTTOM).crop((0, 0, out_w, refl_h))
    ra = refl.getchannel("A")
    grad = Image.new("L", (out_w, refl_h), 0)
    gd = ImageDraw.Draw(grad)
    for yy in range(refl_h):
        gd.line([(0, yy), (out_w, yy)], fill=int(70 * (1 - yy / max(1, refl_h))))
    ra = ImageChops_multiply(ra, grad)
    refl.putalpha(ra)
    combined = Image.new("RGBA", (out_w, out_h + refl_h + int(10 * U)), (0, 0, 0, 0))
    combined.alpha_composite(panel, (0, 0))
    combined.alpha_composite(refl, (0, out_h + int(10 * U)))
    return combined

def ImageChops_multiply(a, b):
    from PIL import ImageChops
    return ImageChops.multiply(a, b)

# ---------------------------------------------------------------- audio
def make_audio(path, sr=48000, dur=60.0):
    rng = np.random.default_rng(42)
    n = int(sr * dur)
    t = np.arange(n) / sr
    mix = np.zeros(n)
    # deep drone
    drone = (np.sin(2 * np.pi * 55 * t) * 0.5 + np.sin(2 * np.pi * 110 * t) * 0.16
             + np.sin(2 * np.pi * 82.4 * t) * 0.22)
    drone *= 0.55 + 0.2 * np.sin(2 * np.pi * 0.07 * t)
    mix += drone * 0.30
    # pads per scene (root movement)
    scenes = [(0, 6, [110.0, 164.81, 220.0, 261.63]), (6, 13, [110.0, 164.81, 220.0, 329.63]),
              (13, 28, [87.31, 130.81, 174.61, 220.0]), (28, 41, [98.0, 146.83, 196.0, 246.94]),
              (41, 49, [110.0, 164.81, 220.0, 261.63]), (49, 54, [130.81, 196.0, 261.63, 329.63]),
              (54, 60, [110.0, 164.81, 220.0, 440.0])]
    for (s0, s1, freqs) in scenes:
        i0, i1 = int(s0 * sr), int(s1 * sr)
        seg_t = t[i0:i1] - s0
        env = np.ones(i1 - i0)
        fi = int(1.8 * sr)
        env[:fi] *= np.linspace(0, 1, fi) ** 1.5
        env[-fi:] *= np.linspace(1, 0, fi) ** 1.5
        voice = np.zeros(i1 - i0)
        for f in freqs:
            voice += np.sin(2 * np.pi * f * seg_t) * 0.16
            voice += np.sin(2 * np.pi * f * 2 * seg_t) * 0.05
            voice += np.sin(2 * np.pi * f * 1.003 * seg_t) * 0.10
        mix[i0:i1] += voice * env * 0.5
    # impacts + risers at transitions
    for tc in [6, 13, 28, 41, 49, 54, 58]:
        i0 = int(tc * sr)
        L = int(1.4 * sr)
        tt = np.arange(L) / sr
        freq = 32 + 100 * np.exp(-tt * 4.5)
        phase = 2 * np.pi * np.cumsum(freq) / sr
        mix[i0:i0 + L] += np.sin(phase) * np.exp(-tt * 3.2) * 0.85
        r0 = int((tc - 1.4) * sr)
        if r0 >= 0:
            rl = int(1.4 * sr)
            rt = np.arange(rl) / sr
            noise = rng.standard_normal(rl)
            # crude band emphasis via diff (highpass)
            noise_hp = np.diff(np.concatenate([[0], noise]))
            env_r = (rt / 1.4) ** 2 * 0.10
            mix[r0:r0 + rl] += noise_hp * env_r
            sweep = np.sin(2 * np.pi * (180 + 900 * (rt / 1.4) ** 2) * rt) * env_r * 0.35
            mix[r0:r0 + rl] += sweep
    # skills arpeggio (12 notes over scene 4)
    penta = [440.0, 523.25, 587.33, 659.25, 783.99, 880.0]
    for i in range(12):
        tc = 15.6 + i * (11.6 / 12)
        i0 = int(tc * sr)
        L = int(0.9 * sr)
        tt = np.arange(L) / sr
        f = penta[i % len(penta)] * (1 if i < 6 else 1.122)
        note = (np.sin(2 * np.pi * f * tt) * 0.5 + np.sin(2 * np.pi * f * 2 * tt) * 0.14) * np.exp(-tt * 5) * 0.16
        if i0 + L <= n:
            mix[i0:i0 + L] += note
    # finale shimmer
    i0 = int(58 * sr); L = int(2 * sr); tt = np.arange(L) / sr
    for f in [880.0, 1108.7, 1318.5, 1760.0]:
        mix[i0:i0 + L] += np.sin(2 * np.pi * f * tt) * np.exp(-tt * 0.9) * 0.035
    # master: soft clip, fade in/out, normalize
    mix = np.tanh(mix * 1.15)
    fi = int(1.5 * sr)
    mix[:fi] *= np.linspace(0, 1, fi)
    fo = int(2.5 * sr)
    mix[-fo:] *= np.linspace(1, 0.25, fo)
    peak = np.max(np.abs(mix)) or 1.0
    mix = mix / peak * 0.89
    stereo = np.column_stack([mix, mix]).astype(np.float32)
    pcm = (stereo * 32767).astype(np.int16).tobytes()
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(pcm)
    return path

def portrait_panel(W, H, U):
    """Genuine portrait asset in a rounded cinematic card with reflection + zoom variants."""
    anime_path = os.path.join(ROOT, "images", "pk_3d_anime.png")
    src_path = anime_path if os.path.exists(anime_path) else os.path.join(ROOT, "images", "pk_images.png")
    shot = Image.open(src_path).convert("RGB")
    ph = int(H * 0.58)
    pw = int(ph * shot.width / shot.height)
    img = shot.resize((pw, ph), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=55, threshold=3))
    panel = img.convert("RGBA")
    mask = Image.new("L", (pw, ph), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, pw - 1, ph - 1], radius=int(16 * U), fill=255)
    panel.putalpha(ImageChops_multiply(panel.getchannel("A"), mask))
    d = ImageDraw.Draw(panel)
    d.rounded_rectangle([1, 1, pw - 2, ph - 2], radius=int(16 * U), outline=(200, 161, 90, 150), width=max(1, int(1.5 * U)))
    refl_h = int(ph * 0.18)
    refl = panel.transpose(Image.FLIP_TOP_BOTTOM).crop((0, 0, pw, refl_h))
    ra = refl.getchannel("A")
    grad = Image.new("L", (pw, refl_h), 0)
    gd = ImageDraw.Draw(grad)
    for yy in range(refl_h):
        gd.line([(0, yy), (pw, yy)], fill=int(64 * (1 - yy / max(1, refl_h))))
    refl.putalpha(ImageChops_multiply(ra, grad))
    combined = Image.new("RGBA", (pw, ph + refl_h + int(8 * U)), (0, 0, 0, 0))
    combined.alpha_composite(panel, (0, 0))
    combined.alpha_composite(refl, (0, ph + int(8 * U)))
    variants = []
    for k in range(13):
        f = 1.0 + 0.07 * (k / 12)
        nw, nh = max(2, int(combined.width * f)), max(2, int(combined.height * f))
        variants.append(combined.resize((nw, nh), Image.LANCZOS))
    return combined, variants

# ---------------------------------------------------------------- scene text builders
def build_sprites(W, H, U):
    S = Sprites()
    S.W, S.H, S.U = W, H, U
    S.bg = build_background(W, H, U)
    S.black = Image.new("RGB", (W, H), (0, 0, 0))
    S.p_far, S.M = particle_layer(W, H, U, int(340 * (U ** 1.4)), 1.0 * U, 2.2 * U,
                                  [(200, 161, 90, 55), (244, 241, 234, 38), (232, 197, 134, 48)], 11, 0)
    S.p_near, _ = particle_layer(W, H, U, int(95 * (U ** 1.4)), 2.2 * U, 5.5 * U,
                                 [(232, 197, 134, 130), (244, 241, 234, 95)], 29, int(2.2 * U) + 1)
    S.beam = beam_sprite(W, H, U)
    S.orb = orb_sprite(U)
    S.orb_cool = orb_sprite(U, (168, 198, 178))
    S.orb_amber = orb_sprite(U, (255, 190, 110))
    S.fog1 = fog_sprite(W, H, U, 5)
    S.fog2 = fog_sprite(W, H, U, 17)
    S.constellation = constellation(W, H, U)
    # code strips
    S.strips = []
    for kind, blur, dim in [("sql", int(2.2 * U) + 1, 40), ("py", 0, 68), ("web", int(1.1 * U) + 1, 52)]:
        strip, tile_h = code_strip(kind, U)
        if blur:
            strip = strip.filter(ImageFilter.GaussianBlur(blur))
        strip.putalpha(strip.getchannel("A").point(lambda v, d=dim: int(v * d / 255)))
        S.strips.append((strip, tile_h))
    # monumental letter lines
    S.name1_chars, _h1, _w1, _p1 = char_slices([("Y. PAVAN", "bold", 146, PAPER)], U, 4)
    S.name1_meta = (0, _h1, _w1, _p1)
    S.name2_chars, _h2, _w2, _p2 = char_slices([("Kalyan", "serif", 175, CHAMP_B)], U, 2)
    S.name2_meta = (0, _h2, _w2, _p2)
    S.sig1_chars, _h3, _w3, _p3 = char_slices([("Y. PAVAN KALYAN", "bold", 100, PAPER)], U, 3)
    S.sig1_meta = (0, _h3, _w3, _p3)
    # identity line full text sprite (for sub-line) + role line chars
    S.role_chars, _h4, _w4, _p4 = char_slices([("FULL STACK DEVELOPER", "bold", 66, PAPER)], U, 12)
    S.role_meta = (0, _h4, _w4, _p4)
    S.intro_line = text_sprite([([("INTRODUCING", "mono", 30, CHAMP_B)], 12, 30)], U)
    S.tagline = text_sprite([([("Building ideas into meaningful digital experiences.", "reg", 36, SOFT)], 0, 36)], U)
    S.role_line1 = text_sprite([([("FULL STACK", "bold", 96, PAPER)], 2, 96)], U)
    S.role_line2 = text_sprite([([("DEVELOPER", "serif", 108, CHAMP_B)], 2, 108)], U)
    S.tagline_wrap = text_sprite([
        ([("Building ideas into meaningful", "serif", 42, SOFT)], 0, 42),
        ([("digital experiences.", "serif", 42, SOFT)], 0, 42),
    ], U)
    S.s1_sub = text_sprite([([("BEYOND THE CODE", "mono", 24, CHAMP_B)], 12, 24)], U)
    # scene 3 centre text
    S.mind_text = text_sprite([
        ([("MY TECHNICAL WORLD", "mono", 27, CHAMP_B)], 9, 27),
        ([("One stack,", "bold", 86, PAPER)], 1, 86),
        ([("end to end.", "serif", 96, CHAMP_B)], 1, 96),
    ], U)
    # skills
    S.skills = []
    skills_data = [("Python", "BACKEND", "Server-side programming"), ("Django", "BACKEND", "Web framework for robust backends"),
                   ("React", "FRONTEND", "Component-driven interfaces"), ("JavaScript", "FRONTEND", "Interactive interfaces & logic"),
                   ("HTML", "FRONTEND", "Semantic, accessible structure"), ("CSS", "FRONTEND", "Layout, motion & visual systems"),
                   ("SQL", "DATA", "Relational querying fundamentals"), ("MySQL", "DATA", "Relational database management"),
                   ("PostgreSQL", "DATA", "Advanced relational databases"), ("Git", "TOOLS", "Version control & collaboration"),
                   ("Power BI", "TOOLS", "Dashboards & data storytelling"), ("Excel", "TOOLS", "Data organisation & analysis")]
    for name, cat, desc in skills_data:
        txt = text_sprite([
            ([(name, "bold", 104, PAPER)], 1, 104),
            ([(cat, "mono", 24, CHAMP_B)], 10, 24),
            ([(desc, "reg", 25, (196, 190, 176))], 0, 25),
        ], U)
        motif = skill_motif(name, U)
        gap = int(46 * U)
        spr = Image.new("RGBA", (motif.width + gap + txt.width, max(motif.height, txt.height)), (0, 0, 0, 0))
        spr.alpha_composite(motif, (0, (spr.height - motif.height) // 2))
        spr.alpha_composite(txt, (motif.width + gap, (spr.height - txt.height) // 2))
        zoom_vars, rot_vars, stretch_vars = [], [], []
        for k in range(10):
            f = 0.92 + 0.08 * (k / 9)
            zoom_vars.append(spr.resize((max(2, int(spr.width * f)), max(2, int(spr.height * f))), Image.LANCZOS))
        for k in range(9):
            ang = -6.0 * (1 - k / 8)
            rot_vars.append(spr.rotate(ang, expand=True, resample=Image.BILINEAR))
        for k in range(9):
            f = 1.28 - 0.28 * (k / 8)
            stretch_vars.append(spr.resize((max(2, int(spr.width * f)), spr.height), Image.LANCZOS))
        S.skills.append((name, cat, spr, zoom_vars, rot_vars, stretch_vars))
    S.skills_eyebrow = text_sprite([([("MY TECHNICAL WORLD — TWELVE TECHNOLOGIES", "mono", 25, CHAMP_B)], 8, 25)], U)
    # projects
    S.panels = []
    panel_meta = [("Project 01", [("Loyola Academy ", "bold", 60, PAPER), ("Alumni Connect", "serif", 70, CHAMP_B)], "PYTHON · DJANGO · POSTGRESQL",
                  ["Alumni directory · Connections · Mentorship", "Community posts · Events · Job opportunities"]),
                  ("Project 02", [("College", "bold", 60, PAPER), ("Connect", "serif", 70, CHAMP_B)], "FULL STACK WEB APPLICATION",
                  ["A college-focused software development project", "for the college community"]),
                  ("Project 03", [("Personal ", "bold", 60, PAPER), ("Portfolio", "serif", 70, CHAMP_B)], "DYNAMIC 3D ANIMATED WEBSITE",
                  ["Developer identity & professional work showcase", "WebGL / Three.js · GSAP Motion · Creative Development"])]
    for i, (label, segs, sub, feats) in enumerate(panel_meta, start=1):
        panel = project_panel(os.path.join(ASSETS, "shots", f"project{i}.png"), W, U)
        variants = []
        for k in range(13):
            f = 0.965 + 0.055 * (k / 12)
            nw, nh = max(2, int(panel.width * f)), max(2, int(panel.height * f))
            variants.append(panel.resize((nw, nh), Image.LANCZOS))
        title_lines = [
            ([(label.upper(), "mono", 24, CHAMP_B)], 8, 24),
            (segs, 1, 70),
            ([(sub, "mono", 21, MUTED)], 7, 21),
        ] + [([(f, "reg", 25, SOFT)], 0, 25) for f in feats]
        title = text_sprite(title_lines, U)
        S.panels.append((panel, variants, title))
    S.creations_eyebrow = text_sprite([([("MY CREATIONS", "mono", 27, CHAMP_B)], 10, 27)], U)
    S.portrait, S.portrait_vars = portrait_panel(W, H, U)
    S.portrait_caption = text_sprite([
        ([("Y. PAVAN KALYAN", "mono", 24, CHAMP_B)], 8, 24),
        ([("Full Stack Developer", "serif", 34, PAPER)], 0, 34),
    ], U)
    # journey
    S.j_mca = text_sprite([
        ([("MCA", "bold", 62, PAPER)], 1, 62),
        ([("Master of Computer Applications", "serif", 46, CHAMP_B)], 0, 46),
        ([("LOYOLA ACADEMY", "mono", 26, PAPER)], 8, 26),
        ([("2025\u20132027  |  EXPECTED JUNE 2027", "mono", 24, MUTED)], 4, 24),
    ], U)
    S.j_bsc = text_sprite([
        ([("B.Sc. MPC", "bold", 62, PAPER)], 1, 62),
        ([("AV College", "serif", 46, CHAMP_B)], 0, 46),
        ([("CGPA: 7.49", "mono", 26, MUTED)], 6, 26),
    ], U)
    S.edu_ghost1 = text_sprite([([("2027", "serif", 150, CHAMP_B)], 0, 150)], U)
    S.edu_ghost2 = text_sprite([([("7.49", "serif", 150, CHAMP_B)], 0, 150)], U)
    S.learn_head = text_sprite([([("Infosys learning and certification topics", "serif", 52, PAPER)], 0, 52)], U)
    S.learn_cards = []
    for idx, lines in enumerate([["Python"], ["SQL"], ["Java"], ["Artificial", "Intelligence"]], start=1):
        num = text_sprite([([(f"0{idx}", "mono", 30, CHAMP_B)], 4, 30)], U)
        sz = 46 if len(lines) == 1 else 38
        names = text_sprite([([(ln, "bold", sz, PAPER)], 0, sz) for ln in lines], U)
        S.learn_cards.append((num, names))
    S.learn_eyebrow = text_sprite([([("MY LEARNING JOURNEY", "mono", 27, CHAMP_B)], 10, 27)], U)
    S.journey_eyebrow = text_sprite([([("MY EDUCATIONAL JOURNEY", "mono", 27, CHAMP_B)], 8, 27)], U)
    # finale
    S.sig_role = text_sprite([([("FULL STACK DEVELOPER", "mono", 34, SOFT)], 10, 34)], U)
    S.sig_tag = text_sprite([([('"Building ideas into meaningful digital experiences."', "serif", 40, PAPER)], 0, 40)], U)
    S.sig_github = text_sprite([([("github.com/pavankalyan02001-blip", "mono", 27, CHAMP_B)], 3, 27)], U)
    S.sig_top = text_sprite([([("BEYOND THE CODE", "mono", 24, MUTED)], 10, 24)], U)
    return S

PLATE_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "blender", "plates")
# (scene_start, scene_end, shot_name, brightness_factor_for_composite)
PLATE_RANGES = [(0, 6, "s1", 0.92), (6, 13, "s2", 0.85), (13, 28, "s3", 0.52),
                (28, 41, "s4", 0.30), (41, 49, "s5", 0.62), (49, 54, "s6", 0.38),
                (54, 60, "s7", 0.85)]

def load_plate(t, W, H):
    """Load the Blender-rendered background frame for story time t, resized + graded. None -> procedural bg."""
    for (a, b, shot, factor) in PLATE_RANGES:
        if (a <= t < b) or (b == 60 and t >= a):
            local = int((t - a) * 30) + 1
            path = os.path.join(PLATE_ROOT, shot, f"frame_{local:04d}.png")
            if not os.path.exists(path):
                return None
            im = Image.open(path).convert("RGB")
            if im.size != (W, H):
                im = im.resize((W, H), Image.LANCZOS)
            if factor != 1.0:
                im = ImageEnhance.Brightness(im).enhance(factor)
            return im
    return None

# ---------------------------------------------------------------- frame rendering
SCENE_BOUNDS = [0, 6, 13, 28, 41, 49, 54, 60]

def particle_offsets(total_frames, fps, U):
    speeds = {0: 10, 1: 38, 2: 18, 3: 10, 4: 14, 5: 8, 6: -12}
    vel = np.zeros(total_frames)
    for idx in range(total_frames):
        t = idx / fps
        for s in range(7):
            if SCENE_BOUNDS[s] <= t < SCENE_BOUNDS[s + 1]:
                vel[idx] = speeds[s] * U
                break
    return np.cumsum(vel / fps)

def draw_letters(frame, chars, meta, cx, cy, t, t0, stagger, dur, U, center=True):
    lh, total_w, pad = meta[1], meta[2], meta[3]
    x_cursor = cx - total_w / 2 if center else cx
    for i, (spr, alpha, xoff, w) in enumerate(chars):
        if spr is None:
            continue
        f = smooth(t0 + i * stagger, t0 + i * stagger + dur, t)
        rise = (1 - ease_out(f)) * 34 * U
        paste_faded(frame, spr, x_cursor + xoff, cy + rise, f)

def render_frame(S, t, off_far, off_near, plate=None):
    W, H, U = S.W, S.H, S.U
    frame = plate.copy() if plate is not None else S.bg.copy()
    M = S.M
    # particle depth layers (global continuity; alpha envelopes per scene)
    early = clamp(t / 2.2)  # emerge from darkness
    far_a = 0.25 + 0.75 * early
    if t > 54:
        far_a *= 1 - 0.25 * smooth(58, 60, t)
    near_a = (0.35 + 0.65 * early)
    if t > 54:
        near_a *= 1 - 0.2 * smooth(58, 60, t)
    if plate is not None:
        far_a *= 0.45
        near_a *= 0.5
    fx = int(off_far % (2 * M + 1))
    frame.paste(S.p_far, (-fx, -int(M * 0.4)), faded_mask(S.p_far, far_a) if far_a < 0.999 else S.p_far.getchannel("A"))
    nx = int(off_near % (2 * M + 1))
    frame.paste(S.p_near, (-nx, -int(M * 0.6)), faded_mask(S.p_near, near_a) if near_a < 0.999 else S.p_near.getchannel("A"))
    # orb glow drift
    orb_f = 0.35 + 0.25 * math.sin(t * 0.23) + (0.35 if 54 <= t < 60 else 0.0)
    ox = W * (0.68 + 0.06 * math.sin(t * 0.11)) - S.orb.width / 2
    oy = H * (0.30 + 0.05 * math.cos(t * 0.09)) - S.orb.height / 2
    orb = S.orb_cool if 13 <= t < 28 else (S.orb_amber if 41 <= t < 49 else S.orb)
    paste_faded(frame, orb, ox, oy, clamp(orb_f) * early)
    # beam sweeps
    for (bs, be) in [(0.8, 5.2), (6.6, 11.5), (54.5, 59.5)]:
        if bs <= t <= be:
            f = (t - bs) / (be - bs)
            bx = lerp(-S.beam.width * 0.4, W - S.beam.width * 0.4, ease_out(f))
            ba = math.sin(f * math.pi) * 0.8 * early
            paste_faded(frame, S.beam, bx, -S.beam.height * 0.18, ba)

    if t < 2.2:  # emerge from black
        k = 1 - 0.96 * ease_out(clamp(t / 2.2))
        if k > 0.02:
            frame = Image.blend(S.black.copy(), frame, 1 - k) if False else Image.blend(frame, S.black, k)

    if t < 6:
        # SCENE 1 (0-6s) — Grand Introduction: monumental name materialising through light
        fog_f = alpha_env(t, 0.3, 1.8, 5.2, 6.0)
        paste_faded(frame, S.fog1, W * 0.06 + int(math.sin(t * 0.16) * 60 * U), H * 0.30, fog_f * 0.85)
        paste_faded(frame, S.fog2, W * 0.34 + int(math.cos(t * 0.11) * 80 * U), H * 0.52, fog_f * 0.6)
        _block_h = S.name1_meta[1] * 0.92 + S.name2_meta[1]
        _y0 = max(H * 0.08, (H - _block_h) / 2 - 26 * U)
        _y2 = _y0 + S.name1_meta[1] * 0.92
        _rule_y = _y2 + S.name2_meta[1] * 0.86
        draw_letters(frame, S.name1_chars, S.name1_meta, W * 0.5, _y0, t, 1.5, 0.13, 0.8, U)
        draw_letters(frame, S.name2_chars, S.name2_meta, W * 0.5, _y2, t, 2.4, 0.13, 0.8, U)
        rule_f = smooth(4.1, 4.9, t)
        if rule_f > 0:
            rw = int(340 * U * rule_f)
            d = ImageDraw.Draw(frame)
            d.rectangle([W / 2 - rw / 2, _rule_y, W / 2 + rw / 2, _rule_y + max(2, int(3 * U))], fill=CHAMP)
        sf = alpha_env(t, 4.8, 5.4, 5.7, 6.0)
        paste_faded(frame, S.s1_sub, W / 2 - S.s1_sub.width / 2, _rule_y + 34 * U, sf)

    elif t < 13:
        # SCENE 2 (6-13s) — The Developer: portrait push-in right, monumental role left
        draw_orbit_rings(frame, W * 0.815, H * 0.42, W * 0.155, H * 0.33, t, U)
        lt2 = clamp((t - 6.0) / 7.0)
        var = S.portrait_vars[min(12, int(lt2 * 12.99))]
        pf = alpha_env(t, 6.3, 7.6, 12.2, 13.0)
        driftx = lerp(24 * U, -8 * U, ease_out(lt2))
        px = W * 0.815 - var.width / 2 + driftx
        py = H * 0.12 - var.height * 0.02 + (1 - ease_out(clamp((t - 6.3) / 1.6))) * 16 * U
        paste_faded(frame, var, px, py, pf)
        cap_f = alpha_env(t, 10.2, 11.2, 12.2, 13.0)
        paste_faded(frame, S.portrait_caption, px + (var.width - S.portrait_caption.width) / 2, py + var.height + 4 * U, cap_f)
        intro_f = alpha_env(t, 6.2, 7.2, 12.4, 13.0)
        paste_faded(frame, S.intro_line, W * 0.075, H * 0.255, intro_f)
        r1_f = alpha_env(t, 7.2, 8.4, 12.4, 13.0)
        paste_faded(frame, S.role_line1, W * 0.075, H * 0.325 + (1 - ease_out(smooth(7.2, 8.4, t))) * 26 * U, r1_f)
        r2_f = alpha_env(t, 8.2, 9.6, 12.4, 13.0)
        y_r2 = H * 0.325 + S.role_line1.height + 6 * U
        paste_faded(frame, S.role_line2, W * 0.075, y_r2 + (1 - ease_out(smooth(8.2, 9.6, t))) * 26 * U, r2_f)
        ry2 = y_r2 + S.role_line2.height + 22 * U
        rule_f2 = smooth(9.8, 10.8, t)
        if rule_f2 > 0:
            rw2 = int(300 * U * rule_f2)
            d = ImageDraw.Draw(frame)
            d.rectangle([W * 0.075, ry2, W * 0.075 + rw2, ry2 + max(2, int(3 * U))], fill=CHAMP)
        tag_f = alpha_env(t, 10.8, 11.8, 12.6, 13.0)
        paste_faded(frame, S.tagline_wrap, W * 0.075, ry2 + 30 * U + (1 - ease_out(smooth(10.8, 11.8, t))) * 20 * U, tag_f)

    elif t < 28:
        # SCENE 3 (13-28s) — My Technical World: code environments, then 12 skills one by one
        lt = t - 13
        strips_cfg = [(0, W * 0.045, 26, -1), (1, W * 0.52, 44, 1), (2, W * 0.16, 64, -1)]
        band_intro = smooth(13, 14.2, t) * (1 - smooth(14.9, 15.7, t))
        band_skill = smooth(15.2, 16.0, t) * (1 - smooth(27.2, 28.0, t))
        band_f = max(band_intro, band_skill * 0.32)
        if band_f > 0.01:
            for si, x0, speed, direction in strips_cfg:
                strip, tile_h = S.strips[si]
                y0 = H * 0.04 if si != 1 else H * 0.02
                off = int((lt * speed * U * direction) % tile_h)
                for yy in [y0 - off, y0 - off + tile_h, y0 - off + 2 * tile_h]:
                    if yy < H and yy + strip.height > 0:
                        paste_faded(frame, strip, x0, yy, band_f * (0.9 if si == 1 else 0.75))
            paste_faded(frame, S.constellation, 0, 0, band_f * (0.35 + 0.15 * math.sin(t * 1.4)))
        mf = alpha_env(t, 13.6, 14.8, 15.0, 15.8)
        paste_faded(frame, S.mind_text, W * 0.075, H * 0.34 + (1 - ease_out(smooth(13.6, 14.8, t))) * 30 * U, mf)
        if t >= 15.1:
            lt_sk = t - 15.2
            paste_faded(frame, S.skills_eyebrow, W * 0.075, H * 0.10, band_skill)
            per = 12.6 / 12
            idx = min(11, int(max(0.0, lt_sk) / per))
            local = clamp((lt_sk - idx * per) / per) if lt_sk > 0 else 0.0
            name, cat, spr, zoom_vars, rot_vars, stretch_vars = S.skills[idx]
            vf = clamp(local / 0.3)
            mode = idx % 4
            xoff = 0.0
            if mode == 0:
                var = zoom_vars[min(9, int(vf * 9.99))]
            elif mode == 1:
                var = spr
                xoff = (1 - ease_out(vf)) * -300 * U
            elif mode == 2:
                var = rot_vars[min(8, int(vf * 8.99))]
            else:
                var = stretch_vars[min(8, int(vf * 8.99))]
            fade_in = smooth(idx * per - 0.2, idx * per + 0.25, lt_sk) if idx > 0 else smooth(0.0, 0.4, lt_sk)
            fade_out = 1 - smooth((idx + 1) * per - 0.2, (idx + 1) * per + 0.1, lt_sk) if idx < 11 else 1 - smooth(12.15, 12.6, lt_sk)
            f = clamp(min(fade_in, fade_out))
            cx, cy = W / 2 - var.width / 2 + xoff, H * 0.44 - var.height / 2 + (1 - ease_out(vf)) * 20 * U
            paste_faded(frame, var, cx, cy, f)
            d = ImageDraw.Draw(frame)
            tw = int(46 * U); gap = int(18 * U); total = 12 * tw + 11 * gap
            x0 = (W - total) / 2; y0 = H * 0.82
            for i in range(12):
                col = CHAMP if i <= idx else (90, 86, 78)
                d.rectangle([x0 + i * (tw + gap), y0, x0 + i * (tw + gap) + tw, y0 + max(2, int(4 * U))], fill=col)

    elif t < 41:
        # SCENE 4 (28-41s) — My Creations: one project at a time, product-reveal panels
        lt = t - 28
        per = 13.0 / 3
        idx = min(2, int(lt / per))
        local = (lt - idx * per) / per
        panel, variants, title = S.panels[idx]
        ease_local = local
        var = variants[min(12, int(ease_local * 12.99))]
        if idx == 0:
            drift = lerp(-30 * U, 30 * U, ease_local); ydrift = lerp(12 * U, -8 * U, ease_local)
        elif idx == 1:
            drift = lerp(-160 * U, 160 * U, ease_local); ydrift = 0.0
        else:
            drift = lerp(-24 * U, 24 * U, ease_local); ydrift = lerp(58 * U, -12 * U, ease_local)
        px = W / 2 - var.width / 2 + drift
        py = H * 0.115 - var.height * 0.03 + ydrift + (1 - ease_out(clamp(local / 0.18))) * 26 * U
        fin = smooth(0, 0.16, ease_local); fout = 1 - smooth(0.88, 1.0, ease_local) if idx < 2 else 1 - smooth(0.9, 1.0, ease_local * 1.02)
        pf = clamp(min(fin, fout)) if idx < 2 else clamp(fin * (1 - smooth(0.92, 1.0, ease_local)))
        # Blender plate already shows the project screenshot on a 3D screen; only fall back to the PIL panel if no plate
        if plate is None:
            paste_faded(frame, var, px, py, pf)
        paste_faded(frame, S.creations_eyebrow, W * 0.075, H * 0.045, alpha_env(t, 28, 28.8, 40.4, 41))
        s0 = 28 + idx * per
        if idx < 2:
            tf = alpha_env(t, s0 + 0.3, s0 + 1.1, s0 + per - 0.5, s0 + per - 0.05)
        else:
            tf = alpha_env(t, s0 + 0.3, s0 + 1.1, 40.4, 41)
        paste_faded(frame, title, W * 0.075, H * 0.665 + (1 - ease_out(smooth(s0 + 0.3, s0 + 1.1, t))) * 24 * U, tf)

    elif t < 49:
        # SCENE 5 (41-49s) — My Educational Journey: MCA first, then B.Sc. MPC
        paste_faded(frame, S.journey_eyebrow, W * 0.075, H * 0.10, alpha_env(t, 41, 41.8, 48.4, 49))
        paste_faded(frame, S.edu_ghost1, W * 0.705, H * 0.21, alpha_env(t, 42.6, 43.8, 48.4, 49) * 0.20)
        paste_faded(frame, S.edu_ghost2, W * 0.705, H * 0.56, alpha_env(t, 45.2, 46.4, 48.4, 49) * 0.20)
        grow = smooth(41.4, 44.5, t)
        if grow > 0:
            d = ImageDraw.Draw(frame)
            def path_x(frac):
                return W * 0.665 + math.sin(frac * 9.0) * W * 0.012
            y_start, y_end = H * 0.20, H * 0.20 + H * 0.52 * grow
            steps = 46
            pts = [(path_x((y_start + (y_end - y_start) * i / steps - H * 0.20) / (H * 0.52)),
                    y_start + (y_end - y_start) * i / steps) for i in range(steps + 1)]
            d.line(pts, fill=(148, 122, 76), width=max(1, int(3 * U)))
            hx, hy = pts[-1]
            hr = int(8 * U)
            d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=CHAMP_B)
            for frac, m_time in [(0.30, 42.8), (0.72, 45.8)]:
                if t >= m_time:
                    mx, my = path_x(frac), H * (0.20 + 0.52 * frac)
                    rr = int(16 * U)
                    d.ellipse([mx - rr, my - rr, mx + rr, my + rr], outline=CHAMP, width=max(1, int(3 * U)))
                    r2 = int(6 * U)
                    d.ellipse([mx - r2, my - r2, mx + r2, my + r2], fill=CHAMP_B)
        f_mca = alpha_env(t, 41.8, 43.0, 48.4, 49)
        paste_faded(frame, S.j_mca, W * 0.075, H * 0.205 + (1 - ease_out(smooth(41.8, 43.0, t))) * 26 * U, f_mca)
        f_bsc = alpha_env(t, 45.4, 46.6, 48.4, 49)
        paste_faded(frame, S.j_bsc, W * 0.075, H * 0.545 + (1 - ease_out(smooth(45.4, 46.6, t))) * 26 * U, f_bsc)

    elif t < 54:
        # SCENE 6 (49-54s) — My Learning Journey: Infosys topic cards one by one
        paste_faded(frame, S.learn_eyebrow, W * 0.075, H * 0.10, alpha_env(t, 49, 49.7, 53.4, 54))
        head_f = alpha_env(t, 49.4, 50.3, 53.4, 54)
        paste_faded(frame, S.learn_head, W / 2 - S.learn_head.width / 2, H * 0.185 + (1 - ease_out(smooth(49.4, 50.3, t))) * 20 * U, head_f)
        card_w = W * 0.195; card_h = H * 0.40; gap = W * 0.028
        total_w = 4 * card_w + 3 * gap
        x_card0 = (W - total_w) / 2; y_card0 = H * 0.37
        for i, (num, names) in enumerate(S.learn_cards):
            ff = alpha_env(t, 50.0 + i * 0.65, 50.7 + i * 0.65, 53.4, 54)
            if ff <= 0.003:
                continue
            x = x_card0 + i * (card_w + gap)
            d = ImageDraw.Draw(frame)
            border_col = (int(80 + 120 * ff), int(68 + 93 * ff), int(55 + 35 * ff))
            d.rounded_rectangle([x, y_card0, x + card_w, y_card0 + card_h], radius=int(16 * U), fill=(15, 15, 17), outline=border_col, width=max(1, int(2 * U)))
            d.rectangle([x + card_w * 0.16, y_card0 + int(24 * U), x + card_w * 0.16 + int(34 * U), y_card0 + int(28 * U)], fill=CHAMP if ff > 0.5 else (90, 86, 78))
            rise_c = (1 - ease_out(smooth(50.0 + i * 0.65, 50.7 + i * 0.65, t))) * 18 * U
            paste_faded(frame, num, x + (card_w - num.width) / 2, y_card0 + int(48 * U) + rise_c, ff)
            paste_faded(frame, names, x + (card_w - names.width) / 2, y_card0 + card_h / 2 - names.height / 2 + rise_c, ff)

    else:
        # SCENE 7 (54-60s) — The Final Signature
        paste_faded(frame, S.sig_top, W / 2 - S.sig_top.width / 2, H * 0.165, alpha_env(t, 54.2, 55.0, 59.4, 60.0))
        draw_orbit_rings(frame, W / 2, H * 0.295 + S.sig1_meta[1] * 0.45, W * 0.43, H * 0.33, t, U, reverse=True)
        _ny = H * 0.295
        draw_letters(frame, S.sig1_chars, S.sig1_meta, W * 0.5, _ny, t, 54.5, 0.07, 0.7, U)
        _ry = _ny + S.sig1_meta[1] * 0.95
        rule_f = smooth(56.3, 56.9, t)
        if rule_f > 0:
            rw = int(300 * U * rule_f)
            d = ImageDraw.Draw(frame)
            d.rectangle([W / 2 - rw / 2, _ry, W / 2 + rw / 2, _ry + max(2, int(3 * U))], fill=CHAMP)
        _role_y = _ry + 28 * U
        paste_faded(frame, S.sig_role, W / 2 - S.sig_role.width / 2, _role_y, alpha_env(t, 56.9, 57.5, 59.4, 60.0))
        _tag_y = _role_y + S.sig_role.height + 26 * U
        paste_faded(frame, S.sig_tag, W / 2 - S.sig_tag.width / 2, _tag_y + (1 - ease_out(smooth(57.4, 58.0, t))) * 16 * U, alpha_env(t, 57.4, 58.0, 59.4, 60.0))
        _gh_y = _tag_y + S.sig_tag.height + 30 * U
        paste_faded(frame, S.sig_github, W / 2 - S.sig_github.width / 2, _gh_y, alpha_env(t, 58.0, 58.6, 59.5, 60.0))
    return frame

# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true", help="1280x720 QC render")
    ap.add_argument("--width", type=int, default=3840)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--crf", type=int, default=20)
    ap.add_argument("--preset", default="fast")
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    W = 1280 if args.preview else args.width
    H = int(W * 9 / 16)
    fps = args.fps
    U = W / 1280.0
    out = args.out or os.path.join(ROOT, "film-production", "preview_blender.mp4" if args.preview else "Pavan_Kalyan_Blender_Cinematic_Film.mp4")
    work = os.path.dirname(os.path.abspath(out))
    os.makedirs(work, exist_ok=True)

    t0 = time.time()
    print(f"[build] sprites {W}x{H} U={U:.2f} ...", flush=True)
    S = build_sprites(W, H, U)
    print(f"[build] sprites done in {time.time()-t0:.1f}s", flush=True)

    wav_path = os.path.join(work, "_score.wav")
    make_audio(wav_path)
    print("[build] audio synthesized", flush=True)

    total = int(60 * fps)
    offs = particle_offsets(total, fps, U) * 2.2  # near layer multiplier base
    off_far = offs / 2.2
    off_near = offs

    cmd = ["ffmpeg", "-y", "-v", "error",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
           "-i", wav_path,
           "-map", "0:v", "-map", "1:a",
           "-vf", "noise=alls=6:allf=t,eq=saturation=1.05:contrast=1.03",
           "-c:v", "libx264", "-preset", args.preset, "-crf", str(args.crf), "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
           "-shortest", out]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    t0 = time.time()
    try:
        for i in range(total):
            t = i / fps
            plate = load_plate(t, W, H)
            frame = render_frame(S, t, float(off_far[i]), float(off_near[i]), plate=plate)
            proc.stdin.write(frame.tobytes())
            if i % 150 == 0 or i == total - 1:
                el = time.time() - t0
                print(f"[render] frame {i}/{total} t={t:.1f}s elapsed={el:.0f}s eta={el/max(1,i)*(total-i):.0f}s", flush=True)
    except BrokenPipeError:
        err = proc.stderr.read().decode(errors="ignore")
        print("ffmpeg pipe broke:\n", err, file=sys.stderr)
        sys.exit(1)
    proc.stdin.close()
    err = proc.stderr.read().decode(errors="ignore")
    proc.wait()
    if err.strip():
        print("[ffmpeg]", err[:2000], file=sys.stderr)
    if proc.returncode != 0:
        print(f"[fatal] ffmpeg exited {proc.returncode}", file=sys.stderr)
        sys.exit(proc.returncode)
    try:
        os.remove(wav_path)
    except OSError:
        pass
    print(f"[done] {out} in {time.time()-t0:.0f}s", flush=True)

if __name__ == "__main__":
    main()
