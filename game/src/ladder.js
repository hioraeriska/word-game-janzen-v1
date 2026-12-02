// RUNG's wordplay: a ladder whose rule changes on every rung.
// Each rule is a pure predicate over two four-letter words, used both to
// build ladders and to judge the player's guesses, so a guess is legal
// exactly when the builder could have used the same step.
import { WORDS4, WORD_SET } from './words.js';

export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/** The five rung rules, in the order a ladder climbs them. */
export const RULES = [
  {
    id: 'swap',
    name: 'SWAP ONE',
    hint: 'Change exactly ONE letter. Any letter, any spot.',
    short: 'change 1 letter',
  },
  {
    id: 'vowel',
    name: 'VOWEL ONLY',
    hint: 'Change exactly ONE VOWEL (A E I O U). Consonants must stay put.',
    short: 'change 1 vowel only',
  },
  {
    id: 'shuffle',
    name: 'SHUFFLE',
    hint: 'Rearrange the SAME four letters into a different real word.',
    short: 'anagram the letters',
  },
  {
    id: 'rotate',
    name: 'ROTATE',
    hint: 'Move the FIRST letter to the END. The result must be a real word.',
    short: 'first letter to the end',
  },
  {
    id: 'swap',
    name: 'SWAP ONE',
    hint: 'Change exactly ONE letter. Any letter, any spot.',
    short: 'change 1 letter',
  },
];

/** Positions where two words differ. */
function diffAt(a, b) {
  const out = [];
  for (let i = 0; i < 4; i += 1) if (a[i] !== b[i]) out.push(i);
  return out;
}

export function isSwapOne(a, b) {
  return diffAt(a, b).length === 1;
}

export function isVowelOnly(a, b) {
  const d = diffAt(a, b);
  return d.length === 1 && VOWELS.has(a[d[0]]) && VOWELS.has(b[d[0]]);
}

export function isShuffle(a, b) {
  if (a === b) return false;
  return a.split('').sort().join('') === b.split('').sort().join('');
}

export function isRotate(a, b) {
  return b === a.slice(1) + a[0];
}

const CHECKS = { swap: isSwapOne, vowel: isVowelOnly, shuffle: isShuffle, rotate: isRotate };

/** Does `word` follow `from` under `rule`? Both must be real words. */
export function followsRule(rule, from, word) {
  if (!WORD_SET.has(word) || word.length !== 4) return false;
  return CHECKS[rule.id](from, word);
}

/** Why a guess is illegal: '' when legal, else a plain-English reason. */
export function whyIllegal(rule, from, word) {
  if (word.length !== 4) return 'That is not a four-letter word.';
  if (!WORD_SET.has(word)) return word + ' is not in the word list.';
  if (word === from) return 'That is the word you are standing on.';
  const d = diffAt(from, word);
  if (rule.id === 'swap' && d.length !== 1) return 'SWAP ONE means change exactly one letter.';
  if (rule.id === 'vowel') {
    if (d.length !== 1) return 'VOWEL ONLY means change exactly one letter.';
    if (!VOWELS.has(from[d[0]]) || !VOWELS.has(word[d[0]])) return 'VOWEL ONLY means change a vowel, not a consonant.';
  }
  if (rule.id === 'shuffle' && !isShuffle(from, word)) return 'SHUFFLE means use the same four letters, rearranged.';
  if (rule.id === 'rotate' && !isRotate(from, word)) return 'ROTATE means move the first letter to the end.';
  return '';
}

// ---- deterministic randomness (mulberry32) ----

export function rngFromSeed(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- ladder building: built around the rotate rung ----

/**
 * Build one ladder: five rungs from `start`, each step obeying that rung's
 * rule. The rotate rung is the bottleneck (only ~40 words rotate into a
 * real word), so the ladder is built around it instead of searched blind:
 * pick a rotation pair first, then walk backwards through shuffle, vowel
 * and swap to a start, and one swap forward from the pair to a target.
 * Returns { start, target, steps } or null when no ladder fits.
 */
export function buildLadder(rng) {
  const pairs = rotationPairs();
  // Try pairs in a shuffled order so ladders vary between games.
  const order = [...pairs];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const [a, b] of order) {
    const ladder = ladderAroundPair(rng, a, b);
    if (ladder) return ladder;
  }
  return null;
}

/** Every [word, rotation] pair in the list, both directions usable. */
export function rotationPairs() {
  const out = [];
  for (const w of WORDS4) {
    const r = w.slice(1) + w[0];
    if (r !== w && WORD_SET.has(r)) out.push([w, r]);
  }
  return out;
}

function anagramGroup(word) {
  const sorted = word.split('').sort().join('');
  return WORDS4.filter((w) => w.split('').sort().join('') === sorted);
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function ladderAroundPair(rng, a, b) {
  // Rung 3 (shuffle) must land on `a` from a different anagram of it,
  // and `b` (the rotation of `a`) must not already be on the ladder.
  const group = anagramGroup(a).filter((w) => w !== a && w !== b);
  if (group.length === 0) return null;
  const w2 = pick(rng, group);
  // Rung 2 (vowel): any word one vowel away from w2.
  const w1s = WORDS4.filter((w) => w !== w2 && isVowelOnly(w, w2) && w !== a && w !== b);
  if (w1s.length === 0) return null;
  const w1 = pick(rng, w1s);
  // Rung 1 (swap): any word one letter away from w1.
  const starts = WORDS4.filter((w) => isSwapOne(w, w1) && w !== w2 && w !== a && w !== b);
  if (starts.length === 0) return null;
  const start = pick(rng, starts);
  // Rung 5 (swap): any word one letter away from b.
  const targets = WORDS4.filter((w) => isSwapOne(b, w) && w !== start && w !== w1 && w !== w2 && w !== a);
  if (targets.length === 0) return null;
  const target = pick(rng, targets);
  return { start, target, steps: [w1, w2, a, b, target] };
}

/** A fresh ladder; retries until one exists (the pair walk rarely fails). */
export function newLadder(rng) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const ladder = buildLadder(rng);
    if (ladder) return ladder;
  }
  return null;
}
