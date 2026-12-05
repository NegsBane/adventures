/**
 * Every hand-drawn dungeon element, checked.
 *
 * A hundred and twelve sketches, and a single mistyped character can seal a chamber, put a
 * doorway one cell off its midpoint so it opens onto rock, or stand a table in the one cell
 * inside a doorway so a corridor arrives at furniture. None of that would say anything on
 * screen: the generator's flood-and-seal pass would quietly turn the mistake into stone —
 * and, because a sealed element cuts the spanning tree, take half the floor down with it.
 *
 * So they are checked mechanically, against the contract in `elements/Slots.ts`.
 */

import { DUNGEON_TEMPLATES as DUNGEON_DESIGNS, DUNGEON_TEMPLATES_BY_PART } from '../DungeonTemplates';
import { BUILT_IN_DUNGEON_ELEMENTS, missingDungeonBuiltIns } from '../BuiltInDungeonElements';
import { DUNGEON_PARTS, weightAtDepth, designQuery } from '../DungeonParts';
import { buildElementLibrary } from '../../../../room-editor/utils/Elements';
import { BUILT_IN_ELEMENTS } from '../../town/BuiltInElements';
import { TOWN_TEMPLATES as TOWN_DESIGNS } from '../../town/TownTemplates';
import {
    SIDES, STEP, doorsFor, doorsOf, isUsableElement, MIN_ELEMENT_SIZE
} from '../../elements/Slots';
import { GLYPHS, TRANSPARENT, sketchWidth, sketchHeight, glyphWalkable, sketchOf } from '../../elements/Sketch';
import { Room, Position } from '../../../../room-editor/types/Room';

/* The designs as the sketches they were drawn from — see `sketchOf`. */
const DUNGEON_TEMPLATES = DUNGEON_DESIGNS.map(sketchOf);
const TOWN_TEMPLATES = TOWN_DESIGNS.map(sketchOf);

/**
 * Designs per kind, at minimum — for the kinds that own any.
 *
 * The request was several each. It is a floor rather than an exact count because every part
 * that owns drawings also has a compact design (`Small.ts`), and there is no reason one could
 * not grow an eighth.
 *
 * **Most parts own none**, and that is the architecture rather than a gap. Since Step 7 a
 * part declares a shape *family* and borrows from the pool — sixty-three of the eighty-five
 * kinds have no drawings of their own at all, because a den, a nest and a sleeping chamber
 * are one room with three occupants. The two tests below therefore ask two different
 * questions, and asking the old single question of every part is what these had been doing
 * silently while testing was suspended.
 */
export const DESIGNS_PER_PART = 6;

const library = buildElementLibrary(BUILT_IN_DUNGEON_ELEMENTS, 'dungeon');

const roomFor = (id: string): Room =>
    BUILT_IN_DUNGEON_ELEMENTS.find(room => room.id === `element_${id}`)!;

/** Cells inside an element the party can stand on, flooded from a starting point. */
const reachableWithin = (room: Room, from: Position): Set<string> => {
    const key = (x: number, y: number) => `${x},${y}`;
    const seen = new Set<string>([key(from.x, from.y)]);
    const queue: Position[] = [from];

    while (queue.length > 0) {
        const at = queue.pop() as Position;
        ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Array<[number, number]>).forEach(([dx, dy]) => {
            const next = { x: at.x + dx, y: at.y + dy };
            const id = key(next.x, next.y);
            if (seen.has(id)) return;
            const cell = room.cells[next.y]?.[next.x];
            if (!cell || !cell.walkable) return;
            seen.add(id);
            queue.push(next);
        });
    }

    return seen;
};

describe('the dungeon template library', () => {
    /**
     * Every part can be built — through its family, which is how most of them are built.
     *
     * The question that matters, and the one the old version of this test was not asking. A
     * part with no drawings and no family resolves to nothing, is filtered out of `buildable`
     * before the placement loop, and simply never appears: written, described, given a depth
     * bias and never once seen. Exactly the failure the town catalogue keeps finding, and it
     * does not throw.
     */
    it('can find a shape for every part in the catalogue', () => {
        const empty = DUNGEON_PARTS
            .filter(part => library.allFor(part.id, designQuery(part)).length === 0)
            .map(part => `${part.id} (family ${part.family ?? 'none'})`);

        expect(empty).toEqual([]);
    });

    /**
     * And a part that owns drawings owns the whole set.
     *
     * The library rule, and it is about the *pool* rather than about that part. A family’s
     * designs are sorted by area and sliced into thirds for the size classes, so a part that
     * contributes three drawings where its siblings contribute seven skews the terciles — and
     * a class can slice down to a single design, which is the same building every time.
     *
     * The town catalogue had to be corrected into this when the waterfront was first split
     * across three partIds.
     */
    it('gives a part that owns any designs the full set', () => {
        const short = [...DUNGEON_TEMPLATES_BY_PART.entries()]
            .filter(([, designs]) => designs.length < DESIGNS_PER_PART)
            .map(([id, designs]) => `${id} has ${designs.length}`);

        expect(short).toEqual([]);
    });

    /** Placement is free, so a floor of identically sized boxes is the grid complaint again. */
    it('offers more than one size to place', () => {
        const sizes = new Set(DUNGEON_TEMPLATES.map(template =>
            sketchWidth(template.sketch) + 'x' + sketchHeight(template.sketch)));

        expect(sizes.size).toBeGreaterThan(1);
    });

    /**
     * No two parts share an id, which the catalogue had stopped being able to promise.
     *
     * A duplicate is not a loud failure. `DUNGEON_PARTS` is a list and everything that indexes
     * it by id — the design lookup, the fill override, the description — silently takes one of
     * the two, so the second throne room was a written, described, weighted kind that could
     * never appear and never said so. It survived long enough to be written *twice* because
     * nothing was asking.
     */
    it('gives every part its own id', () => {
        const seen = new Set<string>();
        const twice = DUNGEON_PARTS.filter(part => {
            if (seen.has(part.id)) return true;
            seen.add(part.id);
            return false;
        }).map(part => part.id);

        expect(twice).toEqual([]);
    });

    it('has no design for a part that does not exist', () => {
        const known = new Set(DUNGEON_PARTS.map(part => part.id));
        DUNGEON_TEMPLATES.forEach(template => expect(known.has(template.partId)).toBe(true));
    });

    it('gives every design a unique id and a name worth reading', () => {
        const ids = DUNGEON_TEMPLATES.map(template => template.id);
        expect(new Set(ids).size).toBe(ids.length);
        DUNGEON_TEMPLATES.forEach(template => expect(template.name.length).toBeGreaterThan(3));
    });

    it('offers both rooms and ways between them', () => {
        const kinds = new Set(DUNGEON_PARTS.map(part => part.kind));
        expect(kinds).toContain('chamber');
        expect(kinds).toContain('hall');
    });
});

describe('every dungeon sketch', () => {
    it('uses only glyphs the legend knows', () => {
        const legend = new Set([...Object.keys(GLYPHS), TRANSPARENT]);

        DUNGEON_TEMPLATES.forEach(template => {
            template.sketch.forEach((row, y) => {
                [...row].forEach((glyph, x) => {
                    if (legend.has(glyph)) return;
                    throw new Error(`${template.id}: unknown glyph "${glyph}" at ${x},${y}`);
                });
            });
        });
    });

    /**
     * A filled rectangle, big enough to have an inside.
     *
     * Elements no longer have to be one size — placement is free and the doorway midpoints are
     * computed per room — but a dungeon element is still a room cut out of solid rock, so
     * unlike a town building it may not be ragged: a short row would leave the rock it was
     * stamped into showing through its own wall.
     */
    it('is a filled rectangle with room to stand in', () => {
        const wrong: string[] = [];

        DUNGEON_TEMPLATES.forEach(template => {
            const width = sketchWidth(template.sketch);
            const height = sketchHeight(template.sketch);
            if (width < MIN_ELEMENT_SIZE || height < MIN_ELEMENT_SIZE) {
                wrong.push(`${template.id}: ${width}x${height} is too small`);
            }

            template.sketch.forEach((row, y) => {
                if (row.length !== width) {
                    wrong.push(`${template.id}: row ${y} is ${row.length}, not ${width}`);
                }
            });
        });

        expect(wrong).toEqual([]);
    });

    /**
     * All four doorways, at the midpoints.
     *
     * Every element carries all four so a corridor can reach it from whichever direction its
     * neighbour happens to lie in; the generator seals the ones the floor did not use. Missing
     * one would mean a design the spanning tree can only sometimes attach.
     */
    it('has a doorway on all four sides', () => {
        const wrong: string[] = [];

        BUILT_IN_DUNGEON_ELEMENTS.forEach(room => {
            const doors = doorsOf(room);
            SIDES.forEach(side => {
                if (!doors.has(side)) wrong.push(`${room.id}: no ${side} door`);
            });
        });

        expect(wrong).toEqual([]);
    });

    /**
     * Nothing leaks out of an element except through a doorway.
     *
     * The wall ring is what separates the room from the rock it was cut into. A walkable cell
     * anywhere else on it would open a hole into solid stone, and the seal pass would then wall
     * it back up somewhere the author did not choose.
     */
    it('is sealed everywhere but its doorways', () => {
        const leaks: string[] = [];

        BUILT_IN_DUNGEON_ELEMENTS.forEach(room => {
            const { width, height } = room.dimensions;
            const doors = doorsFor(room);
            const doorKeys = new Set(SIDES.map(side => `${doors[side].x},${doors[side].y}`));

            room.cells.forEach((row, y) => row.forEach((cell, x) => {
                const onEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
                if (!onEdge || doorKeys.has(`${x},${y}`)) return;
                if (cell.walkable) leaks.push(`${room.id}: ${x},${y}`);
            }));
        });

        expect(leaks).toEqual([]);
    });

    /**
     * The cell behind each doorway is floor.
     *
     * A doorway is only half of an opening. `d_passage_small` shipped with a pillar directly
     * inside its north and south doors, and three others had a table or an altar there: the
     * door was present, `doorsOf` reported the side as available, the generator dug a corridor
     * to it — and the corridor arrived at furniture. Floors came out cut in two, with
     * everything beyond the offending element sealed back into rock.
     *
     * Cheap to check, and invisible when it is wrong, which is what a test is for.
     */
    it('has floor directly inside every doorway', () => {
        const blocked: string[] = [];

        BUILT_IN_DUNGEON_ELEMENTS.forEach(room => {
            const doors = doorsFor(room);
            SIDES.forEach(side => {
                const at = doors[side];
                const inside = { x: at.x - STEP[side].dx, y: at.y - STEP[side].dy };
                const cell = room.cells[inside.y]?.[inside.x];
                if (cell?.walkable) return;
                blocked.push(`${room.id}: ${side} door opens onto ${cell?.type ?? 'nothing'}`);
            });
        });

        expect(blocked).toEqual([]);
    });

    /**
     * Every doorway leads everywhere else in the element.
     *
     * The generator seals the doors a floor did not use, so an element may be entered from any
     * one of its four sides and has to lead everywhere from whichever survives. A design where
     * the north door reaches only half the room becomes, when the other three are sealed, a
     * room with half of itself walled off.
     */
    it('connects all four doorways to each other and to everything inside', () => {
        /*
         * Reported as one line per design rather than one per door.
         *
         * A design that is cut in half fails from all four sides at once, so the per-door
         * form buried thirty broken sketches under a hundred and thirty near-identical
         * paragraphs. The id and the stranded cells are what a fix needs.
         */
        const broken = new Map<string, string[]>();

        BUILT_IN_DUNGEON_ELEMENTS.forEach(room => {
            const stranded = new Set<string>();

            const doors = doorsFor(room);
            SIDES.forEach(side => {
                const reached = reachableWithin(room, doors[side]);
                room.cells.forEach((row, y) => row.forEach((cell, x) => {
                    if (!cell.walkable || reached.has(`${x},${y}`)) return;
                    stranded.add(`${x},${y}`);
                }));
            });

            if (stranded.size > 0) broken.set(room.id, [...stranded]);
        });

        if (broken.size > 0) {
            const report = [...broken.entries()]
                .map(([id, cells]) => `${id}: ${cells.join(' ')}`)
                .join('\n');
            throw new Error(`${broken.size} design(s) cut in half:\n${report}`);
        }
    });

    it('leaves room to stand in', () => {
        BUILT_IN_DUNGEON_ELEMENTS.forEach(room => {
            const floor = room.cells.flat().filter(cell => cell.walkable).length;
            expect(floor).toBeGreaterThan(12);
        });
    });
});

describe('what is in them', () => {
    const glyphsOf = (partId: string) =>
        (DUNGEON_TEMPLATES_BY_PART.get(partId) ?? [])
            .flatMap(template => sketchOf(template).sketch)
            .join('');

    /** Underground is where things wait. A dungeon with nothing in it is a floor plan. */
    it('puts something waiting in most of them', () => {
        const withSpawns = DUNGEON_TEMPLATES.filter(template =>
            template.sketch.some(row => row.includes('X')));

        expect(withSpawns.length).toBeGreaterThan(DUNGEON_TEMPLATES.length / 2);
    });

    it('scatters things worth the trip', () => {
        const loot = DUNGEON_TEMPLATES.filter(template =>
            template.sketch.some(row => row.includes('!') || row.includes('$')));

        expect(loot.length).toBeGreaterThan(10);
    });

    /** §7.8 — the story is found, and the older galleries are the deeper ones. */
    it('hides pieces of the story in the older places', () => {
        expect(glyphsOf('crypt')).toContain('?');
        expect(glyphsOf('library')).toContain('?');
        expect(glyphsOf('shrine')).toContain('?');
    });

    /**
     * Ground both sides can be shoved onto, not a gotcha.
     *
     * The charter rules out punishing a player for walking; `Hazards.ts` makes these terrain
     * a fight happens around. They are marked on the map before they matter.
     */
    it('gives the dangerous places dangerous ground', () => {
        expect(glyphsOf('chasm')).toContain('^');
        expect(glyphsOf('cavern')).toContain('^');
    });

    it('furnishes a room so it reads as what it is', () => {
        expect(glyphsOf('barracks')).toContain('b');
        expect(glyphsOf('library')).toContain('s');
        expect(glyphsOf('forge')).toContain('H');
        expect(glyphsOf('crypt')).toContain('g');
        expect(glyphsOf('cistern')).toContain('~');
        expect(glyphsOf('shrine')).toContain('A');
    });

    it('varies what is inside one kind of room', () => {
        DUNGEON_PARTS.forEach(part => {
            const designs = DUNGEON_TEMPLATES_BY_PART.get(part.id) ?? [];
            const bodies = new Set(designs.map(template => sketchOf(template).sketch.join('|')));
            expect(bodies.size).toBe(designs.length);
        });
    });
});

describe('depth bias', () => {
    it('brings the older places up as the party goes down', () => {
        const crypt = DUNGEON_PARTS.find(part => part.id === 'crypt')!;
        expect(weightAtDepth(crypt, 4)).toBeGreaterThan(weightAtDepth(crypt, 1));
    });

    it('leaves the used ones behind', () => {
        const barracks = DUNGEON_PARTS.find(part => part.id === 'barracks')!;
        expect(weightAtDepth(barracks, 4)).toBeLessThan(weightAtDepth(barracks, 1));
    });

    /** Never zero: a guardroom on the bottom floor is worth finding *because* it is odd. */
    it('never makes anything impossible', () => {
        DUNGEON_PARTS.forEach(part => {
            [1, 2, 3, 4, 8].forEach(depth => {
                expect(weightAtDepth(part, depth)).toBeGreaterThan(0);
            });
        });
    });
});

describe('built-in dungeon elements', () => {
    it('marks every one as a dungeon element', () => {
        BUILT_IN_DUNGEON_ELEMENTS.forEach(room => {
            expect(room.element?.scope).toBe('dungeon');
            expect(room.element?.builtIn).toBe(true);
            expect(isUsableElement(room)).toBe(true);
        });
    });

    it('gives every one a stable, unique id', () => {
        const ids = BUILT_IN_DUNGEON_ELEMENTS.map(room => room.id);
        expect(new Set(ids).size).toBe(ids.length);
        ids.forEach(id => expect(id).toMatch(/^element_/));
    });

    /** Ids must not collide with the town library's, or seeding would overwrite. */
    it('does not collide with the town library', () => {
        const townIds = new Set(BUILT_IN_ELEMENTS.map(room => room.id));
        BUILT_IN_DUNGEON_ELEMENTS.forEach(room => expect(townIds.has(room.id)).toBe(false));
    });

    describe('seeding', () => {
        it('writes everything into an empty library', () => {
            expect(missingDungeonBuiltIns([])).toHaveLength(BUILT_IN_DUNGEON_ELEMENTS.length);
        });

        it('writes nothing into a complete one', () => {
            expect(missingDungeonBuiltIns(BUILT_IN_DUNGEON_ELEMENTS)).toEqual([]);
        });

        it('leaves an edited design alone', () => {
            const edited = { ...BUILT_IN_DUNGEON_ELEMENTS[0], name: 'My Crypt' };
            expect(missingDungeonBuiltIns([edited, ...BUILT_IN_DUNGEON_ELEMENTS.slice(1)]))
                .toEqual([]);
        });
    });

    it('keeps a doorway where the element contract says', () => {
        const sample = roomFor('d_hall_pillared');
        const doors = doorsFor(sample);
        SIDES.forEach(side => {
            expect(sample.cells[doors[side].y][doors[side].x].walkable).toBe(true);
        });
    });
});

/** A town element must never carry something waiting in the dark. */
describe('what belongs where', () => {
    it('keeps hostiles out of settlements', () => {
        const offenders = TOWN_TEMPLATES.filter(template =>
            template.sketch.some(row => row.includes('X') || row.includes('^')));

        expect(offenders.map(template => template.id)).toEqual([]);
    });

    it('recognises the two glyphs that are underground only', () => {
        expect(glyphWalkable('X')).toBe(true);
        expect(glyphWalkable('^')).toBe(true);
        expect(GLYPHS['X'].placement).toBe('spawn_point');
        expect(GLYPHS['^'].placement).toBe('trap');
    });
});
