#!/usr/bin/env python3
"""Apply the WebRetro TV / TizenBrew patch to a webretro clone.

Run from the repo root, after unzipping the TV patch overlay there:
    python3 apply_tv_patch.py

Idempotent: running it twice changes nothing the second time.
Backs up index.html / package.json to .bak before first changing them.
"""
import json
import pathlib
import shutil
import sys

ROOT = pathlib.Path.cwd()
INDEX = ROOT / "index.html"
PACKAGE = ROOT / "package.json"

CSS_LINE = '\t\t<link rel="stylesheet" href="assets/tv.css?v=tv1">'
JS_LINE = '\t\t<script type="text/javascript" src="assets/tv.js?v=tv1"></script>'

TIZENBREW = {
    "packageType": "app",
    "appName": "WebRetro",
    "appPath": "index.html",
    "keys": [
        "MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop",
        "MediaRewind", "MediaFastForward",
        "ColorF0Red", "ColorF1Green", "ColorF2Yellow", "ColorF3Blue",
        "ChannelUp", "ChannelDown", "Info", "Menu", "Tools",
    ],
}


def backup(path):
    bak = path.with_suffix(path.suffix + ".bak")
    if path.exists() and not bak.exists():
        shutil.copy2(path, bak)
        print("backup:", bak.name)


def patch_index():
    if not INDEX.exists():
        sys.exit("index.html not found - run this from the webretro repo root")
    html = INDEX.read_text(encoding="utf-8")
    original = html

    if "assets/tv.css" not in html:
        if "assets/jswindow.css" in html:
            lines = html.splitlines()
            for i, line in enumerate(lines):
                if "assets/jswindow.css" in line:
                    lines.insert(i + 1, CSS_LINE)
                    break
            html = "\n".join(lines) + "\n"
        elif "</head>" in html:
            html = html.replace("</head>", CSS_LINE + "\n\t</head>", 1)
        print("index.html: added assets/tv.css")

    if "assets/tv.js" not in html:
        if "assets/base.js" in html:
            lines = html.splitlines()
            for i, line in enumerate(lines):
                if "assets/base.js" in line:
                    lines.insert(i + 1, JS_LINE)
                    break
            html = "\n".join(lines) + "\n"
        elif "</body>" in html:
            html = html.replace("</body>", JS_LINE + "\n\t</body>", 1)
        print("index.html: added assets/tv.js")

    if html != original:
        backup(INDEX)
        INDEX.write_text(html, encoding="utf-8")
    else:
        print("index.html: already patched")


def patch_package():
    data = {}
    if PACKAGE.exists():
        try:
            data = json.loads(PACKAGE.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            sys.exit("package.json exists but is not valid JSON; fix it first")
    original = json.dumps(data, sort_keys=True)

    data.setdefault("name", "webretro-tizen")
    data.setdefault("version", "1.0.0")
    data.setdefault("description", "RetroArch for TizenBrew. (WebRetro)")
    data.update(TIZENBREW)
    data.setdefault("license", "MIT")

    if json.dumps(data, sort_keys=True) != original:
        backup(PACKAGE)
        PACKAGE.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
        print("package.json: set TizenBrew app-module fields")
    else:
        print("package.json: already correct")


if __name__ == "__main__":
    for needed in ("assets/tv.css", "assets/tv.js"):
        if not (ROOT / needed).exists():
            sys.exit(needed + " missing - unzip the TV patch into the repo root first")
    patch_index()
    patch_package()
    print("Done. Commit package.json, index.html, assets/tv.css, assets/tv.js")
