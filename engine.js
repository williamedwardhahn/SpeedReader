/* SpeedReader engine: text -> tokens, focus letter, timing.
   Pure functions, no DOM. Loads as a classic script (window.Engine)
   and as a Node module (for tests). */
(function (root) {
  'use strict';

  const MIN_WPM = 50;
  const MAX_WPM = 700;
  const SKIM_WPM = 500;
  const LONG_TOKEN = 16;

  const hasSeg = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function';
  // Scripts written without spaces between words.
  const NO_SPACE = /[぀-ヿ㐀-鿿豈-﫿฀-๿຀-໿က-႟ក-៿]/;
  const WORDCHAR = /[\p{L}\p{N}]/u;
  const SENT_END = /[.!?。！？؟।]["'”’)\]»]*$/;
  const CLAUSE_END = /[,;:—–…、،]["'”’)\]»]*$|--$/;

  // Very common English words: read faster than rare ones (Rayner 1998).
  const COMMON = new Set(('the of and a to in is you that it he was for on are as with his they i at be ' +
    'this have from or one had by word but not what all were we when your can said there use an each ' +
    'which she do how their if will up other about out many then them these so some her would make like ' +
    'him into time has look two more go see no way could my than first been who its now find long down ' +
    'day did get come made may part').split(' '));

  let gseg = null;
  function graphemes(s) {
    if (!hasSeg) return Array.from(s);
    gseg = gseg || new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(gseg.segment(s), x => x.segment);
  }

  // Split long tokens (URLs, compounds) so they fit on a phone.
  function splitLong(w) {
    if (graphemes(w).length <= LONG_TOKEN) return [w];
    const parts = w.split(/(?<=[-—–])/).filter(Boolean);
    const out = [];
    for (const p of parts) {
      const g = graphemes(p);
      if (g.length <= LONG_TOKEN) { out.push(p); continue; }
      for (let i = 0; i < g.length; i += 12) {
        const chunk = g.slice(i, i + 12).join('');
        out.push(i + 12 < g.length ? chunk + '-' : chunk);
      }
    }
    return out;
  }

  function wordsOf(para, lang) {
    if (hasSeg && NO_SPACE.test(para)) {
      const out = [];
      for (const s of new Intl.Segmenter(lang || undefined, { granularity: 'word' }).segment(para)) {
        const t = s.segment.trim();
        if (!t) continue;
        if (s.isWordLike || !out.length) out.push(t);
        else out[out.length - 1] += t; // punctuation joins the word before it
      }
      return out;
    }
    return para.split(/\s+/).filter(Boolean).flatMap(splitLong);
  }

  /* tokenize(text) -> [{w, sent, para, end}] where end is
     'para' | 'sent' | 'clause' | null */
  function tokenize(text, lang) {
    const tokens = [];
    let sent = 0;
    const paras = String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/);
    paras.forEach((p, pi) => {
      const ws = wordsOf(p.trim(), lang);
      ws.forEach((w, i) => {
        let end = null;
        if (SENT_END.test(w)) end = 'sent';
        else if (CLAUSE_END.test(w)) end = 'clause';
        if (i === ws.length - 1) end = 'para';
        tokens.push({ w, sent, para: pi, end, f: pace(w, end) });
        if (end === 'sent' || end === 'para') sent++;
      });
    });
    return tokens;
  }

  // Index (in graphemes) of the focus letter: a little left of centre.
  function orpIndex(word) {
    const g = graphemes(word);
    let lead = g.findIndex(c => WORDCHAR.test(c));
    if (lead < 0) lead = 0;
    const n = g.filter(c => WORDCHAR.test(c)).length;
    const base = n <= 1 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : n <= 13 ? 3 : 4;
    return Math.min(g.length - 1, lead + base);
  }

  function splitAtOrp(word) {
    const g = graphemes(word);
    const i = orpIndex(word);
    return [g.slice(0, i).join(''), g[i] || '', g.slice(i + 1).join('')];
  }

  // Timing factor for a word, relative to the base 60000/wpm.
  function pace(w, end) {
    let f = 1;
    const bare = w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
    const len = Array.from(bare).length;
    if (COMMON.has(bare) && len <= 4) f *= 0.85;
    else if (len > 8) f *= 1 + Math.min(0.6, (len - 8) * 0.06);
    if (end === 'para') f *= 2.8;
    else if (end === 'sent') f *= 2.2;
    else if (end === 'clause') f *= 1.5;
    return f;
  }

  /* Milliseconds to show a token. opts.smart=false gives plain fixed timing. */
  function duration(tok, wpm, opts) {
    const ms = 60000 / clampWPM(wpm);
    if (opts && opts.smart === false) return ms;
    return ms * (tok.f != null ? tok.f : pace(tok.w, tok.end));
  }

  // Ease in: start at 70% speed, reach full speed after `rampWords` words.
  function rampedWPM(wpm, wordsSinceStart, rampWords) {
    const n = rampWords == null ? 20 : rampWords;
    if (!n || wordsSinceStart >= n) return wpm;
    return wpm * (0.7 + 0.3 * (wordsSinceStart / n));
  }

  // Real words per minute including all pauses.
  function effectiveWPM(tokens, wpm, opts) {
    if (!tokens.length) return 0;
    const total = tokens.reduce((s, t) => s + duration(t, wpm, opts), 0);
    return Math.round(tokens.length / (total / 60000));
  }

  function clampWPM(v) {
    const x = Number(v);
    if (v === '' || v == null || !Number.isFinite(x)) return 300;
    return Math.max(MIN_WPM, Math.min(MAX_WPM, Math.round(x / 10) * 10));
  }

  function sentenceStart(tokens, i) {
    const s = tokens[i] && tokens[i].sent;
    while (i > 0 && tokens[i - 1].sent === s) i--;
    return i;
  }

  function sentenceRange(tokens, sent) {
    let a = -1, b = -1;
    for (let i = 0; i < tokens.length; i++) if (tokens[i].sent === sent) { if (a < 0) a = i; b = i; }
    return [a, b];
  }

  // Jump to start of current sentence, or the previous one if already there.
  function prevSentence(tokens, i) {
    const s = sentenceStart(tokens, i);
    return s < i ? s : sentenceStart(tokens, Math.max(0, s - 1));
  }

  function nextSentence(tokens, i) {
    const s = tokens[i] ? tokens[i].sent : 0;
    let j = i;
    while (j < tokens.length && tokens[j].sent === s) j++;
    return Math.min(j, tokens.length - 1);
  }

  // Small stable hash for "resume where I left off".
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + ':' + str.length;
  }

  const Engine = {
    MIN_WPM, MAX_WPM, SKIM_WPM,
    tokenize, pace, orpIndex, splitAtOrp, duration, rampedWPM, effectiveWPM, clampWPM,
    sentenceStart, sentenceRange, prevSentence, nextSentence, hash, graphemes,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
