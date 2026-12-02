// RUNG's front door: build a game, draw it, wire the controls, run the clock.
// A `?shot=` URL stages a screenshot scene instead of a fresh title screen.
import { newGame, startGame, submitGuess, tick, useHint } from './game.js';
import { render } from './render.js';
import { shotFromUrl, stageShot } from './shots.js';

const root = document.getElementById('app');
const BEST_KEY = 'rung-best-score';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // No storage (file://, private mode): the game still plays fine.
  }
}

const { name: shot, seed } = shotFromUrl(window.location.href);
let state = newGame(seed);
if (!state) {
  root.textContent = 'RUNG could not build its ladders. Reload to try again.';
  throw new Error('no ladder could be built');
}
state.best = loadBest();

if (shot) {
  stageShot(shot, state);
  if (shot === 'end') state.best = Math.max(state.best, state.score);
} else {
  // A fresh visit shuffles the ladders; the seed stays fixed for shots.
  state = newGame((Date.now() % 2147483647) + 1);
  if (!state) {
    root.textContent = 'RUNG could not build its ladders. Reload to try again.';
    throw new Error('no ladder could be built');
  }
  state.best = loadBest();
}

let input = null;

function draw() {
  input = render(state, root, hooks);
  if (state.screen === 'win' || state.screen === 'over') {
    if (state.score > state.best) {
      state.best = state.score;
      saveBest(state.best);
    }
  }
}

function restart() {
  const keepBest = state.best;
  const fresh = newGame((Date.now() % 2147483647) + 1);
  if (!fresh) return;
  state = fresh;
  state.best = keepBest;
  draw();
}

const hooks = {
  onStart() {
    startGame(state);
    draw();
  },
  onRestart: restart,
  onType(value) {
    state.guess = value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (input) {
      const pos = input.selectionStart;
      input.value = state.guess;
      input.setSelectionRange(pos, pos);
    }
  },
  onGuess() {
    const before = state.screen;
    submitGuess(state);
    draw();
    if (before === 'play' && state.screen === 'play' && input) input.focus();
  },
  onHint() {
    useHint(state);
    draw();
  },
};

document.addEventListener('keydown', (e) => {
  if (state.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    startGame(state);
    draw();
    return;
  }
  if (state.screen !== 'play') return;
  if (e.key === 'h' || e.key === 'H') {
    useHint(state);
    draw();
  } else if (e.key === 'r' || e.key === 'R') {
    restart();
  }
});

// One second of clock, only while playing.
window.setInterval(() => {
  if (state.screen !== 'play') return;
  if (tick(state)) draw();
  else {
    const clock = root.querySelector('.clock');
    if (clock) {
      clock.textContent = '⏱ ' + state.timeLeft + 's';
      clock.classList.toggle('low', state.timeLeft <= 20);
    }
  }
}, 1000);

draw();
