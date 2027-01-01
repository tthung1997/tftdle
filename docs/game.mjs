import { ARTIFACT_START, ARTIFACTS19, ARTIFACT_RANKINGS19 } from './data/artifact19.mjs';
import { SMEECH_START, SMEECH_TRAITS } from './data/smeech19.mjs';
import { SMEECH_BOARDS } from './data/smeech-boards.mjs';

export const MODES = {
  classic: { name: 'Classic', title: 'Guess the champion', intro: 'Compare each guess with the mystery champion.' },
  ability: { name: 'Ability', title: 'Who casts this?', intro: 'Identify the champion from what their ability does.' },
  item: { name: 'Item', title: 'Whose items?', intro: 'Identify the champion from three highly rated items.' },
  artifact: { name: 'Artifact', title: 'Guess the Artifact', intro: 'Name today’s highly rated Artifact for the shown champion. Only one solves the puzzle; other ranked Artifacts can appear on future days.' },
  trait: { name: 'Trait', title: 'Who’s missing?', intro: 'Name the champion missing from the trait lineup.' },
  augment: { name: 'Augment', title: 'Guess the augment', intro: 'Identify the augment from its effect.' },
  smeech: { name: 'Smeech', title: 'Smeech Unlocker', intro: 'Find the missing champion who gets a level 9 board to at least 9 active non-unique traits. All units are 1-star, with no emblems or augments.' },
};

const set19ModeStarts = new Map([['artifact', ARTIFACT_START], ['smeech', SMEECH_START]]);
const modeAvailable = (set, mode, day) => !set19ModeStarts.has(mode)
  || (set.id === '19' && day >= set19ModeStarts.get(mode));
export const getModeIds = (set, day) => Object.keys(MODES).filter((mode) => modeAvailable(set, mode, day));

export const CLASSIC_COLUMNS = [
  { key: 'name', label: 'Unit' },
  { key: 'origins', label: 'Origin' },
  { key: 'classes', label: 'Class' },
  { key: 'role', label: 'Role' },
  { key: 'gender', label: 'Gender' },
  { key: 'range', label: 'Range' },
  { key: 'cost', label: 'Cost' },
];
export const GENDERS = ['Female', 'Male', 'Nonbinary'];
export const DAY_MS = 86_400_000;
const pacificZone = 'America/Los_Angeles';
const pacificDate = new Intl.DateTimeFormat('en-US', { timeZone: pacificZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const pacificOffset = new Intl.DateTimeFormat('en-US', { timeZone: pacificZone, timeZoneName: 'longOffset' });

export function dayKey(date = new Date()) {
  const { year, month, day } = Object.fromEntries(pacificDate.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

export const shiftDay = (day, days) => new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);

export const isDayKey = (day) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
  && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;

export const packFileId = (id, effective) => effective ? `${id}.${effective}` : id;

export function getPackFileIds({ id, revisions = [] }, day) {
  return [id, ...revisions.filter((effective) => effective <= day).map((effective) => packFileId(id, effective))];
}

export function nextResetAt(day) {
  const midnight = `${shiftDay(day, 1)}T00:00:00`;
  const offsetAt = (time) => pacificOffset.formatToParts(time).find(({ type }) => type === 'timeZoneName').value.slice(3);
  // Recover the offset at Pacific midnight, not at the UTC date boundary.
  const estimate = Date.parse(midnight + offsetAt(Date.parse(`${midnight}Z`)));
  return Date.parse(midnight + offsetAt(estimate));
}

export const puzzleNumber = (start, day) => Math.max(0, Math.floor((Date.parse(day) - Date.parse(start)) / DAY_MS)) + 1;
export const normalize = (text) => text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9+]/g, '');

export const isDataDragonVersion = (version) => typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version);

export function dataDragonImageUrl({ dataDragonVersion }, asset) {
  if (!isDataDragonVersion(dataDragonVersion)
    || typeof asset?.group !== 'string' || !/^[a-z0-9_-]+$/i.test(asset.group)
    || typeof asset.icon !== 'string' || !/^[a-z0-9_+-]+\.png$/i.test(asset.icon)) return null;
  return `https://ddragon.leagueoflegends.com/cdn/${dataDragonVersion}/img/${asset.group}/${encodeURIComponent(asset.icon)}`;
}

export const championPortraitUrl = (pack, { portrait }) => dataDragonImageUrl(pack, portrait);
export const smeechTraitIconUrl = (pack, trait) => dataDragonImageUrl(pack, { group: 'tft-trait', icon: SMEECH_TRAITS[trait]?.icon });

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

const smeechUnavailable = new Set(['DA_Smeech19', 'DA_Sona19']); // Sona unlocks at level 10.
const smeechAkalis = new Set(['DA_AkaliKDA19', 'DA_Akali_TrueDamage19']);
const smeechUnitRules = ({ id }) => ({
  available: !smeechUnavailable.has(id),
  slots: id === 'DA_BaronNashor19' ? 2 : 1,
  akali: smeechAkalis.has(id),
});
const unitTraits = ({ origins, classes }) => [...origins, ...classes];

export function getSmeechBoard(units, ids) {
  const lineup = ids.map((id) => units.find((unit) => unit.id === id));
  const akalis = ids.filter((id) => smeechUnitRules({ id }).akali).length;
  if (new Set(ids).size !== ids.length || lineup.some((unit) => !unit || !smeechUnitRules(unit).available) || akalis > 1) {
    throw new Error(`Invalid Smeech lineup: ${ids.join(', ')}`);
  }
  const slotsLeft = 9 - lineup.reduce((slots, unit) => slots + smeechUnitRules(unit).slots, 0);
  if (slotsLeft < 1) throw new Error(`Smeech lineup has no free team slots: ${ids.join(', ')}`);
  const counts = new Map();
  for (const trait of lineup.flatMap(unitTraits)) counts.set(trait, (counts.get(trait) ?? 0) + 1);
  const activeTraits = [];
  const almostActive = new Set();
  for (const [name, { breakpoints }] of Object.entries(SMEECH_TRAITS)) {
    const count = counts.get(name) ?? 0;
    const breakpoint = breakpoints.findLast((threshold) => threshold <= count);
    if (breakpoint) activeTraits.push({ name, breakpoint });
    else if (count === breakpoints[0] - 1) almostActive.add(name);
  }
  activeTraits.sort((a, b) => b.breakpoint - a.breakpoint || a.name.localeCompare(b.name));
  const options = units.filter((unit) => {
    const { available, slots, akali } = smeechUnitRules(unit);
    return available && slots <= slotsLeft && !ids.includes(unit.id) && !(akalis && akali);
  });
  const newlyActive = (unit) => unitTraits(unit).filter((trait) => almostActive.has(trait));
  const answers = options.filter((unit) => activeTraits.length + newlyActive(unit).length >= 9);
  if (activeTraits.length >= 9 || answers.length !== 1) {
    throw new Error(`Smeech lineup must need exactly one champion: ${ids.join(', ')}`);
  }
  const [answer] = answers;
  return { lineup, activeTraits, answer, options, traitHint: newlyActive(answer).sort()[0] };
}

export function getPuzzle(set, mode, day) {
  const start = set19ModeStarts.get(mode) ?? set.start;
  if (!modeAvailable(set, mode, day)) {
    const name = mode === 'smeech' ? MODES.smeech.title : MODES[mode].name;
    if (set.id !== '19') throw new Error(`${name} is only available in Set 19.`);
    throw new Error(`${name} launches on ${start}.`);
  }
  const number = puzzleNumber(start, day);
  const seed = `${set.id}:${mode}`;
  const index = number - 1;
  if (mode === 'smeech') {
    return { mode, number, ...getSmeechBoard(set.units, SMEECH_BOARDS[index % SMEECH_BOARDS.length]) };
  }
  if (mode === 'artifact') {
    const rankedUnits = Object.keys(ARTIFACT_RANKINGS19).map((id) => ({ id }));
    const { id } = pick(rankedUnits, seed, index);
    const champion = set.units.find((unit) => unit.id === id);
    if (!champion) throw new Error(`Artifact prompt is missing from Set 19: ${id}`);
    const rankedArtifacts = ARTIFACT_RANKINGS19[id].map((sourceId) => ARTIFACTS19[sourceId]);
    const answer = rankedArtifacts[Math.floor(index / rankedUnits.length) % rankedArtifacts.length];
    return { mode, number, champion, answer, options: Object.values(ARTIFACTS19), rankedArtifacts };
  }
  const options = mode === 'augment' ? set.augments : set.units;
  let pool = options;
  let trait = null;
  let answerIndex = index;
  if (mode === 'ability') pool = options.filter((unit) => unit.ability?.clue);
  if (mode === 'item') {
    pool = options.filter((unit) => unit.items?.length === 3);
    answerIndex += set.itemRotationOffset ?? 0;
  }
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

export function getScorecard(set, date, progress, setForDay = () => set) {
  const modes = Object.fromEntries(getModeIds(set, date).map((mode) => [mode, { played: 0, solved: 0 }]));
  const total = { played: 0, solved: 0 };
  const solvedDays = new Set();
  for (const [key, history] of Object.entries(progress)) {
    const [setId, day, mode] = key.split('/');
    if (setId !== set.id || !Object.hasOwn(modes, mode) || !isDayKey(day) || day > date) continue;
    if (!modeAvailable(set, mode, day)) continue;
    const puzzle = getPuzzle(setForDay(day), mode, day);
    const guesses = cleanGuesses(history, puzzle);
    if (!guesses.length) continue;
    modes[mode].played++;
    total.played++;
    if (isSolved(guesses, puzzle.answer.id)) {
      modes[mode].solved++;
      total.solved++;
      solvedDays.add(day);
    }
  }
  let point = solvedDays.has(date) ? date : shiftDay(date, -1);
  let streak = 0;
  while (solvedDays.has(point)) {
    streak++;
    point = shiftDay(point, -1);
  }
  const recentDays = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDay(date, i - 6);
    return { day, solved: solvedDays.has(day) };
  });
  return { modes, total, streak, recentDays };
}

export function getModeClues({ mode, answer, traitHint }, guessCount, revealed = []) {
  let rules;
  switch (mode) {
    case 'ability':
      rules = [['Class', 3, () => answer.classes.join(', ') || 'None'], ['Origin', 5, () => answer.origins.join(', ') || 'None']];
      break;
    case 'item':
      rules = [['Origin', 1, () => answer.origins.join(', ') || 'None'], ['Ability name', 3, () => answer.ability.name]];
      break;
    case 'artifact':
      rules = [['Bonus stats', 1, () => answer.stats], ['How it works', 3, () => answer.effect]];
      break;
    case 'trait':
      rules = [['Gold cost', 3, () => `${answer.cost}g`]];
      break;
    case 'smeech':
      rules = [['Gold cost', 3, () => `${answer.cost}g`], ['Missing trait', 5, () => traitHint]];
      break;
    default:
      return [];
  }
  return rules.map(([label, threshold, value]) => ({
    label,
    remaining: Math.max(0, threshold - guessCount),
    value: guessCount >= threshold && revealed.includes(label) ? value() : null,
  }));
}

export function compareUnits(guess, answer) {
  const compareList = (given, target) => {
    const overlap = given.filter((entry) => target.includes(entry)).length;
    if (given.length === target.length && overlap === given.length) return 'match';
    return overlap ? 'partial' : 'miss';
  };
  const compareNumber = (given, target) => given === target ? 'match' : given < target ? 'up' : 'down';
  const facts = {
    name: { value: guess.name, state: guess.id === answer.id ? 'match' : 'miss' },
    origins: { value: guess.origins.join(', ') || 'None', state: compareList(guess.origins, answer.origins) },
    classes: { value: guess.classes.join(', ') || 'None', state: compareList(guess.classes, answer.classes) },
    role: { value: guess.role, state: guess.role === answer.role ? 'match' : 'miss' },
    gender: {
      value: guess.gender || '—',
      state: !guess.gender || !answer.gender ? 'unknown' : guess.gender === answer.gender ? 'match' : 'miss',
    },
    range: { value: String(guess.range), state: compareNumber(guess.range, answer.range) },
    cost: { value: String(guess.cost), state: compareNumber(guess.cost, answer.cost) },
  };
  return CLASSIC_COLUMNS.map((column) => ({ ...column, ...facts[column.key] }));
}

export function findOptions(options, guesses, query) {
  const needle = normalize(query);
  return options.filter(({ id, name }) => !guesses.includes(id) && normalize(name).includes(needle))
    .sort((a, b) => Number(normalize(b.name).startsWith(needle)) - Number(normalize(a.name).startsWith(needle)) || a.name.localeCompare(b.name));
}

export const isSolved = (guesses, answerId) => guesses.includes(answerId);

export function cleanGuesses(input, puzzle) {
  if (!Array.isArray(input)) return [];
  const known = new Set(puzzle.options.map(({ id }) => id));
  const guesses = [];
  for (const id of input) {
    if (!known.has(id) || guesses.includes(id)) continue;
    guesses.push(id);
    if (id === puzzle.answer.id) break;
  }
  return guesses;
}

export function shareResult(set, puzzle, guesses) {
  const tiles = { match: '🟩', partial: '🟨', miss: '⬛', up: '⬆️', down: '⬇️', unknown: '⬜' };
  const rows = guesses.map((id) => {
    const guess = puzzle.options.find((option) => option.id === id);
    return puzzle.mode === 'classic'
      ? compareUnits(guess, puzzle.answer).map((cell) => tiles[cell.state]).join('')
      : tiles[id === puzzle.answer.id ? 'match' : 'miss'];
  });
  return `tftdle · Set ${set.id} · ${MODES[puzzle.mode].name} #${puzzle.number}\n${guesses.length} ${guesses.length === 1 ? 'guess' : 'guesses'}\n${rows.join(puzzle.mode === 'classic' ? '\n' : '')}`;
}
