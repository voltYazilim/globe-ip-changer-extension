#!/usr/bin/env python3
"""
1. Serve dist/chrome/ over localhost and run Playwright interactive tests + live 2x Retina captures
   of popup.html (Connected 3D Globe view + Settings Sheet view).
2. Composite 24-bit RGB (no alpha) store assets:
   - store-assets/screenshot-1280x800.png
   - store-assets/promo-tile-440x280.png
"""

import functools
import http.server
import json
import math
import re
import socketserver
import threading
import time
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST_CHROME = ROOT / "dist" / "chrome"
ASSETS_DIR = ROOT / "store-assets"
ICONS_DIR = ROOT / "icons"
TMP_DIR = ROOT / "dist" / "_preview"

ASSETS_DIR.mkdir(parents=True, exist_ok=True)
TMP_DIR.mkdir(parents=True, exist_ok=True)

FONT_BOLD = "C:/Windows/Fonts/segoeuib.ttf"
FONT_REG = "C:/Windows/Fonts/segoeui.ttf"
FONT_SEMI = "C:/Windows/Fonts/segoeuisl.ttf"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_local_server(directory: Path):
    handler = functools.partial(QuietHandler, directory=str(directory))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def capture_and_test_ui():
    httpd, port = start_local_server(DIST_CHROME)
    url = f"http://127.0.0.1:{port}/popup.html"
    popup_shot = TMP_DIR / "popup_connected_2x.png"
    settings_shot = TMP_DIR / "popup_settings_2x.png"
    firstrun_shot = TMP_DIR / "popup_firstrun_2x.png"

    mock_connected_js = """
    (() => {
      const now = Date.now();
      let mockState = {
        ok: true,
        connected: true,
        configured: true,
        webrtcActive: true,
        browser: "chrome",
        country: "de",
        session: "k9X4mP2q",
        port: 10248,
        lastChange: now - 120000,
        ipInfo: {
          ip: "185.199.108.42",
          countryCode: "DE",
          country: "Germany",
          city: "Frankfurt",
          region: "Hesse",
          asn: "AS3320",
          isp: "Deutsche Telekom",
          timezone: "Europe/Berlin"
        },
        history: [
          { ip: "185.199.108.42", countryCode: "DE", country: "Germany", time: now - 120000 },
          { ip: "104.28.14.91", countryCode: "US", country: "United States", time: now - 540000 },
          { ip: "145.131.22.18", countryCode: "NL", country: "Netherlands", time: now - 1180000 },
          { ip: "133.106.54.77", countryCode: "JP", country: "Japan", time: now - 2100000 }
        ],
        config: {
          preset: "hasproxy_res",
          host: "p1.hasproxy.com",
          portMin: 10001,
          portMax: 10500,
          scheme: "http",
          username: "hasproxy_user",
          userBase: "",
          password: "demo-secret-value",
          lifetimeMin: 10,
          bypassList: "localhost, 127.0.0.1",
          webrtcGuard: true,
          lang: "en"
        }
      };

      window.chrome = {
        runtime: {
          sendMessage: async (msg) => {
            if (msg.cmd === "status") return structuredClone(mockState);
            if (msg.cmd === "saveConfig") {
              mockState.config = { ...mockState.config, ...msg.config };
              return { ok: true, config: mockState.config, info: mockState.ipInfo };
            }
            if (msg.cmd === "setCountry") {
              mockState.country = msg.country || "";
              return { ok: true, info: mockState.ipInfo };
            }
            if (msg.cmd === "disconnect") {
              mockState.connected = false;
              mockState.ipInfo = null;
              mockState.webrtcActive = false;
              return { ok: true };
            }
            return { ok: true, info: mockState.ipInfo };
          }
        }
      };
    })();
    """

    mock_firstrun_js = """
    (() => {
      window.chrome = {
        runtime: {
          sendMessage: async (msg) => {
            if (msg.cmd === "status") {
              return {
                ok: true,
                connected: false,
                configured: false,
                webrtcActive: false,
                browser: "chrome",
                country: "",
                session: null,
                port: null,
                lastChange: null,
                ipInfo: null,
                history: [],
                config: {
                  preset: "hasproxy_res",
                  host: "p1.hasproxy.com",
                  portMin: 10001,
                  portMax: 10500,
                  scheme: "http",
                  username: "",
                  userBase: "",
                  password: "",
                  lifetimeMin: 10,
                  bypassList: "localhost, 127.0.0.1",
                  webrtcGuard: true,
                  lang: "en"
                }
              };
            }
            return { ok: false, needsSetup: true };
          }
        }
      };
    })();
    """

    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            # --- Session 1: Connected State + Settings + Interactive Checks ---
            ctx = browser.new_context(
                viewport={"width": 340, "height": 560},
                device_scale_factor=2,
                locale="en-US",
            )
            page = ctx.new_page()
            page.on("pageerror", lambda err: errors.append(f"pageerror: {err}"))
            page.on("console", lambda m: errors.append(f"console.error: {m.text}") if m.type == "error" else None)
            page.add_init_script(mock_connected_js)
            page.goto(url, wait_until="networkidle")

            # Wait for IP reveal & globe to settle smoothly on Germany (Frankfurt)
            page.wait_for_timeout(2400)

            assert page.locator("#ip").inner_text().strip() == "185.199.108.42"
            assert page.locator("#country").inner_text().strip() == "Germany"
            assert page.locator("#asn").inner_text().strip() == "AS3320"
            assert page.locator("#isp").inner_text().strip() == "Deutsche Telekom"
            assert page.locator("#webrtcBadge").is_visible(), "WebRTC badge should be visible when active"
            assert page.locator("#stateTxt").inner_text().strip() == "Connected"

            page.screenshot(path=str(popup_shot))
            print(f"  [CAPTURED] {popup_shot.name}")

            # Open Settings sheet and capture clean default view
            page.click("#openSettings")
            page.wait_for_timeout(320)
            assert page.locator("#settingsSheet").evaluate("el => el.classList.contains('open')")
            page.screenshot(path=str(settings_shot))
            print(f"  [CAPTURED] {settings_shot.name}")

            # Test Chrome SOCKS5 hint
            page.click('#presetSchemeSeg button[data-scheme="socks5"]')
            assert page.locator("#socksHint").is_visible(), "Chrome SOCKS5 hint must appear"
            page.click('#presetSchemeSeg button[data-scheme="http"]')
            assert not page.locator("#socksHint").is_visible(), "Chrome SOCKS5 hint must hide on HTTP"

            # Test Custom preset fields + {user} dynamic field
            page.select_option("#cfgPreset", "custom")
            assert page.locator("#customFields").is_visible()
            assert page.locator("#tplHint").is_visible()
            page.fill("#cfgUser", "{user}-country-{country}-session-{session}")
            assert page.locator("#userBaseField").is_visible()

            # Test live Turkish switch
            page.click('#langSeg button[data-lang="tr"]')
            assert page.locator("#cfgTitle").inner_text().strip() == "Proxy Ayarları"
            assert page.locator("#lblWebrtc").inner_text().strip() == "WebRTC Sızıntı Koruması"

            # Close Settings & test bilingual Country Picker aliases
            page.click("#closeSettings")
            page.wait_for_timeout(150)
            page.click("#picker")
            page.fill("#q", "uk")
            assert page.locator('#list button[data-cc="gb"]').count() == 1
            page.fill("#q", "hollanda")
            assert page.locator('#list button[data-cc="nl"]').count() == 1
            page.fill("#q", "almanya")
            assert page.locator('#list button[data-cc="de"]').count() == 1
            page.click("#closeSheet")

            # Test History Sheet
            page.click("#openHist")
            assert page.locator("#histList .hrow").count() == 4
            page.click("#closeHist")
            ctx.close()

            # --- Session 2: First-Run Setup Required State ---
            ctx2 = browser.new_context(
                viewport={"width": 340, "height": 560},
                device_scale_factor=2,
                locale="en-US",
            )
            page2 = ctx2.new_page()
            page2.on("pageerror", lambda err: errors.append(f"firstrun pageerror: {err}"))
            page2.add_init_script(mock_firstrun_js)
            page2.goto(url, wait_until="networkidle")
            page2.wait_for_timeout(600)
            assert page2.locator("#ip").inner_text().strip() == "Setup Required"
            assert page2.locator("#country").inner_text().strip() == "Configure proxy in Settings"
            assert not page2.locator("#webrtcBadge").is_visible()
            page2.screenshot(path=str(firstrun_shot))
            # Clicking Power opens Settings sheet automatically
            page2.click("#toggle")
            page2.wait_for_timeout(200)
            assert page2.locator("#settingsSheet").evaluate("el => el.classList.contains('open')")
            ctx2.close()
            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        raise RuntimeError("Playwright errors encountered:\n" + "\n".join(errors))
    print("  [OK] All Playwright interactive assertions passed with 0 console/page errors")
    return popup_shot, settings_shot, firstrun_shot


def make_cosmic_canvas(w: int, h: int, glow_centers=None) -> Image.Image:
    """Create a rich dark cosmic background matching the extension palette."""
    # Render low-res smooth radial gradient then upscale cleanly for instant speed & zero banding
    sw, sh = w // 4, h // 4
    grad = Image.new("RGB", (sw, sh))
    px = grad.load()
    for y in range(sh):
        ny = y / sh
        for x in range(sw):
            nx = x / sw
            # Base cosmic navy gradient
            d_main = math.hypot((nx - 0.72) * 1.15, (ny - 0.42) * 1.05)
            f = max(0.0, 1.0 - d_main / 1.15)
            f2 = f * f
            r = int(5 + 18 * f2)
            g = int(7 + 24 * f2)
            b = int(17 + 68 * f2)
            px[x, y] = (r, g, b)

    canvas = grad.resize((w, h), Image.Resampling.BICUBIC).convert("RGBA")

    # Ambient nebula glows
    if glow_centers:
        for gx, gy, rad, color in glow_centers:
            layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            ImageDraw.Draw(layer).ellipse([gx - rad, gy - rad, gx + rad, gy + rad], fill=color)
            layer = layer.filter(ImageFilter.GaussianBlur(radius=rad * 0.55))
            canvas = Image.alpha_composite(canvas, layer)

    # Crisp subtle stars
    stars = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(stars)
    seed_pts = [
        (0.06, 0.11, 1.5, 160), (0.14, 0.05, 1.0, 110), (0.23, 0.19, 1.2, 130),
        (0.37, 0.08, 1.6, 175), (0.48, 0.15, 1.0, 95), (0.55, 0.06, 1.4, 150),
        (0.62, 0.12, 1.1, 120), (0.88, 0.07, 1.5, 165), (0.94, 0.22, 1.2, 115),
        (0.04, 0.48, 1.1, 100), (0.09, 0.84, 1.4, 140), (0.31, 0.91, 1.2, 110),
        (0.52, 0.88, 1.5, 145), (0.96, 0.78, 1.3, 135), (0.81, 0.93, 1.1, 105),
        (0.18, 0.68, 1.0, 85), (0.44, 0.41, 1.0, 90), (0.71, 0.04, 1.8, 185),
    ]
    for sx, sy, sr, sa in seed_pts:
        x0, y0 = sx * w, sy * h
        sdraw.ellipse([x0 - sr, y0 - sr, x0 + sr, y0 + sr], fill=(215, 232, 255, sa))
    canvas = Image.alpha_composite(canvas, stars)
    return canvas


def paste_framed_card(canvas: Image.Image, shot_path: Path, box_xy, target_w: int, radius: int = 20, border_rgba=(79, 243, 255, 110)):
    shot = Image.open(shot_path).convert("RGBA")
    ratio = target_w / shot.width
    target_h = int(round(shot.height * ratio))
    shot = shot.resize((target_w, target_h), Image.Resampling.LANCZOS)

    # Rounded mask
    mask = Image.new("L", (target_w, target_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, target_w - 1, target_h - 1], radius=radius, fill=255)
    card = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    card.paste(shot, (0, 0), mask)

    # Drop shadow
    pad = 48
    shadow = Image.new("RGBA", (target_w + pad * 2, target_h + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        [pad, pad + 10, pad + target_w - 1, pad + target_h + 9],
        radius=radius,
        fill=(2, 3, 12, 200),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=22))
    canvas.alpha_composite(shadow, (box_xy[0] - pad, box_xy[1] - pad))

    # Paste rounded card
    canvas.alpha_composite(card, box_xy)

    # Crisp luminous rim
    rim = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ImageDraw.Draw(rim).rounded_rectangle(
        [0, 0, target_w - 1, target_h - 1],
        radius=radius,
        outline=border_rgba,
        width=2,
    )
    canvas.alpha_composite(rim, box_xy)
    return target_w, target_h


def build_screenshot_1280x800(popup_shot: Path, settings_shot: Path) -> Path:
    W, H = 1280, 800
    canvas = make_cosmic_canvas(
        W,
        H,
        glow_centers=[
            (910, 390, 290, (79, 243, 255, 52)),
            (1080, 560, 230, (255, 79, 216, 36)),
            (220, 200, 240, (92, 108, 255, 42)),
        ],
    )
    draw = ImageDraw.Draw(canvas)

    # Fonts
    f_eyebrow = ImageFont.truetype(FONT_BOLD, 14)
    f_title = ImageFont.truetype(FONT_BOLD, 54)
    f_sub = ImageFont.truetype(FONT_REG, 20)
    f_feat_t = ImageFont.truetype(FONT_BOLD, 18)
    f_feat_d = ImageFont.truetype(FONT_REG, 14)
    f_foot = ImageFont.truetype(FONT_SEMI, 14)

    left_x = 54

    # Top eyebrow pill with extension icon (auto-sized to text width)
    icon = Image.open(ICONS_DIR / "icon-128.png").convert("RGBA").resize((30, 30), Image.Resampling.LANCZOS)
    eyebrow_txt = "CHROME & FIREFOX MV3  •  OPEN SOURCE"
    eb = draw.textbbox((0, 0), eyebrow_txt, font=f_eyebrow)
    eb_w = eb[2] - eb[0]
    pill_y = 64
    pill_w, pill_h = eb_w + 68, 38
    draw.rounded_rectangle(
        [left_x, pill_y, left_x + pill_w, pill_y + pill_h],
        radius=19,
        fill=(18, 24, 62, 195),
        outline=(79, 243, 255, 88),
        width=1,
    )
    canvas.alpha_composite(icon, (left_x + 6, pill_y + 4))
    draw.text((left_x + 44, pill_y + 10), eyebrow_txt, font=f_eyebrow, fill=(140, 235, 255, 255))

    # Main Title
    title_y = 126
    draw.text((left_x, title_y), "HasProxy Globe", font=f_title, fill=(244, 247, 255, 255))
    draw.text((left_x, title_y + 62), "IP Changer", font=f_title, fill=(79, 243, 255, 255))

    # Gradient accent bar under title
    bar_y = title_y + 136
    bar_w = 136
    for i in range(bar_w):
        f = i / max(1, bar_w - 1)
        rc = int(255 * (1 - f) + 79 * f)
        gc = int(79 * (1 - f) + 243 * f)
        bc = int(216 * (1 - f) + 255 * f)
        draw.line([(left_x + i, bar_y), (left_x + i, bar_y + 4)], fill=(rc, gc, bc, 255))

    # Tagline (wrapped cleanly)
    tag_y = bar_y + 22
    draw.text((left_x, tag_y), "One-click residential proxy switcher with", font=f_sub, fill=(176, 186, 224, 255))
    draw.text((left_x, tag_y + 29), "real-time 3D Earth telemetry & leak guard.", font=f_sub, fill=(176, 186, 224, 255))

    # 4 Crisp Feature Cards
    features = [
        ("3D Interactive Globe", "Real dotted landmass with pulsing beacon & flight arcs", (79, 243, 255)),
        ("200+ Exit Countries", "Instant bilingual EN/TR search & one-click IP rotation", (166, 128, 255)),
        ("Sticky Sessions & Auto Port Rotation", "Configurable 5m–24h sessions with cache-busting ports", (255, 96, 214)),
        ("WebRTC Leak Guard & Custom Proxies", "HasProxy presets plus any HTTP, HTTPS or SOCKS5 proxy", (79, 243, 255)),
    ]

    fy = tag_y + 82
    card_w = 468
    card_h = 68
    for title_txt, desc_txt, accent in features:
        draw.rounded_rectangle(
            [left_x, fy, left_x + card_w, fy + card_h],
            radius=14,
            fill=(14, 19, 48, 195),
            outline=(140, 165, 255, 45),
            width=1,
        )
        draw.rounded_rectangle(
            [left_x + 14, fy + 16, left_x + 19, fy + card_h - 16],
            radius=3,
            fill=accent + (255,),
        )
        draw.text((left_x + 34, fy + 12), title_txt, font=f_feat_t, fill=(242, 245, 255, 255))
        draw.text((left_x + 34, fy + 38), desc_txt, font=f_feat_d, fill=(146, 158, 200, 255))
        fy += card_h + 13

    # Subtle bottom footer
    draw.text((left_x, H - 44), "hasproxy.com  •  Zero telemetry  •  Local-only credential storage", font=f_foot, fill=(116, 128, 174, 255))

    # Right Showcase: Both crisp full live windows side-by-side with zero text clipping
    # Right card: Settings Sheet (width 312 -> height ~514) at x=934, y=144
    paste_framed_card(
        canvas,
        settings_shot,
        box_xy=(934, 144),
        target_w=312,
        radius=20,
        border_rgba=(150, 170, 255, 90),
    )

    # Front hero card: Connected 3D Globe Popup (width 356 -> height ~586) at x=556, y=106
    paste_framed_card(
        canvas,
        popup_shot,
        box_xy=(556, 106),
        target_w=356,
        radius=22,
        border_rgba=(79, 243, 255, 155),
    )

    # Save strictly as 24-bit RGB (no alpha channel!)
    out = ASSETS_DIR / "screenshot-1280x800.png"
    rgb = canvas.convert("RGB")
    rgb.save(out, format="PNG", optimize=True)
    assert rgb.size == (1280, 800) and rgb.mode == "RGB"
    print(f"  [CREATED] {out} ({out.stat().st_size:,} bytes, {rgb.size}, {rgb.mode})")
    return out


def load_land_dots():
    src = (ROOT / "src" / "globe-dots.js").read_text(encoding="utf-8")
    m = re.search(r"const\s+LAND_DOTS\s*=\s*(\[[^\]]+\])", src)
    arr = json.loads(m.group(1))
    return [(arr[i], arr[i + 1]) for i in range(0, len(arr), 2)]


def build_promo_tile_440x280() -> Path:
    W, H = 440, 280
    # Render at 2x (880x560) and downsample to 440x280 for ultra-crisp text & globe
    SW, SH = W * 2, H * 2
    canvas = make_cosmic_canvas(
        SW,
        SH,
        glow_centers=[
            (690, 285, 220, (79, 243, 255, 68)),
            (580, 420, 170, (255, 79, 216, 42)),
            (180, 160, 180, (92, 108, 255, 40)),
        ],
    )

    # Draw glowing 3D dotted globe graphic on the right side (clear of left typography)
    cx, cy, R = 744.0, 286.0, 196.0
    sphere = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    spx = sphere.load()
    lx, ly = cx - R * 0.35, cy - R * 0.42
    for y in range(max(0, int(cy - R - 2)), min(SH, int(cy + R + 3))):
        for x in range(max(0, int(cx - R - 2)), min(SW, int(cx + R + 3))):
            dist = math.hypot(x - cx, y - cy)
            if dist <= R:
                ld = min(1.0, math.hypot(x - lx, y - ly) / (R * 1.48))
                r = int(34 * (1 - ld) + 6 * ld)
                g = int(52 * (1 - ld) + 10 * ld)
                b = int(146 * (1 - ld) + 38 * ld)
                alpha = 255 if dist < R - 1.5 else max(0, min(255, int((R - dist) / 1.5 * 255)))
                spx[x, y] = (r, g, b, alpha)
    canvas = Image.alpha_composite(canvas, sphere)

    # Real Earth dots
    dots = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    ddraw = ImageDraw.Draw(dots)
    rot_lon, rot_lat = -10.0, 26.0
    cl, sl = math.cos(math.radians(-rot_lon)), math.sin(math.radians(-rot_lon))
    ca, sa = math.cos(math.radians(rot_lat)), math.sin(math.radians(rot_lat))

    def proj(lat, lon):
        la, lo = math.radians(lat), math.radians(lon)
        vx, vy, vz = math.cos(la) * math.sin(lo), math.sin(la), math.cos(la) * math.cos(lo)
        x = vx * cl + vz * sl
        z = -vx * sl + vz * cl
        y2 = vy * ca - z * sa
        z2 = vy * sa + z * ca
        return cx + x * R * 0.97, cy - y2 * R * 0.97, z2

    for lat, lon in load_land_dots():
        px_x, px_y, z = proj(lat, lon)
        if z <= 0.04:
            continue
        a = int((0.22 + 0.76 * z) * 245)
        ddraw.ellipse([px_x - 2.3, px_y - 2.3, px_x + 2.3, px_y + 2.3], fill=(130, 238, 255, a))
    canvas = Image.alpha_composite(canvas, dots)

    # Pink-to-cyan flight arc + pulsing cyan beacon on Frankfurt
    p0 = proj(39.0, -74.0)[:2]
    p2 = proj(51.0, 9.0)[:2]
    p1 = ((p0[0] + p2[0]) * 0.5, (p0[1] + p2[1]) * 0.5 - R * 0.42)
    arc = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    adraw = ImageDraw.Draw(arc)
    for i in range(65):
        t = i / 64.0
        mt = 1 - t
        qx = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0]
        qy = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]
        rc = int(255 * (1 - t) + 79 * t)
        gc = int(79 * (1 - t) + 243 * t)
        bc = int(216 * (1 - t) + 255 * t)
        sr = 2.6 + 2.0 * math.sin(t * math.pi * 0.85)
        adraw.ellipse([qx - sr, qy - sr, qx + sr, qy + sr], fill=(rc, gc, bc, 240))
    canvas = Image.alpha_composite(canvas, arc.filter(ImageFilter.GaussianBlur(radius=4)))
    canvas = Image.alpha_composite(canvas, arc)

    # Outer cyan globe rim
    grim = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    ImageDraw.Draw(grim).ellipse([cx - R, cy - R, cx + R, cy + R], outline=(79, 243, 255, 165), width=3)
    canvas = Image.alpha_composite(canvas, grim)

    # Pulsing beacon
    bx, by = p2
    bglow = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    ImageDraw.Draw(bglow).ellipse([bx - 28, by - 28, bx + 28, by + 28], fill=(79, 243, 255, 220))
    canvas = Image.alpha_composite(canvas, bglow.filter(ImageFilter.GaussianBlur(radius=12)))
    bpin = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    bp = ImageDraw.Draw(bpin)
    bp.ellipse([bx - 22, by - 22, bx + 22, by + 22], outline=(79, 243, 255, 210), width=3)
    bp.ellipse([bx - 10, by - 10, bx + 10, by + 10], fill=(255, 255, 255, 255))
    canvas = Image.alpha_composite(canvas, bpin)

    # Left-side soft dark readability gradient so text has razor-sharp contrast
    fade = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    fpx = fade.load()
    for x in range(int(SW * 0.68)):
        a = int(175 * (1.0 - x / (SW * 0.68)) ** 1.3)
        for y in range(SH):
            fpx[x, y] = (5, 7, 20, a)
    canvas = Image.alpha_composite(canvas, fade)

    draw = ImageDraw.Draw(canvas)
    icon = Image.open(ICONS_DIR / "icon-128.png").convert("RGBA").resize((98, 98), Image.Resampling.LANCZOS)
    lx0 = 52
    canvas.alpha_composite(icon, (lx0, 62))

    f_brand = ImageFont.truetype(FONT_BOLD, 24)
    f_title = ImageFont.truetype(FONT_BOLD, 54)
    f_sub = ImageFont.truetype(FONT_REG, 24)
    f_pill = ImageFont.truetype(FONT_BOLD, 20)

    draw.text((lx0 + 116, 96), "HASPROXY", font=f_brand, fill=(79, 243, 255, 255))
    draw.text((lx0, 194), "Globe IP Changer", font=f_title, fill=(244, 247, 255, 255))
    draw.text((lx0, 272), "3D Proxy Switcher  •  200+ Countries", font=f_sub, fill=(176, 188, 228, 255))

    # Gradient divider line
    for i in range(170):
        f = i / 169.0
        draw.line(
            [(lx0 + i, 330), (lx0 + i, 336)],
            fill=(int(255 * (1 - f) + 79 * f), int(79 * (1 - f) + 243 * f), int(216 * (1 - f) + 255 * f), 255),
        )

    # 2 clean compact feature pills at bottom-left
    pills = [("WebRTC Guard", 184), ("Sticky Sessions", 196)]
    px0 = lx0
    py0 = 378
    for label, pw in pills:
        draw.rounded_rectangle(
            [px0, py0, px0 + pw, py0 + 50],
            radius=25,
            fill=(16, 24, 64, 215),
            outline=(79, 243, 255, 115),
            width=2,
        )
        bbox = draw.textbbox((0, 0), label, font=f_pill)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.text((px0 + (pw - tw) / 2, py0 + (50 - th) / 2 - bbox[1]), label, font=f_pill, fill=(230, 244, 255, 255))
        px0 += pw + 16

    # Downsample 2x -> 440x280 RGB (no alpha!)
    final_rgb = canvas.resize((W, H), Image.Resampling.LANCZOS).convert("RGB")
    out = ASSETS_DIR / "promo-tile-440x280.png"
    final_rgb.save(out, format="PNG", optimize=True)
    assert final_rgb.size == (440, 280) and final_rgb.mode == "RGB"
    print(f"  [CREATED] {out} ({out.stat().st_size:,} bytes, {final_rgb.size}, {final_rgb.mode})")
    return out


def main():
    print("1/3 Running Playwright live UI tests & capturing Retina popup screenshots...")
    popup_shot, settings_shot, _ = capture_and_test_ui()
    print("2/3 Compositing 1280x800 RGB store screenshot...")
    build_screenshot_1280x800(popup_shot, settings_shot)
    print("3/3 Compositing 440x280 RGB Chrome Web Store promo tile...")
    build_promo_tile_440x280()
    print("All store assets generated cleanly!")


if __name__ == "__main__":
    main()
