import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  MODES, DAY_MS, dayKey, shiftDay, nextResetAt, getPuzzle, compareUnits, findOptions, cleanGuesses,
  isSolved, shareResult, championPortraitUrl, dataDragonImageUrl, getModeClues, getScorecard, getPackFileIds, isDayKey,
} from '../docs/game.mjs';
import { validateSet } from '../scripts/validate-set.mjs';

const load = async (file) => JSON.parse(await readFile(new URL(`../docs/data/${file}.json`, import.meta.url), 'utf8'));
const set = await load('19');

test('all registered sets supply valid, playable data for each mode', async () => {
  const registry = await load('sets');
  assert.ok(registry.sets.some(({ id }) => id === registry.active));
  assert.equal(new Set(registry.sets.map(({ id }) => id)).size, registry.sets.length);
  for (const record of registry.sets) {
    const { id, name, revisions = [] } = record;
    const base = await load(id);
    let previous = base.start;
    for (const effective of revisions) {
      assert.ok(isDayKey(effective) && effective > previous);
      previous = effective;
    }
    const files = getPackFileIds(record, revisions.at(-1) ?? base.start);
    const byFile = new Map(await Promise.all(files.map(async (file) => [file, file === id ? base : await load(file)])));
    for (const pack of byFile.values()) {
      assert.equal(pack.id, id);
      assert.equal(pack.name, name);
      assert.equal(pack.start, base.start);
      validateSet(pack);
    }
    const days = new Set([
      ...Array.from({ length: 150 }, (_, offset) => shiftDay(base.start, offset)),
      ...revisions.flatMap((effective) => [shiftDay(effective, -1), effective, shiftDay(effective, 1)]),
    ]);
    for (const mode of Object.keys(MODES)) {
      for (const date of days) {
        const pack = byFile.get(getPackFileIds(record, date).at(-1));
        const puzzle = getPuzzle(pack, mode, date);
        assert.equal(puzzle.number, (Date.parse(date) - Date.parse(base.start)) / DAY_MS + 1);
        assert.ok(puzzle.options.includes(puzzle.answer));
        if (mode === 'ability') assert.ok(puzzle.answer.ability.clue);
        if (mode === 'item') assert.equal(puzzle.answer.items.length, 3);
        if (mode === 'augment') assert.ok(puzzle.answer.clue);
        if (mode === 'trait') {
          assert.ok(puzzle.trait.members.includes(puzzle.answer));
          assert.ok(puzzle.trait.members.length >= 3);
        }
      }
    }
  }
  assert.equal(set.units.length, 94);
});

test('Pacific midnight increments every track and unit array ordering does not change the daily answer', () => {
  const before = dayKey(new Date('2026-12-09T07:59:59.999Z'));
  const after = dayKey(new Date('2026-12-09T08:00:00.000Z'));
  assert.equal(before, '2026-12-08');
  assert.equal(after, '2026-12-09');
  assert.equal(dayKey(new Date('2026-12-09T00:00:00.000Z')), before);
  const reversed = { ...set, units: [...set.units].reverse(), augments: [...set.augments].reverse() };
  for (const mode of Object.keys(MODES)) {
    const first = getPuzzle(set, mode, before);
    const next = getPuzzle(set, mode, after);
    assert.equal(first.answer.id, getPuzzle(reversed, mode, before).answer.id);
    assert.equal(next.number, first.number + 1);
    assert.notEqual(first.answer.id, next.answer.id);
  }
});

test('Pacific reset deadlines follow daylight saving and allow 23- and 25-hour days', () => {
  const checks = [
    ['2026-03-07', '2026-03-08T08:00:00Z'],
    ['2026-03-08', '2026-03-09T07:00:00Z'],
    ['2026-07-08', '2026-07-09T07:00:00Z'],
    ['2026-10-31', '2026-11-01T07:00:00Z'],
    ['2026-11-01', '2026-11-02T08:00:00Z'],
  ];
  for (const [day, expected] of checks) {
    const reset = nextResetAt(day);
    assert.equal(reset, Date.parse(expected));
    assert.equal(dayKey(reset - 1), day);
    assert.equal(dayKey(reset), shiftDay(day, 1));
  }
  assert.equal(nextResetAt('2026-03-08') - nextResetAt('2026-03-07'), DAY_MS - 3_600_000);
  assert.equal(nextResetAt('2026-11-01') - nextResetAt('2026-10-31'), DAY_MS + 3_600_000);
});

test('scorecard shows seven Pacific dates and counts multiple solves on a day as one streak day', () => {
  const today = '2026-12-16';
  const yesterday = shiftDay(today, -1);
  const twoDaysAgo = shiftDay(today, -2);
  const oldDay = shiftDay(today, -7);
  const key = (day, mode) => `${set.id}/${day}/${mode}`;
  const answer = (day, mode) => getPuzzle(set, mode, day).answer.id;
  const classic = getPuzzle(set, 'classic', today);
  const progress = {
    [key(oldDay, 'classic')]: [answer(oldDay, 'classic')],
    [key(twoDaysAgo, 'classic')]: [answer(twoDaysAgo, 'classic')],
    [key(yesterday, 'classic')]: [answer(yesterday, 'classic')],
    [key(yesterday, 'trait')]: [answer(yesterday, 'trait')],
    [key(today, 'classic')]: [classic.options.find(({ id }) => id !== classic.answer.id).id],
    [key(today, 'ability')]: ['not-a-valid-id'],
    [`clues/${key(today, 'item')}`]: ['Gold cost'],
    [`other/${today}/item`]: [answer(today, 'item')],
    [key(shiftDay(today, 1), 'augment')]: [answer(shiftDay(today, 1), 'augment')],
  };
  const card = getScorecard(set, today, progress);
  assert.deepEqual(card.total, { played: 5, solved: 4 });
  assert.deepEqual(card.modes.classic, { played: 4, solved: 3 });
  assert.deepEqual(card.modes.ability, { played: 0, solved: 0 });
  assert.equal(card.streak, 2);
  assert.deepEqual(card.recentDays, [
    { day: '2026-12-10', solved: false }, { day: '2026-12-11', solved: false },
    { day: '2026-12-12', solved: false }, { day: '2026-12-13', solved: false },
    { day: '2026-12-14', solved: true }, { day: '2026-12-15', solved: true },
    { day: '2026-12-16', solved: false },
  ]);
  progress[key(today, 'classic')].push(classic.answer.id);
  const updated = getScorecard(set, today, progress);
  assert.equal(updated.streak, 3);
  assert.equal(updated.recentDays.at(-1).solved, true);
  assert.equal(getScorecard(set, shiftDay(today, 3), progress).streak, 0);
});

test('a scheduled refresh changes future item answers without changing earlier solves or numbering', () => {
  const before = dayKey(new Date('2026-12-09T07:59:59.999Z'));
  const effective = dayKey(new Date('2026-12-09T08:00:00.000Z'));
  const later = shiftDay(effective, 2);
  const record = { id: set.id, revisions: [effective, later] };
  const oldAnswer = getPuzzle(set, 'item', before).answer.id;
  const replaced = new Set([oldAnswer, getPuzzle(set, 'item', effective).answer.id]);
  const revised = { ...set, units: set.units.map(({ items, ...unit }) =>
    items && !replaced.has(unit.id) ? { ...unit, items } : unit) };
  const next = { ...revised, patch: 'Later fixture' };
  const packs = new Map([[set.id, set], [`${set.id}.${effective}`, revised], [`${set.id}.${later}`, next]]);
  const packForDay = (day) => packs.get(getPackFileIds(record, day).at(-1));
  const oldPuzzle = getPuzzle(packForDay(before), 'item', before);
  const newPuzzle = getPuzzle(packForDay(effective), 'item', effective);
  assert.equal(oldPuzzle.answer.id, oldAnswer);
  assert.ok(!replaced.has(newPuzzle.answer.id));
  assert.equal(newPuzzle.number, oldPuzzle.number + 1);
  assert.equal(packForDay(shiftDay(later, -1)), revised);
  assert.equal(packForDay(later), next);
  const progress = {
    [`${set.id}/${before}/item`]: [oldAnswer],
    [`${set.id}/${effective}/item`]: [newPuzzle.answer.id],
  };
  assert.equal(getScorecard(revised, effective, progress).modes.item.solved, 1);
  const card = getScorecard(revised, effective, progress, packForDay);
  assert.deepEqual(card.modes.item, { played: 2, solved: 2 });
  assert.equal(card.streak, 2);
});

test('classic compares shared traits, direction, and empty classes independently', () => {
  const [ahri, neeko] = ['Ahri', 'Neeko'].map((name) => set.units.find((unit) => unit.name === name));
  assert.deepEqual(compareUnits(neeko, ahri).map(({ state }) => state), ['miss', 'match', 'miss', 'match', 'match', 'match', 'up']);
  assert.deepEqual(compareUnits(ahri, neeko).map(({ state }) => state), ['miss', 'match', 'miss', 'match', 'match', 'match', 'down']);
  assert.equal(compareUnits({ ...ahri, origins: [...ahri.origins, 'Extra'] }, ahri)[1].state, 'partial');
  assert.equal(compareUnits({ ...ahri, classes: [] }, { ...neeko, classes: [] })[2].state, 'match');
});

test('Classic compares documented gender and leaves undocumented guesses neutral', () => {
  const [ahri, braum, baron] = ['Ahri', 'Braum', 'Baron Nashor'].map((name) => set.units.find((unit) => unit.name === name));
  const gender = (guess, answer) => compareUnits(guess, answer).find(({ key }) => key === 'gender');
  assert.equal(gender(ahri, ahri).state, 'match');
  assert.equal(gender(braum, ahri).state, 'miss');
  assert.equal(gender(braum, baron).state, 'unknown');
  assert.deepEqual(gender(baron, braum), { key: 'gender', label: 'Gender', value: '—', state: 'unknown' });
  assert.equal(gender(baron, baron).state, 'unknown');
  assert.equal(set.units.filter((unit) => !unit.gender).length, 1);
  const puzzle = { mode: 'classic', number: 1, answer: ahri, options: [baron, ahri] };
  assert.match(shareResult(set, puzzle, [baron.id, ahri.id]), /⬜/);
  assert.throws(() => validateSet({ ...set, units: [{ ...ahri, gender: 'unknown' }, ...set.units.slice(1)] }), /gender must be/);
});

test('search handles punctuation and keeps the two Akali variants distinct', () => {
  assert.equal(findOptions(set.units, [], 'kaisa')[0].name, "Kai'Sa");
  const variants = findOptions(set.units, [], 'akali');
  assert.deepEqual(variants.map(({ name }) => name), ['Akali (K/DA)', 'Akali (True Damage)']);
  assert.deepEqual(findOptions(set.units, [variants[0].id], 'akali'), [variants[1]]);
});

test('all Set 19 champions resolve pinned portrait URLs and Akali variants use distinct official icons', () => {
  const urls = set.units.map((unit) => championPortraitUrl(set, unit));
  assert.ok(urls.every(Boolean));
  assert.equal(new Set(urls).size, set.units.length);
  assert.deepEqual(findOptions(set.units, [], 'akali').map((unit) => championPortraitUrl(set, unit)), [
    'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_AkaliKDA19.png',
    'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Akali_TrueDamage19.png',
  ]);
});

test('portrait paths use feed metadata and packs can omit portraits', () => {
  const { dataDragonVersion, itemIcons, ...historical } = set;
  historical.units = set.units.map(({ portrait, ...unit }) => unit);
  historical.augments = set.augments.map(({ image, ...entry }) => entry);
  assert.doesNotThrow(() => validateSet(historical));
  assert.equal(championPortraitUrl(historical, historical.units[0]), null);
  assert.equal(championPortraitUrl(set, set.augments[0]), null);

  const unit = { ...set.units[0], portrait: { group: 'another-group', icon: 'not-the-unit-id.png' } };
  assert.equal(championPortraitUrl(set, unit), `https://ddragon.leagueoflegends.com/cdn/${dataDragonVersion}/img/another-group/not-the-unit-id.png`);
  assert.throws(() => validateSet({ ...historical, units: set.units }), /portrait requires a pinned Data Dragon version/);
  const invalid = { ...unit, portrait: { ...unit.portrait, icon: '../champion.png' } };
  assert.equal(championPortraitUrl(set, invalid), null);
  assert.throws(() => validateSet({ ...set, units: [invalid, ...set.units.slice(1)] }), /PNG icon filename/);
});

test('all ranked item names map to pinned official icons without changing the loadouts', () => {
  const names = [...new Set(set.units.flatMap(({ items }) => items ?? []))].sort();
  assert.deepEqual(Object.keys(set.itemIcons).sort(), names);
  const urls = names.map((name) => dataDragonImageUrl(set, set.itemIcons[name]));
  assert.ok(urls.every(Boolean));
  assert.equal(new Set(urls).size, names.length);
  assert.equal(dataDragonImageUrl(set, set.itemIcons['Hand of Justice']),
    'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_HandOfJustice.png');
  assert.equal(dataDragonImageUrl(set, undefined), null);
  const malformed = { ...set, itemIcons: { 'Hand of Justice': { group: '../tft-item', icon: 'DA_HandOfJustice.png' } } };
  assert.throws(() => validateSet(malformed), /Hand of Justice: an item icon requires/);
});

test('alternate modes unlock the intended clues without revealing their values early', () => {
  const answer = { classes: ['Sentinel'], origins: ['K/DA'], ability: { name: 'Encore' }, cost: 4 };
  const clues = (mode, count, revealed) => getModeClues({ mode, answer }, count, revealed);
  assert.deepEqual(clues('ability', 2, ['Class']), [{ label: 'Class', remaining: 1, value: null }, { label: 'Origin', remaining: 3, value: null }]);
  assert.deepEqual(clues('ability', 3), [{ label: 'Class', remaining: 0, value: null }, { label: 'Origin', remaining: 2, value: null }]);
  assert.deepEqual(clues('ability', 5, ['Origin']).map(({ value }) => value), [null, 'K/DA']);
  assert.deepEqual(clues('item', 1, ['Origin', 'Ability name']).map(({ value }) => value), ['K/DA', null]);
  assert.deepEqual(clues('item', 3).map(({ value }) => value), [null, null]);
  assert.deepEqual(clues('item', 3, ['Ability name']).map(({ value }) => value), [null, 'Encore']);
  assert.deepEqual(clues('trait', 2, ['Gold cost']), [{ label: 'Gold cost', remaining: 1, value: null }]);
  assert.deepEqual(clues('trait', 3, ['Gold cost']), [{ label: 'Gold cost', remaining: 0, value: '4g' }]);
  assert.deepEqual(clues('augment', 8), []);
});

test('all Set 19 augments have official icon metadata, including filenames containing a plus', () => {
  const urls = set.augments.map(({ image }) => dataDragonImageUrl(set, image));
  assert.ok(urls.every(Boolean));
  const augment = set.augments.find(({ id }) => id === 'DA_AllThatShimmers+');
  assert.match(dataDragonImageUrl(set, augment.image), /\/tft-augment\/DA_AllThatShimmers%2B\.png$/);
  assert.doesNotThrow(() => validateSet({ ...set, augments: set.augments.map(({ image, ...entry }) => entry) }));
});

test('a restored game keeps guesses past eight, stops at a solve, and shares only the guess count and tiles', () => {
  const puzzle = getPuzzle(set, 'classic', '2026-12-09');
  const wrong = puzzle.options.filter((unit) => unit.id !== puzzle.answer.id).map(({ id }) => id);
  const restored = cleanGuesses(['invalid', wrong[0], wrong[0], puzzle.answer.id, wrong[1]], puzzle);
  assert.deepEqual(restored, [wrong[0], puzzle.answer.id]);
  const continued = wrong.slice(0, 9);
  assert.deepEqual(cleanGuesses(continued, puzzle), continued);
  assert.equal(isSolved(continued, puzzle.answer.id), false);
  const solved = cleanGuesses([...continued, puzzle.answer.id, wrong[9]], puzzle);
  assert.deepEqual(solved, [...continued, puzzle.answer.id]);
  assert.equal(isSolved(solved, puzzle.answer.id), true);
  const shared = shareResult(set, puzzle, solved);
  assert.equal(shared.split('\n')[1], '10 guesses');
  assert.ok(!shared.includes(puzzle.answer.name));
});

test('set validation rejects data that would leave a mode unplayable', () => {
  const incomplete = { ...set, units: set.units.map(({ items, ...unit }) => unit) };
  assert.throws(() => validateSet(incomplete), /Item mode needs/);
});

async function setWorkspace(t) {
  const root = await mkdtemp(join(tmpdir(), 'tftdle-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'docs', 'data'), { recursive: true });
  await Promise.all([
    cp(new URL('../scripts/', import.meta.url), join(root, 'scripts'), { recursive: true }),
    cp(new URL('../docs/game.mjs', import.meta.url), join(root, 'docs', 'game.mjs')),
    writeFile(join(root, 'docs', 'data', 'sets.json'), JSON.stringify({
      active: set.id, sets: [{ id: set.id, name: set.name }],
    })),
    cp(new URL('../docs/data/19.json', import.meta.url), join(root, 'docs', 'data', '19.json')),
  ]);
  return root;
}

test('adding and activating a new pack keeps the previous set registered and prevents overwrites', async (t) => {
  const root = await setWorkspace(t);
  await writeFile(join(root, 'next.json'), JSON.stringify({ ...set, id: '19-test', name: 'Fixture set' }));
  const run = () => spawnSync(process.execPath, ['scripts/add-set.mjs', 'next.json', '--activate'], { cwd: root, encoding: 'utf8' });
  const success = run();
  assert.equal(success.status, 0, success.stderr);
  const registry = JSON.parse(await readFile(join(root, 'docs', 'data', 'sets.json')));
  assert.equal(registry.active, '19-test');
  assert.ok(registry.sets.some(({ id }) => id === set.id));
  assert.equal(JSON.parse(await readFile(join(root, 'docs', 'data', '19-test.json'))).units.length, 94);
  const duplicate = run();
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /already exists/);
});

test('scheduling a refresh preserves the original pack and rejects backdating or replacing a revision', async (t) => {
  const root = await setWorkspace(t);
  const today = dayKey();
  const effective = shiftDay(today > set.start ? today : set.start, 2);
  const revised = { ...set, patch: 'Fixture patch' };
  const data = (id) => join(root, 'docs', 'data', `${id}.json`);
  const run = (day) => spawnSync(process.execPath, ['scripts/add-set.mjs', 'refresh.json', '--effective', day], { cwd: root, encoding: 'utf8' });
  const original = await readFile(data(set.id), 'utf8');
  await writeFile(join(root, 'refresh.json'), JSON.stringify(revised));
  const backdated = run(today);
  assert.equal(backdated.status, 1);
  assert.match(backdated.stderr, /future Pacific date/);
  const scheduled = run(effective);
  assert.equal(scheduled.status, 0, scheduled.stderr);
  const duplicate = run(effective);
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /after the start date and any scheduled refresh/);
  assert.equal(await readFile(data(set.id), 'utf8'), original);
  assert.deepEqual(JSON.parse(await readFile(data(`${set.id}.${effective}`), 'utf8')), revised);
  const registry = JSON.parse(await readFile(data('sets'), 'utf8'));
  assert.equal(registry.active, set.id);
  assert.deepEqual(registry.sets.find(({ id }) => id === set.id).revisions, [effective]);
});
