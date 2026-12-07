#!/usr/bin/env python3
"""Browser smoke test for SpeedReader.

    python3 test/smoke.py            # Chromium (and WebKit if installed)

Opens index.html from disk, drives the real UI, and fails on any page error.
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / "index.html").as_uri()
failures = []


def check(name, ok, detail=""):
    print(("  ok   " if ok else "  FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        failures.append(name)


def run(browser_type):
    print(f"\n[{browser_type.name}]")
    try:
        browser = browser_type.launch()
    except Exception as e:  # engine not installed
        print("  skipped:", str(e).splitlines()[0])
        return
    errors = []

    # ── Desktop ──
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and "ERR_FILE_NOT_FOUND" not in m.text and errors.append(m.text))
    page.goto(URL)
    page.evaluate("localStorage.clear()")
    page.reload()

    check("library shows books", page.locator(".book").count() >= 1)
    check("Byron slogan shown", "Happiness was born a twin" in page.inner_text(".slogan"))

    # Skins: each one changes the background.
    page.click("#openSettings")
    check("settings open as a sheet", page.is_visible("#settings"))
    bgs = set()
    for b in page.locator(".skin").all():
        b.click()
        bgs.add(page.evaluate("['--bg','--word','--accent'].map(v => getComputedStyle(document.documentElement).getPropertyValue(v)).join()"))
    check("every skin has its own colours", len(bgs) == page.locator(".skin").count(), f"{len(bgs)} distinct")
    page.check("#contrast")
    check("high contrast option", page.evaluate("document.documentElement.dataset.skin") == "contrast")
    page.uncheck("#contrast")
    page.locator('.skin[data-id="night"]').click()
    page.click("#closeSettings")
    page.reload()
    check("skin choice survives reload", page.evaluate("document.documentElement.dataset.skin") == "night")

    # RSVP playback at 300 WPM.
    page.get_by_role("button", name="Read It Works one word at a time").click()
    page.wait_for_timeout(3000)
    i = page.evaluate("SR.idx")
    check("plays at a sane speed", 6 <= i <= 16, f"{i} words in 3 s")
    check("controls hidden while reading", not page.is_visible("#bPlay"))

    page.click("#stage")
    check("click on word pauses", page.evaluate("SR.playing") is False)
    check("context sentence shown on pause", page.is_visible("#context") and page.locator("#context mark").count() == 1)
    check("status line filled", "min left" in page.inner_text("#rstatus"))
    check("key hints shown on first pause", page.is_visible("#hint"))

    i0 = page.evaluate("SR.idx")
    page.keyboard.press("ArrowRight")
    check("arrow steps one word", page.evaluate("SR.idx") == i0 + 1)
    page.keyboard.press("Shift+ArrowRight")
    t = page.evaluate("[SR.idx, SR.doc.tokens[SR.idx].sent, SR.doc.tokens[SR.idx-1].sent]")
    check("shift+arrow jumps to next sentence", t[1] == t[2] + 1, str(t))

    # Slider focus must not swallow Space.
    page.focus("#rWpm")
    page.keyboard.press("Space")
    check("space plays after using slider", page.evaluate("SR.playing") is True)
    page.keyboard.press("Space")
    check("space pauses again", page.evaluate("SR.playing") is False)

    page.evaluate("document.activeElement.blur()")
    w0 = page.evaluate("SR.settings.wpm")
    page.keyboard.press("ArrowUp")
    check("up arrow raises speed", page.evaluate("SR.settings.wpm") == w0 + 20)
    page.evaluate("SR.settings.wpm = 300")

    # Long word stays centred on its focus letter.
    page.keyboard.press("Escape")
    page.fill("#textArea", "Short antidisestablishmentarianism word.")
    page.click("#ownRead")
    page.wait_for_timeout(200)
    page.click("#stage")
    page.keyboard.press("ArrowRight")  # the long word
    pos = page.evaluate("""() => {
        const r = document.querySelector('#word .orp').getBoundingClientRect();
        return [(r.left + r.right) / 2, innerWidth / 2];
    }""")
    check("focus letter on centre line", abs(pos[0] - pos[1]) < 12, f"{pos[0]:.0f} vs {pos[1]:.0f}")
    page.keyboard.press("Escape")
    check("Esc returns to library", page.is_visible("#home"))

    # PDF: text is extracted on the device, paragraphs kept, line-end hyphens joined.
    page.set_input_files("#fileInput", str(ROOT / "test" / "sample.pdf"))
    page.wait_for_function("document.querySelector('#textArea').value.includes('Page two')", timeout=20000)
    txt = page.input_value("#textArea")
    check("PDF text extracted", "quick brown fox" in txt and "extraordinarily" in txt and txt.count("\n\n") >= 3, repr(txt[:80]))

    # Read-Along is removed for now: one-word view only.
    check("no Read-Along buttons", page.get_by_role("button", name="Read-Along").count() == 0)
    page.close()

    # ── Phone: tap pauses (no double toggle) ──
    ctx = browser.new_context(viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=browser_type.name != "firefox")
    phone = ctx.new_page()
    phone.on("pageerror", lambda e: errors.append(str(e)))
    phone.goto(URL)
    phone.locator(".book").first.click()
    phone.wait_for_timeout(1200)
    phone.tap("#stage")
    phone.wait_for_timeout(300)
    check("phone: tap pauses and stays paused", phone.evaluate("SR.playing") is False)
    phone.tap("#stage")
    phone.wait_for_timeout(300)
    check("phone: tap again plays", phone.evaluate("SR.playing") is True)
    overflow = phone.evaluate("document.querySelector('#word').scrollWidth <= innerWidth + 1")
    check("phone: word fits on screen", overflow)
    ctx.close()

    # ── Storage blocked (private mode) must not break the app ──
    ctx = browser.new_context()
    ctx.add_init_script("Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });")
    p = ctx.new_page()
    perrs = []
    p.on("pageerror", lambda e: perrs.append(str(e)))
    p.goto(URL)
    check("works with storage blocked", p.locator(".book").count() >= 1 and not perrs, "; ".join(perrs)[:120])
    ctx.close()

    check("no page or console errors", not errors, "; ".join(errors)[:200])
    browser.close()


with sync_playwright() as pw:
    run(pw.chromium)
    run(pw.webkit)

print("\nFAILED: " + ", ".join(failures) if failures else "\nAll checks passed.")
sys.exit(1 if failures else 0)
