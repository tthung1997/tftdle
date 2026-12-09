import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  MODES, MAX_GUESSES, DAY_MS, dayKey, getPuzzle, compareUnits, findOptions, cleanGuesses,
  puzzleState, shareResult,
} from '../docs/game.mjs';
import { validateSet } from '../scripts/validate-set.mjs';

const load = async (file) => JSON.parse(await readFile(new URL(`../docs/data/${file}.json`, import.meta.url), 'utf8'));
const set = await load('19');

test('all registered sets supply valid, playable data for each mode', async () => {
  const registry = await load('sets');
  assert.ok(registry.sets.some(({ id }) => id === registry.active));
  assert.equal(new Set(registry.sets.map(({ id }) => id)).size, registry.sets.length);
  for (const { id, name } of registry.sets) {
    const pack = await load(id);
    assert.equal(pack.id, id);
    assert.equal(pack.name, name);
    validateSet(pack);
    for (const mode of Object.keys(MODES)) {
      for (let offset = 0; offset < 150; offset++) {
        const date = dayKey(new Date(Date.parse(pack.start) + offset * DAY_MS));
        const puzzle = getPuzzle(pack, mode, date);
        assert.equal(puzzle.number, offset + 1);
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

test('the UTC boundary increments every track and unit array ordering does not change the daily answer', () => {
  const before = dayKey(new Date('2026-12-08T23:59:59.999Z'));
  const after = dayKey(new Date('2026-12-09T00:00:00.000Z'));
  const reversed = { ...set, units: [...set.units].reverse(), augments: [...set.augments].reverse() };
  for (const mode of Object.keys(MODES)) {
    const first = getPuzzle(set, mode, before);
    const next = getPuzzle(set, mode, after);
    assert.equal(first.answer.id, getPuzzle(reversed, mode, before).answer.id);
    assert.equal(next.number, first.number + 1);
    assert.notEqual(first.answer.id, next.answer.id);
  }
});

test('classic compares shared traits, direction, and empty classes independently', () => {
  const [ahri, neeko] = ['Ahri', 'Neeko'].map((name) => set.units.find((unit) => unit.name === name));
  assert.deepEqual(compareUnits(neeko, ahri).map(({ state }) => state), ['miss', 'match', 'miss', 'match', 'match', 'up']);
  assert.deepEqual(compareUnits(ahri, neeko).map(({ state }) => state), ['miss', 'match', 'miss', 'match', 'match', 'down']);
  assert.equal(compareUnits({ ...ahri, origins: [...ahri.origins, 'Extra'] }, ahri)[1].state, 'partial');
  assert.equal(compareUnits({ ...ahri, classes: [] }, { ...neeko, classes: [] })[2].state, 'match');
});

test('search handles punctuation and keeps the two Akali variants distinct', () => {
  assert.equal(findOptions(set.units, [], 'kaisa')[0].name, "Kai'Sa");
  const variants = findOptions(set.units, [], 'akali');
  assert.deepEqual(variants.map(({ name }) => name), ['Akali (K/DA)', 'Akali (True Damage)']);
  assert.deepEqual(findOptions(set.units, [variants[0].id], 'akali'), [variants[1]]);
});

test('a restored game cannot replay guesses past a solve or the cap, and sharing hides the answer', () => {
  const puzzle = getPuzzle(set, 'classic', '2026-12-09');
  const wrong = puzzle.options.filter((unit) => unit.id !== puzzle.answer.id).map(({ id }) => id);
  const restored = cleanGuesses(['invalid', wrong[0], wrong[0], puzzle.answer.id, wrong[1]], puzzle);
  assert.deepEqual(restored, [wrong[0], puzzle.answer.id]);
  assert.equal(puzzleState(restored, puzzle.answer.id), 'won');
  assert.equal(cleanGuesses(wrong, puzzle).length, MAX_GUESSES);
  assert.equal(puzzleState(cleanGuesses(wrong, puzzle), puzzle.answer.id), 'lost');
  assert.ok(!shareResult(set, puzzle, restored).includes(puzzle.answer.name));
});

test('set validation rejects data that would leave a mode unplayable', () => {
  const incomplete = { ...set, units: set.units.map(({ items, ...unit }) => unit) };
  assert.throws(() => validateSet(incomplete), /Item mode needs/);
});

test('adding and activating a new pack keeps the previous set registered and prevents overwrites', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'tftdle-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'docs', 'data'), { recursive: true });
  await Promise.all([
    cp(new URL('../scripts/', import.meta.url), join(root, 'scripts'), { recursive: true }),
    cp(new URL('../docs/game.mjs', import.meta.url), join(root, 'docs', 'game.mjs')),
    cp(new URL('../docs/data/sets.json', import.meta.url), join(root, 'docs', 'data', 'sets.json')),
    writeFile(join(root, 'next.json'), JSON.stringify({ ...set, id: '19-test', name: 'Fixture set' })),
  ]);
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
