# The live world

The three-dimensional world of Adventures, in C++ on the **Nothonics** engine. It draws and plays what the
TypeScript app (`../src`) tells it is there, and reports what happens. It knows no rules: what a blow does, what a
chest holds and who sells what are the app's.

- `Source/Stage.*` is all of it: messages in, the world, messages out.
- `Scenes/*.txt` are recorded messages for looking at a place without the app. `make.cjs` writes them. Between the
  messages, `wait 60` lets so many frames pass, `wait stands` waits until the place wants its people, as the app does
  before it tells the party, and `wait there` until the curtain would go. The log says in which frame that was.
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
| `place` | `w h inside seed origin[x,y] legend cells under locked start[x,y,yaw] hour weather dark walls floors around homes country heights faces` | A dungeon, town or camp in place of whatever was there. `origin`: where the first cell lies, of a base that grows, so that its houses keep their looks. `around`: the ground that goes on beyond it, and under the sky also where a cell is `void`: a town has no rim of another look. `cells` runs row after row: a number in `legend`, or `[number, how often]`. `under`: the floor that lies below a thing on a cell, as a table on planks, coded like `cells`; 0: what lies around it. `homes`: whole houses to go into, each `[kind, x, y, w, h, door, luck]` over cells that are otherwise free; `door`: the side it opens to, 0 south, 1 east, 2 north, 3 west. `country`: what lies around a place under the sky, see "The far country". `heights`, `faces`: hills and stairs, see "Heights" |
| `land` | `x y legend hour weather yaw` | Open country around a tile. `yaw`: where the leader looks on arrival, as in `start`; without it at the gate of what stands there, or as they did before |
| `chunk` | `x y tiles` | Its ground: for each of 256 tiles biome, height (128 is the sea), river, road, and what stands there (in `legend`) |
| `look` | `look`, `folk` or `creature` | Prepares a body, so that whoever has it appears at once |
| `party` | `led members[]` | Everybody in the party. Those who stay keep their place. Only one of them is on the stage while nothing threatens them: see "Who of the party is there" |
| `spawn` | `id name look folk\|creature`, `at[x,y]` or `near` (m), `dx dy` (m), `crowd yaw size side arms spell health boss asleep peaceful roams talks ride tows sight hunts defends goes[x,y] work` | Somebody else, or an animal to ride. `side`: 0 party, 1 foes, 2 others. The last four: see "Who comes, who defends, who works" `tows`: what rolls behind an animal to ride, a model of the library. At sea whoever comes `near` comes over the rail, and stays aboard |
| `stats` | as `spawn` | Changes how they fight and what they hold |
| `health` | `id health note color size` | 0 to 1; at 0 they fall. `note` floats over them |
| `note` `remove` `move` `lead` | `id …` | A word over somebody; takes them away; puts them somewhere (`at` or `near`), or lets them walk there and work (`goes work`); the one to steer |
| `guide` | `to[x,y] label inside` | Leads the leader there: see "The way there". `inside`: to a building, and whoever is in any room of it is there. Without `to` it ends |
| `walkalong` | `ids[] seconds instead` | Those of the party walk beside the leader for so many seconds, also while all is quiet, where the player sees them, and go then as they do after a fight. `seconds` 0 or no `ids`: that is over now. `instead`: the id of somebody on the stage who has just joined them: the first of `ids` comes where that one stands, who goes in the same moment. May be said just before the `party` that names them |
| `magic` | `id kind color form reach to[]` | A spell that happens on the spot is seen: `id` makes the gesture for it. `form`: `own` comes over everybody in `to` (over the caster for those who are not on the stage), `wave` rolls out `reach` meters around the caster (and comes over those in `to`), `breath` goes `reach` meters ahead. `kind` as for a member's spell |
| `spot` `unspot` | `id label at\|near dx dy reach item color` | Something to use, with `item` a thing that glints there. In open country a spot on a tile with a town or a dungeon is offered before its gate, from 6.5 m, and one on any other site (`site_…`) in its middle, as far as it reaches and 3.5 m more, whatever `reach` says (the engine's `Land::door`) |
| `cell` `lock` | `x y kind under level`, `x y on` | One cell became another; a door locks or opens. `level`: its ground is as high as that now, see "Heights". `under`: the kind of floor that lies below what stands there now. A `chest` that becomes an `open_chest` lifts its lid, in half a second, and its hinges creak; a place that is told with an `open_chest` shows it open from the start. A `lever` hangs on the wall beside it at the height of a hand, or stands on the floor where there is none; one that becomes a `pulled_lever` moves its handle to the other side, where it stays |
| `sail` | `on luck ship` | Puts to sea with everybody aboard, or lands. `ship`: which boat it is, `fishing_boat`, `coastal_cog`, `unireme` or `bireme` (the ids of the app's boats); without it, or with a word that is none of these, a great ship of three masts. `luck`, a number, chooses its version and its colors. On the galleys the oars help the sail; the others are rowed only astern, with the sails down |
| `sky` | `hour weather dark snow frost` | `weather`: clear, dull, rain, snow, storm, fog. `snow`: how much lies on open country, 0 to 1. `frost`: the same on trees, hedges and boulders, as `snow` if it is left out. `place` and `land` take all of these too, and are as they say at once; after a `sky` snow comes and goes over two seconds, and the hour glides: see "The hour" |
| `marks` | `cells[[x,y,color,kind,done]…]` | Frames that shine on the ground of a place, instead of those before. With `kind`, a cell kind: that is shown there as a plan, hovering, and stops nobody. With `done`, 0 to 1: a bar over the cell says how far the work on it is |
| `work` | `kind at[x,y]` | Whoever is led swings once at what is before them: felling, digging, building. With `kind`, they do that work as people were recorded doing it, turned to the cell or tile `at`: `chop` (wood, with an axe), `mine` (ore and stone, with a hammer), `dig`, `cut` (brush and tall grass), `build` (with a hammer), `reap`, `pick` (on one knee, herbs), `pluck` (from a bush or a branch), `fish` (casts a line), `kneel` (at a carcass or an animal), `take` (from the ground). What they fight with is put away for it. It ends by itself after one to four seconds, and at once when they go somewhere, strike or are hurt. Not in a fight, and not in the saddle |
| `float` | `text at[x,y] id color still wait` | Words that rise where the party has gained something ("+3 Iron ore"): over the cell or tile `at`, over somebody (`id`), or over whoever is led with neither. They stay at their place in the world as the camera turns, as large on the screen however far away, rise a little and are gone after two seconds. Several over the same thing, or so near in the picture that they would lie on each other, stand above each other and come a quarter of a second apart. `still`: they do not rise, for those who want little motion. `wait`: so many seconds until they appear |
| `pause` | `on mouse` | Holds everything still; `mouse` takes it again |
| `options` | `quality style sensitivity inverted volume free[left,top,right,bottom]` | `style`: `realistic`, `anime` or `pixelArt`, how everything is drawn. `free`: the part of the picture that no panel of the app covers, from 0 to 1 from the upper left corner: the arrow of `guide` stays within it (0.07, 0.16, 0.93, 0.55). Only what is named changes |
| `portrait` | `on turn angle far` | Somebody to look at, as when a character is made: the camera stands in front of the one who is led, with all of them in the picture, and nobody steers them. `turn`: how fast it goes around them, in radians a second. `angle`: where it stands now, 0 in front. `far`: how far away, in their heights (1.15). The next `place` or `land` ends it. With `of` one part of them fills the picture, and the camera goes over to it smoothly: `body`, `back`, `upper`, `arms`, `lower`, `feet`, `head`, `side`, `face`, `eyes` or `mouth` (from which side it is seen is for `angle` to say); `zoom`: 2 shows it twice as large; `tilt`: from how high, in radians |
| `catalog` | `own` | What this game turns off, changes and adds of what can be chosen about people, as the engine's module Customization reads it. Once, before anybody comes |
| `redress` | `id look folk custom n` | Somebody changes where they stand: clothes, face or body. When it can be seen the world says `dressed` with the same `n` |
| `rules` | `own cover wild animals light` | For scenes without an app: blows do damage by themselves. `cover`: how thick the plants between the trees stand (1), `wild`: animals appear so much nearer (1), `animals`: how many of them (1; 0: none). `light`: the log gets a line `[Light]` for each frame with the exposure (EV100), how many stops the picture is too bright (`over`, below 0 too dark), how far its bright part stands out, and how much the leader is under a roof |
| `act` | `x y turn tilt attack every heavy thrust high view crouch sprint walk block jump cast dodge mount camera to aboard door` | For scenes: plays the one who is led. `attack` strikes every `every` frames (34); `view[x,y,z]` puts the eye there, in meters from their feet |
| `motion` | `id clip file in out speed` | For looking at recorded motion: somebody does a clip by its name (the engine's `Packs/Models/Motions/clips.txt`), once, or on and on if it goes round; no `clip` ends it. `file`: another file of motions than the pack's, such as `video.cjs --try=` of the engine writes for a clip made from a video. `in`, `out`: seconds in which it comes and goes (0.1, 0.2), `speed`: 1 as recorded |
| `watch` | `on` | For scripts that play: five times a second `{say:'watch', all:[[id, x, y, down], …]}` with where everybody stands, in parts of a cell (of a tile in open country) |
| `memory` | | For scenes: writes to the log how much room the models take, and how many plants (with their triangles), animals and drawn things there are |

`folk` and `creature` hold the engine's words for a body (`FolkLook`, `CreatureLook`). Some of them choose among the models:
`kin` the head and the build of a person (elf, dwarf, giantkin …), `feathered` the kind of wings, and `model` the animal or
monster by its name in the engine's pack Models (`Horse`). Which version of it comes is up to chance, and stays the same for
the same `id`.

`custom` beside `folk` is a body of somebody's own: a configuration of the engine's module Customization, as
`{species, sex, seed, set}`. `folk` then only says what they wear, and how large they are is in the configuration.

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
| `loading` | `left` | How much of a new place is still on its way: models, pictures, ground and plants, the party. Said in the frame in which `place` or `land` is obeyed, always first with more than 0, and whenever it changes; 0: all of it is there. The app shows a curtain from its order until then, see "The curtain" |
| `dressed` | `n` | What `redress` asked for is there |
| `ready` `stands` | | The engine is up; the place is up and wants its people |
| `chunk` | `x y` | Wants the ground of a chunk |
| `cell` | `id x y led` | Somebody set foot on another cell. Whoever is in the air has not |
| `pose` | `x y yaw pitch wind fight rides wet` | Of the leader, five times a second. `yaw`: where the camera looks, in radians: 0 is north (toward smaller `y`), a quarter turn to the left (π/2) is west; the app's compass turns by it. `pitch`: how far it looks up, below 0 down. `wet`: how many are overboard |
| `led` | `id` | The player steers another one now |
| `away` | `id on` | Somebody of the party is not on the stage (`on`: they have gone, or were not brought on when the party was told), or has come. Whoever is away stands nowhere: no `cell` is said of them |
| `strike` | `by to heavy behind worth shot spell` | A blow or a bolt landed: the app answers with `health`. `worth` is less where a guard caught part of it |
| `cast` | `by to spell` | Somebody threw their spell. `spell` is empty if they had none |
| `blocked` `parried` | `by id` | |
| `wakes` `fell` `gone` | `id` | Noticed the party; is down; has been taken away |
| `focus` `use` | `what` | `spot:<id>` or `who:<id>`: in reach now; E was pressed on it |
| `sail` `sails` | `on why` | B was pressed; the boat has put to sea, has landed, or could not (`why`) |
| `mouse` | `on` | Whether the world holds the mouse |
| `broke` | `x y kind` | Somebody has smashed the `chest` on a cell of the place, shut or open: the app counts it as opened. Said once for each chest. Nothing else that breaks is told |
| `aim` | `x y` | In a place: the cell the middle of the view rests on, for whoever builds there. Said once the curtain has gone, and when it changes; `-1 -1`: none. See "Where the leader looks" |
| `guided` | | The leader has got to where `guide` led. The guide has ended by itself |
| `edge` | `of` | The leader has pushed against the end of where one can go for a third of a second: `sea` (they swim, or stand at a harbor's water that goes on to the edge of the place) or `land` (the edge of a place under the sky). Once for each push, not while they slide along it; a new push begins when they have let go of it. Not of a pond, and not of the walls of a dungeon |

## Who of the party is there

While nothing threatens the party, only the one whom the player leads is on the stage, wherever that is: in open country,
in a town, a house, a dungeon or on a ship. The next and the one before (Q and Z, or `lead`) take their place on the same
spot, looking the same way, in the same frame. When somebody who is against the party has noticed it, the others come:
where there is ground and room near the leader, not in water, not behind a wall, not beside a foe, and behind the camera
if there is room there; otherwise in a puff of dust. They fight by themselves as ever. When nobody has been after the
party for four seconds they go again, each as soon as nobody looks at them, and after three more seconds in a puff of
dust; never in the middle of a blow.

Whoever is away is in no fight, in nobody's way, opens no door and costs nothing. The app still tells and hears of all
of them: `party` names everybody, `health` for somebody who is away is kept until they come, and a spell (`magic`) for
them is seen over the caster. Whoever is down is always there, lying where they fell or beside the leader, to be helped
up; and if the one who is led falls with nobody else there, the next one who can stand comes and is led. The animal
to ride waits and comes to a whistle as before.

Broken crates, pots and doors are never mentioned. They are whole again when the place is told anew. A chest breaks
open or shut; one that was smashed has no lid to lift. That a chest was smashed is told (`broke`), because the app
counts it as opened: when the place is told anew it stands there whole, as an `open_chest`.

Neither is what only lives there. Grass, flowers, ferns, young trees and fallen wood grow between the trees of open
country and on the grass of towns, and birds, butterflies, fireflies, frogs, fish, deer, hares, foxes and goats come and
go by the kind of country, `hour` and `weather` (the engine's `Cover` and `Wildlife`). They flee from whoever comes
near, block nobody and cannot be struck. `quality` low and medium thin them out.

## Who comes, who defends, who works

Foes notice the party when it is in sight. With `hunts` they come for it from anywhere in the place, around walls and through
doors, and the way is looked for again when a wall is built or falls. Those who come together stay together: who is ahead walks until the
others are there. If all ways are closed they come as near as they can, stand there and wait: the app lets them break the wall, and sends
them to it (`stats` with `hunts` false, `move` with `goes`) until a `cell` opens it. Whoever is sent somewhere goes there first as long as
there is no way to those they see. Nobody is in a `fight` until they see the party: then
they `wake`, as others do, and the companions come.

Somebody of `side` 2 is in no fight, and nobody strikes at them. With `defends` they stand with the party: foes go for them too, they
fight whoever comes within 11 m of where they were put or went (`goes`), are not lured away from there, and go back. When they fall they lie there
until the app gives them `health` again, and "Help … up" is offered beside them (`use who:<id>`). Their blows and their health are the app's, as everybody's (`strike`,
`health`, `fell`). `stats` with `defends` changes it at any time.

`goes` lets somebody who is not in the party walk to a cell by themselves, and stay about there (`roams` around it). If nobody can stand on
the cell, as on a quarry or a tree, they stand beside it. With `work`, one of the kinds of the order `work`, they do that work there
again and again with a rest in between, turned to the cell and with its tool in the hand, which they have on the way there too. A
`move` with `goes` and without `work` gives them something else to do; `work` `""` ends it. Whoever has to fight takes up their own
arms, and goes back to work when it is over. All of this is the engine's: `FrayMember::hunts`, `goes` and `work`.

## The way there

`guide` leads the leader somewhere, one place at a time. In a place a row of small lights lies along the ground, around all walls to the
cell, with a light over it: at most 30 m of the way are shown, a light runs brighter along it now and then, and it is looked for again as
they walk and when something is built. If there is no way, only the light over the end is there. In open country a pillar of light stands
on the tile, before the gate if it is a town or a dungeon. While the end is out of the picture, an arrow at the edge of it says
which way it is, with `label` and the distance; so it does over the end where the fog hides the pillar or it is too far.
`guided` is said when they are within 2 m of the cell (beside it, if nobody can stand on it), or within some 9 m of the tile's middle or
the gate; the lights go out then. They go too with `{"do":"guide"}`, and with the next `place` or `land`: the app says it again
there if it wants it. The engine has all of it: `Guide` and `Place::course` in its pack Places, `Overlay::drawEdgeMark`.

## Where the leader looks

`aim` goes from the camera through the middle of the picture to the ground, or to what stands on the way: a wall, a shut door, a tree by
its trunk, a table. What is between the camera and the leader does not count. No cell whose middle is more than 12 m from the
leader is told: who looks farther, or straight ahead over the land, aims at the farthest cell that way, so that a wall can be drawn along
it. Only a look well up into the sky, or out of the place, aims at nothing. Between two cells it stays with the one it was on until the look is 0.3 m
beyond the border, or has rested on the other for a tenth of a second (the engine's `Place::lookedAt` and `Gaze`).

## The curtain

Nobody should watch the stage being set: the open sea where the country has yet to rise, a town with nobody in it, seen
from where the camera last stood. So the app hides the picture from the moment it tells a `place` or a `land`
(`Curtain.ts`), and the stage says `loading` with what is left until all of this is true: every model and every picture
of a material has arrived; in open country the ground is there as far as one sees, with its trees, and the plants
around the party have grown; in a town they have grown too, and the far country has its pictures; the party stands
there, dressed; and all that has been so for four frames, with the camera behind whoever is led. Behind the curtain the
country is built several pieces a frame instead of one, so the wait is short. After a minute the curtain goes whatever
is missing.

## Heights

A place may have hills, terraces and stairs, under the sky and below the earth: `place.heights` gives each cell a level, a whole number of steps
of **half a meter**, coded as `cells` (row after row: a level, or `[level, how often]`; below 0 is lower than the land around).
Without it all is flat, as towns and bases made before there were heights are. The engine's `Relief` (`Packs/Places`) makes the
ground of it, and the app has the same rules in `src/features/game-map/utils/Relief.ts`; the two must stay the same:

- Between neighbors **one level** apart the ground is a slope, and everybody walks up.
- Where it is more, it breaks off: a wall of cut stone holds the higher ground, or with `faces: "rock"` a bank of rock, as in the
  wild. Nobody walks over it, foes and companions neither; who jumps off one lands below, and one of two levels can be jumped up.
- A cell of `steps` (stone) or `timber_steps` on the lower side is a **flight of stairs** up to it. Which way they lead is not
  said: they turn to a neighbor that lies two to four levels higher, the first from the north on clockwise, if somebody can
  stand on it and on the cell across from it, before their foot. They take exactly that height. Side by side they are one
  broad flight, one after the other a long one. Where there is nothing to climb they are paving, or boards.
- Floors, doors, thin walls, water and whatever stands on a cell are **level**, and the ground beside them comes up to them. A
  house of cells wants all of its cells on one level. A whole house (`homes`) levels its lot by itself, within one level of
  the cell before its door. Trees, hedges, fences and flowers stand on a slope as it is, and town walls go up it in steps.
- At the edge of a town the levels should be 0, as high as the land beyond. Where they are not, as around a base, the ground
  comes back to that over 24 m.

- Below the earth (`inside`) walls stand from the lowest floor beside them to the ceiling, whatever level they are said to have. A room
  has one ceiling, four meters over its highest floor; along a passage it goes up and down with the ground, in steps; a door has its own.

`cell` may carry a `level` too: somebody has dug the ground of that cell down or filled it up.

## The far country

A place under the sky does not end in a plain: beyond its last houses the land rolls on, rises into hills with woods and
into mountains at the horizon, or falls to the sea (the engine's `Backdrop`). `country` says what the map has there:
`{"here": "coast", "near": [...], "mid": [...], "far": [...]}`, with the biome of the place's own tile and, for the
eight directions from the north on clockwise, the biome nearby, farther away and at the horizon (`ocean`, `coast`,
`grassland`, `forest`, `hills`, `mountains`, `desert`, `swamp`, `tundra`; one word instead of a list means all eight).
Without it the country is meadows, or desert around a place on sand; `false` leaves it out, to see what it costs. The
same `seed` gives the same hills and woods. Snow lies on it as `snow` says, fog and night come over it as over the
town, and nobody gets there: the place's edge is where one leaves. No backdrop around a ship's deck.

## The hour

A `place` or a `land` has its `hour` at once. A `sky` lets the light glide there, always forward and over midnight too, about a second
and a half behind the app's clock and as evenly as that goes: a night of the road that takes five tiles passes in five tiles, also at a gallop.
A whole night said at once passes at three hours a second. An hour up to three hours earlier than what is shown only holds the sky until the app's
clock is past it; an hour still earlier is that of the next day. Nothing jumps on the way: the sun sinks behind the horizon while its light runs out,
and the moon begins to shine only after that, so shadows fade out and come back instead of turning around. The engine has all of it:
`DayClock` and `daylightAt` in its pack Places, and `Scene::skyLights` for a sky that a sun below the horizon still lights.

## Where the camera looks, and how bright the picture is

Whom one leads is seen, wherever they stand. Walls and rock stop the camera: it comes nearer before a pillar or a lintel is
between them, waits a little and glides out again (the engine's `FollowCamera`). Tents, arches, trees, stalls and whatever
else stands about do not stop it: they are seen through where they hide the one who is led (`Engine::seeThrough`).

Only the player turns the view: with the mouse, a stick or two fingers. The stage sets it when a party arrives
(`start`, or the nearest way to it from which the camera has room and does not look at a wall: `Leader::look`), when it goes aboard, and for a script (`act` with `camera`), and at no other time: not when another one is
led, and not when the one who is led is made anew because they wear something else. One frame turns it by at most
1.5 radians (the engine's `Leader::mostTurn`), and the engine drops single reports of a held mouse that cannot be true.
If the view still turns by more than 0.6 radians in one frame, the log gets a warning that says what asked for it: the
mouse in counts, the stick, touch, and what nobody asked for. In a browser it is in the console, behind `[world]`.

Under the sky the exposure follows the picture as an eye does (the engine's `RenderSettings::exposureBrighter` and the
settings after it): out of a house into the day it is right within a quarter of a second, into a house it is dim for a
moment and right after two seconds. By day it opens to at most eight stops below what open ground under that day's sun
needs: a room with windows is as bright as it was, a cellar stays dark. `rules` with `light` writes it into the log.
