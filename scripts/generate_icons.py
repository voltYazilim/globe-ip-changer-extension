#!/usr/bin/env python3
"""Generate crisp cosmic 3D dotted-globe icons (16, 32, 48, 128 px) for HasProxy Globe IP Changer."""

import json
import math
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT / "icons"
ICONS_DIR.mkdir(parents=True, exist_ok=True)


def load_land_dots():
    src = (ROOT / "src" / "globe-dots.js").read_text(encoding="utf-8")
    m = re.search(r"const\s+LAND_DOTS\s*=\s*(\[[^\]]+\])", src)
    if not m:
        raise RuntimeError("Could not parse LAND_DOTS from src/globe-dots.js")
    arr = json.loads(m.group(1))
    return [(arr[i], arr[i + 1]) for i in range(0, len(arr), 2)]


LAND_COORDS = load_land_dots()


def project_sphere(lat_deg, lon_deg, rot_lon, rot_lat, cx, cy, r):
    la = math.radians(lat_deg)
    lo = math.radians(lon_deg)
    vx = math.cos(la) * math.sin(lo)
    vy = math.sin(la)
    vz = math.cos(la) * math.cos(lo)

    cl = math.cos(math.radians(-rot_lon))
    sl = math.sin(math.radians(-rot_lon))
    x = vx * cl + vz * sl
    z = -vx * sl + vz * cl
    y = vy

    ca = math.cos(math.radians(rot_lat))
    sa = math.sin(math.radians(rot_lat))
    y2 = y * ca - z * sa
    z2 = y * sa + z * ca
    return cx + x * r, cy - y2 * r, z2


def render_icon(size: int) -> Image.Image:
    scale = 4
    S = size * scale
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # 1. Cosmic rounded-square background with radial glow
    bg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = bg.load()
    cx, cy = S * 0.5, S * 0.5
    for y in range(S):
        for x in range(S):
            dx = (x - cx) / (S * 0.52)
            dy = (y - cy * 0.72) / (S * 0.52)
            d = min(1.0, math.hypot(dx, dy))
            if d < 0.55:
                f = d / 0.55
                r = int(26 * (1 - f) + 10 * f)
                g = int(38 * (1 - f) + 14 * f)
                b = int(108 * (1 - f) + 42 * f)
            else:
                f = (d - 0.55) / 0.45
                r = int(10 * (1 - f) + 4 * f)
                g = int(14 * (1 - f) + 6 * f)
                b = int(42 * (1 - f) + 18 * f)
            px[x, y] = (r, g, b, 255)

    mask = Image.new("L", (S, S), 0)
    mdraw = ImageDraw.Draw(mask)
    pad = int(S * 0.05)
    radius = int(S * 0.23)
    mdraw.rounded_rectangle([pad, pad, S - pad - 1, S - pad - 1], radius=radius, fill=255)
    img.paste(bg, (0, 0), mask)

    # Subtle outer rim on squircle
    rim = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(rim).rounded_rectangle(
        [pad, pad, S - pad - 1, S - pad - 1],
        radius=radius,
        outline=(110, 190, 255, 76),
        width=max(2, int(S * 0.014)),
    )
    img = Image.alpha_composite(img, rim)

    # 2. Atmospheric cyan halo behind globe
    R = S * 0.345
    halo = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse(
        [cx - R * 1.14, cy - R * 1.14, cx + R * 1.14, cy + R * 1.14],
        fill=(79, 243, 255, 105),
    )
    halo = halo.filter(ImageFilter.GaussianBlur(radius=S * 0.068))
    img = Image.alpha_composite(img, halo)

    # 3. Globe body radial gradient sphere
    sphere = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    spx = sphere.load()
    lx, ly = cx - R * 0.34, cy - R * 0.40
    for y in range(int(cy - R - 2), int(cy + R + 3)):
        if y < 0 or y >= S:
            continue
        for x in range(int(cx - R - 2), int(cx + R + 3)):
            if x < 0 or x >= S:
                continue
            dist = math.hypot(x - cx, y - cy)
            if dist <= R:
                ld = min(1.0, math.hypot(x - lx, y - ly) / (R * 1.48))
                r = int(38 * (1 - ld) + 7 * ld)
                g = int(62 * (1 - ld) + 11 * ld)
                b = int(160 * (1 - ld) + 40 * ld)
                alpha = 255 if dist < R - 1.5 else max(0, min(255, int((R - dist) / 1.5 * 255)))
                spx[x, y] = (r, g, b, alpha)
    img = Image.alpha_composite(img, sphere)

    # 4. Subtle luminous latitude & longitude arcs clipped to sphere
    grid = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(grid)
    stroke_w = max(2, int(S * 0.013))
    for lat_frac in (-0.46, 0.0, 0.46):
        y_off = cy + lat_frac * R
        rx = R * math.sqrt(max(0.05, 1.0 - lat_frac * lat_frac))
        ry = rx * 0.25
        gdraw.ellipse(
            [cx - rx, y_off - ry, cx + rx, y_off + ry],
            outline=(110, 210, 255, 86 if lat_frac == 0.0 else 56),
            width=stroke_w,
        )
    for lon_scale in (0.38, 0.74):
        rx = R * lon_scale
        gdraw.ellipse(
            [cx - rx, cy - R, cx + rx, cy + R],
            outline=(110, 210, 255, 66),
            width=stroke_w,
        )
    smask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(smask).ellipse([cx - R, cy - R, cx + R, cy + R], fill=255)
    grid_clipped = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    grid_clipped.paste(grid, (0, 0), smask)
    img = Image.alpha_composite(img, grid_clipped)

    # 5. Real Natural Earth dotted landmass (centered on Europe/Atlantic/Africa)
    rot_lon, rot_lat = -12.0, 24.0
    dots = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ddraw = ImageDraw.Draw(dots)
    dot_r = max(1.4, S * 0.0088)
    for lat, lon in LAND_COORDS:
        px_x, px_y, z = project_sphere(lat, lon, rot_lon, rot_lat, cx, cy, R * 0.965)
        if z <= 0.04:
            continue
        a = int((0.24 + 0.76 * z) * 245)
        ddraw.ellipse(
            [px_x - dot_r, px_y - dot_r, px_x + dot_r, px_y + dot_r],
            fill=(132, 242, 255, a),
        )
    img = Image.alpha_composite(img, dots)

    # 6. Tapered pink-to-cyan flight arc from New York to Frankfurt
    orig_xy = project_sphere(39.0, -74.0, rot_lon, rot_lat, cx, cy, R * 0.96)
    dest_xy = project_sphere(50.5, 9.0, rot_lon, rot_lat, cx, cy, R * 0.96)
    p0 = (orig_xy[0], orig_xy[1])
    p2 = (dest_xy[0], dest_xy[1])
    # Arch control point lifting above the midpoint
    mid_x = (p0[0] + p2[0]) * 0.5
    mid_y = (p0[1] + p2[1]) * 0.5 - R * 0.44
    p1 = (mid_x, mid_y)

    arc_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    adraw = ImageDraw.Draw(arc_layer)
    steps = 64
    for i in range(steps + 1):
        t = i / steps
        mt = 1 - t
        qx = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0]
        qy = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]
        r_c = int(255 * (1 - t) + 79 * t)
        g_c = int(79 * (1 - t) + 243 * t)
        b_c = int(216 * (1 - t) + 255 * t)
        # Smooth taper from 0.45x to 1.0x along the flight path
        rad_seg = S * (0.0085 + 0.0075 * math.sin(t * math.pi * 0.85))
        adraw.ellipse(
            [qx - rad_seg, qy - rad_seg, qx + rad_seg, qy + rad_seg],
            fill=(r_c, g_c, b_c, 245),
        )
    # Soft origin pink node
    o_r = S * 0.022
    adraw.ellipse([p0[0] - o_r, p0[1] - o_r, p0[0] + o_r, p0[1] + o_r], fill=(255, 110, 228, 255))

    arc_glow = arc_layer.filter(ImageFilter.GaussianBlur(radius=S * 0.018))
    img = Image.alpha_composite(img, arc_glow)
    img = Image.alpha_composite(img, arc_layer)

    # 7. Crisp outer cyan globe rim
    grim = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(grim).ellipse(
        [cx - R, cy - R, cx + R, cy + R],
        outline=(79, 243, 255, 200),
        width=max(2, int(S * 0.017)),
    )
    img = Image.alpha_composite(img, grim)

    # 8. Bright cyan pulsing destination beacon pin at Frankfurt
    bx, by = p2
    beacon_glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gr = S * 0.115
    ImageDraw.Draw(beacon_glow).ellipse([bx - gr, by - gr, bx + gr, by + gr], fill=(79, 243, 255, 235))
    beacon_glow = beacon_glow.filter(ImageFilter.GaussianBlur(radius=S * 0.042))
    img = Image.alpha_composite(img, beacon_glow)

    pin = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    pdraw = ImageDraw.Draw(pin)
    ring_r = S * 0.092
    pdraw.ellipse(
        [bx - ring_r, by - ring_r, bx + ring_r, by + ring_r],
        outline=(79, 243, 255, 225),
        width=max(2, int(S * 0.016)),
    )
    core_r = S * 0.046
    pdraw.ellipse(
        [bx - core_r, by - core_r, bx + core_r, by + core_r],
        fill=(255, 255, 255, 255),
        outline=(79, 243, 255, 255),
        width=max(1, int(S * 0.01)),
    )
    img = Image.alpha_composite(img, pin)

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main():
    master = render_icon(128)
    for sz in (128, 48, 32, 16):
        out = master if sz == 128 else master.resize((sz, sz), Image.Resampling.LANCZOS)
        p = ICONS_DIR / f"icon-{sz}.png"
        out.save(p, format="PNG", optimize=True)
        print(f"Wrote {p} ({p.stat().st_size} bytes, {out.size}, {out.mode})")


if __name__ == "__main__":
    main()
