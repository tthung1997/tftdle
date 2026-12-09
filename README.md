# tftdle

A free daily trivia quiz about Teamfight Tactics, independent of the site that inspired it, [tftdle.gg](https://tftdle.gg/). Prismatic Tour (Set 19, patch 19.1) ships with all 94 units, including both Akali variants. Play Classic (attribute comparisons), Ability (mechanic clues), Item (ranked loadouts), Trait (missing lineup member), or Augment (effect clues). Each mode resets at midnight UTC. Scores stay in your browser.

## Run locally

With Node.js 20 or newer, run `npm start` and open http://127.0.0.1:4173/tftdle/. Run `npm test` for the puzzle and data checks. There is no dependency install, API key, or build step.

## Publish to GitHub Pages

1. Push this folder to a GitHub repository on `main`.
2. In the repository, open **Settings → Pages**. Choose **Deploy from a branch**, then `main` and `/docs`, and save.
3. Open the GitHub Pages URL shown in Settings. The app works under a repository path; all assets and pack URLs are relative.

Before making the site public, review [Riot’s developer policies](https://developer.riotgames.com/policies/general) and register the project as required.

## Add another set

Create a JSON data pack in the same format as `docs/data/19.json`, then run `npm run add-set -- path\to\new-set.json --activate`. Omit `--activate` to keep the previous set as the default. The set picker appears automatically as soon as two packs exist.

| Field | Contents |
| --- | --- |
| `id`, `name`, `patch`, `start` | Set ID as a string, display name, patch, and UTC release date (`YYYY-MM-DD`). Use a new ID, such as `19-2`, for a second snapshot of the same set. |
| `sources` | Named HTTPS links for the patch data and loadout source. |
| `units` | ID, unique display name, `cost` in gold, `range` in hexes, `role`, `origins`, `classes`, and `ability.name`. Add `ability.clue` and a unique three-name `items` loadout to units that should appear as Ability and Item answers. |
| `augments` | ID, unique display name, and an optional original `clue` for the answer pool. |

Keep published packs immutable so yesterday’s score can still be interpreted. Classic draws from the full unit roster, Trait from groups with at least three members, and the other modes from units and augments with authored hints or pinned loadouts. Both the command and test suite validate pack completeness.

## Data and artwork

Riot Data Dragon supplies roster IDs, names and costs and the augment catalog. DataTFT supplies unit roles, traits, ranges, ability facts and the fixed December 2026 item-ranking snapshot. The published clues use original wording. The site uses original record-sleeve artwork and monograms instead of redistributing Riot or DataTFT images. Item clues are historical associations, not live recommendations.

This fan project isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
