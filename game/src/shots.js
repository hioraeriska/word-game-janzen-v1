// Deterministic screenshot scenes behind ?shot=start|play|end&seed=N.
// Each scene sets the real game state directly (no autoplay), so the same
// seed always shows the same frame — the frame a player really sees.
import { startGame, submitGuess } from './game.js';
import { RULES } from './ladder.js';
import { WORD_SET } from './words.js';

/** Stage `state` for the named shot. Returns the screen to show. */
export function stageShot(name, state) {
  if (name === 'play') {
    startGame(state);
    // Climb the first two rungs with the builder's own answers, then leave
    // a half-typed guess on rung three, exactly as a player would see it.
    state.guess = state.ladders[0].steps[0];
    submitGuess(state);
    state.guess = state.ladders[0].steps[1];
    submitGuess(state);
    // A guess that is one letter off the real answer: it cannot be a word
    // in the list, so the feedback line shows a real, honest rejection.
    const answer = state.ladders[0].steps[2];
    let bad = (answer[0] === 'Z' ? 'Q' : 'Z') + answer.slice(1);
    if (WORD_SET.has(bad)) bad = 'ZZZZ';
    state.guess = bad;
    const rule = RULES[state.rung];
    state.message = bad + ' is not in the word list. ' + rule.name + ': ' + rule.hint;
    state.messageKind = 'bad';
    state.timeLeft = 87;
    return state;
  }
  if (name === 'end') {
    startGame(state);
    // Play every ladder to the top with the builder's answers.
    for (let l = 0; l < state.ladders.length; l += 1) {
      for (let r = 0; r < RULES.length; r += 1) {
        state.guess = state.ladders[state.ladderIndex].steps[state.rung];
        submitGuess(state);
        if (state.screen !== 'play') break;
      }
      if (state.screen !== 'play') break;
    }
    state.timeLeft = 63;
    return state;
  }
  return state; // anything else: the title screen, untouched
}

/** Read the shot name and seed out of the page URL. */
export function shotFromUrl(url) {
  const params = new URL(url, 'http://localhost').searchParams;
  const name = params.get('shot') || '';
  const seed = Number(params.get('seed') || '1') || 1;
  return { name, seed };
}
