# The live world

The three-dimensional world of Adventures, in C++ on the **Nothonics** engine. It draws and plays what the
TypeScript app (`../src`) tells it is there, and reports what happens. It knows no rules: what a blow does, what a
chest holds and who sells what are the app's.

- `Source/Stage.*` is all of it: messages in, the world, messages out.
- `Scenes/*.txt` are recorded messages for looking at a place without the app. `make.cjs` writes them.
- `../src/features/live-world` is the app's side.

## Building

The engine's repository has to lie where `NOTHONICS` in `CMakePresets.json` points.

```bash
npm run world            # from the repository's root: builds for the browser, copies into public/world
npm run world -- --copy  # copies what was built last
```

The files in `public/world` are kept in the repository, so nobody needs the engine to work on the app, and the
published page is built without it. Build outputs go to `%LOCALAPPDATA%\Nothonics\games\AdventuresWorld`.

A window on Windows, with a scene:

```bash
cmake --preset windows-development
cmake --build --preset windows-development
AdventuresWorld.exe --messages=Scenes/Halls.txt
AdventuresWorld.exe --messages=Scenes/Halls.txt --frames=300 --hidden --picture=halls.png
```

## Measures

A cell of a map is **3 m**, so three can stand side by side in a corridor; doorways open 2 m, for two. A tile of the
overland is **16 m**, a chunk 16 × 16 tiles. `x` grows to the east and `y` to the south, as on the app's maps. Angles
are in radians: 0 looks north, and they grow to the left.

## What the app says

One JSON object for each message, obeyed in order. `do` says what it is.

| `do` | Fields | |
|---|---|---|
| `place` | `w h inside seed legend cells locked start[x,y,yaw] hour weather dark walls floors around` | A dungeon, town or camp in place of whatever was there. `around`: the ground that goes on beyond it. `cells` runs row after row: a number in `legend`, or `[number, how often]` |
| `land` | `x y legend hour weather` | Open country around a tile |
| `chunk` | `x y tiles` | Its ground: for each of 256 tiles biome, height (128 is the sea), river, road, and what stands there (in `legend`) |
| `look` | `look`, `folk` or `creature` | Prepares a body, so that whoever has it appears at once |
| `party` | `led members[]` | Everybody in the party. Those who stay keep their place |
| `spawn` | `id name look folk\|creature`, `at[x,y]` or `near` (m), `crowd yaw size side arms spell health boss asleep peaceful roams talks ride sight` | Somebody else, or an animal to ride. `side`: 0 party, 1 foes, 2 others |
| `stats` | as `spawn` | Changes how they fight and what they hold |
| `health` | `id health note color size` | 0 to 1; at 0 they fall. `note` floats over them |
| `note` `remove` `move` `lead` | `id …` | A word over somebody; takes them away; puts them somewhere; the one to steer |
| `spot` `unspot` | `id label at\|near dx dy reach item color` | Something to use, with `item` a thing that glints there |
| `cell` `lock` | `x y kind`, `x y on` | One cell became another; a door locks or opens |
| `sail` | `on` | Puts to sea with everybody aboard, or lands |
| `sky` | `hour weather dark snow frost` | `weather`: clear, dull, rain, snow, storm, fog. `snow`: how much lies on open country, 0 to 1. `frost`: the same on trees, hedges and boulders, as `snow` if it is left out. `place` and `land` take all of these too |
| `marks` | `cells[[x,y,color]…]` | Frames that shine on the ground of a place, instead of those before |
| `pause` | `on mouse` | Holds everything still; `mouse` takes it again |
| `options` | `quality sensitivity inverted volume` | |
| `rules` | `own` | For scenes without an app: blows do damage by themselves |
| `act` | keys and turns | For scenes: plays the one who is led |

Members have `id name look folk size arms{weapon other magic shield} spell{key color speed blast own} health skill
sight keeps swift pace`: how well they fight, how far they see, how far they stay from a foe, their speed in m/s and
how quickly they strike when nobody steers them.

## What the world says

| `say` | Fields | |
|---|---|---|
| `ready` `stands` | | The engine is up; the place is up and wants its people |
| `chunk` | `x y` | Wants the ground of a chunk |
| `cell` | `id x y led` | Somebody set foot on another cell. Whoever is in the air has not |
| `pose` | `x y yaw wind fight rides wet` | Of the leader, five times a second. `wet`: how many are overboard |
| `led` | `id` | The player steers another one now |
| `strike` | `by to heavy behind worth shot spell` | A blow or a bolt landed: the app answers with `health`. `worth` is less where a guard caught part of it |
| `cast` | `by to spell` | Somebody threw their spell. `spell` is empty if they had none |
| `blocked` `parried` | `by id` | |
| `wakes` `fell` `gone` | `id` | Noticed the party; is down; has been taken away |
| `focus` `use` | `what` | `spot:<id>` or `who:<id>`: in reach now; E was pressed on it |
| `sail` `sails` | `on why` | B was pressed; the boat has put to sea, has landed, or could not (`why`) |
| `mouse` | `on` | Whether the world holds the mouse |

Broken crates, pots and doors are never mentioned. They are whole again when the place is told anew.
