import { readFile, writeFile, rename } from 'node:fs/promises';
import { validateSet } from './validate-set.mjs';

async function main() {
  const [path, flag, ...extra] = process.argv.slice(2);
  if (!path || (flag && flag !== '--activate') || extra.length) {
    throw new Error('Usage: npm run add-set -- <path-to-pack.json> [--activate]');
  }
  const pack = JSON.parse(await readFile(path, 'utf8'));
  validateSet(pack);
  const registryFile = new URL('../docs/data/sets.json', import.meta.url);
  const pending = new URL('../docs/data/sets.json.tmp', import.meta.url);
  const packFile = new URL(`../docs/data/${pack.id}.json`, import.meta.url);
  const registry = JSON.parse(await readFile(registryFile, 'utf8'));
  if (registry.sets.some(({ id }) => id === pack.id)) throw new Error(`Set ${pack.id} already exists. Use a new ID to preserve old puzzles.`);
  registry.sets.unshift({ id: pack.id, name: pack.name });
  if (flag === '--activate') registry.active = pack.id;
  const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
  await writeFile(packFile, json(pack), { flag: 'wx' });
  await writeFile(pending, json(registry));
  await rename(pending, registryFile);
  console.log(`Added Set ${pack.id}: ${pack.name}${flag ? ' (default set)' : ''}.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
