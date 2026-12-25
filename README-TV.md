# WebRetro for TizenBrew - TV patch

This zip is a drop-in overlay for
https://github.com/95z7kw2g5g-blip/webretro-tizen
It is NOT the full webretro repo (the cores/bundle are far too large to
repackage here). Unzip it into the root of your clone, merging folders,
so you end up with:

    package.json            (TizenBrew app-module metadata)
    assets/tv.css           (TV layout + big remote focus)
    assets/tv.js            (spatial remote navigation)
    apply_tv_patch.py       (patches index.html + merges package.json)
    index.html.patch.txt    (the same 2 HTML lines, for manual editing)
    README-TV.md            (this file)

## Apply it

In your clone of webretro-tizen, after unzipping this overlay into the root:

    python3 apply_tv_patch.py
    git add package.json index.html assets/tv.css assets/tv.js
    git commit -m "Add TizenBrew TV navigation"
    git push
    git tag v1.0.0
    git push origin v1.0.0

The script is idempotent (safe to run twice), backs up index.html and
package.json as .bak files, preserves an existing package name/version,
and only adds two lines to index.html:

    <link rel="stylesheet" href="assets/tv.css?v=tv1">
    <script type="text/javascript" src="assets/tv.js?v=tv1"></script>

## Load it in TizenBrew

TizenBrew does not install apps from a zip in Google Drive. App modules
are loaded from GitHub/npm through jsDelivr, using package.json
(packageType: "app", appName, appPath, keys).

In TizenBrew -> Module Manager -> Add GitHub module, try in this order:

    gh/95z7kw2g5g-blip/webretro-tizen@master
    gh/95z7kw2g5g-blip/webretro-tizen

The @master form matters while the repo has no tag/release, because a
version-less GitHub module resolves to the latest tag. Creating the
v1.0.0 tag above also fixes that. If TizenBrew cached an older broken
module, remove it, restart the TV/TizenBrew, then add it again.

## Remote controls

    Arrows          Move focus (menus, core list, upload, managers)
    OK / Enter      Select / click the focused item
    Back            Close manager/submenu, leave game controls for the
                    menu, or go from a core back to core selection.
                    At core selection it is left alone so you can exit.
    Yellow / Menu   Open the top menubar
    Green           Toggle remote-navigation vs game-controls mode
    Blue            Fullscreen button
    Red             Back to core selection
    Play/Pause      Pause / resume
    Channel +/-     Jump through long lists

When a game starts, navigation turns itself off so the arrows go to the
emulator instead of moving focus. Press Back or Yellow to get the menu,
Green to switch back to game controls. A Bluetooth/USB gamepad is still
the sane way to actually play; the remote is for navigating.

## Known limits to test on your TV

1. ROM picking: "Choose ROM File" depends on the TV file picker (USB).
   The Google Drive / Dropbox / OneDrive icons are now focusable too,
   which may be easier. No ROMs are included.
2. jsDelivr GitHub limits: single files over 20 MB, or packages over
   150 MB, are not served by default. Webretro's cores/bundle are big,
   so if a core fails to load through TizenBrew while the same repo
   works on your Pi/nginx or GitHub Pages, size limits are the first
   suspect. The fix then is hosting the heavy files elsewhere (your Pi)
   and pointing webretro at them, not more HTML changes.
3. Performance: N64/PSX/Saturn/DS cores may be too much for the TV CPU
   even if they load. NES/SNES/GB/GBA/Genesis-class cores are the
   realistic test.
4. Desktop test: open index.html normally for TV mode, or add ?notv
   to disable it.
