export const MODES = {
  classic: { name: 'Classic', label: 'Compare the stats', title: 'Name that champion.', intro: 'Compare each guess with the mystery champion. Every row brings you closer.' },
  ability: { name: 'Ability', label: 'Read the spell', title: 'Who casts this?', intro: 'Identify the champion from what their ability does.' },
  item: { name: 'Item', label: 'Read the loadout', title: 'Whose items are these?', intro: 'Identify the champion from three highly rated items.' },
  trait: { name: 'Trait', label: 'Fill the lineup', title: 'Who’s missing?', intro: 'Name the champion missing from the trait lineup.' },
  augment: { name: 'Augment', label: 'Read the effect', title: 'Name that augment.', intro: 'Identify the augment from its effect.' },
};

export const MAX_GUESSES = 8;
export const DAY_MS = 86_400_000;
export const dayKey = (date = new Date()) => date.toISOString().slice(0, 10);
export const puzzleNumber = (start, day) => Math.max(0, Math.floor((Date.parse(day) - Date.parse(start)) / DAY_MS)) + 1;
export const normalize = (text) => text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9+]/g, '');

function hash(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

function pick(pool, seed, index) {
  const ordered = [...pool].sort((a, b) => hash(`${seed}:${a.id}`) - hash(`${seed}:${b.id}`) || (a.id < b.id ? -1 : 1));
  return ordered[index % ordered.length];
}

export function traitGroups(units) {
  const groups = new Map();
  for (const unit of units) {
    for (const trait of [...unit.origins, ...unit.classes]) {
      if (!groups.has(trait)) groups.set(trait, []);
      groups.get(trait).push(unit);
    }
  }
  return [...groups].filter(([, members]) => members.length >= 3).map(([id, members]) => ({ id, members }));
}

export function getPuzzle(set, mode, day) {
  const number = puzzleNumber(set.start, day);
  const seed = `${set.id}:${mode}`;
  const index = number - 1;
  const options = mode === 'augment' ? set.augments : set.units;
  let pool = options;
  let trait = null;
  let answerIndex = index;
  if (mode === 'ability') pool = options.filter((unit) => unit.ability?.clue);
  if (mode === 'item') pool = options.filter((unit) => unit.items?.length === 3);
  if (mode === 'augment') pool = options.filter((augment) => augment.clue);
  if (mode === 'trait') {
    const groups = traitGroups(set.units);
    trait = pick(groups, seed, index);
    pool = trait.members;
    answerIndex = Math.floor(index / groups.length);
  }
  const answer = pick(pool, seed, answerIndex);
  return { mode, number, answer, options, trait };
}

export function compareUnits(guess, answer) {
  const compareList = (given, target) => {
    const overlap = given.filter((entry) => target.includes(entry)).length;
    if (given.length === target.length && overlap === given.length) return 'match';
    return overlap ? 'partial' : 'miss';
  };
  const compareNumber = (given, target) => given === target ? 'match' : given < target ? 'up' : 'down';
  return [
    { key: 'name', label: 'Champion', value: guess.name, state: guess.id === answer.id ? 'match' : 'miss' },
    { key: 'origins', label: 'Origin', value: guess.origins.join(', ') || 'None', state: compareList(guess.origins, answer.origins) },
    { key: 'classes', label: 'Class', value: guess.classes.join(', ') || 'None', state: compareList(guess.classes, answer.classes) },
    { key: 'role', label: 'Role', value: guess.role, state: guess.role === answer.role ? 'match' : 'miss' },
    { key: 'range', label: 'Range', value: String(guess.range), state: compareNumber(guess.range, answer.range) },
    { key: 'cost', label: 'Cost', value: String(guess.cost), state: compareNumber(guess.cost, answer.cost) },
  ];
}

export function findOptions(options, guesses, query) {
  const needle = normalize(query);
  return options.filter(({ id, name }) => !guesses.includes(id) && normalize(name).includes(needle))
    .sort((a, b) => Number(normalize(b.name).startsWith(needle)) - Number(normalize(a.name).startsWith(needle)) || a.name.localeCompare(b.name));
}

export function puzzleState(guesses, answerId) {
  if (guesses.includes(answerId)) return 'won';
  return guesses.length >= MAX_GUESSES ? 'lost' : 'playing';
}

export function cleanGuesses(input, puzzle) {
  if (!Array.isArray(input)) return [];
  const known = new Set(puzzle.options.map(({ id }) => id));
  const guesses = [];
  for (const id of input) {
    if (!known.has(id) || guesses.includes(id)) continue;
    guesses.push(id);
    if (puzzleState(guesses, puzzle.answer.id) !== 'playing') break;
  }
  return guesses;
}

export function shareResult(set, puzzle, guesses) {
  const state = puzzleState(guesses, puzzle.answer.id);
  const tiles = { match: '🟩', partial: '🟨', miss: '⬛', up: '⬆️', down: '⬇️' };
  const rows = guesses.map((id) => {
    const guess = puzzle.options.find((option) => option.id === id);
    return puzzle.mode === 'classic'
      ? compareUnits(guess, puzzle.answer).map((cell) => tiles[cell.state]).join('')
      : tiles[id === puzzle.answer.id ? 'match' : 'miss'];
  });
  return `tftdle · Set ${set.id} · ${MODES[puzzle.mode].name} #${puzzle.number}\n${state === 'won' ? guesses.length : 'X'}/${MAX_GUESSES}\n${rows.join(puzzle.mode === 'classic' ? '\n' : '')}`;
}
