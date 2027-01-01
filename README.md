# tftdle

A free daily trivia quiz about Teamfight Tactics, independent of the site that inspired it, [tftdle.gg](https://tftdle.gg/). Prismatic Tour (Set 19) ships with all 94 units, including both Akali variants. Play Classic (attribute comparisons), Ability (mechanic clues), Item (ranked loadouts), Trait (missing lineup member), Augment (effect clues), or Set 19's Artifact and Smeech Unlocker. Guess until you solve it; each mode resets at midnight Pacific time (`America/Los_Angeles`). Progress stays in your browser.

On January 1, 2027 (Pacific time), the Midnight Encore theme celebrates New Year's Day. Solve every available mode that day to see fireworks, or a text celebration if you prefer reduced motion.

## Run locally

With Node.js 20 or newer, run `npm start` and open http://127.0.0.1:4173/tftdle/. Run `npm test` for the puzzle and data checks. There is no dependency install, API key, or build step.

## Publish to GitHub Pages

1. Push this folder to a GitHub repository on `main`.
2. In the repository, open **Settings → Pages**. Choose **Deploy from a branch**, then `main` and `/docs`, and save.
3. Open the GitHub Pages URL shown in Settings. The app works under a repository path: local assets and packs use relative URLs, while portraits load directly from Riot's CDN.

Before making the site public, review [Riot’s developer policies](https://developer.riotgames.com/policies/general) and register the project as required.

## Add another set

Create a JSON data pack in the same format as `docs/data/19.json`, then run `npm run add-set -- path\to\new-set.json --activate`. Omit `--activate` to keep the previous set as the default. The set picker appears automatically as soon as two packs exist.

| Field | Contents |
| --- | --- |
| `id`, `name`, `patch`, `start` | Set ID as a string, display name, patch, and first puzzle date in Pacific time (`YYYY-MM-DD`). Keep `id`, `name`, and `start` unchanged when refreshing an existing set. |
| `sources` | Named HTTPS links for the patch data and loadout source. |
| `dataDragonVersion` | Optional pinned Data Dragon build, such as `16.24.1`. Required for champion portraits, item icons, or augment images. |
| `itemIcons` | Optional map from ranked item display names to `{ "group": "...", "icon": "....png" }`. Use `image.group` and `image.full` from the pinned TFT item feed; requires `dataDragonVersion`. |
| `itemRotationOffset` | Optional number of positions to advance the Item answer rotation for this snapshot (default `0`). Use an integer smaller than the number of ranked loadouts. This does not change item ranks, puzzle numbering, or other modes. |
| `units` | ID, unique display name, `cost` in gold, `range` in hexes, `role`, `origins`, `classes`, and `ability.name`. Optional `gender` (`Female`, `Male`, or `Nonbinary`) adds a Classic clue. Omit it when character lore does not establish a label; the comparison then stays neutral. Add `ability.clue` and a unique three-name `items` loadout to units that should appear as Ability and Item answers. An optional `portrait` object takes `group` and `icon` from that unit's `image.group` and `image.icon` in the pinned TFT champion feed, matched by ID. |
| `augments` | ID, unique display name, and an optional original `clue` for the answer pool. Optional `image` takes `group` and `icon` from `image.group` and `image.full` in the pinned TFT augment feed. |

### Refresh an existing set

Use Copilot's [`/tft-data-refresh` skill](.github/skills/tft-data-refresh/SKILL.md) to check Riot and DataTFT for changes. It defaults to check-only and registers a snapshot only when explicitly asked.

Prepare a complete pack with the same set ID, name, and start date. Run `npm run add-set -- path\to\refreshed-pack.json --effective YYYY-MM-DD`, with a future Pacific date after any previously scheduled refresh. Deploy the new snapshot and registry together before midnight Pacific at the start of that date; if deployment misses the cutoff, schedule a later date before publishing.

Keep published snapshots and their effective dates immutable. A refresh uses the new data starting on its effective date. Earlier puzzles and Stats still use the snapshot that applied on their date, and puzzle numbers and browser progress stay under the same set ID. If an Item pool change would repeat a recent answer across the cutover, adjust the new snapshot's `itemRotationOffset` and verify nearby dates instead of changing the ranked loadouts or older snapshots.

Classic draws from the full unit roster, Trait from groups with at least three members, and the other modes from units and augments with authored hints or pinned loadouts. Both the command and test suite validate pack completeness.

## Data and artwork

[Riot Data Dragon's TFT champion feed for build 16.24.1](https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/tft-champion.json) supplies Set 19 roster IDs, names, costs, and portrait metadata. Data Dragon also supplies the augment catalog and [TFT item icon metadata](https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/tft-item.json). Portraits and item icons load directly from Riot's CDN and aren't bundled with the app. Board art has no visible caption unless the image is unavailable; names remain available to screen readers. The stage artwork is original.

Ability unlocks Class after three guesses and Origin after five. Item unlocks Origin after one and Ability name after three; Trait unlocks gold cost after three. Clues only reveal when selected. Augment is an effect-only puzzle; [Data Dragon augment icons](https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/tft-augments.json) appear in suggestions, submitted guesses, and the solve, not in the prompt.

Artifact mode starts January 2, 2027 (Pacific time). It shows a champion and accepts one daily answer from the full Set 19 Artifact catalog. Each of the 52 ranked champions appears once per cycle; when a champion comes back, their next Artifact from the [January 1 DataTFT rankings](https://www.datatft.com/best-in-slot?view=hero&sort=rating&cost=all&heroType=all&equip=artifact) becomes the answer, wrapping after their last ranked Artifact. Bonus stat icons and values unlock after one wrong guess; an original, nameless effect clue unlocks after three. The solve reveals the answer and any other ranked Artifacts for that champion. Rankings, stats, and icons are pinned in `docs/data/artifact19.mjs`; normal set refreshes don't change this rotation.

Smeech Unlocker shows a level 9 team with one champion missing. Exactly one eligible champion brings it to at least nine active non-unique traits. The lineups use the pinned Set 19 roster and [patch 19.1 trait breakpoints](https://www.hexandroll.com/en/guides/tft-set-19-traits/), with one-star units and no emblems or augments. Each active trait shows its current breakpoint next to its [Riot Data Dragon icon](https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/tft-trait.json). Gold cost unlocks after three guesses, and one newly activated trait unlocks after five. The daily rotation is fixed, and each Set 19 data refresh must keep its lineups uniquely solvable.

The board need not fill all nine team slots. Set 19 has 168 scheduled Smeech puzzles from December 15, 2026 through May 31, 2027 (Pacific time), covering all qualifying team sizes. The 21 rare six-visible-champion puzzles appear five or six days apart, from launch day through April 2; the other sizes alternate between them. If Set 19 stays active after May 31, the rotation repeats.

DataTFT supplies unit roles, traits, ranges, ability facts, and fixed item-ranking snapshots. The December 14 revision uses the December 13 normal-item rankings. The December 21 revision uses the December 20 rankings and updates Augment clues and guesses for [patch 19.2](https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/teamfight-tactics-patch-19-2/). Item mode includes a champion only if DataTFT ranked at least three items and no other champion shares the same top three. The published clues use original wording. Item clues are historical associations, not live recommendations.

Set 19's Classic gender clues are curated from fictional character lore and biographies, not Riot's Data Dragon feed. Baron Nashor has no assigned label because the lore does not establish one.

This fan project isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
