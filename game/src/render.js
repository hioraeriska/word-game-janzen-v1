// RUNG's face: every screen the player sees, drawn from game state.
// Title, play, win and game-over are all plain DOM so the rules, the
// controls and the twist stay readable in a screenshot.
import { RULES } from './ladder.js';
import { currentLadder, currentRule, ladderProgress } from './game.js';

const HEART_FULL = '♥';
const HEART_EMPTY = '♡';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function tile(letter, cls) {
  const t = el('span', 'tile' + (cls ? ' ' + cls : ''), letter || '');
  return t;
}

function wordTiles(word, hintPos, hintLetter) {
  const row = el('div', 'tiles');
  for (let i = 0; i < 4; i += 1) {
    const cls = i === hintPos ? 'hint' : '';
    row.appendChild(tile(i === hintPos ? hintLetter : (word[i] || ''), cls));
  }
  return row;
}

/** The ladder rail: target on top, rungs climbed below, start at the foot. */
function ladderRail(state) {
  const ladder = currentLadder(state);
  const rail = el('div', 'rail');
  rail.appendChild(el('div', 'rail-title', 'TARGET'));
  rail.appendChild(wordTiles(ladder.target, -1, ''));
  for (let i = RULES.length - 1; i >= 0; i -= 1) {
    const step = el('div', 'rail-step');
    const label = el('span', 'rail-rule', RULES[i].name);
    let word = '????';
    let cls = 'todo';
    if (i < state.rung) { word = state.path[i + 1]; cls = 'done'; }
    else if (i === state.rung) { word = state.current; cls = 'here'; }
    step.appendChild(label);
    step.appendChild(wordTiles(word, -1, ''));
    step.classList.add(cls);
    rail.appendChild(step);
  }
  rail.appendChild(el('div', 'rail-title', 'START'));
  rail.appendChild(wordTiles(ladder.start, -1, ''));
  return rail;
}

function header(state, onRestart) {
  const head = el('header', 'topbar');
  const brand = el('div', 'brand');
  brand.appendChild(el('span', 'logo', 'RUNG'));
  brand.appendChild(el('span', 'tag', 'the ladder that rewrites its own rules'));
  head.appendChild(brand);
  const stats = el('div', 'stats');
  stats.appendChild(el('span', 'stat', 'SCORE ' + state.score));
  const p = ladderProgress(state);
  stats.appendChild(el('span', 'stat', 'LADDER ' + p.ladder + '/' + p.total));
  const lives = el('span', 'stat lives');
  for (let i = 0; i < 3; i += 1) lives.appendChild(el('span', i < state.lives ? 'heart full' : 'heart', i < state.lives ? HEART_FULL : HEART_EMPTY));
  stats.appendChild(lives);
  const clock = el('span', 'stat clock' + (state.timeLeft <= 20 ? ' low' : ''), '⏱ ' + state.timeLeft + 's');
  stats.appendChild(clock);
  head.appendChild(stats);
  const again = el('button', 'btn ghost', '↺ Restart');
  again.addEventListener('click', onRestart);
  head.appendChild(again);
  return head;
}

function ruleBanner(state) {
  const rule = currentRule(state);
  const p = ladderProgress(state);
  const box = el('div', 'rulebox');
  box.appendChild(el('div', 'rule-kicker', 'RUNG ' + (p.rung + 1) + ' OF ' + p.rungs + ' — THE RULE RIGHT NOW'));
  box.appendChild(el('div', 'rule-name', rule.name));
  box.appendChild(el('div', 'rule-hint', rule.hint));
  return box;
}

function playScreen(state, hooks) {
  const wrap = el('div', 'screen play');
  wrap.appendChild(header(state, hooks.onRestart));
  const main = el('div', 'main');
  main.appendChild(ladderRail(state));
  const centre = el('div', 'centre');
  centre.appendChild(ruleBanner(state));
  centre.appendChild(el('div', 'now-label', 'YOU ARE ON'));
  const answer = currentLadder(state).steps[state.rung];
  centre.appendChild(wordTiles(state.current, state.hintLetter, state.hintLetter >= 0 ? answer[state.hintLetter] : ''));
  const form = el('div', 'guessrow');
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 4;
  input.value = state.guess;
  input.placeholder = 'TYPE YOUR WORD';
  input.setAttribute('aria-label', 'Your guess');
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.addEventListener('input', () => { hooks.onType(input.value); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); hooks.onGuess(); }
  });
  form.appendChild(input);
  const guessBtn = el('button', 'btn big', 'GUESS ⏎');
  guessBtn.addEventListener('click', hooks.onGuess);
  form.appendChild(guessBtn);
  const hintBtn = el('button', 'btn', '💡 Hint −25');
  hintBtn.addEventListener('click', hooks.onHint);
  form.appendChild(hintBtn);
  centre.appendChild(form);
  const msg = el('div', 'message ' + state.messageKind, state.message);
  centre.appendChild(msg);
  const keys = el('div', 'keys', 'Keyboard: type letters · Enter = guess · H = hint · R = restart');
  centre.appendChild(keys);
  main.appendChild(centre);
  const side = el('div', 'side');
  side.appendChild(el('div', 'side-title', 'HOW TO PLAY'));
  const list = el('ol', 'howto');
  list.appendChild(el('li', null, 'Climb from START to TARGET, one word at a time.'));
  list.appendChild(el('li', null, 'Every rung has its OWN rule — read the banner, it changes.'));
  list.appendChild(el('li', null, 'A wrong word costs a life. Three lives, three ladders.'));
  list.appendChild(el('li', null, 'Fast climbs earn a time bonus. Streaks pay extra.'));
  list.appendChild(el('li', null, 'Stuck? A hint reveals one letter (−25 points).'));
  side.appendChild(list);
  side.appendChild(el('div', 'side-note', 'The twist: the ladder rewrites its own rules as you climb. No two rungs play the same.'));
  main.appendChild(side);
  wrap.appendChild(main);
  return { node: wrap, input };
}

function titleScreen(state, hooks) {
  const wrap = el('div', 'screen title');
  wrap.appendChild(el('div', 'big-logo', 'RUNG'));
  wrap.appendChild(el('div', 'big-tag', 'The word ladder that rewrites its own rules'));
  const panel = el('div', 'howto-panel');
  panel.appendChild(el('div', 'panel-title', 'HOW TO PLAY'));
  const rows = [
    ['1 · CLIMB', 'Turn the START word into the TARGET word, one step at a time.'],
    ['2 · ONE RULE PER RUNG', 'Rung 1: SWAP ONE letter. Rung 2: change a VOWEL only. Rung 3: SHUFFLE the letters. Rung 4: ROTATE the first letter to the end. Rung 5: SWAP ONE again.'],
    ['3 · EVERY GUESS MUST BE A REAL WORD', 'Wrong words cost a life. You have 3 lives and 120 seconds per ladder.'],
    ['4 · THREE LADDERS', 'Finish all three to win. Fast climbs and streaks score more.'],
  ];
  for (const [h, b] of rows) {
    const row = el('div', 'howto-row');
    row.appendChild(el('div', 'howto-h', h));
    row.appendChild(el('div', 'howto-b', b));
    panel.appendChild(row);
  }
  wrap.appendChild(panel);
  const start = el('button', 'btn big start-btn', '▶ START CLIMBING');
  start.addEventListener('click', hooks.onStart);
  wrap.appendChild(start);
  const foot = el('div', 'title-foot', 'Keyboard + mouse · No install · No network · Best score this visit: ' + state.best);
  wrap.appendChild(foot);
  return { node: wrap, input: null };
}

function endScreen(state, hooks, won) {
  const wrap = el('div', 'screen end');
  wrap.appendChild(el('div', 'end-title', won ? '🏆 YOU CLIMBED THEM ALL!' : '💔 THE LADDER WINS THIS TIME'));
  const lines = won
    ? ['Three ladders, ' + state.correct + ' good words, best streak ' + state.bestStreak + '.']
    : ['You won ' + state.laddersWon + ' of 3 ladders with ' + state.correct + ' good words.'];
  for (const line of lines) wrap.appendChild(el('div', 'end-line', line));
  const score = el('div', 'end-score');
  score.appendChild(el('span', 'end-score-label', 'FINAL SCORE'));
  score.appendChild(el('span', 'end-score-num', String(state.score)));
  wrap.appendChild(score);
  const recap = el('div', 'end-ladders');
  for (const fin of state.finished) {
    const row = el('div', 'end-ladder');
    row.appendChild(el('span', 'end-ladder-mark', fin.won ? '✓' : '✗'));
    row.appendChild(el('span', 'end-ladder-path', fin.ladder.start + ' → ' + fin.ladder.steps.join(' → ')));
    recap.appendChild(row);
  }
  wrap.appendChild(recap);
  const detail = el('div', 'end-detail', 'Best score this visit: ' + state.best + ' · Hints used: ' + state.hintsUsed + ' · Guesses: ' + state.guesses);
  wrap.appendChild(detail);
  const again = el('button', 'btn big start-btn', '↺ PLAY AGAIN');
  again.addEventListener('click', hooks.onRestart);
  wrap.appendChild(again);
  const tip = el('div', 'title-foot', 'Tip: the rule changes every rung — read the banner before you type.');
  wrap.appendChild(tip);
  return { node: wrap, input: null };
}

/** Rebuild the whole view from state. Returns the guess input, if any. */
export function render(state, root, hooks) {
  root.innerHTML = '';
  let built;
  if (state.screen === 'title') built = titleScreen(state, hooks);
  else if (state.screen === 'play') built = playScreen(state, hooks);
  else built = endScreen(state, hooks, state.screen === 'win');
  root.appendChild(built.node);
  if (built.input) built.input.focus();
  return built.input;
}
