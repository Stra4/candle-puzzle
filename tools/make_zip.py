#!/usr/bin/env python3
"""Candle Crypt: Melt - packs the game for a website. (c) 2026 Zengrove Games.

    python3 tools/make_zip.py               dist/melt.zip             no ads, hints are free
    python3 tools/make_zip.py crazygames    dist/melt-crazygames.zip  ads through the CrazyGames SDK

Only the files a player needs go in. The only difference between the two is data-ads in index.html.
Run tools/solver.js and tests/play.js first."""
import pathlib, sys, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
kind = sys.argv[1] if len(sys.argv) > 1 else 'none'
if kind not in ('none', 'crazygames'):
    sys.exit('Unknown: ' + kind)
page = (root / 'index.html').read_text(encoding='utf-8')
if page.count('data-ads="none"') != 1:
    sys.exit('index.html must say data-ads="none" exactly once')
page = page.replace('data-ads="none"', f'data-ads="{kind}"')
files = sorted(f for d in ('css', 'js', 'fonts', 'icons') for f in (root / d).iterdir() if f.is_file())
out = root / 'dist' / ('melt.zip' if kind == 'none' else f'melt-{kind}.zip')
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('index.html', page)
    for f in [root / 'manifest.webmanifest', *files]:
        z.write(f, f.relative_to(root))
print(f'{out.relative_to(root)}: {len(files) + 2} files, {out.stat().st_size // 1024} KB')
