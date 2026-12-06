# What RSVP Is and Isn't

The research behind SpeedReader's design. Each feature is listed with the evidence it rests on.
The February 2026 version of this page is kept at git tag `archive/advanced-2026`.

## The method

Rapid Serial Visual Presentation (RSVP) shows one word at a time in a fixed spot, so the eyes do not
move across a line.

## What the evidence shows

| Finding | Source | What SpeedReader does |
|---|---|---|
| Reading speed is limited by word identification and language processing, not eye movements. Going faster than normal reading speed lowers comprehension. | Rayner, Schotter, Masson, Potter & Treiman (2016), *Psychological Science in the Public Interest* | Speed capped at 700 WPM; above 500 is labelled "skimming"; default 300 |
| Adults read non-fiction silently at about 238 WPM on average. | Brysbaert (2019), *Journal of Memory and Language* | Settings hint: "Most adults read 200–300 words per minute" |
| Readers look back at about 10–15% of words; blocking this lowers comprehension of harder sentences. | Schotter, Tran & Rayner (2014), *Psychological Science* | Pause shows the current and previous sentence; one-key jump back by sentence |
| Spritz-style RSVP gave lower literal comprehension and fewer blinks (more visual fatigue). | Benedetto et al. (2015), *Computers in Human Behavior* | Rest reminder every 10 minutes; flashing-text caution |
| Single sentences can be understood at about 12 words per second, mostly for gist. This does not extend to whole texts. | Potter, Kroll & Harris (1980) | No speed claims for books |
| Words are recognised fastest when the eye lands slightly left of centre. | O'Regan & Jacobs (1992) | The focus letter sits slightly left of centre and is fixed on a guide line |
| Rare and long words take longer to read; readers pause at sentence ends to integrate meaning. | Rayner (1998); Just & Carpenter (1980) | Smart pauses: common short words faster, long words slower, sentence and paragraph ends longer |
| Adaptive RSVP lowered task load on small mobile screens. | Öquist & Goldstein (2003) | Phone-first layout, tap to pause |
| Some low-vision readers read large-print RSVP well; results are mixed with central field loss. | Rubin & Turano (1992, 1994) | Word size up to 2.4×, High contrast skin, forced-colours support |
| Beginning readers learn through phonics and repeated, guided reading of connected text at their own pace. | National Reading Panel (2000); Kuhn & Stahl (2003) | Read-Along mode: full text, highlighted word, tap to move, read-aloud, no timer |

## Scope of claims

SpeedReader is an alternative way to read some text, for focus and for small screens. It makes no
claim to raise reading speed without lowering comprehension, to improve literacy, or to help with
dyslexia or ADHD. Children learning to read use Read-Along, not the one-word view.

## Measuring it

Claims about benefit come only from measurement. The plan in [ROADMAP.md](ROADMAP.md), Phase 2:
an on-device, opt-in check that reads a passage normally and in RSVP, asks five questions for each,
and reports effective rate (words per minute × proportion correct) and comfort.
