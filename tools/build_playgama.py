#!/usr/bin/env python3
"""Builds the Playgama package: dist/playgama/ and dist/last-bullet-playgama.zip.

Differences from the plain web build, as Playgama's required steps ask:
- the Bridge SDK is the first script in <head>, loaded normally;
- the game's scripts load only after bridge.initialize() and the one storage.get() have finished;
- playgama-bridge-config.json sits next to index.html and names every ad placement the game uses.
Usage: python3 tools/build_playgama.py
"""
import json, os, re, shutil, zipfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'dist', 'playgama')
SDK = 'https://bridge.playgama.com/v2/stable/playgama-bridge.js'

CONFIG = {
    'advertisement': {
        'interstitial': {'preloadOnStart': 'level_completed', 'placementFallback': 'level_completed',
                         'placements': [{'id': 'level_completed'}]},
        'rewarded': {'preloadOnStart': 'revive', 'placementFallback': 'revive',
                     'placements': [{'id': p} for p in ['revive', 'hint', 'skip', 'double_coins', 'try_gun']]},
    },
}


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    for d in ['src', 'assets', 'vendor']:
        shutil.copytree(os.path.join(ROOT, d), os.path.join(OUT, d))
    for f in ['style.css', 'CREDITS.md']:
        shutil.copy(os.path.join(ROOT, f), OUT)

    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    # 1) the SDK first in <head>
    html = html.replace('<head>', f'<head>\n<script src="{SDK}"></script>', 1)
    # 2) game scripts load after the Bridge and saved progress are ready
    scripts = re.findall(r'<script src="([^"]+)"></script>\n', html)
    game = [s for s in scripts if s not in (SDK, 'src/platform.js')]
    for s in game:
        html = html.replace(f'<script src="{s}"></script>\n', '', 1)
    loader = ('<script>\nRRPlatform.boot().catch(function () {}).then(function () {\n'
              f'  var list = {json.dumps(game)};\n'
              '  (function next(i) { if (i >= list.length) return; var s = document.createElement("script");'
              ' s.src = list[i]; s.onload = function () { next(i + 1); }; document.body.appendChild(s); })(0);\n'
              '});\n</script>\n')
    html = html.replace('<script src="src/platform.js"></script>\n', '<script src="src/platform.js"></script>\n' + loader, 1)
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)
    # 3) the config next to index.html
    json.dump(CONFIG, open(os.path.join(OUT, 'playgama-bridge-config.json'), 'w'), indent=2)

    zpath = os.path.join(ROOT, 'dist', 'last-bullet-playgama.zip')
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(OUT):
            for f in files:
                full = os.path.join(base, f)
                z.write(full, os.path.relpath(full, OUT))
    print('built', OUT, 'and', zpath, os.path.getsize(zpath) // 1024, 'KB')


if __name__ == '__main__':
    main()
