/* SpeedReader app: library, settings and skins, RSVP reader. */
(function () {
  'use strict';

  const E = window.Engine;
  const $ = id => document.getElementById(id);
  const root = document.documentElement;

  /* ───────── Skins (CSS lives in skins.css) ───────── */
  const SKINS = [
    { id: 'oxford', name: 'Oxford' },
    { id: 'paper', name: 'Paper' },
    { id: 'night', name: 'Night' },
  ];
  const SHELVES = [
    { id: 'all', name: 'All' },
    { id: 'early', name: 'Beginning readers' },
    { id: 'kids', name: 'Young readers' },
    { id: 'adult', name: 'Adults' },
    { id: 'scripture', name: 'Scripture' },
  ];

  /* ───────── Storage that never throws ───────── */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode or full */ } },
  };

  const DEFAULTS = {
    skin: 'oxford', font: 'skin', wpm: 300, size: 1, focus: 'color',
    smart: true, ramp: true, countdown: false, breaks: true, shelf: 'all', contrast: false, seenHint: false,
  };
  const settings = Object.assign({}, DEFAULTS, store.get('sr.settings', {}));
  if (settings.skin === 'contrast') { settings.skin = DEFAULTS.skin; settings.contrast = true; }
  if (!SKINS.some(k => k.id === settings.skin)) settings.skin = DEFAULTS.skin; // e.g. a retired skin
  const reducedMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Phones and tablets: stay full screen for the whole visit, not only while reading.
  const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const standalone = (window.matchMedia && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) || navigator.standalone === true;
  let saveTimer = null;
  function saveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store.set('sr.settings', settings), 250);
  }
  // Don't lose a change made just before the page closes or reloads.
  addEventListener('pagehide', () => { clearTimeout(saveTimer); store.set('sr.settings', settings); });

  const positions = store.get('sr.pos', {});
  function savePos() {
    if (!doc) return;
    positions[doc.key] = idx;
    store.set('sr.pos', positions);
  }

  /* ───────── Library and text loading ───────── */
  const LIBRARY = Array.isArray(window.SR_LIBRARY) && window.SR_LIBRARY.length ? window.SR_LIBRARY : [{
    id: 'it-works', title: 'It Works', author: 'R. H. Jarrett (RHJ)', year: 1926, lang: 'en', dir: 'ltr',
    shelf: 'adult', words: 2515, license: 'Public domain (US)', source: 'https://www.youtube.com/watch?v=kju5bfjuKvY', note: '',
  }];
  const textCache = {};
  const waiting = {};
  window.SR_TEXT = function (id, text) {
    textCache[id] = text;
    if (waiting[id]) { waiting[id].forEach(f => f(text)); delete waiting[id]; }
  };
  // Texts are plain JS files so they also load from file:// pages.
  function loadText(id) {
    if (textCache[id] != null) return Promise.resolve(textCache[id]);
    return new Promise((resolve, reject) => {
      (waiting[id] = waiting[id] || []).push(resolve);
      const s = document.createElement('script');
      s.src = 'texts/' + encodeURIComponent(id) + '.js';
      s.onerror = () => { delete waiting[id]; s.remove(); reject(new Error('Could not load ' + id)); };
      document.head.appendChild(s);
    });
  }

  const langName = (() => {
    let dn = null;
    try { dn = new Intl.DisplayNames([navigator.language || 'en'], { type: 'language' }); } catch (e) {}
    return code => { try { return dn ? dn.of(code) : code; } catch (e) { return code; } };
  })();

  function minutes(words) { return Math.max(1, Math.round(words / settings.wpm)); }

  function renderShelves() {
    const box = $('shelves');
    box.textContent = '';
    SHELVES.forEach(sh => {
      if (sh.id !== 'all' && !LIBRARY.some(b => b.shelf === sh.id)) return;
      const b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = sh.name;
      b.setAttribute('aria-pressed', String(settings.shelf === sh.id));
      b.onclick = () => { settings.shelf = sh.id; saveSettings(); renderShelves(); renderBooks(); };
      box.appendChild(b);
    });
  }

  function resumePct(b) {
    const p = positions['lib:' + b.id];
    return p >= 10 && b.words && p < b.words - 1 ? Math.max(1, Math.round((p / b.words) * 100)) : 0;
  }

  // The library is a quiet list: each row is one button. Licences live in one Credits section.
  function renderBooks() {
    const box = $('books');
    box.textContent = '';
    LIBRARY.filter(b => settings.shelf === 'all' || b.shelf === settings.shelf).forEach(b => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'book';
      row.setAttribute('aria-label', 'Read ' + b.title + ' one word at a time');
      row.onclick = () => openLibrary(b);
      const h = document.createElement('span'); h.className = 'b-title'; h.textContent = b.title;
      h.lang = b.lang || 'en'; if (b.dir) h.dir = b.dir;
      const by = document.createElement('span'); by.className = 'by';
      by.textContent = [b.author, b.year].filter(Boolean).join(', ');
      const facts = document.createElement('span'); facts.className = 'facts';
      facts.textContent = `${langName(b.lang || 'en')} · ${minutes(b.words || 0)} min`;
      const pct = resumePct(b);
      if (pct) {
        const r = document.createElement('span'); r.className = 'resume';
        r.textContent = ` · ${pct}% read`;
        facts.appendChild(r);
      }
      row.append(h, by, facts);
      if (b.warning) {
        const w = document.createElement('span'); w.className = 'warning';
        w.textContent = 'Note: ' + b.warning;
        row.appendChild(w);
      }
      box.appendChild(row);
    });
  }

  function renderCredits() {
    const box = $('credits');
    box.textContent = '';
    LIBRARY.forEach(b => {
      const p = document.createElement('p');
      const t = document.createElement('strong'); t.textContent = b.title; t.lang = b.lang || 'en';
      p.append(t, ` · ${[b.author, b.year].filter(Boolean).join(', ')} · ${b.license || ''}`);
      if (b.source) {
        p.append(' · ');
        const a = document.createElement('a'); a.href = b.source; a.textContent = 'source'; a.rel = 'noopener'; a.target = '_blank';
        p.append(a);
      }
      if (b.note) { const n = document.createElement('span'); n.className = 'cnote'; n.textContent = b.note; p.append(n); }
      box.appendChild(p);
    });
  }

  function openLibrary(b) {
    enterFullscreen(); // now, while the tap still counts as a user gesture
    settings.last = b.id; saveSettings();
    loadText(b.id).then(text => {
      openDoc({ key: 'lib:' + b.id, title: b.title, lang: b.lang || 'en', dir: b.dir || 'ltr', text });
    }).catch(() => {
      const n = $('libraryNote'); n.hidden = false; n.textContent = 'Sorry, that text could not be loaded.';
    });
  }

  /* ───────── Hero: start reading, speed, and a live demo ───────── */
  function heroBook() {
    return LIBRARY.find(b => b.id === settings.last) || LIBRARY.find(b => b.id === 'it-works') || LIBRARY[0];
  }
  function renderHero() {
    const b = heroBook();
    const pct = resumePct(b);
    $('heroStart').textContent = pct ? 'Continue reading' : 'Start reading';
    $('heroNext').textContent = pct
      ? `${b.title} · ${pct}% read`
      : `${b.title} · ${b.author ? b.author + ' · ' : ''}${minutes(b.words || 0)} min`;
    $('spdOut').textContent = settings.wpm;
  }
  $('heroStart').onclick = () => openLibrary(heroBook());
  $('spdDown').onclick = () => setWPM(settings.wpm - 20);
  $('spdUp').onclick = () => setWPM(settings.wpm + 20);
  const sheet = $('settings');
  $('openSettings').onclick = () => { if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', ''); };
  $('closeSettings').onclick = () => { if (sheet.close) sheet.close(); else sheet.removeAttribute('open'); };
  sheet.addEventListener('click', e => { if (e.target === sheet) $('closeSettings').onclick(); }); // tap outside closes
  $('toOwn').onclick = () => {
    $('pane-own').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => ta.focus({ preventScroll: true }), reducedMotion ? 0 : 450);
  };

  // The hero shows the product working: a short line, one word at a time.
  function startDemo() {
    const el = $('demoWord');
    const [a, b, c] = el.children;
    const toks = E.tokenize('Read one word at a time. Your eyes stay still, and the words come to you.');
    let i = 0;
    const put = k => { const [x, y, z] = E.splitAtOrp(toks[k].w); a.textContent = x; b.textContent = y; c.textContent = z; };
    put(0);
    if (reducedMotion) return;
    (function next() {
      if ($('home').hidden || document.hidden) { setTimeout(next, 600); return; }
      put(i);
      const ms = E.duration(toks[i], 240);
      i = (i + 1) % toks.length;
      setTimeout(next, i === 0 ? ms + 1600 : ms);
    })();
  }

  /* ───────── Your own text or PDF ───────── */
  const ta = $('textArea');
  ta.value = store.get('sr.own', '');
  let ownTitle = store.get('sr.ownTitle', '') || '';
  function ownMeta() {
    const n = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
    $('ownMeta').textContent = n ? `${ownTitle ? ownTitle + ' · ' : ''}${n.toLocaleString()} words · about ${minutes(n)} min` : '';
  }
  function setOwn(text, title) {
    ta.value = text;
    ownTitle = title || '';
    store.set('sr.own', ta.value);
    store.set('sr.ownTitle', ownTitle);
    ownMeta();
  }
  let ownTimer = null;
  ta.addEventListener('input', () => {
    clearTimeout(ownTimer);
    ownTimer = setTimeout(() => { if (!ta.value.trim()) ownTitle = ''; ownMeta(); store.set('sr.own', ta.value); }, 300);
  });

  // PDF.js (Mozilla, Apache 2.0) is bundled in vendor/ and loaded only when a PDF is opened.
  let pdfjsReady = null;
  function loadPdfJs() {
    if (pdfjsReady) return pdfjsReady;
    pdfjsReady = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/pdfjs/pdf.min.js';
      s.onload = () => {
        const L = window.pdfjsLib;
        if (!L) { reject(new Error('PDF reader missing')); return; }
        L.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
        resolve(L);
      };
      s.onerror = () => { pdfjsReady = null; reject(new Error('PDF reader could not load')); };
      document.head.appendChild(s);
    });
    return pdfjsReady;
  }

  // One page of PDF text items -> paragraphs. Lines come from hasEOL; a vertical gap
  // well above the usual line spacing starts a new paragraph; end-of-line hyphens are joined.
  function pageToText(items) {
    const lines = [];
    let cur = '', y = null;
    for (const it of items) {
      if (typeof it.str !== 'string') continue;
      if (cur === '' && it.str.trim()) y = it.transform[5];
      cur += it.str;
      if (it.hasEOL) { if (cur.trim()) lines.push({ t: cur.trim(), y }); cur = ''; }
    }
    if (cur.trim()) lines.push({ t: cur.trim(), y });
    const body = lines.filter(l => !/^\d{1,4}$/.test(l.t)); // drop bare page numbers
    const gaps = [];
    for (let i = 1; i < body.length; i++) {
      const g = Math.abs(body[i - 1].y - body[i].y);
      if (g > 0) gaps.push(g);
    }
    gaps.sort((p, q) => p - q);
    const usual = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
    let out = '';
    body.forEach((l, i) => {
      if (i === 0) { out = l.t; return; }
      const gap = Math.abs(body[i - 1].y - l.y);
      if (usual && gap > usual * 1.45) out += '\n\n' + l.t;
      else if (/[\p{L}]-$/u.test(out) && /^\p{Ll}/u.test(l.t)) out = out.slice(0, -1) + l.t;
      else out += ' ' + l.t;
    });
    return out;
  }

  async function pdfToText(data, onPage) {
    const L = await loadPdfJs();
    const pdf = await L.getDocument({ data, isEvalSupported: false }).promise;
    const pages = [];
    try {
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        pages.push(pageToText((await page.getTextContent()).items));
        page.cleanup();
        onPage(n, pdf.numPages);
      }
    } finally { pdf.destroy(); }
    return pages.filter(p => p.trim()).join('\n\n');
  }

  async function openFile(f) {
    if (!f) return;
    const msg = $('ownMeta');
    const name = f.name.replace(/\.[^.]+$/, '');
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (!isPdf) {
      const r = new FileReader();
      r.onload = () => setOwn(String(r.result || ''), name);
      r.readAsText(f);
      return;
    }
    msg.textContent = 'Opening PDF…';
    try {
      const text = await pdfToText(await f.arrayBuffer(), (n, total) => { msg.textContent = `Reading PDF, page ${n} of ${total}…`; });
      if (text.replace(/\s/g, '').length < 20) {
        msg.textContent = 'This PDF has no selectable text. It may be a scanned image, which this reader cannot read.';
        return;
      }
      setOwn(text, name);
    } catch (err) {
      msg.textContent = err && err.name === 'PasswordException'
        ? 'This PDF is password protected. Open it elsewhere and save an unlocked copy.'
        : 'Sorry, that PDF could not be read.';
    }
  }
  $('fileInput').addEventListener('change', e => {
    openFile(e.target.files && e.target.files[0]);
    e.target.value = '';
  });
  // Drop a file anywhere on the home page.
  $('home').addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('drop').classList.add('over'); } });
  $('home').addEventListener('dragleave', e => { if (e.target === $('home') || !$('home').contains(e.relatedTarget)) $('drop').classList.remove('over'); });
  $('home').addEventListener('drop', e => {
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault();
    $('drop').classList.remove('over');
    openFile(e.dataTransfer.files[0]);
  });

  function openOwn() {
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    enterFullscreen();
    store.set('sr.own', ta.value);
    openDoc({ key: 'own:' + E.hash(text), title: ownTitle || 'Your text', lang: '', dir: 'auto', text });
  }
  $('ownRead').onclick = openOwn;

  /* ───────── Settings UI ───────── */
  const OPTS = [['smart', 'smart'], ['ramp', 'ramp'], ['countdown', 'optCountdown'], ['breaks', 'breaks'], ['contrast', 'contrast']];
  function applySettings() {
    root.dataset.skin = settings.contrast ? 'contrast' : settings.skin;
    $('rWpmOut').textContent = settings.wpm + ' wpm';
    if (settings.font === 'skin') delete root.dataset.font; else root.dataset.font = settings.font;
    root.dataset.focus = settings.focus;
    root.style.setProperty('--size', settings.size);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#e9e7e4';
    ['wpm', 'wpmNum', 'rWpm'].forEach(id => { if (document.activeElement !== $(id)) $(id).value = settings.wpm; });
    $('size').value = settings.size;
    $('font').value = settings.font;
    $('focus').value = settings.focus;
    OPTS.forEach(([k, id]) => { $(id).checked = !!settings[k]; });
    document.querySelectorAll('.skin').forEach(b => b.setAttribute('aria-checked', String(b.dataset.id === settings.skin)));
  }

  function buildSkins() {
    const box = $('skins');
    SKINS.forEach(s => {
      const b = document.createElement('button');
      b.className = 'skin';
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.id = s.id;
      const sw = document.createElement('span');
      sw.className = 'swatch';
      sw.dataset.skin = s.id; // the swatch wears its own skin's variables
      sw.style.background = 'var(--bg)';
      sw.style.color = 'var(--word)';
      sw.style.fontFamily = 'var(--font-word)';
      sw.innerHTML = 'R<span style="color:var(--focus-letter)">e</span>ad';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = s.name;
      b.append(sw, name);
      b.onclick = () => { settings.skin = s.id; saveSettings(); applySettings(); };
      box.appendChild(b);
    });
    box.addEventListener('keydown', e => {
      if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const i = SKINS.findIndex(s => s.id === settings.skin);
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
      settings.skin = SKINS[(i + d + SKINS.length) % SKINS.length].id;
      saveSettings(); applySettings();
      box.querySelector(`[data-id="${settings.skin}"]`).focus();
    });
  }

  function setWPM(v) {
    settings.wpm = E.clampWPM(v);
    saveSettings();
    applySettings();
    ownMeta();
    renderBooksSoon();
    if (doc) updateStatus();
  }
  let booksTimer = null;
  function renderBooksSoon() { $('spdOut').textContent = settings.wpm; clearTimeout(booksTimer); booksTimer = setTimeout(() => { renderBooks(); renderHero(); }, 200); }

  $('wpm').addEventListener('input', e => setWPM(e.target.value));
  $('rWpm').addEventListener('input', e => setWPM(e.target.value));
  $('wpmNum').addEventListener('change', e => setWPM(e.target.value));
  $('size').addEventListener('input', e => { settings.size = +e.target.value; saveSettings(); applySettings(); });
  $('font').addEventListener('change', e => { settings.font = e.target.value; saveSettings(); applySettings(); });
  $('focus').addEventListener('change', e => { settings.focus = e.target.value; saveSettings(); applySettings(); });
  OPTS.forEach(([k, id]) => $(id).addEventListener('change', e => { settings[k] = e.target.checked; saveSettings(); applySettings(); }));

  /* ───────── Shared document state ───────── */
  let doc = null;      // {key, title, lang, dir, text, tokens}
  let idx = 0;
  let mode = null;     // 'rsvp' while reading

  function openDoc(d) {
    d.tokens = E.tokenize(d.text, d.lang);
    if (!d.tokens.length) return;
    doc = d;
    const saved = positions[d.key] || 0;
    idx = saved > 0 && saved < d.tokens.length - 1 ? E.sentenceStart(d.tokens, saved) : 0;
    $('home').hidden = true;
    openReader(true);
  }

  function backHome() {
    stopAll();
    savePos();
    $('reader').hidden = true;
    $('home').hidden = false;
    mode = null;
    if (!touch) exitFullscreen();
    renderBooks();
    renderHero();
    doc = null;
  }

  function stopAll() {
    pause(true);
    clearCountdown();
  }

  /* ───────── Fullscreen ───────── */
  function enterFullscreen() {
    const el = root;
    try {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch (e) {}
  }
  function exitFullscreen() {
    try {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
    } catch (e) {}
  }
  function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function onFsChange() { if (!isFullscreen() && playing) pause(); }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  if (touch && !standalone) {
    document.addEventListener('pointerup', function first() {
      if (!isFullscreen()) enterFullscreen();
    }, { once: true, capture: true });
  }
  // iPhone Safari has no fullscreen for pages: the home-screen app is the way.
  const iosSafari = /iP(hone|od)/.test(navigator.userAgent) && !standalone;
  if (iosSafari && !store.get('sr.tipDone', false)) $('installTip').hidden = false;
  $('tipClose').onclick = () => { $('installTip').hidden = true; store.set('sr.tipDone', true); };

  /* ───────── RSVP reader ───────── */
  const reader = $('reader');
  const wordEl = $('word');
  const [preEl, orpEl, postEl] = wordEl.children;
  let playing = false;
  let timer = null;
  let nextAt = 0;
  let sinceStart = 0;
  let rewindOnResume = false;
  let readMs = 0, playStartedAt = 0, lastBreakAt = 0;
  const BREAK_MS = 10 * 60 * 1000;

  function needsCenter() {
    // The focus-letter split breaks joined scripts and right-to-left text.
    return settings.focus === 'plain' || doc.dir === 'rtl' ||
      /[֐-ࣿऀ-෿぀-鿿฀-໿]/.test(doc.text.slice(0, 2000));
  }

  function show() {
    const t = doc.tokens[idx];
    if (!t) return;
    if (needsCenter()) {
      wordEl.classList.add('center');
      preEl.textContent = ''; postEl.textContent = '';
      orpEl.textContent = t.w;
      orpEl.style.color = 'inherit';
      $('guides').hidden = true;
    } else {
      wordEl.classList.remove('center');
      orpEl.style.color = '';
      $('guides').hidden = false;
      const [a, b, c] = E.splitAtOrp(t.w);
      preEl.textContent = a; orpEl.textContent = b; postEl.textContent = c;
    }
    $('progress').style.width = ((idx + 1) / doc.tokens.length) * 100 + '%';
    if (!playing) updateStatus();
  }

  function updateStatus() {
    if (!doc || mode !== 'rsvp') return;
    const n = doc.tokens.length;
    const left = doc.tokens.slice(idx).reduce((s, t) => s + E.duration(t, settings.wpm, { smart: settings.smart }), 0);
    const mins = Math.max(1, Math.round(left / 60000));
    $('rstatus').textContent = `Word ${(idx + 1).toLocaleString()} of ${n.toLocaleString()} · ` +
      `${mins} min left`;
  }

  function openReader(fresh) {
    mode = 'rsvp';
    rewindOnResume = false;
    reader.hidden = false;
    $('done').hidden = true;
    wordEl.lang = doc.lang || '';
    wordEl.dir = doc.dir === 'rtl' ? 'rtl' : 'ltr';
    $('context').lang = doc.lang || '';
    $('context').dir = doc.dir || 'auto';
    applySettings();
    show();
    enterFullscreen();
    if (fresh && (settings.countdown || reducedMotion)) startCountdown(); else play();
  }

  let cdTimer = null;
  function startCountdown() {
    const el = $('countdown');
    let n = 3;
    el.hidden = false;
    el.textContent = n;
    showControls(false);
    cdTimer = setInterval(() => {
      n--;
      if (n <= 0) { clearCountdown(); play(); } else el.textContent = n;
    }, 700);
  }
  function clearCountdown() { clearInterval(cdTimer); cdTimer = null; $('countdown').hidden = true; }

  function schedule() {
    clearTimeout(timer);
    const wpm = settings.ramp ? E.rampedWPM(settings.wpm, sinceStart, 20) : settings.wpm;
    const dur = E.duration(doc.tokens[idx], wpm, { smart: settings.smart });
    const now = performance.now();
    // Deadline-based: no drift; if we fell far behind (tab throttled), restart the clock.
    nextAt = nextAt && nextAt > now - 250 ? nextAt + dur : now + dur;
    timer = setTimeout(tick, Math.max(0, nextAt - performance.now()));
  }

  function tick() {
    if (!playing) return;
    if (idx >= doc.tokens.length - 1) { finish(); return; }
    idx++;
    sinceStart++;
    show();
    if (idx % 25 === 0) savePos();
    if (settings.breaks) {
      const total = readMs + (performance.now() - playStartedAt);
      if (total - lastBreakAt >= BREAK_MS) {
        lastBreakAt = total;
        pause();
        showContext('Time for a short rest. Look away from the screen for a moment, then press Play.');
        return;
      }
    }
    schedule();
  }

  function play() {
    if (!doc) return;
    if (idx >= doc.tokens.length - 1) idx = 0;
    if (rewindOnResume) idx = Math.max(0, idx - 2);
    rewindOnResume = false;
    playing = true;
    sinceStart = 0;
    nextAt = 0;
    playStartedAt = performance.now();
    $('bPlay').textContent = 'Pause';
    $('context').hidden = true;
    $('done').hidden = true;
    showControls(false);
    show();
    schedule();
  }

  function pause(silent) {
    if (playing) readMs += performance.now() - playStartedAt;
    const was = playing;
    playing = false;
    clearTimeout(timer);
    if (!doc || mode !== 'rsvp') return;
    $('bPlay').textContent = 'Play';
    if (silent) return;
    rewindOnResume = was;
    showControls(true);
    showContext();
    updateStatus();
    $('hint').hidden = settings.seenHint;
    if (!settings.seenHint) { settings.seenHint = true; saveSettings(); }
    savePos();
    $('live').textContent = `Paused. ${$('rstatus').textContent}`;
  }

  function togglePlay() { if (cdTimer) return; if (playing) pause(); else play(); }

  // Show the previous and current sentence as normal text when paused.
  function showContext(message) {
    const box = $('context');
    box.textContent = '';
    if (message) {
      box.textContent = message;
      box.hidden = false;
      return;
    }
    const t = doc.tokens;
    const s = t[idx].sent;
    const [pa, pb] = E.sentenceRange(t, s - 1);
    const [ca, cb] = E.sentenceRange(t, s);
    if (pa >= 0) {
      const prev = document.createElement('span');
      prev.className = 'prev';
      prev.textContent = t.slice(pa, pb + 1).map(x => x.w).join(' ') + ' ';
      box.appendChild(prev);
    }
    for (let i = ca; i <= cb; i++) {
      if (i === idx) {
        const m = document.createElement('mark');
        m.textContent = t[i].w;
        box.appendChild(m);
      } else box.append(t[i].w);
      if (i < cb) box.append(' ');
    }
    box.hidden = false;
  }

  function step(to) {
    idx = Math.max(0, Math.min(doc.tokens.length - 1, to));
    rewindOnResume = false;
    show();
    if (playing) { nextAt = 0; schedule(); }
    else { showContext(); updateStatus(); }
  }

  function finish() {
    pause(true);
    const mins = readMs / 60000;
    const n = doc.tokens.length;
    $('doneStats').textContent = mins > 0.05
      ? `${n.toLocaleString()} words in ${mins < 1 ? Math.round(mins * 60) + ' seconds' : Math.round(mins) + ' min'}` +
        ` (about ${Math.round(n / mins)} words per minute including pauses).`
      : `${n.toLocaleString()} words.`;
    positions[doc.key] = 0;
    store.set('sr.pos', positions);
    $('done').hidden = false;
    $('context').hidden = true;
    showControls(false);
    if (!touch) exitFullscreen();
    $('bAgain').focus();
  }

  /* Controls: shown on pause or mouse movement, hidden while reading. */
  let hideTimer = null;
  function showControls(on) {
    reader.classList.toggle('show-controls', on);
    $('controls').inert = !on;
    reader.classList.toggle('hide-cursor', !on && playing);
  }
  function flashControls() {
    showControls(true);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if (playing) showControls(false); }, 2000);
  }

  reader.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !cdTimer) flashControls(); });
  // One handler for mouse, touch and pen: tap the word area to pause or play.
  $('stage').addEventListener('pointerup', e => {
    if (e.button > 0) return;
    if (!$('done').hidden) return;
    togglePlay();
  });

  $('bPlay').onclick = togglePlay;
  $('bBack').onclick = () => step(idx - 1);
  $('bFwd').onclick = () => step(idx + 1);
  $('bExit').onclick = backHome;
  $('bDoneExit').onclick = backHome;
  $('bAgain').onclick = () => { idx = 0; readMs = 0; lastBreakAt = 0; $('done').hidden = true; enterFullscreen(); play(); };

  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });

  /* ───────── Keyboard ───────── */
  document.addEventListener('keydown', e => {
    const tag = e.target.tagName;
    const type = e.target.type;

    if (mode === 'rsvp' && !reader.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); backHome(); return; }
      if (!$('done').hidden) return;
      if (tag === 'INPUT' && type === 'number') return;
      if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return; // let the button act
      const onSlider = tag === 'INPUT' && type === 'range';
      switch (e.key) {
        case ' ':
          e.preventDefault();
          if (!e.repeat) togglePlay();
          break;
        case 'ArrowLeft':
          if (onSlider) return;
          e.preventDefault();
          step(e.shiftKey ? E.prevSentence(doc.tokens, idx) : idx - 1);
          flashControls();
          break;
        case 'ArrowRight':
          if (onSlider) return;
          e.preventDefault();
          step(e.shiftKey ? E.nextSentence(doc.tokens, idx) : idx + 1);
          flashControls();
          break;
        case 'ArrowUp':
          if (onSlider) return;
          e.preventDefault(); setWPM(settings.wpm + 20); flashControls();
          break;
        case 'ArrowDown':
          if (onSlider) return;
          e.preventDefault(); setWPM(settings.wpm - 20); flashControls();
          break;
      }
      return;
    }

  });

  /* ───────── Start ───────── */
  buildSkins();
  applySettings();
  renderShelves();
  renderBooks();
  renderCredits();
  renderHero();
  ownMeta();
  startDemo();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // For tests and debugging.
  window.SR = { settings, get doc() { return doc; }, get idx() { return idx; }, get playing() { return playing; }, openDoc, backHome };
})();
