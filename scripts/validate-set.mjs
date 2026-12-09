import { normalize, traitGroups } from '../docs/game.mjs';

const text = (value) => typeof value === 'string' && value.trim() !== '';
const list = (value) => Array.isArray(value) && value.every(text) && new Set(value).size === value.length;
const isHttps = (value) => {
  try { return new URL(value).protocol === 'https:'; }
  catch { return false; }
};
const requireValue = (condition, message) => {
  if (!condition) throw new Error(message);
};

function checkEntries(entries, label) {
  requireValue(Array.isArray(entries) && entries.length >= 2, `At least two ${label} are required.`);
  const ids = new Set();
  const names = new Set();
  for (const entry of entries) {
    requireValue(entry && text(entry.id) && text(entry.name) && normalize(entry.name), `Invalid ${label} entry: ${JSON.stringify(entry)}`);
    requireValue(!ids.has(entry.id) && !names.has(normalize(entry.name)), `Duplicate ${label} ID or display name: ${entry.name}`);
    ids.add(entry.id);
    names.add(normalize(entry.name));
  }
}

export function validateSet(pack) {
  requireValue(pack && typeof pack.id === 'string' && /^[1-9]\d*(?:-[a-z0-9]+)*$/.test(pack.id), 'Set ID must be a positive integer string, optionally with a lowercase slug suffix.');
  requireValue(text(pack.name) && text(pack.patch), 'Set name and patch are required.');
  requireValue(typeof pack.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pack.start)
    && Number.isFinite(Date.parse(pack.start)) && new Date(pack.start).toISOString().slice(0, 10) === pack.start, 'Set start must be a valid YYYY-MM-DD UTC date.');
  requireValue(Array.isArray(pack.sources) && pack.sources.length > 0
    && pack.sources.every((source) => text(source?.name) && isHttps(source?.url)), 'Add at least one source with a name and an HTTPS URL.');
  checkEntries(pack.units, 'unit');
  checkEntries(pack.augments, 'augment');
  for (const unit of pack.units) {
    requireValue(Number.isInteger(unit.cost) && unit.cost > 0 && Number.isInteger(unit.range) && unit.range > 0
      && text(unit.role), `${unit.name}: cost, range, and role are required.`);
    requireValue(list(unit.origins) && list(unit.classes) && unit.origins.every((origin) => !unit.classes.includes(origin)),
      `${unit.name}: origins and classes must be arrays of distinct trait names.`);
    requireValue(unit.ability && text(unit.ability.name) && (unit.ability.clue === undefined || text(unit.ability.clue)), `${unit.name}: ability name is required; supply a nonempty clue or omit it.`);
    requireValue(unit.items === undefined || (list(unit.items) && unit.items.length === 3), `${unit.name}: items must contain three distinct names or be omitted.`);
  }
  requireValue(pack.augments.every((augment) => augment.clue === undefined || text(augment.clue)), 'Augment clues must be nonempty or omitted.');
  requireValue(traitGroups(pack.units).length > 0, 'Trait mode needs a trait shared by at least three units.');
  requireValue(pack.units.filter((unit) => unit.ability.clue).length >= 2, 'Ability mode needs at least two authored clues.');
  requireValue(pack.units.filter((unit) => unit.items).length >= 2, 'Item mode needs at least two ranked loadouts.');
  requireValue(pack.augments.filter((augment) => augment.clue).length >= 2, 'Augment mode needs at least two authored clues.');
  const loadouts = pack.units.filter((unit) => unit.items).map((unit) => unit.items.map(normalize).sort().join('/'));
  requireValue(new Set(loadouts).size === loadouts.length, 'Item loadouts must be unique, ignoring order.');
}
