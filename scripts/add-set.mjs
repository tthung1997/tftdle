import { readFile, writeFile, rename } from 'node:fs/promises';
import { dayKey, isDayKey, packFileId } from '../docs/game.mjs';
import { validateSet } from './validate-set.mjs';

async function main() {
  const [path, flag, effective, ...extra] = process.argv.slice(2);
  const refreshing = flag === '--effective';
  if (!path || extra.length || (refreshing ? !effective : effective !== undefined || (flag && flag !== '--activate'))) {
    throw new Error('Usage: npm run add-set -- <path-to-pack.json> [--activate | --effective YYYY-MM-DD]');
  }
  if (refreshing && (!isDayKey(effective) || effective <= dayKey())) {
    throw new Error('Effective date must be a future Pacific date (YYYY-MM-DD).');
  }
  const pack = JSON.parse(await readFile(path, 'utf8'));
  validateSet(pack);
  const registryFile = new URL('../docs/data/sets.json', import.meta.url);
  const pending = new URL('../docs/data/sets.json.tmp', import.meta.url);
  const packFile = new URL(`../docs/data/${packFileId(pack.id, effective)}.json`, import.meta.url);
  const registry = JSON.parse(await readFile(registryFile, 'utf8'));
  const existing = registry.sets.find(({ id }) => id === pack.id);
  if (refreshing) {
    if (!existing) throw new Error(`Set ${pack.id} is not registered. Add the initial pack first.`);
    const base = JSON.parse(await readFile(new URL(`../docs/data/${pack.id}.json`, import.meta.url), 'utf8'));
    if (pack.start !== base.start || pack.name !== base.name) throw new Error('A refresh must keep the original set name and start date.');
    const revisions = existing.revisions ?? [];
    if (effective <= (revisions.at(-1) ?? base.start)) {
      throw new Error('Effective date must be after the start date and any scheduled refresh.');
    }
    existing.revisions = [...revisions, effective];
  } else {
    if (existing) throw new Error(`Set ${pack.id} already exists. Use --effective to schedule a refresh or a new ID for a different set.`);
    registry.sets.unshift({ id: pack.id, name: pack.name });
    if (flag === '--activate') registry.active = pack.id;
  }
  const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
  await writeFile(packFile, json(pack), { flag: 'wx' });
  await writeFile(pending, json(registry));
  await rename(pending, registryFile);
  console.log(effective
    ? `Scheduled Set ${pack.id} refresh for ${effective} at midnight Pacific time.`
    : `Added Set ${pack.id}: ${pack.name}${flag ? ' (default set)' : ''}.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
