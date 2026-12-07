// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const E = require('../engine.js');

test('tokenize marks sentence, clause and paragraph ends', () => {
  const t = E.tokenize('Hello there, world. Next one!\n\nNew paragraph');
  assert.deepStrictEqual(t.map(x => x.end), [null, 'clause', 'sent', null, 'para', null, 'para']);
  assert.deepStrictEqual(t.map(x => x.sent), [0, 0, 0, 1, 1, 2, 2]);
  assert.deepStrictEqual(t.map(x => x.para), [0, 0, 0, 0, 0, 1, 1]);
});

test('empty and whitespace text give no tokens', () => {
  assert.strictEqual(E.tokenize('').length, 0);
  assert.strictEqual(E.tokenize('   \n\n  ').length, 0);
});

test('long words are split so they fit on a phone', () => {
  const t = E.tokenize('incomprehensibilities-everywhere');
  assert.ok(t.length >= 2);
  t.forEach(x => assert.ok(E.graphemes(x.w).length <= 16, x.w));
});

test('scripts without spaces are split into words', () => {
  const t = E.tokenize('我爱读书。你呢？', 'zh');
  assert.ok(t.length > 2);
  assert.strictEqual(t[t.length - 1].end, 'para');
});

test('focus letter sits a little left of centre and skips leading punctuation', () => {
  assert.strictEqual(E.orpIndex('a'), 0);
  assert.strictEqual(E.orpIndex('word'), 1);
  assert.strictEqual(E.orpIndex('reading'), 2);
  assert.strictEqual(E.orpIndex('"Hello'), 2);
  assert.deepStrictEqual(E.splitAtOrp('Hello'), ['H', 'e', 'llo']);
});

test('focus letter never splits a grapheme', () => {
  const parts = E.splitAtOrp('नमस्ते');
  assert.strictEqual(parts.join(''), 'नमस्ते');
});

test('timing: base speed, pauses, and plain mode', () => {
  const [w] = E.tokenize('word');
  assert.strictEqual(E.duration({ w: 'word', end: null }, 300, { smart: false }), 200);
  const [a, b] = E.tokenize('Stop. Go');
  assert.ok(E.duration(a, 300) > E.duration({ w: 'Stop', end: null }, 300) * 2);
  assert.ok(w.f > 0);
  assert.ok(b.end === 'para');
});

test('speed is clamped to the safe range', () => {
  assert.strictEqual(E.clampWPM(5000), E.MAX_WPM);
  assert.strictEqual(E.clampWPM(1), E.MIN_WPM);
  assert.strictEqual(E.clampWPM('abc'), 300);
  assert.strictEqual(E.MAX_WPM, 1000);
});

test('effective WPM with pauses is below the dial setting', () => {
  const t = E.tokenize('One two three. Four five, six seven.\n\nEight nine ten.');
  const eff = E.effectiveWPM(t, 300);
  assert.ok(eff > 100 && eff < 300, String(eff));
  assert.strictEqual(E.effectiveWPM(t, 300, { smart: false }), 300);
});

test('ramp starts at 70% and reaches full speed', () => {
  assert.strictEqual(E.rampedWPM(300, 0, 20), 210);
  assert.strictEqual(E.rampedWPM(300, 20, 20), 300);
});

test('sentence navigation', () => {
  const t = E.tokenize('A b c. D e f. G h.');
  assert.strictEqual(E.nextSentence(t, 0), 3);
  assert.strictEqual(E.prevSentence(t, 4), 3);
  assert.strictEqual(E.prevSentence(t, 3), 0);
  assert.deepStrictEqual(E.sentenceRange(t, 1), [3, 5]);
});

test('hash is stable and differs by text', () => {
  assert.strictEqual(E.hash('abc'), E.hash('abc'));
  assert.notStrictEqual(E.hash('abc'), E.hash('abd'));
});
