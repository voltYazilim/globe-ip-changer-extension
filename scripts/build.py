#!/usr/bin/env python3
"""Build, validate, pack (POSIX / ZIPs), and stage HasProxy Globe IP Changer for Chrome MV3 & Firefox MV3."""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
ICONS = ROOT / "icons"
ASSETS = ROOT / "store-assets"
DIST = ROOT / "dist"
SCRATCH_ROOT = ROOT.parent
CWS_STAGE = SCRATCH_ROOT / "globe-cws-upload"
AMO_STAGE = SCRATCH_ROOT / "globe-amo-upload"

VERSION = "1.0.0"
CHROME_ZIP = DIST / f"globe-ip-changer-chrome-v{VERSION}.zip"
FIREFOX_ZIP = DIST / f"globe-ip-changer-firefox-v{VERSION}.zip"

# SHA-256 digests of forbidden credential strings (never stored in plaintext)
FORBIDDEN_TOKEN_HASHES = {
    "213250f24120cc080dbbc7ed994c5232725d6bddc3600496fecda60cba29df81",
    "f12ca65ff2cc069fb423d66127d793c71422d528c8a4eb0edc49aa02001b1743",
}
CREDENTIAL_TOKEN_RE = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[0-9a-fA-F]{16,32}")

FORBIDDEN_DOM_APIS = [
    "innerHTML",
    "outerHTML",
    "insertAdjacentHTML",
    "document.write",
    "eval(",
    "new Function",
]


def copy_common_files(target_dir: Path, browser: str) -> None:
    if target_dir.exists():
        shutil.rmtree(target_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    # Copy manifest
    manifest_src = SRC / f"manifest.{browser}.json"
    shutil.copy2(manifest_src, target_dir / "manifest.json")

    # Copy background script
    bg_src = SRC / f"background-{browser}.js"
    shutil.copy2(bg_src, target_dir / "background.js")

    # Copy shared UI & globe data
    for fname in ("popup.html", "popup.js", "globe-dots.js"):
        shutil.copy2(SRC / fname, target_dir / fname)

    # Copy icons
    icons_dst = target_dir / "icons"
    icons_dst.mkdir(parents=True, exist_ok=True)
    for sz in (16, 32, 48, 128):
        icon_file = ICONS / f"icon-{sz}.png"
        if not icon_file.exists():
            raise FileNotFoundError(f"Missing icon: {icon_file}")
        shutil.copy2(icon_file, icons_dst / f"icon-{sz}.png")


def run_node_check(target_dir: Path) -> None:
    for js_file in sorted(target_dir.rglob("*.js")):
        res = subprocess.run(
            ["node", "--check", str(js_file)],
            capture_output=True,
            text=True,
        )
        if res.returncode != 0:
            raise RuntimeError(f"node --check failed for {js_file}:\n{res.stderr}")
        print(f"  [OK] node --check {js_file.relative_to(ROOT)}")


def run_security_and_lint_audits() -> None:
    print("Running security & static lint audits...")

    # 1. Scan entire project (excluding dist/ and .git/) + dist/ for personal secrets
    scan_dirs = [SRC, ROOT / "scripts", DIST]
    extra_files = [ROOT / "README.md", ROOT / "PRIVACY.md", ROOT / "LICENSE"]
    files_to_scan = [f for f in extra_files if f.exists()]
    for d in scan_dirs:
        if d.exists():
            for p in d.rglob("*"):
                if p.is_file() and p.suffix in {".js", ".json", ".html", ".css", ".md", ".txt"}:
                    files_to_scan.append(p)

    for p in files_to_scan:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for m in CREDENTIAL_TOKEN_RE.finditer(txt):
            tok = m.group(0).lower()
            digest = hashlib.sha256(tok.encode("utf-8")).hexdigest()
            if digest in FORBIDDEN_TOKEN_HASHES:
                raise AssertionError(f"SECURITY VIOLATION: forbidden credential token found in {p}")
            # Also reject any hardcoded UUID in extension source files
            if "-" in tok and SRC in p.parents:
                raise AssertionError(f"SECURITY VIOLATION: hardcoded UUID '{tok}' in {p}")
    print("  [OK] Zero personal credentials in source, docs, and dist")

    # 2. Check built JS files for zero innerHTML & zero insecure http:// URLs
    for browser in ("chrome", "firefox"):
        bdir = DIST / browser
        for js_file in sorted(bdir.rglob("*.js")):
            txt = js_file.read_text(encoding="utf-8")
            for bad in FORBIDDEN_DOM_APIS:
                if bad in txt:
                    raise AssertionError(f"LINT VIOLATION: '{bad}' found in {js_file}")
            # Find any http:// URLs (excluding XML/SVG namespace http://www.w3.org/2000/svg)
            for m in re.finditer(r"http://[^\s'\"`<>]+", txt):
                url = m.group(0)
                if not url.startswith("http://www.w3.org/"):
                    raise AssertionError(f"INSECURE URL: '{url}' found in {js_file}")
    print("  [OK] Zero innerHTML / unsafe DOM APIs and zero insecure http:// fetches")

    # 3. Validate manifests
    for browser in ("chrome", "firefox"):
        mpath = DIST / browser / "manifest.json"
        m = json.loads(mpath.read_text(encoding="utf-8"))
        assert m["manifest_version"] == 3
        assert m["version"] == VERSION
        assert "alarms" not in m.get("permissions", []), f"Unused 'alarms' in {browser} manifest"
        assert "privacy" in m.get("permissions", []), f"Missing 'privacy' in {browser} manifest"
        if browser == "firefox":
            gecko = m["browser_specific_settings"]["gecko"]
            assert gecko["id"] == "globe-ip-changer@hasproxy.com"
            assert gecko["data_collection_permissions"]["required"] == ["none"]
            assert "webRequestBlocking" in m["permissions"]
            assert "scripts" in m["background"]
        else:
            assert "webRequestAuthProvider" in m["permissions"]
            assert "service_worker" in m["background"]
    print("  [OK] Chrome & Firefox MV3 manifests validated")


def pack_zip(src_dir: Path, zip_path: Path) -> None:
    if zip_path.exists():
        zip_path.unlink()
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for file_path in sorted(src_dir.rglob("*")):
            if not file_path.is_file():
                continue
            rel = os.path.relpath(file_path, src_dir)
            arcname = rel.replace(os.sep, "/")
            assert "\\" not in arcname, f"Backslash in arcname: {arcname}"
            zf.write(file_path, arcname)

    # Strictly verify ZIP contents have zero backslashes
    with zipfile.ZipFile(zip_path, "r") as zf:
        names = zf.namelist()
        bad = [n for n in names if "\\" in n]
        assert not bad, f"Backslashes found in {zip_path}: {bad}"
        assert "manifest.json" in names
        assert "background.js" in names
        assert "popup.html" in names
        assert "popup.js" in names
        assert "globe-dots.js" in names
        assert "icons/icon-128.png" in names
    print(f"  [OK] Packed {zip_path.name} ({zip_path.stat().st_size:,} bytes, {len(names)} files, 0 backslashes)")


def stage_uploads(require_assets: bool) -> None:
    CWS_STAGE.mkdir(parents=True, exist_ok=True)
    AMO_STAGE.mkdir(parents=True, exist_ok=True)

    cws_files = [
        (CHROME_ZIP, CWS_STAGE / CHROME_ZIP.name, True),
        (ICONS / "icon-128.png", CWS_STAGE / "icon-128.png", True),
        (ASSETS / "screenshot-1280x800.png", CWS_STAGE / "screenshot-1280x800.png", require_assets),
        (ASSETS / "promo-tile-440x280.png", CWS_STAGE / "promo-tile-440x280.png", require_assets),
    ]
    amo_files = [
        (FIREFOX_ZIP, AMO_STAGE / FIREFOX_ZIP.name, True),
        (ICONS / "icon-128.png", AMO_STAGE / "icon-128.png", True),
        (ASSETS / "screenshot-1280x800.png", AMO_STAGE / "screenshot-1280x800.png", require_assets),
    ]

    for src, dst, required in cws_files + amo_files:
        if src.exists():
            shutil.copy2(src, dst)
            print(f"  [STAGED] {dst} ({dst.stat().st_size:,} bytes)")
        elif required:
            raise FileNotFoundError(f"Required upload file missing: {src}")
        else:
            print(f"  [SKIP] Asset not generated yet: {src.name}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--require-assets", action="store_true", help="Fail if store PNG assets are missing")
    args = parser.parse_args()

    print("Building Chrome MV3 and Firefox MV3 targets...")
    copy_common_files(DIST / "chrome", "chrome")
    copy_common_files(DIST / "firefox", "firefox")

    print("Checking JavaScript syntax with node --check...")
    run_node_check(DIST / "chrome")
    run_node_check(DIST / "firefox")

    run_security_and_lint_audits()

    print("Packing POSIX-normalized ZIP archives...")
    pack_zip(DIST / "chrome", CHROME_ZIP)
    pack_zip(DIST / "firefox", FIREFOX_ZIP)

    print("Staging CWS & AMO upload directories...")
    stage_uploads(require_assets=args.require_assets)
    print("Build complete!")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
