# Candle Crypt: Melt

A turn-based puzzle in the world of Candle Crypt, by Zengrove Games. Every step melts you. 60 levels in 5 chapters, and 12 Sealed Rooms.

Plain HTML, CSS and JavaScript: open `index.html` in a browser. No libraries, no build step.

| File | What it does |
|---|---|
| `index.html` | The page and all its screens. The build number is here (`data-build`), and so are the ads (`data-ads`, off). |
| `css/style.css` | Layout (portrait, landscape, desktop) and looks |
| `js/rules.js` | The rules. Used by the game, the hints and the checker |
| `js/solve.js` | Looks for solutions. Used by the hints and the checker |
| `js/levels.js` | The 60 levels and the Sealed Rooms. Everything that counts levels works it out from here |
| `js/trial.js` | Six rooms with two new things on trial: the secret passage and the draft. Only our private page loads it |
| `js/game.js` | Playing: moves, undo, messages, hints, the end of a level, full screen |
| `js/menus.js` | Level list, achievements, settings |
| `js/ui.js` | Small helpers for the screens |
| `js/render.js` | All drawing |
| `js/audio.js` | All sounds and music, made with Web Audio |
| `js/input.js` | Swipe, leading the candle, tap, keyboard, on-screen arrows |
| `js/storage.js` | Saved progress and settings |
| `js/achievements.js` | Achievements and flame colours |
| `js/ads.js` | The only place that talks to an ad platform |
| `tools/solver.js` | Checks every level and Sealed Room: `node tools/solver.js`, or `node tools/solver.js <id>` to list solutions |
| `tools/book.html` | The level book: every room, its numbers and its solutions played back. Open it through a local web server |
| `tools/pack.py` | Packs the game for a website, with or without ads |
| `tools/share.js` | Makes `icons/share.jpg`, the picture chats show next to the link |
| `tests/play.js` | Plays the whole game in a real browser: `node tests/play.js [screenshot folder]` |
| `fonts/`, `icons/`, `manifest.webmanifest` | Font (OFL), home screen icons, home screen settings |

Add `?unlock=all` to the address to open every level and Sealed Room.

© 2026 Zengrove Games. All rights reserved, see `LICENSE`.
