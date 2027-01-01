import { GENDERS, championPortraitUrl, dataDragonImageUrl, getModeIds, getSmeechBoard, isDataDragonVersion, isDayKey, normalize, traitGroups } from '../docs/game.mjs';
import { ARTIFACTS19, ARTIFACT_RANKINGS19, ARTIFACT_DATA_DRAGON } from '../docs/data/artifact19.mjs';
import { SMEECH_START } from '../docs/data/smeech19.mjs';
import { SMEECH_BOARDS } from '../docs/data/smeech-boards.mjs';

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
  requireValue(isDayKey(pack.start), 'Set start must be a valid YYYY-MM-DD date.');
  requireValue(Array.isArray(pack.sources) && pack.sources.length > 0
    && pack.sources.every((source) => text(source?.name) && isHttps(source?.url)), 'Add at least one source with a name and an HTTPS URL.');
  requireValue(pack.dataDragonVersion === undefined || isDataDragonVersion(pack.dataDragonVersion),
    'Data Dragon version must be a pinned build number (e.g. 16.24.1) or omitted.');
  checkEntries(pack.units, 'unit');
  checkEntries(pack.augments, 'augment');
  for (const unit of pack.units) {
    requireValue(Number.isInteger(unit.cost) && unit.cost > 0 && Number.isInteger(unit.range) && unit.range > 0
      && text(unit.role), `${unit.name}: cost, range, and role are required.`);
    requireValue(unit.gender === undefined || GENDERS.includes(unit.gender),
      `${unit.name}: gender must be Female, Male, Nonbinary, or omitted when not documented.`);
    requireValue(list(unit.origins) && list(unit.classes) && unit.origins.every((origin) => !unit.classes.includes(origin)),
      `${unit.name}: origins and classes must be arrays of distinct trait names.`);
    requireValue(unit.ability && text(unit.ability.name) && (unit.ability.clue === undefined || text(unit.ability.clue)), `${unit.name}: ability name is required; supply a nonempty clue or omit it.`);
    requireValue(unit.items === undefined || (list(unit.items) && unit.items.length === 3), `${unit.name}: items must contain three distinct names or be omitted.`);
    requireValue(unit.portrait === undefined || championPortraitUrl(pack, unit),
      `${unit.name}: a portrait requires a pinned Data Dragon version, an image group, and a PNG icon filename.`);
  }
  requireValue(pack.augments.every((augment) => augment.clue === undefined || text(augment.clue)), 'Augment clues must be nonempty or omitted.');
  for (const augment of pack.augments) {
    requireValue(augment.image === undefined || dataDragonImageUrl(pack, augment.image),
      `${augment.name}: an augment image requires a pinned Data Dragon version, an image group, and a PNG filename.`);
  }
  requireValue(traitGroups(pack.units).length > 0, 'Trait mode needs a trait shared by at least three units.');
  requireValue(pack.units.filter((unit) => unit.ability.clue).length >= 2, 'Ability mode needs at least two authored clues.');
  requireValue(pack.augments.filter((augment) => augment.clue).length >= 2, 'Augment mode needs at least two authored clues.');
  const loadouts = pack.units.filter((unit) => unit.items).map((unit) => unit.items.map(normalize).sort().join('/'));
  requireValue(loadouts.length >= 2, 'Item mode needs at least two ranked loadouts.');
  requireValue(pack.itemRotationOffset === undefined || (Number.isInteger(pack.itemRotationOffset)
    && pack.itemRotationOffset >= 0 && pack.itemRotationOffset < loadouts.length),
    'Item rotation offset must be an integer from zero to one less than the number of ranked loadouts.');
  requireValue(new Set(loadouts).size === loadouts.length, 'Item loadouts must be unique, ignoring order.');
  if (getModeIds(pack, SMEECH_START).includes('smeech')) {
    for (const ids of SMEECH_BOARDS) getSmeechBoard(pack.units, ids);
  }
  if (pack.id === '19') {
    const artifacts = Object.values(ARTIFACTS19);
    checkEntries(artifacts, 'Artifact');
    for (const artifact of artifacts) {
      requireValue(dataDragonImageUrl(ARTIFACT_DATA_DRAGON, artifact.image) && text(artifact.stats) && text(artifact.effect)
        && ![artifact.stats, artifact.effect].some((clue) => normalize(clue).includes(normalize(artifact.name))),
      `${artifact.name}: an Artifact needs an icon, bonus stats, and an effect clue that does not name it.`);
    }
    const rankings = Object.entries(ARTIFACT_RANKINGS19);
    const unitIds = new Set(pack.units.map(({ id }) => id));
    requireValue(rankings.length >= 2, 'Artifact mode needs at least two ranked champions.');
    for (const [id, ranked] of rankings) {
      requireValue(unitIds.has(id) && ranked.length > 0 && new Set(ranked).size === ranked.length
        && ranked.every((artifact) => Object.hasOwn(ARTIFACTS19, artifact)), `${id}: invalid Artifact ranking.`);
    }
  }
  if (pack.itemIcons !== undefined) {
    requireValue(pack.itemIcons && typeof pack.itemIcons === 'object' && !Array.isArray(pack.itemIcons), 'Item icons must be keyed by item name.');
    const names = new Set(pack.units.flatMap((unit) => unit.items ?? []));
    for (const [name, asset] of Object.entries(pack.itemIcons)) {
      requireValue(names.has(name) && dataDragonImageUrl(pack, asset),
        `${name}: an item icon requires a ranked item name, a pinned Data Dragon version, an image group, and a PNG filename.`);
    }
  }
}
