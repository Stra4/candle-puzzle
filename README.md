# Candle Crypt: Melt

A turn-based puzzle in the world of Candle Crypt, by Zengrove Games. Every step melts you.

Plain HTML, CSS and JavaScript: open `index.html` in a browser. No libraries, no build step.

| File | What it does |
|---|---|
| `index.html` | The page and all its screens. The build number is here (`data-build`). |
| `css/style.css` | Layout (portrait, landscape, desktop) and looks |
| `js/rules.js` | The rules. Used by the game and by the solver |
| `js/levels.js` | The 10 levels |
| `js/render.js` | All drawing |
| `js/audio.js` | All sounds, made with Web Audio |
| `js/input.js` | Swipe, keyboard, on-screen arrows |
| `js/storage.js` | Saved progress and settings |
| `js/game.js` | Screens, undo, messages, full screen |
| `tools/solver.js` | Checks every level: `node tools/solver.js`, or `node tools/solver.js <id>` to list solutions |
| `tests/play.js` | Plays the whole game in a real browser: `node tests/play.js [screenshot folder]` |
| `fonts/`, `icons/`, `manifest.webmanifest` | Font (OFL), home screen icons, home screen settings |

Add `?unlock=all` to the address to open every level.

© 2026 Zengrove Games. All rights reserved, see `LICENSE`.
