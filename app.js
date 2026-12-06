/* SpeedReader app: library, settings and skins, RSVP reader, Read-Along. */
(function () {
  'use strict';

  const E = window.Engine;
  const $ = id => document.getElementById(id);
  const root = document.documentElement;

  /* ───────── Skins (CSS lives in skins.css) ───────── */
  const SKINS = [
    { id: 'cinema', name: 'Cinema' },
    { id: 'classic', name: 'Classic' },
    { id: 'paper', name: 'Paper' },
    { id: 'night', name: 'Night' },
    { id: 'instrument', name: 'Instrument' },
    { id: 'ocean', name: 'Ocean' },
    { id: 'sunny', name: 'Sunny' },
    { id: 'contrast', name: 'High contrast' },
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
    skin: 'cinema', font: 'skin', wpm: 300, size: 1, focus: 'color',
    smart: true, ramp: true, countdown: false, breaks: true, shelf: 'all',
  };
  const settings = Object.assign({}, DEFAULTS, store.get('sr.settings', {}));
  const reducedMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let saveTimer = null;
  function saveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store.set('sr.settings', settings), 250);
  }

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

  function renderBooks() {
    const box = $('books');
    box.textContent = '';
    LIBRARY.filter(b => settings.shelf === 'all' || b.shelf === settings.shelf).forEach(b => {
      const card = document.createElement('article');
      card.className = 'book';
      card.lang = b.lang || 'en';
      if (b.dir) card.dir = b.dir;
      const h = document.createElement('h3'); h.textContent = b.title;
      const by = document.createElement('div'); by.className = 'by';
      by.textContent = [b.author, b.year].filter(Boolean).join(', ');
      const facts = document.createElement('div'); facts.className = 'facts'; facts.lang = 'en'; facts.dir = 'ltr';
      facts.textContent = `${langName(b.lang || 'en')} · ${(b.words || 0).toLocaleString()} words · about ${minutes(b.words || 0)} min`;
      card.append(h, by, facts);

      const key = 'lib:' + b.id;
      if (positions[key] >= 10 && b.words && positions[key] < b.words - 1) {
        const r = document.createElement('div'); r.className = 'resume'; r.lang = 'en'; r.dir = 'ltr';
        r.textContent = `Resume at ${Math.max(1, Math.round((positions[key] / b.words) * 100))}%`;
        card.appendChild(r);
      }

      const act = document.createElement('div'); act.className = 'actions'; act.dir = 'ltr';
      const early = b.shelf === 'early';
      const read = document.createElement('button');
      read.className = 'btn small' + (early ? '' : ' primary');
      read.textContent = 'Read';
      read.setAttribute('aria-label', 'Read ' + b.title + ' one word at a time');
      read.onclick = () => openLibrary(b, 'rsvp');
      const along = document.createElement('button');
      along.className = 'btn small' + (early ? ' primary' : '');
      along.textContent = 'Read-Along';
      along.setAttribute('aria-label', 'Read-Along: ' + b.title);
      along.onclick = () => openLibrary(b, 'along');
      if (early) act.append(along, read); else act.append(read, along);
      card.appendChild(act);

      const lic = document.createElement('div'); lic.className = 'license'; lic.lang = 'en'; lic.dir = 'ltr';
      lic.append(b.license || '');
      if (b.source) {
        lic.append(' · ');
        const a = document.createElement('a'); a.href = b.source; a.textContent = 'source'; a.rel = 'noopener'; a.target = '_blank';
        lic.append(a);
      }
      card.appendChild(lic);
      if (b.warning) {
        const w = document.createElement('div'); w.className = 'warning'; w.lang = 'en'; w.dir = 'ltr';
        w.textContent = 'Note: ' + b.warning;
        card.insertBefore(w, act);
      }
      if (b.note) {
        const d = document.createElement('details'); d.className = 'credits'; d.lang = 'en'; d.dir = 'ltr';
        const sm = document.createElement('summary'); sm.textContent = 'Credits';
        const p = document.createElement('p'); p.textContent = b.note;
        d.append(sm, p);
        card.appendChild(d);
      }
      box.appendChild(card);
    });
  }

  function openLibrary(b, mode) {
    loadText(b.id).then(text => {
      openDoc({ key: 'lib:' + b.id, title: b.title, lang: b.lang || 'en', dir: b.dir || 'ltr', text }, mode);
    }).catch(() => {
      const n = $('libraryNote'); n.hidden = false; n.textContent = 'Sorry, that text could not be loaded.';
    });
  }

  /* ───────── Your own text ───────── */
  const ta = $('textArea');
  ta.value = store.get('sr.own', '');
  function ownMeta() {
    const n = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
    $('ownMeta').textContent = n ? `${n.toLocaleString()} words · about ${minutes(n)} min at ${settings.wpm} WPM` : '';
  }
  let ownTimer = null;
  ta.addEventListener('input', () => {
    clearTimeout(ownTimer);
    ownTimer = setTimeout(() => { ownMeta(); store.set('sr.own', ta.value); }, 300);
  });
  $('fileInput').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { ta.value = String(r.result || ''); store.set('sr.own', ta.value); ownMeta(); };
    r.readAsText(f);
    e.target.value = '';
  });
  function openOwn(mode) {
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    store.set('sr.own', ta.value);
    openDoc({ key: 'own:' + E.hash(text), title: 'Your text', lang: '', dir: 'auto', text }, mode);
  }
  $('ownRead').onclick = () => openOwn('rsvp');
  $('ownAlong').onclick = () => openOwn('along');

  /* Tabs */
  function selectTab(which) {
    ['library', 'own'].forEach(t => {
      const on = t === which;
      $('tab-' + t).setAttribute('aria-selected', String(on));
      $('pane-' + t).hidden = !on;
    });
  }
  $('tab-library').onclick = () => selectTab('library');
  $('tab-own').onclick = () => selectTab('own');

  /* ───────── Settings UI ───────── */
  const OPTS = [['smart', 'smart'], ['ramp', 'ramp'], ['countdown', 'optCountdown'], ['breaks', 'breaks']];
  function applySettings() {
    root.dataset.skin = settings.skin;
    if (settings.font === 'skin') delete root.dataset.font; else root.dataset.font = settings.font;
    root.dataset.focus = settings.focus;
    root.style.setProperty('--size', settings.size);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#1a1a2e';
    ['wpm', 'wpmNum', 'rWpm', 'rWpmNum'].forEach(id => { if (document.activeElement !== $(id)) $(id).value = settings.wpm; });
    $('skimNote').hidden = settings.wpm <= E.SKIM_WPM;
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
  function renderBooksSoon() { clearTimeout(booksTimer); booksTimer = setTimeout(renderBooks, 200); }

  $('wpm').addEventListener('input', e => setWPM(e.target.value));
  $('rWpm').addEventListener('input', e => setWPM(e.target.value));
  $('wpmNum').addEventListener('change', e => setWPM(e.target.value));
  $('rWpmNum').addEventListener('change', e => setWPM(e.target.value));
  $('size').addEventListener('input', e => { settings.size = +e.target.value; saveSettings(); applySettings(); });
  $('font').addEventListener('change', e => { settings.font = e.target.value; saveSettings(); applySettings(); });
  $('focus').addEventListener('change', e => { settings.focus = e.target.value; saveSettings(); applySettings(); });
  OPTS.forEach(([k, id]) => $(id).addEventListener('change', e => { settings[k] = e.target.checked; saveSettings(); }));

  /* ───────── Shared document state ───────── */
  let doc = null;      // {key, title, lang, dir, text, tokens}
  let idx = 0;
  let mode = null;     // 'rsvp' | 'along'

  function openDoc(d, m) {
    d.tokens = E.tokenize(d.text, d.lang);
    if (!d.tokens.length) return;
    doc = d;
    const saved = positions[d.key] || 0;
    idx = saved > 0 && saved < d.tokens.length - 1 ? E.sentenceStart(d.tokens, saved) : 0;
    $('home').hidden = true;
    if (m === 'along') openAlong(); else openReader(true);
  }

  function backHome() {
    stopAll();
    savePos();
    $('reader').hidden = true;
    $('along').hidden = true;
    $('home').hidden = false;
    mode = null;
    exitFullscreen();
    renderBooks();
    doc = null;
  }

  function stopAll() {
    pause(true);
    stopSpeech();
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
    const eff = E.effectiveWPM(doc.tokens, settings.wpm, { smart: settings.smart });
    const left = doc.tokens.slice(idx).reduce((s, t) => s + E.duration(t, settings.wpm, { smart: settings.smart }), 0);
    const mins = Math.max(1, Math.round(left / 60000));
    $('rstatus').textContent = `Word ${(idx + 1).toLocaleString()} of ${n.toLocaleString()} · ` +
      `${settings.wpm} WPM (about ${eff} with pauses) · ${mins} min left` +
      (settings.wpm > E.SKIM_WPM ? ' · skimming speed' : '');
  }

  function openReader(fresh) {
    mode = 'rsvp';
    rewindOnResume = false;
    $('along').hidden = true;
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
    exitFullscreen();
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
  $('bSentBack').onclick = () => step(E.prevSentence(doc.tokens, idx));
  $('bSentFwd').onclick = () => step(E.nextSentence(doc.tokens, idx));
  $('bExit').onclick = backHome;
  $('bDoneExit').onclick = backHome;
  $('bAgain').onclick = () => { idx = 0; readMs = 0; lastBreakAt = 0; $('done').hidden = true; enterFullscreen(); play(); };
  $('bAlong').onclick = () => { pause(true); exitFullscreen(); openAlong(); };

  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });

  /* ───────── Read-Along ───────── */
  const alongText = $('alongText');
  let wordSpans = [];

  function openAlong() {
    mode = 'along';
    reader.hidden = true;
    $('along').hidden = false;
    $('alongTitle').textContent = doc.title;
    alongText.lang = doc.lang || '';
    alongText.dir = doc.dir || 'auto';
    renderAlong();
    markAlong(true);
    $('aNext').focus();
  }

  function renderAlong() {
    alongText.textContent = '';
    wordSpans = [];
    let p = null, s = null, lastPara = -1, lastSent = -1;
    doc.tokens.forEach((t, i) => {
      if (t.para !== lastPara) {
        p = document.createElement('p');
        alongText.appendChild(p);
        lastPara = t.para; lastSent = -1;
      }
      if (t.sent !== lastSent) {
        s = document.createElement('span');
        s.className = 's';
        p.appendChild(s);
        lastSent = t.sent;
      } else s.append(' ');
      const w = document.createElement('span');
      w.className = 'w';
      w.dataset.i = i;
      w.textContent = t.w;
      s.appendChild(w);
      wordSpans.push(w);
      if (t.end === 'sent') p.append(' ');
    });
  }

  let onWord = null, onSent = null;
  function markAlong(scroll) {
    if (onWord) onWord.classList.remove('on');
    if (onSent) onSent.classList.remove('on-sent');
    onWord = wordSpans[idx];
    if (!onWord) return;
    onWord.classList.add('on');
    onSent = onWord.parentElement;
    onSent.classList.add('on-sent');
    if (scroll) onWord.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
    if (idx % 10 === 0) savePos();
  }

  function alongGo(i) {
    idx = Math.max(0, Math.min(doc.tokens.length - 1, i));
    markAlong(true);
  }

  alongText.addEventListener('click', e => {
    const w = e.target.closest('.w');
    if (!w) return;
    stopSpeech();
    alongGo(+w.dataset.i);
    speakWord(doc.tokens[idx].w);
  });
  $('aNext').onclick = () => { stopSpeech(); alongGo(idx + 1); };
  $('aBack').onclick = () => { stopSpeech(); alongGo(idx - 1); };
  $('aExit').onclick = backHome;
  $('aRsvp').onclick = () => { stopSpeech(); openReader(true); };
  $('aBigger').onclick = () => { settings.size = Math.min(2.4, +(settings.size + 0.1).toFixed(1)); saveSettings(); applySettings(); };
  $('aSmaller').onclick = () => { settings.size = Math.max(0.6, +(settings.size - 0.1).toFixed(1)); saveSettings(); applySettings(); };

  /* Read aloud with the browser's own speech engine (stays on device or OS). */
  const synth = window.speechSynthesis;
  let speaking = false;
  if (!synth) $('aSpeak').hidden = true;

  function voiceFor(lang) {
    if (!synth || !lang) return null;
    const vs = synth.getVoices();
    return vs.find(v => v.lang && v.lang.toLowerCase().startsWith(lang.toLowerCase())) || null;
  }

  function speakWord(w) {
    if (!synth) return;
    const u = new SpeechSynthesisUtterance(w.replace(/[^\p{L}\p{N}'\s-]/gu, ''));
    u.lang = doc.lang || '';
    const v = voiceFor(doc.lang); if (v) u.voice = v;
    u.rate = 0.85;
    synth.cancel();
    synth.speak(u);
  }

  // Speak sentence by sentence from the current word, moving the highlight.
  function speakFrom(i) {
    if (!speaking || i >= doc.tokens.length) { stopSpeech(); return; }
    const t = doc.tokens;
    const [, b] = E.sentenceRange(t, t[i].sent);
    const words = t.slice(i, b + 1);
    const starts = [];
    let text = '';
    words.forEach((x, k) => { starts.push(text.length); text += x.w + (k < words.length - 1 ? ' ' : ''); });
    const u = new SpeechSynthesisUtterance(text);
    u.lang = doc.lang || '';
    const v = voiceFor(doc.lang); if (v) u.voice = v;
    u.rate = 0.9; // gentle, steady pace for new readers
    alongGo(i);
    u.onboundary = e => {
      if (e.name && e.name !== 'word') return;
      let k = 0;
      while (k + 1 < starts.length && starts[k + 1] <= e.charIndex) k++;
      idx = i + k;
      markAlong(false);
      if (onWord) onWord.scrollIntoView({ block: 'nearest' });
    };
    u.onend = () => { if (speaking) speakFrom(b + 1); };
    u.onerror = e => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') sayNoVoice();
      stopSpeech();
    };
    synth.speak(u);
  }

  function stopSpeech() {
    if (!synth) return;
    speaking = false;
    synth.cancel();
    $('aSpeak').setAttribute('aria-pressed', 'false');
    $('aSpeak').innerHTML = '&#128264; Read aloud';
  }

  // Voices load asynchronously; wait briefly for them before deciding there are none.
  function voicesReady() {
    if (synth.getVoices().length) return Promise.resolve(true);
    return new Promise(res => {
      const done = () => res(synth.getVoices().length > 0);
      synth.addEventListener('voiceschanged', done, { once: true });
      setTimeout(done, 1200);
    });
  }

  function sayNoVoice() {
    const m = $('aMsg');
    m.textContent = 'No speech voice is installed in this browser. Try another browser, or add a voice in your system settings.';
    m.hidden = false;
    clearTimeout(sayNoVoice.t);
    sayNoVoice.t = setTimeout(() => { m.hidden = true; }, 7000);
  }

  $('aSpeak').onclick = async () => {
    if (speaking) { stopSpeech(); return; }
    if (!(await voicesReady())) { sayNoVoice(); return; }
    speaking = true;
    $('aSpeak').setAttribute('aria-pressed', 'true');
    $('aSpeak').innerHTML = '&#9632; Stop';
    synth.cancel();
    speakFrom(idx);
  };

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

    if (mode === 'along' && !$('along').hidden) {
      if (e.key === 'Escape') { e.preventDefault(); backHome(); return; }
      if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
      if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); stopSpeech(); alongGo(idx + 1); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); stopSpeech(); alongGo(idx - 1); }
    }
  });

  /* ───────── Start ───────── */
  buildSkins();
  applySettings();
  renderShelves();
  renderBooks();
  ownMeta();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // For tests and debugging.
  window.SR = { settings, get doc() { return doc; }, get idx() { return idx; }, get playing() { return playing; }, openDoc, backHome };
})();
