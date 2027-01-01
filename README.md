# Adventures

An open-world, party-based action RPG in the browser, in 3D. Build a character, walk out into a
seeded world that generates as you explore it, find companions, take work, and come back richer or
worse for it. You play one of the party at a time; the others follow and fight by themselves.

React 18 · TypeScript · Vite · Jest · C++ on the [Nothonics](https://github.com/NegsBane/Nothonics) engine, as WebAssembly

---

## Playing it

In the browser or as a desktop app:

### In your browser, installable

Open **<https://negsbane.github.io/adventures/>**. It works on any computer with a modern
browser. To install it, click the install icon at the end of Chrome's or Edge's address bar, or
choose *Install* from the browser's menu. It then opens in its own window, from the Start menu or
dock, and plays offline once it has loaded. It updates itself when a new version is published.

There are two versions, and they share their saves:

- **Version 2**, at the address above: in 3D, with live fights. It needs a browser with WebGPU, and shows
  the flat map where there is none.
- **Version 1**, at **<https://negsbane.github.io/adventures/v1/>**: on a flat map, with fights in turns. It
  runs in any modern browser.

Saves are kept by the browser, for that site. Clearing the browser's data for it deletes them.

### On Windows, as a desktop app

Download the latest **`Adventures-Setup-<version>.exe`** from the
[Releases](https://github.com/NegsBane/adventures/releases) page and run it. It installs for
your Windows account only, so it does not need administrator rights, and it adds Start menu and desktop shortcuts.

The installer is not code-signed yet, so Windows may show *"Windows protected your PC"*: choose
**More info → Run anyway**.

Your saves are kept in `%APPDATA%\Adventures`. They survive updates, and uninstalling leaves
them in place. In the game, **Alt** shows a small menu (full screen, zoom), and Settings shows the version.

What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

The two keep separate saves: a game started in the browser is not in the desktop app, and the other way round.

## Running it from source

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run world` | Rebuild the 3D world into `public/world/`. Needs the engine: see [native/README.md](native/README.md) |
| `npm run app` | Build, and open it in the desktop app window |
| `npm run dist:win` | Build the Windows installer into `release/` |
| `npm run build:web` | Build the installable web app into `dist/` (what GitHub Pages publishes, on every push to `main`): version 2, and version 1 in `dist/v1/` |
| `npx vite --mode v1` | Dev server for version 1 |
| `npm run preview:web` | Serve that build locally, to try installing it |
| `npm run build` | Type-check, then production build |
| `npm test` | Test suite |
| `npm run test:ci` | Suite plus coverage thresholds |
| `npm run check-all` | Type-check and lint |

## What is built

The game is playable end to end: create a character, start a run, travel, enter towns and
dungeons, fight, take quests, hire companions, and come back.

- **The live world** — everything is walked through in 3D, and fights have no turns: strike,
  block, parry, dodge, jump, crouch and sprint. Monsters come in packs where legend has them in
  packs. The country streams in around the party without a loading screen, on foot, on
  horseback or by boat. It needs a browser with WebGPU. Without one, or with it switched off in
  Settings, the game plays on its flat map with fights in turns.
- **Game Map** — the world underneath. An unbounded overworld, with
  towns and dungeons to enter. Settlements come in five sizes from hamlet to metropolis: the
  small ones open onto the fields and you leave in any direction, the large ones have walls
  and gates. Each is assembled from 26 kinds of building and feature — inns, smithies, mills,
  chapels, fountains, graveyards — with **ten hand-drawn designs each**, inside a seeded
  irregular boundary, so no two share a silhouette. Buildings have insides: an inn's common
  room has a bar facing the door and tables between it and the bedrooms. The land decides the
  ground and biases what gets built, so a desert town is sand and wells and a forest one is
  grass and longhouses.
- **Items** — the catalogue every other system draws on for weight, price and loot.

### Where the content comes from

Everything above is **authored**, and none of it is authored in the game. Items, room
designs, spells, conditions, monster races and town voices live in six asset files that the
game reads at startup and never writes:

```
public/assets/
  items.json  rooms.json  spells.json  conditions.json  races.json  voices.json
```

Every building and chamber in the game is an ordinary room in `rooms.json` marked as an
*element*: add one, give it a kind and a scope, and the generator will place it without a
line of code changing.

The game only reads these files. IndexedDB holds only what a run produces — parties,
sessions, characters, worlds.

Creating a character is the one piece of authoring a player does: it happens when a new game
begins, and nowhere else.

### Underground

A dungeon level is assembled the same way, with one extra rule. Elements below ground tile a
grid of **slots** that share their dividing walls, so they are all one size with doorways at
fixed midpoints — a door on one slot's east side *is* a door on the next slot's west side.
Connectivity is then a spanning tree over the slots, decided before a cell is drawn, and the
doorways a slot does not need are sealed.

That is why corridors are elements too: a passage drawn by hand can have an alcove, a niche
somebody watched from, a flooded stretch or a rockfall in it. Carved corridors could not.
96 designs ship across sixteen kinds of chamber and passage, and depth shifts which appear —
guardrooms and stores near the surface, caverns and crypts at the bottom.

### The world

The world has **no dimensions**. Terrain is generated in chunks on demand from a seed, so it
extends indefinitely in every direction and the practical limit is memory for resident
chunks rather than an authored extent. Locations are a pure function of position and seed
too — only what the player has *discovered* is stored, because that is the part that cannot
be regenerated.

Nine biomes drive travel cost, visibility, encounter tables and regional trade prices. Four
seasons and seven weather kinds modify all of them. Difficulty rises with distance from the
origin, so walking further is the decision that costs — and so does danger: an ambush is a
roll that settled country usually loses and the frontier usually wins.

The economy is the same data seen from the other side. Thirteen commodities are cheap where
the land produces them and dear where it does not, so a cart of furs bought in the tundra is
worth carrying south. Shop prices ride on the same tags, which is what makes a smith in the
mountains sell cheaper steel than one on the moor.

### The party

You start alone, and you stay that way for a while. Companions are found by exploring —
walking up to people in towns, or meeting them in the world — never bought from a menu, and
**almost nobody will come with you**: roughly one person in twenty-five, halved again for
anyone minding a shop. The guild is no shortcut; most weeks its books are empty and it never
lists more than one name. Filling out a party is the work of many days, not one market.

Who will join is fixed by where they are standing, so it cannot be re-rolled by leaving and
coming back. Outside combat the party walks in
single file behind whoever you are steering; inside it, turn order takes over. Certain class
pairings unlock a combined strike, and terrain can be used — shove something onto a hazard
rather than out-damaging it.

### Consequence

Four factions hold territory, each with a rival, so helping one costs you with another.
Control is visible in the streets: a fortifying faction walls a town's square into a keep, a
mercantile one builds denser and turns houses into storefronts.

The story is found rather than told. Fragments of it lie in the old places — likelier the
deeper you go — and assembling them is what tells you why a town is worth holding. Do that,
earn a faction's trust, and you can hand them somewhere their rival holds, then walk back in
and find it rebuilt in their manner.

## Design rules

The rules that come up most often in review:

- **No hard-fail states.** A wipe is capture and a prison break, never a game over. Gear is
  never lost. A generated map is never one the party cannot cross or cannot leave.
- **Gold is for luxury, never for the right to keep playing.** Healing and escape are free.
- **Deterministic acquisition.** The same seed gives the same world, the same town and the
  same guild roster. No slot machines.
- **In-game clarity.** If something needs a wiki to understand, it is wrong.

## Architecture

Feature folders, each owning its own types, utils, hooks and components:

```
src/
├── features/
│   ├── game-map/         # The game: travel, maps, combat, turns
│   ├── live-world/       # The 3D world: tells the engine what is there, hears what happens
│   ├── world/            # Chunked generation, biomes, weather, danger
│   ├── character-builder/  # The character domain, the creator a new game uses, and the mirror
│   ├── items/
│   ├── room-editor/        # `Room`, `RoomCell` and how a cell is drawn
│   ├── party/
│   ├── quests/
│   ├── guild/
│   ├── factions/
│   ├── crafting/
│   ├── lore/
│   └── trade/
├── shared/               # Components, hooks and utils used across features
│   └── customization/    # What can be changed about somebody's looks: copied from the engine (`npm run customization`)
└── App.tsx
native/                   # The 3D world itself, in C++
public/world/             # ... built, as the page loads it
```

Two distinctions the codebase takes seriously:

- **Authored content vs runtime state (ADR-004).** A `Room` is a read-only template. A room
  being *played* is a `MapInstance` — a placement of that template plus mutable state. Blur
  this and authored content starts leaking into save games. The same distinction holds one
  level up: authored content is files the game only reads, and the save is a database only
  the game writes.
- **Derived vs stored (ADR-005, ADR-010).** Anything reproducible from a seed is
  regenerated, not saved. Only what the player changed is persisted.

One deliberate exception to the second, worth knowing about: a town is reproducible from its
seed **and the element library it was built from**. The buildings are the player's own rooms,
so editing a design changes the towns that use it. That is the point; the cost is that "the
same seed" is only half the story. See `room-editor/utils/Elements.ts`.

### Storage

IndexedDB, with a localStorage fallback, behind one schema registry so every store shares a
single database and connection. Saved sessions are migrated on read, so a run started on an
older build keeps working.

**The database holds only what a run produces** — the party, the session, characters, the
world, and the items this run minted. Version 5 dropped the five stores that held authored
lists, because those are asset files now: a database copy of a file is a second answer to the
same question, and always the staler one.

**Storage reads pass the whole record through.** They used to rebuild each record field by
field, which is a list that silently stops being complete the moment anybody adds a field —
and did, twice: rooms lost the mark saying which of them were buildings, and items lost the
bonus crafting had bound into them. Both symptoms were invisible, because dropping a field
throws nothing. If you add a store, read straight through.

## Testing

Over 3,000 tests across more than 230 suites. Coverage thresholds in `jest.config.js` are a
**ratchet** set at measured figures — they exist to catch coverage going backwards, and should
be raised as it improves.

Tests are expected to say *why* a rule exists, not just assert it. Several guard specific
charter rules — that a generated town is always crossable, that a captured party can always
escape, that no two characters ever occupy one cell — and those comments are the reason
somebody will not "simplify" them away later.

## License

MIT. The licenses of the software it includes are in
[THIRD-PARTY-NOTICES.txt](public/THIRD-PARTY-NOTICES.txt), which ships with both versions of the game.
