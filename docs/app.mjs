import {
  MODES, CLASSIC_COLUMNS, dayKey, nextResetAt, normalize, getPackFileIds, getPuzzle, compareUnits,
  findOptions, isSolved, cleanGuesses, shareResult, championPortraitUrl, dataDragonImageUrl, getModeClues, getScorecard, getModeIds,
  smeechTraitIconUrl,
} from './game.mjs';
import { ARTIFACT_DATA_DRAGON, ARTIFACT_SOURCES } from './data/artifact19.mjs';

const icons = {
  classic: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  ability: '<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
  item: '<path d="m12 3 8 5v8l-8 5-8-5V8l8-5Z"/><path d="m4 8 8 5 8-5m-8 5v8m-4-15 8 5"/>',
  artifact: '<path d="M7 4h10l4 6-9 10-9-10 4-6Zm-4 6h18M10 4l-2 6 4 10 4-10-2-6"/>',
  trait: '<circle cx="12" cy="5" r="2.4"/><circle cx="5" cy="18" r="2.4"/><circle cx="19" cy="18" r="2.4"/><path d="m10.8 7.1-4.6 8.8m7-8.8 4.6 8.8M7.4 18h9.2"/>',
  augment: '<path d="M12 2.5c.9 5.5 4 8.6 9.5 9.5-5.5.9-8.6 4-9.5 9.5-.9-5.5-4-8.6-9.5-9.5 5.5-.9 8.6-4 9.5-9.5Z"/>',
  smeech: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2M12 14v2"/>',
  stats: '<path d="M4 20h16M7 16V9m5 7V4m5 12v-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.3 2.3 0 1 1 3.4 2L12 12v1.4m0 2.6h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  enter: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  cost: '<circle cx="12" cy="12" r="8"/><path d="m12 8 3 4-3 4-3-4Z"/>',
  share: '<path d="M12 15V3m-4 4 4-4 4 4M5 11v9h14v-9"/>',
  external: '<path d="M13 5h6v6m0-6-8 8m7 1v5H5V6h5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6" stroke-width="2.5"/>',
  up: '<path d="M12 21V3m-8 8 8-8 8 8" stroke-width="3"/>',
  down: '<path d="M12 3v18m-8-8 8 8 8-8" stroke-width="3"/>',
  'Health': '<path d="M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8-1c-6 6 8 15 8 15S26 11 20 5Z"/>',
  'Mana Regen': '<path d="M19 11a7 7 0 0 0-5-6l-2-2-2 2a7 7 0 0 0-5 6m14 2a7 7 0 0 1-14 0m-2 3 2-3 3 2m4-7s-3 3-3 5a3 3 0 0 0 6 0c0-2-3-5-3-5Z"/>',
  'Attack Damage': '<path d="m9 15 10-10 2-2-1 6-9 9m-4-5 5 5m-2-2-6 5-1-1 5-6"/>',
  'Ability Power': '<path d="m5 21 9-9m-2-2 4 4m1-12 1 4 4 1-4 1-1 4-1-4-4-1 4-1 1-4ZM6 3v6M3 6h6"/>',
  'Attack Speed': '<path d="m14 2-4 8h6l-5 12 10-13h-7l2-7M3 8h4m-5 5h6m-4 5h3"/>',
  'Armor': '<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Z"/><path d="M8 11h8m-4-3v6"/>',
  'Magic Resist': '<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Z"/><path d="m12 7 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z"/>',
  'Critical Strike Chance': '<path d="m12 2 2 6 6-3-3 6 5 2-6 2 1 6-5-4-5 4 1-6-6-2 5-2-3-6 6 3 2-6Z"/>',
  'Omnivamp': '<path d="M12 3c-2 4-6 8-6 12a6 6 0 0 0 12 0c0-4-4-8-6-12Zm-3 12h6m-3-3v6"/>',
  'Damage Amp': '<path d="m4 12 8-8 8 8m-16 7 8-8 8 8"/>',
  'Durability': '<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Z"/><path d="m8 13 4-4 4 4"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const $ = (id) => document.getElementById(id);
const node = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};
const storageKey = 'draft-dossier:progress:v1'; // Keep progress saved before the rename.
const newYearsDay = '2027-01-01';
const dateFormat = new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const weekdayFormat = new Intl.DateTimeFormat('en', { timeZone: 'UTC', weekday: 'short' });
const cellLabels = { match: 'Exact match', partial: 'Partial match', miss: 'Not a match', up: 'Answer is higher', down: 'Answer is lower', unknown: 'Not compared' };
const comparisonWraps = new Map([
  ['Choreographer', 'Cho\u00adre\u00adog\u00adra\u00adpher'],
  ['Damage', 'Dam\u00adage'],
  ['Fighter', 'Fight\u00ader'],
  ['Freestyle', 'Free\u00adstyle'],
  ['Juggernaut', 'Jug\u00adger\u00adnaut'],
  ['Marksman', 'Marks\u00adman'],
  ['Specialist', 'Spe\u00adcial\u00adist'],
  ['Swiftstriker', 'Swift\u00adstrik\u00ader'],
]);
const guessInput = $('guess');
const suggestions = $('suggestions');
const dialog = $('dialog');
const dialogBody = $('dialog-body');
const packs = new Map();
let registryLoad, displayedRegistry, setRecord, set, puzzle, dialogKind, requestId = 0;
let mode = 'classic';
let modeIds = [];
let date = dayKey();
let clockDay = date;
let resetAt = nextResetAt(date);
let guesses = [];
let options = [];
let choice = -1;
let optionPress = null;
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
const cluesKey = () => `clues/${currentKey()}`;
function saveProgress(key, values) {
  sessionProgress = { ...getProgress(), [key]: values };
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

function loadIcon(chip, url, size, alt = '', fallback) {
  const showFallback = () => fallback?.classList.remove('sr-only');
  if (!url) return showFallback();
  const image = node('img');
  image.alt = alt;
  image.width = image.height = size;
  image.addEventListener('load', () => {
    chip.replaceChildren(image);
    if (fallback) {
      chip.removeAttribute('aria-hidden');
      fallback.remove();
    }
  }, { once: true });
  if (fallback) image.addEventListener('error', showFallback, { once: true });
  image.src = url;
}

function labeledArt(chip, name, url, size) {
  const art = node('span', 'labeled-art');
  const fallback = node('span', 'sr-only', name);
  art.title = name;
  chip.setAttribute('aria-hidden', 'true');
  art.append(chip, fallback);
  loadIcon(chip, url, size, name, fallback);
  return art;
}

function badge(entry, labeled = false) {
  const chip = node('span', 'avatar', initials(entry.name));
  if (entry.cost) chip.dataset.cost = entry.cost;
  const url = entry.image ? dataDragonImageUrl(mode === 'artifact' ? ARTIFACT_DATA_DRAGON : set, entry.image) : championPortraitUrl(set, entry);
  if (labeled) return labeledArt(chip, entry.name, url, 52);
  chip.setAttribute('aria-hidden', 'true');
  loadIcon(chip, url, 52);
  return chip;
}

function collapseOptions() {
  optionPress = null;
  options = [];
  choice = -1;
  suggestions.replaceChildren();
  suggestions.hidden = true;
  guessInput.setAttribute('aria-expanded', 'false');
  guessInput.removeAttribute('aria-activedescendant');
}

function endOptionPress() {
  if (!optionPress) return;
  optionPress = null;
  if (document.activeElement !== guessInput) collapseOptions();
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
  optionPress = null;
  guessInput.removeAttribute('aria-activedescendant');
  suggestions.replaceChildren(...options.map((entry, index) => {
    const item = node('li', 'suggestion');
    item.id = `option-${index}`;
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', 'false');
    item.append(badge(entry), node('span', '', entry.name));
    if (entry.cost) {
      const cost = node('small', 'option-cost', entry.cost);
      cost.setAttribute('aria-label', `${entry.cost} gold`);
      cost.insertAdjacentHTML('afterbegin', svg('cost'));
      item.append(cost);
    }
    item.addEventListener('pointerdown', (event) => {
      if (event.isPrimary && event.button === 0) optionPress = { id: event.pointerId, item };
      event.preventDefault();
    });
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
    const icon = node('span', 'prompt-icon');
    icon.innerHTML = svg(mode);
    prompt.append(icon, node('p', '', mode === 'ability' ? answer.ability.clue : answer.clue));
  } else if (mode === 'item') {
    const items = node('ul', 'item-list');
    items.setAttribute('aria-label', 'Ranked items');
    for (const name of answer.items) {
      const item = node('li');
      const icon = node('span', 'item-icon');
      icon.innerHTML = svg('item');
      item.append(labeledArt(icon, name, dataDragonImageUrl(set, set.itemIcons?.[name]), 84));
      items.append(item);
    }
    prompt.append(items);
  } else if (mode === 'artifact') {
    const { champion } = puzzle;
    const profile = node('div', 'artifact-prompt');
    profile.append(
      badge(champion), node('strong', '', champion.name),
      node('p', '', 'Guess today’s ranked Artifact for this champion.'),
    );
    prompt.append(profile);
  } else if (mode === 'trait' || mode === 'smeech') {
    const members = mode === 'trait' ? trait.members.filter((unit) => unit.id !== answer.id) : puzzle.lineup;
    const lineup = node('ul', 'lineup');
    lineup.style.setProperty('--lineup-size', members.length + 1);
    const missing = node('li', 'missing', '?');
    missing.append(node('span', 'sr-only', 'Missing champion'));
    lineup.append(...[...members].sort((a, b) => a.name.localeCompare(b.name))
      .map((unit) => {
        const member = node('li');
        member.append(badge(unit, true));
        return member;
      }), missing);
    prompt.append(lineup);
    if (mode === 'smeech') {
      const { activeTraits } = puzzle;
      const traitIcons = node('ul', 'trait-icons');
      traitIcons.setAttribute('role', 'list');
      traitIcons.setAttribute('aria-label', 'Active non-unique traits');
      for (const { name, breakpoint } of activeTraits) {
        const item = node('li');
        const tier = node('span', 'trait-breakpoint', breakpoint);
        tier.setAttribute('aria-hidden', 'true');
        item.append(labeledArt(node('span', 'trait-icon'), `${name} (${breakpoint})`, smeechTraitIconUrl(set, name), 24), tier);
        traitIcons.append(item);
      }
      prompt.append(traitIcons);
    }
  }
}

function renderArtifactStats(detail, stats) {
  detail.classList.add('artifact-stats');
  for (const stat of stats.split(', ')) {
    const [amount, ...words] = stat.split(' ');
    const name = words.join(' ');
    if (!Object.hasOwn(icons, name)) {
      detail.append(node('span', '', stat));
      continue;
    }
    const entry = node('span', 'artifact-stat');
    entry.title = stat;
    entry.insertAdjacentHTML('beforeend', svg(name));
    const value = node('span', '', amount);
    value.setAttribute('aria-hidden', 'true');
    entry.append(value, node('span', 'sr-only', stat));
    detail.append(entry);
  }
}

function renderClues(focusLabel) {
  const clues = $('clues');
  clues.replaceChildren();
  const saved = getProgress()[cluesKey()];
  const revealed = Array.isArray(saved) ? saved : [];
  const count = guesses.length - Number(mode === 'artifact' && isSolved(guesses, puzzle.answer.id));
  const steps = getModeClues(puzzle, count, revealed);
  clues.hidden = !steps.length;
  if (!steps.length) return;
  const hints = node('ul', mode === 'artifact' ? 'hints artifact-hints' : 'hints');
  let revealedValue, artifactEffect;
  for (const { label, remaining, value } of steps) {
    const item = node('li', remaining ? 'locked' : value ? 'revealed' : 'unlocked');
    item.append(node('span', '', label));
    if (remaining) {
      const detail = node('b', '', remaining);
      const units = remaining === 1 ? 'guess' : 'guesses';
      detail.title = `${remaining} ${units} to unlock`;
      detail.insertAdjacentHTML('afterbegin', svg('lock'));
      detail.append(node('span', 'sr-only', ` ${units} to unlock`));
      item.append(detail);
    } else if (value) {
      const detail = node('b');
      if (mode === 'artifact' && label === 'Bonus stats') renderArtifactStats(detail, value);
      else detail.textContent = value;
      if (label === focusLabel) {
        detail.tabIndex = -1;
        revealedValue = detail;
      }
      if (mode === 'artifact' && label === 'How it works') {
        artifactEffect = node('div', 'artifact-effect');
        artifactEffect.append(detail);
        item.append(node('b', '', 'Revealed'));
      } else item.append(detail);
    } else {
      const button = node('button', 'reveal-clue', 'Reveal');
      button.type = 'button';
      button.setAttribute('aria-label', `Reveal ${label.toLowerCase()} clue`);
      button.addEventListener('click', () => {
        const latest = getProgress()[cluesKey()];
        saveProgress(cluesKey(), [...new Set([...(Array.isArray(latest) ? latest : []), label])]);
        if (storageUnavailable) $('status').textContent = 'Progress can’t be saved on this device.';
        renderClues(label);
      });
      item.append(button);
    }
    hints.append(item);
  }
  clues.append(hints);
  if (artifactEffect) clues.append(artifactEffect);
  revealedValue?.focus();
}

function renderHistory() {
  const history = $('history');
  history.replaceChildren();
  const entries = guesses.map((id) => puzzle.options.find((entry) => entry.id === id)).reverse();
  if (!entries.length) return;
  if (mode === 'classic') {
    const table = node('table', 'comparison');
    table.setAttribute('role', 'table');
    table.setAttribute('aria-label', 'Champion comparison, newest guess first');
    const head = table.createTHead();
    head.setAttribute('role', 'rowgroup');
    const heading = head.insertRow();
    heading.setAttribute('role', 'row');
    for (const { key, label } of CLASSIC_COLUMNS) {
      const cell = node('th', '', label);
      cell.id = `column-${key}`;
      cell.scope = 'col';
      cell.setAttribute('role', 'columnheader');
      heading.append(cell);
    }
    const body = table.createTBody();
    body.setAttribute('role', 'rowgroup');
    for (const guess of entries) {
      const row = body.insertRow();
      row.setAttribute('role', 'row');
      for (const cell of compareUnits(guess, puzzle.answer)) {
        const td = node('td', cell.state);
        td.dataset.field = cell.key;
        td.setAttribute('role', 'cell');
        td.setAttribute('headers', `column-${cell.key}`);
        td.title = `${cell.label}: ${cell.value} (${cellLabels[cell.state]})`;
        const tile = node('div', cell.key === 'name' ? 'tile champion-tile' : 'tile');
        if (cell.key === 'name') tile.append(badge(guess, true));
        const fact = node('span', 'cell-fact');
        if (cell.key !== 'name') {
          const value = cell.value.replace(/[A-Za-z]+/g, (word) => comparisonWraps.get(word) ?? word);
          fact.append(node('span', 'cell-value', value));
        }
        fact.append(node('span', 'sr-only', `, ${cellLabels[cell.state]}`));
        if (cell.state === 'up' || cell.state === 'down') fact.insertAdjacentHTML('beforeend', svg(cell.state));
        tile.append(fact);
        td.append(tile);
        row.append(td);
      }
    }
    history.append(table);
  } else {
    const list = node('ul', 'guess-list');
    for (const guess of entries) {
      if (guess.id === puzzle.answer.id) continue;
      const item = node('li', 'miss');
      item.append(badge(guess), node('b', '', guess.name), node('span', 'sr-only', ', Not a match'));
      list.append(item);
    }
    if (list.children.length) history.append(list);
  }
}

function renderResult(solved) {
  const result = $('result');
  result.replaceChildren();
  result.hidden = !solved;
  if (!solved) return false;
  const emblem = node('div', 'result-emblem');
  emblem.append(badge(puzzle.answer));
  const heading = node('h3', '', puzzle.answer.name);
  heading.id = 'result-title';
  heading.tabIndex = -1;
  const summary = node('p', 'result-summary', `Solved in ${guesses.length} ${guesses.length === 1 ? 'guess' : 'guesses'}`);
  summary.id = 'result-summary';
  heading.setAttribute('aria-describedby', summary.id);

  const reset = node('div', 'result-reset');
  const countdown = node('b', '', $('countdown').textContent);
  countdown.id = 'result-countdown';
  reset.append(node('span', '', 'Next puzzle in'), countdown);
  reset.title = 'Resets at midnight Pacific time';

  const actions = node('div', 'result-actions');
  const progress = getProgress();
  const current = modeIds.indexOf(mode);
  const nextMode = [...modeIds.slice(current + 1), ...modeIds.slice(0, current)].find((id) => {
    const nextPuzzle = getPuzzle(set, id, date);
    const history = cleanGuesses(progress[`${set.id}/${date}/${id}`], nextPuzzle);
    return !isSolved(history, nextPuzzle.answer.id);
  });
  if (nextMode) {
    const next = node('a', 'result-next', `Next: ${MODES[nextMode].name}`);
    next.href = `${location.search}#${nextMode}`;
    next.insertAdjacentHTML('beforeend', svg('enter'));
    actions.append(next);
  } else {
    const complete = node('span', 'result-complete', date === newYearsDay
      ? 'All modes solved · Happy New Year!' : 'All modes solved');
    if (date === newYearsDay) {
      complete.id = 'new-year-complete';
      heading.setAttribute('aria-describedby', `${summary.id} ${complete.id}`);
    }
    actions.append(complete);
  }

  const message = node('p', 'result-message');
  message.setAttribute('role', 'status');
  const copyArea = node('div', 'result-copy');
  const share = node('button', 'share', 'Share');
  share.setAttribute('aria-label', 'Share result');
  share.insertAdjacentHTML('afterbegin', svg('share'));
  share.type = 'button';
  share.addEventListener('click', async () => {
    const text = `${shareResult(set, puzzle, guesses)}\n${location.href}`;
    try {
      await navigator.clipboard.writeText(text);
      copyArea.replaceChildren();
      message.textContent = 'Result copied.';
    } catch {
      const field = node('textarea', 'share-text', text);
      field.readOnly = true;
      field.setAttribute('aria-label', 'Spoiler-free result to copy');
      copyArea.replaceChildren(field);
      field.select();
      message.textContent = 'Clipboard unavailable. Copy the selected text.';
    }
  });
  actions.append(share);
  result.append(emblem, heading, summary);
  if (mode === 'artifact') {
    const details = node('div', 'artifact-details');
    const stats = node('p');
    renderArtifactStats(stats, puzzle.answer.stats);
    details.append(stats, node('p', '', puzzle.answer.effect));
    const alternatives = puzzle.rankedArtifacts.filter(({ id }) => id !== puzzle.answer.id);
    if (alternatives.length) details.append(node('p', '', `Also ranked: ${alternatives.map(({ name }) => name).join(', ')}`));
    result.append(details);
  }
  result.append(reset, actions, message, copyArea);
  return !nextMode;
}

function updateBoard() {
  const solved = isSolved(guesses, puzzle.answer.id);
  $('attempt-count').textContent = guesses.length;
  $('guess-form').hidden = solved;
  renderClues();
  renderHistory();
  return renderResult(solved);
}

function drawMode() {
  puzzle = getPuzzle(set, mode, date);
  guesses = cleanGuesses(getProgress()[currentKey()], puzzle);
  $('set-title').textContent = `Set ${set.id}: ${set.name}`;
  $('edition-date').textContent = `#${String(puzzle.number).padStart(3, '0')} · ${dateFormat.format(new Date(`${date}T00:00:00Z`))}`;
  $('mode-title').textContent = MODES[mode].title;
  document.title = `${MODES[mode].name} · tftdle`;
  for (const link of $('modes').children) {
    if (link.dataset.mode === mode) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  guessInput.value = '';
  const guessLabel = mode === 'artifact' ? 'Artifact name' : mode === 'augment' ? 'Augment name' : 'Champion name';
  guessInput.placeholder = `${guessLabel}…`;
  $('guess-label').textContent = guessLabel;
  $('status').textContent = storageUnavailable ? 'Progress can’t be saved on this device.' : '';
  $('guess-feedback').textContent = '';
  collapseOptions();
  renderPrompt();
  updateBoard();
}

function submitGuess(guess) {
  if (isSolved(guesses, puzzle.answer.id)) return;
  if (guesses.includes(guess.id)) {
    $('status').textContent = 'You already tried that answer.';
    return;
  }
  guesses.push(guess.id);
  saveProgress(currentKey(), guesses);
  guessInput.value = '';
  collapseOptions();
  const allModesSolved = updateBoard();
  const solved = isSolved(guesses, puzzle.answer.id);
  $('guess-feedback').textContent = solved ? '' : `${guess.name} is not today’s answer.`;
  $('status').textContent = storageUnavailable ? 'Progress can’t be saved on this device.' : '';
  if (solved) $('result').querySelector('h3').focus();
  else if (matchMedia('(pointer: coarse)').matches) guessInput.blur();
  else guessInput.focus();
  if (allModesSolved && date === newYearsDay && dayKey() === date) celebrateNewYear();
}

function celebrateNewYear() {
  if (matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;
  const fireworks = node('div', 'new-year-fireworks');
  fireworks.id = 'new-year-fireworks';
  fireworks.setAttribute('aria-hidden', 'true');
  for (let burst = 0; burst < 4; burst++) {
    const firework = node('span', 'new-year-burst');
    for (let ray = 0; ray < 24; ray++) {
      const spark = node('span', 'new-year-spark');
      spark.style.setProperty('--angle', `${ray * 15 + burst * 8}deg`);
      firework.append(spark);
    }
    fireworks.append(firework);
  }
  document.body.append(fireworks);
  setTimeout(() => fireworks.remove(), 6300);
}

guessInput.addEventListener('input', () => {
  $('status').textContent = storageUnavailable ? 'Progress can’t be saved on this device.' : '';
  showOptions();
});
guessInput.addEventListener('blur', () => {
  // A touch can blur the input before the browser dispatches the option's click.
  if (!optionPress) collapseOptions();
});
document.addEventListener('pointerdown', (event) => {
  if (!suggestions.contains(event.target)) endOptionPress();
});
document.addEventListener('pointercancel', (event) => {
  if (optionPress?.id === event.pointerId) endOptionPress();
});
document.addEventListener('pointerup', (event) => {
  if (optionPress?.id === event.pointerId &&
      !optionPress.item.contains(document.elementFromPoint(event.clientX, event.clientY))) endOptionPress();
});
document.addEventListener('click', endOptionPress);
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
  const { modes, total, streak, recentDays } = getScorecard(set, date, getProgress(),
    (day) => packs.get(getPackFileIds(setRecord, day).at(-1)));
  const recent = node('section', 'stats-recent');
  const recentHead = node('div', 'stats-heading');
  recentHead.append(node('h3', '', 'Last 7 days'), node('b', '', `${streak}-day streak`));
  const calendar = node('ol', 'stats-calendar');
  calendar.setAttribute('role', 'list');
  for (const { day, solved } of recentDays) {
    const item = node('li');
    const entry = node('time', 'stats-day');
    entry.dateTime = day;
    if (day === date) entry.setAttribute('aria-current', 'date');
    const dayDate = new Date(day);
    entry.append(node('span', 'sr-only', `${dateFormat.format(dayDate)}: ${solved ? 'Solved at least one puzzle' : 'No puzzles solved'}.`));
    const mark = node('span', solved ? 'stats-hex solved' : 'stats-hex');
    mark.setAttribute('aria-hidden', 'true');
    if (solved) mark.innerHTML = svg('check');
    else mark.append(node('span', 'stats-dot'));
    const label = node('span', 'stats-day-label', day === date ? 'Today' : weekdayFormat.format(dayDate));
    label.setAttribute('aria-hidden', 'true');
    entry.append(mark, label);
    item.append(entry);
    calendar.append(item);
  }
  const legend = node('p', 'stats-key');
  const check = node('span');
  check.innerHTML = svg('check');
  legend.append(check, document.createTextNode('At least one puzzle solved'));
  recent.append(recentHead, calendar, legend);

  const breakdown = node('section', 'stats-breakdown');
  const breakdownHead = node('div', 'stats-heading');
  breakdownHead.append(node('h3', '', 'By mode'), node('b', '', `${total.solved} / ${total.played} solved`));
  const list = node('ul', 'stats-list');
  list.setAttribute('role', 'list');
  for (const key of modeIds) {
    const item = node('li');
    const name = node('span', 'stats-mode');
    const icon = node('span', 'mode-icon');
    icon.innerHTML = svg(key);
    name.append(icon, node('span', '', MODES[key].name));
    const { solved, played } = modes[key];
    const track = node('span', 'stats-track');
    track.setAttribute('aria-hidden', 'true');
    if (solved > 0) {
      const fill = node('span', 'stats-fill');
      fill.style.width = `${solved / played * 100}%`;
      track.append(fill);
    }
    const count = node('span', 'stats-count', played ? `${solved} / ${played}` : 'Not played');
    if (played) count.append(node('span', 'sr-only', ' solved'));
    item.append(name, track, count);
    list.append(item);
  }
  breakdown.append(breakdownHead, list);
  if (!total.played) breakdown.append(node('p', 'stats-empty', 'Make a guess to get started.'));
  dialogBody.append(
    node('p', 'stats-set', `Set ${set.id}: ${set.name}`),
    recent,
    breakdown,
    node('p', 'stats-storage', storageUnavailable ? 'Progress is only kept for this visit.' : 'Scores are stored in this browser.'),
  );
}

function drawHelp() {
  $('dialog-title').textContent = 'How to play';
  const intro = node('section', 'dialog-feature');
  intro.append(
    node('h3', '', 'Make a guess'),
    node('p', '', 'Type a name and pick a suggestion. Use arrow keys and Enter on a keyboard. Keep guessing until you solve it.'),
  );

  const modes = node('section', 'dialog-section');
  const list = node('dl', 'help-list');
  for (const key of modeIds) {
    const row = node('div', 'help-mode');
    const icon = node('span', 'mode-icon');
    icon.innerHTML = svg(key);
    const title = node('dt');
    title.append(icon, node('span', '', MODES[key].name));
    row.append(title, node('dd', '', MODES[key].intro));
    list.append(row);
  }
  modes.append(node('h3', '', 'Puzzle modes'), list);

  const feedback = node('section', 'dialog-section');
  const legend = node('ul', 'legend');
  legend.setAttribute('role', 'list');
  for (const [state, label] of [['match', 'Exact'], ['partial', 'Partial'], ['miss', 'Incorrect'], ['unknown', 'Not compared']]) {
    const item = node('li');
    const swatch = node('span', `legend-mark ${state}`);
    swatch.setAttribute('aria-hidden', 'true');
    item.append(swatch, node('span', '', label));
    legend.append(item);
  }
  const arrows = node('p', 'help-arrows');
  const directions = node('span');
  directions.innerHTML = svg('up') + svg('down');
  arrows.append(directions, document.createTextNode('Range and Cost arrows point toward the answer.'));
  feedback.append(node('h3', '', 'Classic feedback'), legend, arrows);

  const notes = node('ul', 'help-notes');
  notes.setAttribute('role', 'list');
  for (const [icon, copy] of [
    ['lock', 'Unlocked clues stay hidden until you reveal them.'],
    ['item', 'Item and Artifact rankings come from fixed snapshots.'],
    ['clock', 'Puzzles reset at midnight Pacific time.'],
  ]) {
    const item = node('li');
    const mark = node('span', 'mode-icon');
    mark.innerHTML = svg(icon);
    item.append(mark, node('span', '', copy));
    notes.append(item);
  }
  dialogBody.append(intro, modes, feedback, notes);
}

function drawSources() {
  $('dialog-title').textContent = 'Data & credits';
  if (set) {
    const edition = node('section', 'dialog-feature credits-set');
    edition.append(node('h3', '', `Set ${set.id}: ${set.name}`), node('span', 'edition-chip', `Patch ${set.patch}`));
    dialogBody.append(edition);
  } else {
    dialogBody.append(node('p', '', 'The current set could not be loaded.'));
  }
  if (set?.sources?.length) {
    const sources = node('section', 'dialog-section');
    const list = node('ul', 'source-list');
    list.setAttribute('role', 'list');
    const setSources = modeIds.includes('artifact') ? [...set.sources, ...ARTIFACT_SOURCES] : set.sources;
    for (const source of setSources) {
      const item = node('li');
      const link = node('a');
      const icon = node('span', 'mode-icon');
      icon.innerHTML = svg('external');
      link.href = source.url;
      link.append(node('span', '', source.name), icon);
      item.append(link);
      list.append(item);
    }
    sources.append(node('h3', '', 'Set data sources'), list);
    dialogBody.append(sources);
  }
  const notice = node('section', 'dialog-section credits-notice');
  notice.append(
    node('h3', '', 'Fan project'),
    node('p', '', 'This fan project isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.'),
  );
  dialogBody.append(notice);
}

function showDialog(kind) {
  const resetScroll = !dialog.open || dialogKind !== kind;
  dialogKind = kind;
  dialog.dataset.kind = kind;
  dialogBody.replaceChildren();
  if (kind === 'help') dialogBody.tabIndex = 0;
  else dialogBody.removeAttribute('tabindex');
  if (kind === 'stats') drawStats();
  else if (kind === 'help') drawHelp();
  else drawSources();
  if (!dialog.open) dialog.showModal();
  if (resetScroll) dialogBody.scrollTop = 0;
}

function updateNewYearTheme(day) {
  document.documentElement.classList.toggle('new-year', day === newYearsDay);
  if (day !== newYearsDay) $('new-year-fireworks')?.remove();
}

function updateClock() {
  const now = new Date();
  const today = dayKey(now);
  if (today !== clockDay) {
    clockDay = today;
    resetAt = nextResetAt(today);
    updateNewYearTheme(today);
    if (registryLoad) {
      refreshRegistry();
      loadRoute();
    }
  }
  const seconds = Math.ceil((resetAt - now.getTime()) / 1000);
  const countdown = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
  $('countdown').textContent = countdown;
  const resultCountdown = $('result-countdown');
  if (resultCountdown) resultCountdown.textContent = countdown;
}

async function fetchJson(path, options) {
  const response = await fetch(new URL(path, import.meta.url), options);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${path}`);
  return response.json();
}

function showLoading(message) {
  $('play-area').hidden = true;
  $('load-state').hidden = false;
  $('load-state').textContent = message;
}

function refreshRegistry() {
  showLoading('Loading puzzle data…');
  registryLoad = fetchJson('./data/sets.json', { cache: 'no-cache' });
}

async function loadRoute() {
  const request = ++requestId;
  const day = clockDay;
  try {
    const registry = await registryLoad;
    if (request !== requestId) return;
    const requestedSet = new URLSearchParams(location.search).get('set');
    const record = registry.sets.find(({ id }) => id === requestedSet)
      ?? registry.sets.find(({ id }) => id === registry.active);
    if (!record) throw new Error('No active set is registered.');
    const files = getPackFileIds(record, day);
    const missing = files.filter((file) => !packs.has(file));
    if (missing.length) {
      showLoading(`Loading Set ${record.id}…`);
      await Promise.all(missing.map(async (file) => {
        packs.set(file, await fetchJson(`./data/${file}.json`));
      }));
      if (request !== requestId) return;
    }
    date = day;
    setRecord = record;
    set = packs.get(files.at(-1));
    const availableModes = getModeIds(set, day);
    const modesChanged = modeIds.length !== availableModes.length;
    if (modesChanged) {
      modeIds = availableModes;
      drawModeLinks();
    }
    const nextMode = location.hash.slice(1);
    if (modeIds.includes(nextMode)) mode = nextMode;
    else if (!nextMode || Object.hasOwn(MODES, nextMode) || !modeIds.includes(mode)) mode = 'classic';
    for (const link of $('modes').children) link.href = `${location.search}#${link.dataset.mode}`;
    document.querySelector('.brand').href = `${location.search}#classic`;
    const picker = $('set-select');
    if (registry !== displayedRegistry) {
      picker.replaceChildren(...registry.sets.map(({ id, name }) => new Option(`Set ${id}: ${name}`, id)));
      $('set-picker').hidden = registry.sets.length < 2;
      displayedRegistry = registry;
    }
    picker.value = record.id;
    drawMode();
    $('load-state').hidden = true;
    $('play-area').hidden = false;
    if (dialog.open && (dialogKind !== 'help' || modesChanged)) showDialog(dialogKind);
  } catch (error) {
    if (request === requestId) fail(error);
  }
}

function fail(error) {
  console.error('Could not load tftdle.', error);
  $('play-area').hidden = true;
  $('load-state').hidden = false;
  const reload = node('button', 'text-button', 'Reload');
  reload.addEventListener('click', () => location.reload());
  $('load-state').replaceChildren(document.createTextNode('Couldn’t load the puzzle data. '), reload);
}

function drawModeLinks() {
  $('modes').style.setProperty('--mode-count', modeIds.length);
  $('modes').replaceChildren(...modeIds.map((key) => {
    const link = node('a', 'mode-link');
    link.href = `#${key}`;
    link.dataset.mode = key;
    const icon = node('span', 'mode-icon');
    icon.innerHTML = svg(key);
    const label = node('span', 'mode-text', MODES[key].name);
    link.append(icon, label);
    return link;
  }));
}

async function start() {
  for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = svg(element.dataset.icon);
  for (const button of document.querySelectorAll('[data-dialog]')) button.addEventListener('click', () => showDialog(button.dataset.dialog));
  $('set-select').addEventListener('change', (event) => {
    const url = new URL(location.href);
    url.searchParams.set('set', event.target.value);
    url.hash = mode;
    window.history.pushState(null, '', url);
    loadRoute();
  });
  const onRouteChange = () => {
    if (location.hash !== '#game') loadRoute();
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
  updateNewYearTheme(clockDay);
  updateClock();
  refreshRegistry();
  setInterval(updateClock, 1000);
  await loadRoute();
}

start().catch(fail);
