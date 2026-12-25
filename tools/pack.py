#!/usr/bin/env python3
"""Candle Crypt: Melt - packs the game. (c) 2026 Zengrove Games.

    python3 tools/pack.py               dist/melt.zip              no ads, hints are free
    python3 tools/pack.py crazygames    dist/melt-crazygames.zip   ads through the CrazyGames SDK
    python3 tools/pack.py preview       dist/preview, dist/book    our two private pages: the game with every
                                                                   level open, and the level book

Only the files a player needs go in the zips; the two differ only in data-ads in index.html.
Run tools/solver.js and tests/play.js first."""
import pathlib, shutil, sys, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
GAME_PAGE = 'https://claude.ai/artifact/7Q2iUND6qA3jDZVu1ZhF62'  # where the level book sends you to play a level
SEARCH = '\n<meta name="claude:search" content="%s">'
ABOUT_GAME = ('Candle Crypt: Melt, a turn-based browser puzzle game with 60 levels in five chapters and twelve sealed rooms. You lead a candle through crypt rooms '
              'by swipe, drag or keyboard; each step melts it, hardened wax blocks the way back, and its height decides which holes, chains and '
              'torches it can use. Dark stone lit by a warm flame, with hints, achievements and flame colours. Similar to one-line path puzzles and Sokoban.')
ABOUT_BOOK = ('Level book for the browser puzzle game Candle Crypt: Melt. It shows all 60 levels and twelve sealed rooms drawn as in the game, in five chapters and a section of their own, under a row of '
              'candles whose height is the difficulty of each level. Tap a room to watch every solution step by step and to leave a note about it. '
              'Dark stone and warm flames, text in Greek.')


def swap(text, *pairs):
    for old, new in pairs:
        if text.count(old) != 1:
            sys.exit(f'Expected exactly once: {old}')
        text = text.replace(old, new)
    return text


def read(name):
    return (ROOT / name).read_text(encoding='utf-8')


def files(*folders):
    return sorted(f for d in folders for f in (ROOT / d).iterdir() if f.is_file())


def game_page():
    # the link preview belongs to our own address only
    return ''.join(l for l in read('index.html').splitlines(True) if 'property="og:' not in l and 'name="twitter:' not in l)


def make_zip(kind):
    page = swap(game_page(), ('data-ads="none"', f'data-ads="{kind}"'))
    out = DIST / ('melt.zip' if kind == 'none' else f'melt-{kind}.zip')
    inside = [ROOT / 'manifest.webmanifest', *files('css', 'js', 'fonts', 'icons')]
    inside.remove(ROOT / 'icons' / 'share.jpg')
    if (ROOT / 'js' / 'trial.js') in inside:  # only our private page has what is still on trial
        inside.remove(ROOT / 'js' / 'trial.js')
    DIST.mkdir(exist_ok=True)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('index.html', page)
        for f in inside:
            z.write(f, f.relative_to(ROOT))
    print(f'{out.relative_to(ROOT)}: {len(inside) + 1} files, {out.stat().st_size // 1024} KB')


def make_folder(name, page, inside):
    out = DIST / name
    shutil.rmtree(out, ignore_errors=True)
    for f in inside:
        to = out / f.relative_to(ROOT)
        to.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(f, to)
    (out / 'index.html').write_text(page, encoding='utf-8')
    print(f'{out.relative_to(ROOT)}: {len(inside) + 1} files')


def preview():
    head = ''.join(f'<link rel="{r}" href="{h}">\n' for r, h in [
        ('manifest', 'manifest.webmanifest'), ('icon', 'icons/icon-192.png'), ('apple-touch-icon', 'icons/icon-192.png')])
    style = '--claude-color:#efe3d0;--claude-background:#33223a;--claude-radius:12px;--claude-height:46px'
    game = swap(game_page(), (head, ''),
                ('js/levels.js"></script>', 'js/levels.js"></script>\n<script src="js/trial.js"></script>'),  # new things on trial ('</title>', '</title>' + SEARCH % ABOUT_GAME),
                ('<body data-screen="title"', '<body data-unlock="all" data-screen="title"'),
                ('    <div class="row" id="pauseB">', f'    <claude-share style="{style}"></claude-share><claude-comment style="{style}"></claude-comment>\n    <div class="row" id="pauseB">'))
    make_folder('preview', game, files('css', 'js', 'fonts'))
    book = swap(read('tools/book.html'), ('</title>', '</title>' + SEARCH % ABOUT_BOOK), ("'../index.html?unlock=all'", f"'{GAME_PAGE}'"))
    book = book.replace('src="../js/', 'src="js/')
    make_folder('book', book, [ROOT / 'js' / f for f in ('rules.js', 'solve.js', 'levels.js', 'render.js')])


kind = sys.argv[1] if len(sys.argv) > 1 else 'none'
if kind == 'preview':
    preview()
elif kind in ('none', 'crazygames'):
    make_zip(kind)
else:
    sys.exit(__doc__)
