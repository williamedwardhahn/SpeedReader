# SpeedReader

> *"All who joy would win must share it — Happiness was born a twin."* — Lord Byron

A free, private reader that shows one word at a time, at your own pace.
No accounts, no tracking, works offline.

**Use it:** https://williamedwardhahn.github.io/SpeedReader/

## What it does

- **One-word view (RSVP):** full screen, one word at a time, the focus letter of every word on the same spot. Smart pauses at punctuation, an easy start, and "what did I just read?" context when you pause. Up to 1,000 words per minute.
- **Home page:** a live one-word demo, one **Start reading** button (continues your last text) and a speed control.
- **Library:** 24 free texts on four shelves (beginning readers, young readers, adults, scripture) in English, Spanish, French, Swahili and isiZulu.
- **Your own text or PDF:** paste text, or open or drop a PDF or `.txt` file. PDFs are read on your device with PDF.js; nothing is uploaded. Scanned PDFs (images without a text layer) can't be read.
- **Look:** three skins: Oxford (the default: warm grey page, charcoal ink, one maroon focus letter), Paper and Night, plus a High contrast option for low vision. Font, word size and focus-letter style are adjustable in Settings.
- **Phones:** on Android the app goes full screen on your first tap. On iPhone, Safari can't hide its address bar, so add SpeedReader to the Home Screen (Share → Add to Home Screen) and open it from there.
- **Remembers** your speed, skin and your place in each text, only in your browser.

## Keys

| Key | One-word view |
|---|---|
| Space | pause / play |
| ← → | back / forward one word |
| Shift + ← → | back / forward one sentence |
| ↑ ↓ | speed |
| Esc | leave full screen, then exit |

## Honest notes

Showing one word at a time can help with focus and small screens. It does not make reading
faster without cost: understanding drops as speed rises (Rayner et al., 2016). Speed goes up to
1,000 words per minute. Rapidly changing text can trigger migraines or seizures in rare cases.

## Develop

No build step. Open `index.html`, or serve the folder (`python3 -m http.server`) to test offline mode.

- `engine.js` text splitting, focus letter, timing (pure functions)
- `app.js` library, settings, reader
- `skins.css` skins and bundled fonts (`fonts/`: Atkinson Hyperlegible Next for the reading word, Instrument Sans, Cormorant Garamond, Libre Caslon; SIL Open Font License); add one by copying a block and adding it to `SKINS` in `app.js`
- `vendor/pdfjs/` PDF.js 3.11 (Apache 2.0), loaded only when a PDF is opened
- `texts/` one `.js` file per text plus `library.js` with source and license for each
- `icon.svg`, `icon-180.png`, `icon-512.png` app icons (PNGs for home screens)
- Tests: `node --test` (engine) and `python3 test/smoke.py` (browser, needs Playwright; `test/sample.pdf` checks PDF import)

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
| `archive/read-along-v1.0` | v1.0.1 with Read-Along and read-aloud, December 2026 |

`reader1.html` and `index_old.html` are also still served from this folder.

## License

Code: MIT. Texts: see `texts/library.js` (and Credits & licences in the app) for each work's license and source. Fonts: SIL Open Font License (`fonts/`). PDF.js: Apache 2.0 (`vendor/pdfjs/`).
