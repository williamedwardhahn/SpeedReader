# SpeedReader Roadmap

Plan from a five-seat review (reading science, literacy and accessibility, engineering,
open content and outreach, red team), December 2026.

## Mission

A free, private, offline reader that helps children and adults read at their own pace,
in any language.

- Free: no ads, no accounts, no cost.
- Private: no tracking, no network calls, everything stays on the device.
- Honest: no speed-multiplier or comprehension claims. The app measures what it does.

## What the evidence supports

| Use | Status |
|---|---|
| Focused reading of easy text, speed chosen by the reader | Supported |
| Reading on very small screens (Öquist & Goldstein 2003) | Supported |
| Low-vision readers who need very large type (Rubin & Turano 1992) | Promising, measure it |
| Practice with word recognition for fluent readers | Reasonable, measure it |
| Children learning to decode | Not RSVP: use Read-Along mode |
| Faster reading with no loss of comprehension | Not supported (Rayner et al. 2016) |
| Dyslexia benefit | Unknown, make no claim |

Design consequences:
- Comprehension falls as speed rises, so the default is 250-300 WPM and anything above 500 is labelled "skimming". (v1.2.0: the label is gone and the cap is 1,000 WPM, at the owner's request.)
- RSVP removes looking back, so a one-tap "show me the sentence" and a jump back by sentence are core features.
- Children who are learning to read get a self-paced Read-Along mode with no timer. (Removed for now in v1.1.0; see tag `archive/read-along-v1.0`.)

## Status (2026-12-05, v1.0.0)

Done: Phase 0; from Phase 1 the reader, Read-Along with read-aloud, a 16-text library with licenses and
credits, 8 skins, PWA, engine tests, browser smoke test, README, MIT license, rewritten research page.
Earlier versions archived as `archive/*` tags.

v1.0.1 (2026-12-06): read-aloud explains when no speech voice is installed, and reads at a fixed gentle
pace instead of following the one-word speed.

v1.2.1 (2026-12-07): full screen on phones (first tap on Android; Add to Home Screen on iPhone, with a one-time tip), PNG home-screen icons, safe-area padding.

v1.2.0 (2026-12-06): redesigned from scratch in warm grey and maroon (Oxford skin, the default), with a live one-word demo on the home page, a speed control next to Start reading, and PDF import done on the device with PDF.js. Speed limit raised to 1,000 words per minute; the skimming label and speed hint are gone. After a Jobs-style review: library rows are single buttons, three skins (Oxford, Paper, Night) plus a High contrast option, Settings is one sheet, the pause screen shows only back, play, forward and speed, and key hints appear once. Eight more World English Bible texts on the Scripture shelf (24 texts in all).

v1.1.0 (2026-12-06): Broadsheet design (newsprint, Caslon, blackletter flag), later replaced by v1.2.0. Read-Along
and read-aloud are removed for now so the app is only rapid serial visual presentation (RSVP); they
remain in git history (v1.0.1) and can return later.

Next: re-source It Works from a 1926 scan, GitHub Actions CI, WebKit (Safari) testing, Hindi and more
languages, Phase 2.

## Phase 0: polish the draft (1-2 sessions)

Fix in place in `index.html`:

1. Wrap localStorage in try/catch. Today a blocked-storage browser stops the app loading.
2. Tapping the word should pause it. Today it pauses and resumes in the same tap. Use one `pointerup` handler and `touch-action: manipulation`.
3. Keyboard: shortcuts must work after the slider is used, Space key-repeat ignored, Space still activates a focused button.
4. Long words: grid `minmax(0,1fr) auto minmax(0,1fr)`, shrink or split words over about 16 characters so they fit on a phone.
5. Contrast to WCAG AA: hint, counter and meta text, white on red buttons, visible button borders, `:focus-visible` styles.
6. Hidden controls out of the Tab order (`inert`), focus moved to the reader on start, cursor hidden only after the mouse is idle.
7. Speed: cap at 700 WPM, label above 500 as skimming, warn once about rapid flashing text, honour `prefers-reduced-motion` (3-2-1 countdown, no instant autoplay).
8. Esc: first press leaves fullscreen and pauses, hint says so. Add `webkitfullscreenchange`.
9. Timing scheduled against `performance.now()`, pause when the tab is hidden.
10. Labels: textarea and WPM inputs labelled, arrow buttons with `aria-label`, a polite status region ("Paused, word 120 of 900, 300 WPM"). The changing word stays out of `aria-live`.
11. Fix the Byron quote in the sample ("All who joy would win").
12. Fix the invalid `font: 15px/1.5 inherit` line and size text in rem so browser text size settings apply.

## Phase 1: launch (v1.0)

Reader
- "What did I just read?": on pause, show the current and previous sentence as normal text with the word highlighted. Jump back by sentence.
- Pacing: extra time for rare words (frequency list), sentence and paragraph ends, ease up to speed on start and resume, resume a few words back.
- Text size setting up to half the screen height, light and dark themes, forced-colours support, focus letter shown by colour plus weight or underline.
- Resume position per text.
- Effective WPM shown honestly (pauses included).

Read-Along mode (children and new readers)
- The whole page in large type, the current word or phrase highlighted, tap to go forward or back, no timer.
- Read-aloud with highlighting through the browser's built-in speech. No speech recognition, which would send audio off the device.
- Andika or Atkinson Hyperlegible font option.

Library
- `texts/manifest.json`: title, author, year, language, level, source URL, license, attribution for every text, shown in the app.
- Starter shelf of about 15 texts:
  - Early readers: StoryWeaver and African Storybook level 1-2 stories (CC BY) in English, Spanish, French, Hindi, Swahili, isiZulu.
  - Ages 9-12: Aesop's Fables, Just So Stories, Grimm, one StoryWeaver level 4 story.
  - Teens and adults: Alice in Wonderland, Frederick Douglass's Narrative, a Sherlock Holmes story, the Gettysburg Address, a Spanish or French classic, It Works (RHJ, 1926).
  - Scripture shelf, opt-in: World English Bible (public domain worldwide).
- Licenses allowed: public domain, CC0, CC BY, CC BY-SA. Clean text from Standard Ebooks where possible, Gutenberg text with its header removed.
- It Works re-sourced from a 1926 scan with the scan URL recorded, labelled US public domain.
- Paste and .txt import.

Structure and quality
- Split into `index.html`, `style.css`, `app.js`, `engine.js` (tokenizer, focus letter, timing). No build step.
- PWA: manifest, small service worker, icons. Installs on Android, Chromebooks and iPhone home screen, works offline. Under 2 MB with the starter library.
- Tests: `node --test` for the engine, Playwright smoke test in Chromium and WebKit, axe accessibility check, all in one GitHub Actions workflow.
- MIT license for code, `texts/LICENSE.md` for content.
- README with the mission, live link, shortcuts and privacy note. Short CONTRIBUTING.md and issue templates ("Add a text", "Translate", "Report a problem").
- `RESEARCH_AND_IMPROVEMENTS.md` rewritten as a short, cited "What RSVP is and isn't" page.
- Tag `v1.0.0`.

## Phase 2: reach

- Languages: `Intl.Segmenter` word splitting (Chinese, Japanese, Thai), grapheme-safe focus letter (Indic, emoji), right-to-left layout, characters per minute for CJK, UI strings in locale files, community translation on Weblate.
- Measurement, on device and opt-in: a calibration passage read normally and in RSVP with five questions each, effective rate = WPM x proportion correct, comfort rating, CSV export. Researcher studies only with fixed public passages and pre-registered questions.
- Import: EPUB (vendored JSZip) and PDF (vendored pdf.js), loaded only when used.
- Phrase mode (2-3 words).
- Grown-up settings area: cap speed, load sight-word lists (Dolch, Fry).
- Classroom: projector view, Page Up/Down for presenter clickers, share a text by link or QR code with no server.
- Offline distribution: single-file zip for USB and SD cards, Kolibri and Internet-in-a-Box packages, Android app via TWA.
- Accessibility conformance report (VPAT) for school procurement.

## Rules for every phase

- No accounts, analytics, ads, cookies, third-party fonts or CDNs.
- No streaks, leaderboards, speed badges or nags.
- Pause and "show full text" always one tap away.
- Every text has a recorded source and license.
- Every public claim is backed by a citation or by the app's own measurements.

## Decisions for the owner

1. Name: keep "SpeedReader", or a name that promises less (for example "One Word Reader").
2. Speed cap: 700 WPM recommended.
3. Default sample text: It Works for adults, a children's story on the Read-Along shelf.
4. Older pages: keep `reader1.html` and `index_old.html` served, or keep them in git history and tags only.
5. Custom domain, or stay on github.io.
