# SpeedReader

> *"All who joy would win must share it — Happiness was born a twin."* — Lord Byron

A free, private reader that shows one word at a time, at your own pace.
No accounts, no tracking, works offline.

**Use it:** https://williamedwardhahn.github.io/SpeedReader/

## What it does

- **One-word view (RSVP):** fullscreen, one word at a time, the focus letter of every word on the same spot. Smart pauses at punctuation, an easy start, and "what did I just read?" context when you pause.
- **Read-Along:** the whole text in large type with the current word highlighted. Tap to move, or have it read aloud at a gentle, steady pace. Read-aloud uses your device's own speech voices; if none is installed, the app says so. Made for children and new readers.
- **Library:** 16 free texts on four shelves (beginning readers, young readers, adults, scripture) in English, Spanish, French, Swahili and isiZulu. Paste or open your own text too.
- **Skins:** Cinema, Classic, Paper, Night, Instrument, Ocean, Sunny, High contrast. Font, word size and focus-letter style are adjustable.
- **Remembers** your speed, skin and your place in each text, only in your browser.

## Keys

| Key | One-word view | Read-Along |
|---|---|---|
| Space | pause / play | next word |
| ← → | back / forward one word | back / next word |
| Shift + ← → | back / forward one sentence | |
| ↑ ↓ | speed | |
| Esc | leave fullscreen, then exit | exit |

## Honest notes

Showing one word at a time can help with focus and small screens. It does not make reading
faster without cost: understanding drops as speed rises (Rayner et al., 2016), so speed is capped
at 700 words per minute and anything above 500 is labelled skimming. Children learning to read
should use Read-Along. Rapidly changing text can trigger migraines or seizures in rare cases.

## Develop

No build step. Open `index.html`, or serve the folder (`python3 -m http.server`) to test offline mode.

- `engine.js` text splitting, focus letter, timing (pure functions)
- `app.js` library, settings, reader, Read-Along
- `skins.css` skins; add one by copying a block and adding it to `SKINS` in `app.js`
- `texts/` one `.js` file per text plus `library.js` with source and license for each
- Tests: `node --test` (engine) and `python3 test/smoke.py` (browser, needs Playwright)

Plan: [ROADMAP.md](ROADMAP.md). Evidence behind each feature: [RESEARCH_AND_IMPROVEMENTS.md](RESEARCH_AND_IMPROVEMENTS.md).

## Earlier versions

Kept as git tags (`git checkout <tag>` to see one):

| Tag | Version |
|---|---|
| `archive/reader1-2023` | Original plain reader, December 2023 |
| `archive/green-card-2023` | Light gray and green card, December 2023 |
| `archive/green-card-2024` | Same, 600 WPM default, January 2024 |
| `archive/cinema-2026` | Dark gray and red cinema mode, February 2026 |
| `archive/advanced-2026` | Navy and cyan two-panel version, February 2026 |
| `archive/instrument-ui` | Dark amber "instrument" design, February 2026 |

`reader1.html` and `index_old.html` are also still served from this folder.

## License

Code: MIT. Texts: see `texts/library.js` for each work's license and source.
