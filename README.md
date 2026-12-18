# HasProxy Globe IP Changer

[![Get it for Firefox](https://img.shields.io/badge/Firefox%20Add--ons-Install%20Live-FF7139?style=for-the-badge&logo=firefox-browser&logoColor=white)](https://addons.mozilla.org/en-US/firefox/addon/hasproxy-globe-ip-changer/)

One-click residential proxy switcher for **Chrome (MV3)** and **Firefox (MV3)** featuring an interactive **3D dotted Earth globe**, **200+ exit countries**, **sticky sessions with automatic port rotation**, **WebRTC leak guard**, and **custom proxy support**.

![HasProxy Globe IP Changer Preview](store-assets/screenshot-1280x800.png)

## Features

- **3D Interactive Dotted Earth Globe** — Real Natural Earth landmass dots rendered in a smooth 60fps HTML5 canvas with pulsing cyan exit beacon and pink-to-cyan animated flight arcs when switching countries.
- **200+ Exit Countries with Bilingual Search** — Instant country filtering by ISO code, English name, or Turkish name/aliases (`uk`, `usa`, `dubai`, `holland`, `ingiltere`, `almanya`, `hollanda`, etc.).
- **One-Click Sticky IP Rotation & Port Cache-Busting** — Rotates sticky session IDs and port ranges on every IP switch to cleanly bypass browser proxy credential caches.
- **HTTPS-Only 3-Source Majority-Vote IP Telemetry** — Verifies exit IP, country, city, ASN, ISP, and timezone across `ipwho.is`, `ipinfo.io`, and `get.geojs.io` (with `hasproxy.com/api/tools/my-ip` and `api.ipify.org` fallbacks).
- **WebRTC Leak Guard** — Automatically sets `privacy.network.webRTCIPHandlingPolicy` to `disable_non_proxied_udp` while connected and restores `default` on disconnect, with a live `WebRTC` shield indicator.
- **HasProxy Presets + Universal Custom Proxy** — Ready-to-use presets for [HasProxy Residential](https://hasproxy.com/en/pricing) and [HasProxy Premium](https://hasproxy.com/en/pricing), plus any custom HTTP, HTTPS, or SOCKS5 proxy with optional username templates.
- **Bilingual EN / TR Interface** — Defaults to English globally, auto-detects Turkish when the browser locale starts with `tr`, and allows manual `Auto / English / Türkçe` switching in Settings.
- **Privacy-First & Zero Telemetry** — Local-only `storage.local` credential storage, zero remote scripts, zero `innerHTML`, and MIT open-source code.

---

## Installation

### Option 1 — Download Prebuilt Release (Recommended)

Download the latest release archive from **[GitHub Releases](https://github.com/voltYazilim/globe-ip-changer-extension/releases)**:

- **Chrome / Edge / Brave / Opera:** `globe-ip-changer-chrome-v1.0.0.zip`
  1. Unzip the archive into a folder.
  2. Open `chrome://extensions` and enable **Developer mode**.
  3. Click **Load unpacked** and select the extracted folder.
- **Firefox (112+):** `globe-ip-changer-firefox-v1.0.0.zip`
  1. Open `about:debugging#/runtime/this-firefox`.
  2. Click **Load Temporary Add-on…** and select `manifest.json` inside the unzipped folder (or install the signed package from Firefox Add-ons once published).

### Option 2 — Build from Source

Requires Python 3.10+ and Node.js 18+ (for syntax verification):

```bash
git clone https://github.com/voltYazilim/globe-ip-changer-extension.git
cd globe-ip-changer-extension
python scripts/build.py
```

Built packages are written to:
- `dist/chrome/` and `dist/globe-ip-changer-chrome-v1.0.0.zip`
- `dist/firefox/` and `dist/globe-ip-changer-firefox-v1.0.0.zip`

---

## Proxy Configuration

Open the extension popup and click the **Settings (⚙)** icon (or click Power on first run).

### 1. HasProxy Residential (`hasproxy_res`)
- **Gateway:** `p1.hasproxy.com` (sticky rotating port range `10001–10500`)
- **Protocols:** HTTP or SOCKS5
- **Username format (generated automatically):**
  ```text
  {username}[-country-{cc}]-lifetime-{lifetimeMin}-session-{session}
  ```
- Need credentials? Get residential proxies at **[HasProxy Pricing](https://hasproxy.com/en/pricing)**.

### 2. HasProxy Premium (`hasproxy_premium`)
- **Gateway:** `rs.hasproxy.com:8082`
- **Protocols:** HTTP or SOCKS5
- **Username format (generated automatically):**
  ```text
  {username}[+country={cc}]+mode=normal+session={session}+time={lifetimeMin}
  ```

### 3. Custom Proxy (`custom`)
Works with **any** HTTP, HTTPS, or SOCKS5 proxy provider:
- **Host, Port Min & Port Max:** Set `Port Min = Port Max` for a fixed port, or enter a range to auto-rotate ports on every IP switch.
- **Username or Template (optional):** Leave blank for IP-whitelisted proxies, enter a plain static username, or use dynamic placeholders:
  - `{user}` — Base account username (reveals an extra `Base User` field automatically)
  - `{country}` — Lowercase ISO alpha-2 country code (`de`, `us`, `tr`, or empty for random)
  - `{COUNTRY}` — Uppercase ISO alpha-2 country code (`DE`, `US`, `TR`)
  - `{session}` — Random 8-character alphanumeric sticky session ID
  - `{lifetime}` — Configured session lifetime in minutes (`5`, `10`, `30`, `60`, `1440`)
- **Bypass List:** Comma-separated hostnames/patterns (default: `localhost, 127.0.0.1`).

> **Note on SOCKS5 in Chrome:** Chromium's `chrome.proxy` API supports IP-whitelisted SOCKS5 proxies without authentication; for username/password proxy authentication on Chrome, select **HTTP**. Firefox supports authenticated SOCKS5 with remote DNS (`proxyDNS: true`) natively.

---

## Security & Privacy

- All proxy credentials stay strictly inside your browser's local storage (`storage.local`).
- Zero insecure `http://` lookups — all IP verification endpoints use HTTPS.
- Zero `innerHTML` or dynamic HTML string injection — built strictly with safe DOM & SVG namespace APIs for clean Firefox AMO and Chrome Web Store reviews.
- See [PRIVACY.md](PRIVACY.md) for the full privacy policy.

## License

MIT — see [LICENSE](LICENSE). Built by [HasProxy](https://hasproxy.com).
