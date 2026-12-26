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
published page is built without it. `Models.ntpak` is only the index of the models; they are in `Models.parts`, some 500 small
files named by what is in them, of which a page loads those that a place needs, and keeps them for play offline. Build outputs go to `%LOCALAPPDATA%\Nothonics\games\AdventuresWorld`.

A window on Windows, with a scene:

```bash
cmake --preset windows-development
cmake --build --preset windows-development
AdventuresWorld.exe --messages=Scenes/Halls.txt
AdventuresWorld.exe --messages=Scenes/Halls.txt --frames=300 --hidden --picture=halls.png
```

What a frame costs: with `--frames`, `--timings --novsync` writes to the log what a frame of the second half took on
average: the whole of it, each pass on the graphics card, and the parts of the program. `--without=volumes`, `bounds`
or `counts` (with commas between) leaves out one of the renderer's savings, to see what it is worth; `counts` draws
one thing at a time, as a browser must, and the log says how many draws that took. `--integrated` draws with the small
graphics chip of a computer that has two; the log names the card.

A film: `--film=216` with `--frames` and `--picture=<folder>/f` saves every frame from the 216th on, as `f_0001.png` and
so on, and lets 30 frames be a second of the game, however long they take. With `portrait` for a camera that stands
still and `motion` for what somebody does, that is a film of a known motion, for checking the engine's tool that makes
motion from videos (`Packs/Models/Motions/video.md` there).

## Measures

A cell of a map is **3 m**, so three can stand side by side in a corridor; doorways open 2 m, for two. A tile of the
overland is **16 m**, a chunk 16 × 16 tiles. `x` grows to the east and `y` to the south, as on the app's maps. Angles
are in radians: 0 looks north, and they grow to the left.

## What the app says

One JSON object for each message, obeyed in order. `do` says what it is.

| `do` | Fields | |
|---|---|---|
| `place` | `w h inside seed legend cells locked start[x,y,yaw] hour weather dark walls floors around homes` | A dungeon, town or camp in place of whatever was there. `around`: the ground that goes on beyond it. `cells` runs row after row: a number in `legend`, or `[number, how often]`. `homes`: whole houses to go into, each `[kind, x, y, w, h, door, luck]` over cells that are otherwise free; `door`: the side it opens to, 0 south, 1 east, 2 north, 3 west |
| `land` | `x y legend hour weather` | Open country around a tile |
| `chunk` | `x y tiles` | Its ground: for each of 256 tiles biome, height (128 is the sea), river, road, and what stands there (in `legend`) |
| `look` | `look`, `folk` or `creature` | Prepares a body, so that whoever has it appears at once |
| `party` | `led members[]` | Everybody in the party. Those who stay keep their place |
| `spawn` | `id name look folk\|creature`, `at[x,y]` or `near` (m), `dx dy` (m), `crowd yaw size side arms spell health boss asleep peaceful roams talks ride sight` | Somebody else, or an animal to ride. `side`: 0 party, 1 foes, 2 others |
| `stats` | as `spawn` | Changes how they fight and what they hold |
| `health` | `id health note color size` | 0 to 1; at 0 they fall. `note` floats over them |
| `note` `remove` `move` `lead` | `id …` | A word over somebody; takes them away; puts them somewhere; the one to steer |
| `magic` | `id kind color form reach to[]` | A spell that happens on the spot is seen: `id` makes the gesture for it. `form`: `own` comes over everybody in `to`, `wave` rolls out `reach` meters around the caster (and comes over those in `to`), `breath` goes `reach` meters ahead. `kind` as for a member's spell |
| `spot` `unspot` | `id label at\|near dx dy reach item color` | Something to use, with `item` a thing that glints there |
| `cell` `lock` | `x y kind`, `x y on` | One cell became another; a door locks or opens |
| `sail` | `on luck` | Puts to sea with everybody aboard, or lands. `luck`, a number, chooses the ship and its colors |
| `sky` | `hour weather dark snow frost` | `weather`: clear, dull, rain, snow, storm, fog. `snow`: how much lies on open country, 0 to 1. `frost`: the same on trees, hedges and boulders, as `snow` if it is left out. `place` and `land` take all of these too |
| `marks` | `cells[[x,y,color,kind,done]…]` | Frames that shine on the ground of a place, instead of those before. With `kind`, a cell kind: that is shown there as a plan, hovering, and stops nobody. With `done`, 0 to 1: a bar over the cell says how far the work on it is |
| `work` | | Whoever is led swings once at what is before them: felling, digging, building |
| `pause` | `on mouse` | Holds everything still; `mouse` takes it again |
| `options` | `quality sensitivity inverted volume` | |
| `portrait` | `on turn angle far` | Somebody to look at, as when a character is made: the camera stands in front of the one who is led, with all of them in the picture, and nobody steers them. `turn`: how fast it goes around them, in radians a second. `angle`: where it stands now, 0 in front. `far`: how far away, in their heights (1.15). The next `place` or `land` ends it |
| `rules` | `own cover wild animals` | For scenes without an app: blows do damage by themselves. `cover`: how thick the plants between the trees stand (1), `wild`: animals appear so much nearer (1), `animals`: how many of them (1; 0: none) |
| `act` | `x y turn tilt attack every heavy thrust high view crouch sprint walk block jump cast dodge mount camera to aboard door` | For scenes: plays the one who is led. `attack` strikes every `every` frames (34); `view[x,y,z]` puts the eye there, in meters from their feet |
| `motion` | `id clip file in out speed` | For looking at recorded motion: somebody does a clip by its name (the engine's `Packs/Models/Motions/clips.txt`), once, or on and on if it goes round; no `clip` ends it. `file`: another file of motions than the pack's, such as `video.cjs --try=` of the engine writes for a clip made from a video. `in`, `out`: seconds in which it comes and goes (0.1, 0.2), `speed`: 1 as recorded |
| `memory` | | For scenes: writes to the log how much room the models take, and how many plants (with their triangles), animals and drawn things there are |

`folk` and `creature` hold the engine's words for a body (`FolkLook`, `CreatureLook`). Some of them choose among the models:
`kin` the head and the build of a person (elf, dwarf, giantkin …), `feathered` the kind of wings, and `model` the animal or
monster by its name in the engine's pack Models (`Horse`). Which version of it comes is up to chance, and stays the same for
the same `id`.

Members have `id name look folk size arms{weapon other magic shield} spell{key color speed blast own kind} health skill
sight keeps swift pace`: how well they fight, how far they see, how far they stay from a foe, their speed in m/s and
how quickly they strike when nobody steers them.

A spell's `kind` says what it looks like: `fire`, `frost`, `lightning`, `arcane`, `force`, `acid`, `poison`, `radiant`, `shadow`,
`earth`, `wind`, `water`, `heal`, `ward` or `boon` (the engine's `SpellKind`, in its pack Basics). Each has its own way to gather
at the hand, to fly and to land, in the spell's `color`: lightning is there at once, globs of acid and poison are lobbed, a
`blast` of lightning comes from the sky. Without a kind it is a plain ball of light. `own` spells come over the caster.

## What the world says

| `say` | Fields | |
|---|---|---|
| `loading` | `left` | How many models of a new place are still on their way; 0: the party is there, and dressed. The app shows a curtain until then |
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

Neither is what only lives there. Grass, flowers, ferns, young trees and fallen wood grow between the trees of open
country and on the grass of towns, and birds, butterflies, fireflies, frogs, fish, deer, hares, foxes and goats come and
go by the kind of country, `hour` and `weather` (the engine's `Cover` and `Wildlife`). They flee from whoever comes
near, block nobody and cannot be struck. `quality` low and medium thin them out.
