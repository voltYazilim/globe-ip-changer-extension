# Privacy Policy — HasProxy Globe IP Changer

**Effective Date:** December 18, 2026

HasProxy Globe IP Changer is an open-source browser extension for Chrome (Manifest V3) and Firefox (Manifest V3) built by [HasProxy](https://hasproxy.com). Your privacy is a first-class design requirement: this extension collects **zero personal data, zero browsing history, and zero analytics**.

## 1. Data Stored Locally on Your Device

All extension settings are stored exclusively in your browser's local extension storage (`chrome.storage.local` / `browser.storage.local`) and never leave your device except when authenticating to the proxy server you explicitly configure:

- Proxy configuration (provider preset, host, port range, protocol, username/template, password, bypass list)
- Preferences (selected exit country, session lifetime, WebRTC leak guard toggle, UI language)
- Current proxy connection status and the last 10 exit IPs shown in your local Recent IPs drawer

Removing the extension or clearing extension storage deletes all locally stored data immediately.

## 2. Network Requests Made by the Extension

The extension only communicates with external servers in two strictly functional situations:

1. **Your Configured Proxy Server:** When you enable the proxy, browser traffic (excluding your bypass list) routes through the proxy host and port you configured, using your configured credentials.
2. **Exit IP & Geo Telemetry Lookup (HTTPS-only):** When you connect, rotate your IP, or switch exit countries, the extension sends HTTPS `GET` requests through the active proxy to verify your exit IP, country (majority vote across sources), city, ASN, ISP, and timezone:
   - `https://ipwho.is/`
   - `https://ipinfo.io/json`
   - `https://get.geojs.io/v1/ip/geo.json`
   - Fallbacks (only if all three above fail): `https://hasproxy.com/api/tools/my-ip` and `https://api.ipify.org?format=json`
3. **Country Flag Icons (HTTPS-only):** When the popup displays a country flag, it loads the flag PNG over HTTPS from `https://flagcdn.com/w40/{code}.png` (falling back to a local two-letter badge if unreachable).

No credentials, browsing URLs, cookies, or personal identifiers are ever sent to HasProxy or any third-party IP lookup service.

## 3. Permissions Used & Why

| Permission | Purpose |
| --- | --- |
| `proxy` | Routes browser traffic through the user's configured proxy and clears proxy settings on disconnect. |
| `storage` | Saves proxy settings, preferences, and local IP history in browser local storage. |
| `privacy` | Enables optional WebRTC Leak Guard (`disable_non_proxied_udp`) while connected and restores `default` on disconnect. |
| `webRequest` + `webRequestAuthProvider` (Chrome) / `webRequestBlocking` (Firefox) | Automatically supplies proxy authentication credentials on proxy `407` auth challenges without prompting on every request. |
| `<all_urls>` host permission | Required by Chrome and Firefox proxy & proxy-auth APIs to handle authentication challenges across web traffic. |

## 4. No Tracking, No Ads, No Data Selling

- No analytics SDKs, telemetry beacons, crash reporters, or remote code execution.
- No personal data is collected, sold, rented, or shared with third parties (`data_collection_permissions.required: ["none"]`).

## 5. Contact

Questions or security reports can be submitted via GitHub Issues on this repository or through [https://hasproxy.com](https://hasproxy.com).
