# Keeper's Desk

Offline GM desk for *Brindlewood Bay* (**Dad Overboard**), backed by plain Markdown files under `content/`.

## Structure
- `content/system/brindlewood-bay.md` — moves, end-of-session questions, Keeper reference
- `content/setting/brindlewood-bay.md`, `locations.md`, `townsfolk.md` — Brindlewood Bay overview, town happenings, map locations, and recurring townsfolk
- `content/mysteries/dad-overboard/` — `mystery.md`, `locations.md`, `cast.md`, `clues.md`, `threats.md`, `solutions.md`
- `js/md.js` — Markdown parser and automatic entity cross-linker
- `js/app.js` & `css/app.css` — single-screen (~12.7") monochrome UI with pop-out cards for full descriptions

## Run
Static site, no build step. Serve the folder (`python3 -m http.server`) or deploy via GitHub Pages from `main`.
