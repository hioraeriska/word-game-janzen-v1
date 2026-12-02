// RUNG's game state: three ladders, three lives, one clock per ladder.
// Pure logic, no DOM here — render.js draws whatever this holds.
import { RULES, newLadder, rngFromSeed, whyIllegal } from './ladder.js';

export const LADDERS_PER_GAME = 3;
export const LADDER_SECONDS = 120;
export const START_LIVES = 3;
export const POINTS_PER_RUNG = 100;
export const HINT_COST = 25;
export const TIME_BONUS_PER_SECOND = 2;

export function newGame(seed) {
  const rng = rngFromSeed(seed);
  const ladders = [];
  for (let i = 0; i < LADDERS_PER_GAME; i += 1) {
    const ladder = newLadder(rng);
    if (!ladder) return null;
    ladders.push(ladder);
  }
  return {
    seed,
    screen: 'title', // title | play | win | over
    ladderIndex: 0,
    ladders,
    rung: 0, // rungs climbed on the current ladder
    current: ladders[0].start,
    path: [ladders[0].start],
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: START_LIVES,
    timeLeft: LADDER_SECONDS,
    guess: '',
    message: 'Type a word, press Enter. Each rung has its own rule.',
    messageKind: 'info',
    hintsUsed: 0,
    hintLetter: -1, // index of the revealed letter on this rung, -1 = none
    guesses: 0,
    correct: 0,
    laddersWon: 0,
    finished: [], // { ladder, score, won } per finished ladder
    best: 0,
  };
}

export function currentLadder(state) {
  return state.ladders[state.ladderIndex];
}

export function currentRule(state) {
  return RULES[state.rung];
}

export function startGame(state) {
  state.screen = 'play';
  state.message = 'Rung 1: ' + currentRule(state).name + ' — ' + currentRule(state).hint;
  state.messageKind = 'info';
}

/** One second of clock. Returns 'timeout' when a ladder's time runs out. */
export function tick(state) {
  if (state.screen !== 'play') return null;
  state.timeLeft -= 1;
  if (state.timeLeft > 0) return null;
  return failLadder(state, 'Out of time — the ladder slips away.');
}

function finishLadder(state, won, note) {
  const ladder = currentLadder(state);
  const bonus = won ? state.timeLeft * TIME_BONUS_PER_SECOND : 0;
  state.score += bonus;
  if (won) state.laddersWon += 1;
  state.finished.push({ ladder, score: state.score, won, bonus });
  if (state.ladderIndex + 1 < LADDERS_PER_GAME) {
    state.ladderIndex += 1;
    state.rung = 0;
    state.current = currentLadder(state).start;
    state.path = [currentLadder(state).start];
    state.timeLeft = LADDER_SECONDS;
    state.guess = '';
    state.hintLetter = -1;
    state.message = 'Ladder ' + (state.ladderIndex + 1) + ' of ' + LADDERS_PER_GAME + '! ' + note;
    state.messageKind = won ? 'good' : 'bad';
    return 'next';
  }
  state.screen = state.laddersWon === LADDERS_PER_GAME ? 'win' : 'over';
  state.message = note;
  return state.screen;
}

function failLadder(state, note) {
  state.lives -= 1;
  state.streak = 0;
  if (state.lives <= 0) {
    state.screen = 'over';
    state.message = note + ' No lives left.';
    return 'over';
  }
  return finishLadder(state, false, note + ' One life lost.');
}

/** Submit the typed guess. Returns 'ok' | 'bad' | 'next' | 'win' | 'over'. */
export function submitGuess(state) {
  if (state.screen !== 'play') return null;
  const word = state.guess.trim().toUpperCase();
  state.guesses += 1;
  if (word.length === 0) {
    state.message = 'Type a four-letter word first.';
    state.messageKind = 'bad';
    return 'bad';
  }
  const rule = currentRule(state);
  const problem = whyIllegal(rule, state.current, word);
  if (problem) {
    state.lives -= 1;
    state.streak = 0;
    state.message = problem;
    state.messageKind = 'bad';
    if (state.lives <= 0) {
      state.screen = 'over';
      state.message = problem + ' No lives left.';
      return 'over';
    }
    return 'bad';
  }
  // Legal step: climb.
  state.correct += 1;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  const gained = POINTS_PER_RUNG + (state.streak > 1 ? (state.streak - 1) * 25 : 0);
  state.score += gained;
  state.current = word;
  state.path.push(word);
  state.rung += 1;
  state.guess = '';
  state.hintLetter = -1;
  if (state.rung >= RULES.length) {
    return finishLadder(state, true, 'Ladder complete! +' + (state.timeLeft * TIME_BONUS_PER_SECOND) + ' time bonus.');
  }
  const next = currentRule(state);
  state.message = 'Nice — ' + word + ' climbs! +' + gained + ' points. Next rung: ' + next.name + '.';
  state.messageKind = 'good';
  return 'ok';
}

/** Reveal one letter of a legal next step; costs points. */
export function useHint(state) {
  if (state.screen !== 'play') return null;
  if (state.hintLetter >= 0) {
    state.message = 'The hint is already showing — look at the glowing tile.';
    state.messageKind = 'info';
    return 'shown';
  }
  const ladder = currentLadder(state);
  const answer = ladder.steps[state.rung];
  let pos = -1;
  for (let i = 0; i < 4; i += 1) {
    if (answer[i] !== state.current[i]) { pos = i; break; }
  }
  if (pos < 0) pos = 0;
  state.hintLetter = pos;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - HINT_COST);
  state.message = 'Hint: tile ' + (pos + 1) + ' of the next word is ' + answer[pos] + ' (−' + HINT_COST + ' points).';
  state.messageKind = 'info';
  return 'hint';
}

export function ladderProgress(state) {
  return { ladder: state.ladderIndex + 1, total: LADDERS_PER_GAME, rung: state.rung, rungs: RULES.length };
}
