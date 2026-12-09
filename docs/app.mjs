import {
  MODES, MAX_GUESSES, DAY_MS, dayKey, normalize, getPuzzle, compareUnits,
  findOptions, puzzleState, cleanGuesses, shareResult,
} from './game.mjs';

const icons = {
  classic: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  ability: '<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
  item: '<path d="m12 3 8 5v8l-8 5-8-5V8l8-5Z"/><path d="m4 8 8 5 8-5m-8 5v8m-4-15 8 5"/>',
  trait: '<circle cx="12" cy="5" r="2.4"/><circle cx="5" cy="18" r="2.4"/><circle cx="19" cy="18" r="2.4"/><path d="m10.8 7.1-4.6 8.8m7-8.8 4.6 8.8M7.4 18h9.2"/>',
  augment: '<path d="M12 2.5c.9 5.5 4 8.6 9.5 9.5-5.5.9-8.6 4-9.5 9.5-.9-5.5-4-8.6-9.5-9.5 5.5-.9 8.6-4 9.5-9.5Z"/>',
  stats: '<path d="M4 20h16M7 16V9m5 7V4m5 12v-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.3 2.3 0 1 1 3.4 2L12 12v1.4m0 2.6h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  enter: '<path d="M20 5v5a3 3 0 0 1-3 3H5m4-4-4 4 4 4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const $ = (id) => document.getElementById(id);
const node = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};
const modeIds = Object.keys(MODES);
const storageKey = 'draft-dossier:progress:v1'; // Keep progress saved before the rename.
const dateFormat = new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const cellMarks = { match: '✓', partial: '≈', miss: '×', up: '↑', down: '↓' };
const cellLabels = { match: 'Exact match', partial: 'Partial match', miss: 'Not a match', up: 'Answer is higher', down: 'Answer is lower' };
const compareKeys = ['Champion', 'Origin', 'Class', 'Role', 'Range', 'Cost'];
const guessInput = $('guess');
const suggestions = $('suggestions');
const dialog = $('dialog');
const dialogBody = $('dialog-body');
const packs = new Map();
let registry, set, puzzle, dialogKind, requestId = 0;
let mode = 'classic';
let date = dayKey();
let guesses = [];
let options = [];
let choice = -1;
let sessionProgress = {};
let storageUnavailable = false;

function getProgress() {
  if (storageUnavailable) return sessionProgress;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid saved progress');
    return value;
  } catch (error) {
    console.warn('Could not read tftdle progress.', error);
    storageUnavailable = true;
    return sessionProgress;
  }
}

const currentKey = () => `${set.id}/${date}/${mode}`;
function saveProgress() {
  sessionProgress = { ...getProgress(), [currentKey()]: guesses };
  if (storageUnavailable) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(sessionProgress));
  } catch (error) {
    console.warn('Could not save tftdle progress.', error);
    storageUnavailable = true;
  }
}

function initials(name) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function badge(entry) {
  const chip = node('span', 'avatar', initials(entry.name));
  chip.setAttribute('aria-hidden', 'true');
  if (entry.cost) chip.dataset.cost = entry.cost;
  return chip;
}

function collapseOptions() {
  options = [];
  choice = -1;
  suggestions.replaceChildren();
  suggestions.hidden = true;
  guessInput.setAttribute('aria-expanded', 'false');
  guessInput.removeAttribute('aria-activedescendant');
}

function setChoice(index) {
  choice = index;
  for (const [i, item] of [...suggestions.children].entries()) item.setAttribute('aria-selected', String(i === choice));
  const item = suggestions.children[choice];
  if (!item) {
    guessInput.removeAttribute('aria-activedescendant');
    return;
  }
  guessInput.setAttribute('aria-activedescendant', item.id);
  item.scrollIntoView({ block: 'nearest' });
}

function showOptions(showAll = false) {
  if (!guessInput.value.trim() && !showAll) return collapseOptions();
  options = findOptions(puzzle.options, guesses, guessInput.value).slice(0, 12);
  if (!options.length) return collapseOptions();
  choice = -1;
  guessInput.removeAttribute('aria-activedescendant');
  suggestions.replaceChildren(...options.map((entry, index) => {
    const item = node('li', 'suggestion');
    item.id = `option-${index}`;
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', 'false');
    item.append(badge(entry), node('span', '', entry.name));
    if (entry.cost) item.append(node('small', 'option-cost', `${entry.cost}g`));
    item.addEventListener('pointerdown', (event) => event.preventDefault());
    item.addEventListener('click', () => submitGuess(entry));
    return item;
  }));
  suggestions.hidden = false;
  guessInput.setAttribute('aria-expanded', 'true');
}

function renderPrompt() {
  const prompt = $('prompt');
  prompt.replaceChildren();
  prompt.hidden = mode === 'classic';
  const { answer, trait } = puzzle;
  if (mode === 'ability' || mode === 'augment') {
    prompt.append(node('span', 'prompt-label', mode === 'ability' ? 'ABILITY CLUE' : 'AUGMENT EFFECT'), node('p', '', mode === 'ability' ? answer.ability.clue : answer.clue));
  } else if (mode === 'item') {
    prompt.append(node('span', 'prompt-label', 'THREE RANKED ITEMS'));
    const items = node('ul', 'item-list');
    for (const name of answer.items) {
      const item = node('li');
      const icon = node('span', 'item-icon');
      icon.innerHTML = svg('item');
      item.append(icon, node('span', '', name));
      items.append(item);
    }
    prompt.append(items, node('small', 'prompt-note', `From a fixed Set ${set.id} rankings snapshot.`));
  } else if (mode === 'trait') {
    prompt.append(node('span', 'prompt-label', `TRAIT LINEUP / ${trait.id}`));
    const lineup = node('ul', 'lineup');
    lineup.append(...[...trait.members].sort((a, b) => a.name.localeCompare(b.name)).filter((unit) => unit.id !== answer.id)
      .map((unit) => node('li', '', unit.name)), node('li', 'missing', '? Missing champion'));
    prompt.append(lineup);
  }
}

function renderGuide() {
  const guide = $('guide');
  guide.replaceChildren();
  if (mode === 'classic') {
    $('guide-title').textContent = 'Reading the clues';
    const list = node('ul', 'legend');
    for (const [state, title, detail] of [
      ['match', 'Exact match', 'Same attribute'],
      ['partial', 'Partial match', 'At least one shared trait'],
      ['miss', 'No match', 'Different attribute'],
      ['up', 'Higher or lower', 'Follow the arrow for cost or range'],
    ]) {
      const item = node('li');
      const mark = node('span', `legend-mark ${state}`, state === 'up' ? '↕' : cellMarks[state]);
      mark.setAttribute('aria-hidden', 'true');
      const copy = node('span', 'legend-copy');
      copy.append(node('b', '', title), node('small', '', detail));
      item.append(mark, copy);
      list.append(item);
    }
    guide.append(list);
    return;
  }
  $('guide-title').textContent = 'Encore clues';
  const answer = puzzle.answer;
  const clueSteps = {
    ability: [['Combat role', answer.role], ['Gold cost', `${answer.cost}g`]],
    item: [['Origin', answer.origins?.join(', ') || 'No origin'], ['Ability name', answer.ability?.name]],
    trait: [['Gold cost', `${answer.cost}g`], ['Attack range', `${answer.range} hex${answer.range === 1 ? '' : 'es'}`]],
    augment: [['First letter', answer.name[0]], ['Name length', `${answer.name.trim().split(/\s+/).length} word${answer.name.trim().split(/\s+/).length === 1 ? '' : 's'}`]],
  }[mode];
  const hints = node('ul', 'hints');
  for (const [index, [name, answerText]] of clueSteps.entries()) {
    const threshold = index === 0 ? 3 : 5;
    const detail = guesses.length >= threshold ? answerText : `Opens after ${threshold} guesses`;
    const item = node('li');
    item.append(node('span', '', name), node('b', guesses.length >= threshold ? 'unlocked' : '', detail));
    hints.append(item);
  }
  guide.append(node('p', 'hint-intro', 'Extra clues unlock as you play.'), hints);
}

function renderHistory() {
  const history = $('history');
  history.replaceChildren();
  const entries = guesses.map((id) => puzzle.options.find((entry) => entry.id === id)).reverse();
  if (mode === 'classic') {
    const table = node('table', 'comparison');
    table.setAttribute('aria-label', 'Champion comparison, newest guess first');
    const heading = table.createTHead().insertRow();
    for (const label of compareKeys) {
      const cell = node('th', '', label);
      cell.scope = 'col';
      heading.append(cell);
    }
    const body = table.createTBody();
    if (!entries.length) {
      const row = body.insertRow();
      for (const _ of compareKeys) row.append(node('td', 'empty-cell', '—'));
    }
    for (const guess of entries) {
      const row = body.insertRow();
      for (const cell of compareUnits(guess, puzzle.answer)) {
        const td = node('td', cell.state);
        td.append(node('span', 'cell-value', cell.value));
        td.append(node('span', 'sr-only', `, ${cellLabels[cell.state]}`));
        const mark = node('span', 'cell-mark', cellMarks[cell.state]);
        mark.setAttribute('aria-hidden', 'true');
        td.append(mark);
        row.append(td);
      }
    }
    history.append(table);
  } else if (entries.length) {
    const list = node('ul', 'guess-list');
    for (const guess of entries) {
      const correct = guess.id === puzzle.answer.id;
      const item = node('li', correct ? 'match' : 'miss');
      item.append(badge(guess), node('b', '', guess.name), node('span', 'guess-match', correct ? '✓ Correct' : '× Not a match'));
      list.append(item);
    }
    history.append(list);
  }
}

function renderResult(state) {
  const result = $('result');
  result.replaceChildren();
  result.hidden = state === 'playing';
  if (state === 'playing') return;
  const won = state === 'won';
  result.className = `result ${won ? 'win' : 'loss'}`;
  const info = node('div');
  const heading = node('h3', '', won ? `${puzzle.answer.name} is right!` : `The answer was ${puzzle.answer.name}.`);
  heading.tabIndex = -1;
  const description = won ? `Solved in ${guesses.length} ${guesses.length === 1 ? 'guess' : 'guesses'}.` : 'Out of guesses for this track. The other daily puzzles are still open.';
  info.append(heading, node('p', '', description));
  const share = node('button', 'share', 'Share result ↗');
  share.type = 'button';
  share.addEventListener('click', async () => {
    const text = `${shareResult(set, puzzle, guesses)}\n${location.href}`;
    try {
      await navigator.clipboard.writeText(text);
      $('status').textContent = 'Spoiler-free result copied.';
    } catch {
      const field = node('textarea', 'share-text', text);
      field.readOnly = true;
      field.setAttribute('aria-label', 'Spoiler-free result to copy');
      result.querySelector('textarea')?.remove();
      result.append(field);
      field.select();
      $('status').textContent = 'Clipboard unavailable. Copy the selected text.';
    }
  });
  result.append(info, share);
}

function updateBoard() {
  const state = puzzleState(guesses, puzzle.answer.id);
  $('attempt-count').replaceChildren(document.createTextNode(`${guesses.length} `), node('span', '', `/ ${MAX_GUESSES}`));
  $('guess-form').hidden = state !== 'playing';
  $('board-note').textContent = mode === 'classic' ? 'Make a guess to reveal comparison clues.' : 'Use the clue below to narrow down your guess.';
  renderGuide();
  renderHistory();
  renderResult(state);
}

function drawMode() {
  puzzle = getPuzzle(set, mode, date);
  guesses = cleanGuesses(getProgress()[currentKey()], puzzle);
  $('set-title').textContent = `Set ${set.id} / ${set.name}`;
  $('edition-date').textContent = `#${String(puzzle.number).padStart(3, '0')} · ${dateFormat.format(new Date(`${date}T00:00:00Z`))}`;
  $('mode-title').textContent = MODES[mode].title;
  $('mode-intro').textContent = MODES[mode].intro;
  const index = modeIds.indexOf(mode);
  $('track').textContent = `SIDE ${index < 3 ? 'A' : 'B'} / 0${index + 1}`;
  document.title = `${MODES[mode].name} · tftdle`;
  for (const link of $('modes').children) {
    if (link.dataset.mode === mode) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  guessInput.value = '';
  guessInput.placeholder = `Type ${mode === 'augment' ? 'an augment' : 'a champion'} name…`;
  $('guess-label').textContent = mode === 'augment' ? 'Augment name' : 'Champion name';
  $('status').textContent = storageUnavailable ? 'Progress can’t be saved on this device.' : '';
  collapseOptions();
  renderPrompt();
  updateBoard();
}

function submitGuess(guess) {
  if (puzzleState(guesses, puzzle.answer.id) !== 'playing') return;
  if (guesses.includes(guess.id)) {
    $('status').textContent = 'You already tried that answer.';
    return;
  }
  guesses.push(guess.id);
  saveProgress();
  guessInput.value = '';
  collapseOptions();
  updateBoard();
  const state = puzzleState(guesses, puzzle.answer.id);
  const feedback = state === 'playing' ? `${guess.name} is not today’s answer. ${MAX_GUESSES - guesses.length} guesses left.` : '';
  $('status').textContent = `${feedback}${storageUnavailable ? `${feedback ? ' ' : ''}Progress can’t be saved on this device.` : ''}`;
  if (state === 'playing') guessInput.focus();
  else $('result').querySelector('h3').focus();
}

guessInput.addEventListener('input', () => {
  $('status').textContent = storageUnavailable ? 'Progress can’t be saved on this device.' : '';
  showOptions();
});
guessInput.addEventListener('blur', collapseOptions);
$('guess-form').querySelector('.submit').addEventListener('pointerdown', (event) => {
  if (choice !== -1) event.preventDefault();
});
guessInput.addEventListener('keydown', (event) => {
  if (event.isComposing) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (suggestions.hidden) showOptions(true);
    if (!options.length) return;
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    setChoice(choice === -1 ? (delta > 0 ? 0 : options.length - 1) : (choice + delta + options.length) % options.length);
  } else if (event.key === 'Escape' && !suggestions.hidden) {
    event.preventDefault();
    collapseOptions();
  }
});
$('guess-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const query = normalize(guessInput.value);
  const exact = query ? puzzle.options.filter((entry) => normalize(entry.name) === query) : [];
  const available = query ? findOptions(puzzle.options, guesses, guessInput.value) : [];
  const guess = options[choice] ?? (exact.length === 1 ? exact[0] : available.length === 1 ? available[0] : null);
  if (guess) return submitGuess(guess);
  $('status').textContent = !query ? 'Enter a name to make a guess.' : available.length ? 'Choose a name from the suggestions.' : 'No unguessed answers match that search.';
  guessInput.focus();
  showOptions();
});

function drawStats() {
  $('dialog-title').textContent = 'Your scorecard';
  if (!set) {
    dialogBody.append(node('p', '', 'Play a daily puzzle to start your scorecard.'));
    return;
  }
  const stats = Object.fromEntries(modeIds.map((key) => [key, { played: 0, won: 0 }]));
  const wins = new Set();
  for (const [key, history] of Object.entries(getProgress())) {
    const [setId, day, savedMode] = key.split('/');
    if (setId !== set.id || !Object.hasOwn(MODES, savedMode) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || day > date) continue;
    const savedPuzzle = getPuzzle(set, savedMode, day);
    const state = puzzleState(cleanGuesses(history, savedPuzzle), savedPuzzle.answer.id);
    if (state === 'playing') continue;
    stats[savedMode].played++;
    if (state === 'won') {
      stats[savedMode].won++;
      wins.add(day);
    }
  }
  let point = Date.parse(date);
  if (!wins.has(date)) point -= DAY_MS;
  let streak = 0;
  while (wins.has(dayKey(new Date(point)))) {
    streak++;
    point -= DAY_MS;
  }
  dialogBody.append(node('p', '', `Set ${set.id} · ${streak} day${streak === 1 ? '' : 's'} in a row with at least one solve.`));
  const list = node('ul', 'stats-list');
  for (const key of modeIds) {
    const item = node('li');
    item.append(node('span', '', MODES[key].name), node('b', '', `${stats[key].won} / ${stats[key].played} solved`));
    list.append(item);
  }
  dialogBody.append(list, node('small', '', storageUnavailable ? 'Progress is only kept for this visit.' : 'Scores are stored in this browser.'));
}

function showDialog(kind) {
  dialogKind = kind;
  dialogBody.replaceChildren();
  if (kind === 'stats') drawStats();
  else if (kind === 'help') {
    $('dialog-title').textContent = 'How to play';
    dialogBody.append(node('p', '', 'Pick one of the five daily puzzles. Type a name and choose a suggestion, or use the arrow keys and Enter. You have eight guesses per mode.'));
    const list = node('dl', 'help-list');
    for (const data of Object.values(MODES)) list.append(node('dt', '', data.name), node('dd', '', data.intro));
    dialogBody.append(list, node('p', '', 'A new puzzle drops at midnight UTC. Results are saved locally and can be shared without the answer.'));
  } else {
    $('dialog-title').textContent = 'Data & credits';
    dialogBody.append(node('p', '', set ? `Set ${set.id}: ${set.name} · Patch ${set.patch}` : 'The current set could not be loaded.'));
    const sources = node('ul', 'sources');
    for (const source of set?.sources ?? []) {
      const link = node('a', '', source.name);
      link.href = source.url;
      const item = node('li');
      item.append(link);
      sources.append(item);
    }
    dialogBody.append(sources, node('p', '', 'This fan project isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.'));
  }
  if (!dialog.open) dialog.showModal();
}

function updateClock() {
  const now = new Date();
  const today = dayKey(now);
  if (today !== date) {
    date = today;
    if (set) drawMode();
    if (dialog.open && dialogKind === 'stats') showDialog('stats');
  }
  const seconds = Math.ceil((Date.parse(today) + DAY_MS - now.getTime()) / 1000);
  $('countdown').textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

async function fetchJson(path) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${path}`);
  return response.json();
}

async function loadRoute() {
  const nextMode = location.hash.slice(1);
  if (modeIds.includes(nextMode) || !nextMode) mode = nextMode || 'classic';
  for (const link of $('modes').children) {
    if (link.dataset.mode === mode) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    link.href = `${location.search}#${link.dataset.mode}`;
  }
  document.querySelector('.brand').href = `${location.search}#classic`;
  const requestedSet = new URLSearchParams(location.search).get('set');
  const id = registry.sets.some((record) => record.id === requestedSet) ? requestedSet : registry.active;
  const request = ++requestId;
  if (id !== set?.id) {
    $('play-area').hidden = true;
    $('load-state').hidden = false;
    $('load-state').textContent = `Loading Set ${id}…`;
    const pack = packs.get(id) ?? await fetchJson(`./data/${id}.json`);
    if (request !== requestId) return;
    packs.set(id, pack);
    set = pack;
  }
  $('set-select').value = id;
  drawMode();
  $('load-state').hidden = true;
  $('play-area').hidden = false;
  if (dialog.open && dialogKind !== 'help') showDialog(dialogKind);
}

function fail(error) {
  console.error('Could not load tftdle.', error);
  $('play-area').hidden = true;
  $('load-state').hidden = false;
  const reload = node('button', 'text-button', 'Reload');
  reload.addEventListener('click', () => location.reload());
  $('load-state').replaceChildren(document.createTextNode('Couldn’t load the puzzle data. '), reload);
}

async function start() {
  for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = svg(element.dataset.icon);
  for (const button of document.querySelectorAll('[data-dialog]')) button.addEventListener('click', () => showDialog(button.dataset.dialog));
  $('modes').replaceChildren(...modeIds.map((key) => {
    const link = node('a', 'mode-link');
    link.href = `#${key}`;
    link.dataset.mode = key;
    const icon = node('span', 'mode-icon');
    icon.innerHTML = svg(key);
    const label = node('span', 'mode-text');
    label.append(node('b', '', MODES[key].name), node('small', '', MODES[key].label));
    link.append(icon, label);
    return link;
  }));
  registry = await fetchJson('./data/sets.json');
  for (const pack of registry.sets) $('set-select').add(new Option(`Set ${pack.id}: ${pack.name}`, pack.id));
  $('set-picker').hidden = registry.sets.length < 2;
  $('set-select').addEventListener('change', (event) => {
    const url = new URL(location.href);
    url.searchParams.set('set', event.target.value);
    url.hash = mode;
    window.history.pushState(null, '', url);
    loadRoute().catch(fail);
  });
  const onRouteChange = () => {
    if (location.hash !== '#game') loadRoute().catch(fail);
  };
  window.addEventListener('popstate', onRouteChange);
  window.addEventListener('hashchange', onRouteChange);
  window.addEventListener('storage', (event) => {
    if (set && (event.key === storageKey || event.key === null)) {
      guesses = cleanGuesses(getProgress()[currentKey()], puzzle);
      collapseOptions();
      updateBoard();
      if (dialog.open && dialogKind === 'stats') showDialog('stats');
    }
  });
  updateClock();
  setInterval(updateClock, 1000);
  await loadRoute();
}

start().catch(fail);
