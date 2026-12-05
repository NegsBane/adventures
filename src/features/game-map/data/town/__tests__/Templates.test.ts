/**
 * Every hand-drawn town building, checked.
 *
 * There are ten designs for each of twenty-six kinds of building and feature, and they are
 * ASCII sketches — which means a single mistyped character can wall an innkeeper into their
 * own cellar, and nothing on screen would say so. Reading two hundred and sixty of them by
 * eye is not a plan.
 *
 * So the sketches are checked mechanically instead, against the rules that actually matter:
 * nothing is sealed off, the occupant can be reached, and every glyph means something.
 */

import { sliceForClass } from '../Families';
import {
    TOWN_TEMPLATES as TOWN_DESIGNS,
    TEMPLATES_BY_PART as DESIGNS_BY_PART,
    footprintOf,
    templatesFitting,
    templateBounds
} from '../TownTemplates';
import {
    GLYPHS,
    TRANSPARENT,
    TownTemplate,
    sketchWidth,
    sketchHeight,
    glyphWalkable,
    sketchOf
} from '../../elements/Sketch';
import { TOWN_PARTS, TownPart } from '../../TownElements';

/*
 * The designs as the sketches they were drawn from. They are rooms in `rooms.json` now, and
 * `sketchOf` reads a room back into its glyphs, so these checks still look at a design the way
 * a person drawing one would.
 */
const TOWN_TEMPLATES: TownTemplate[] = TOWN_DESIGNS.map(sketchOf);
const TEMPLATES_BY_PART = new Map(
    [...DESIGNS_BY_PART].map(([part, rooms]) => [part, rooms.map(sketchOf)] as const));

/** Designs per kind. The request was ten of each; this is what holds us to it. */
export const DESIGNS_PER_PART = 10;

const glyphAt = (template: TownTemplate, x: number, y: number): string =>
    template.sketch[y]?.[x] ?? TRANSPARENT;

/**
 * Flood the sketch from outside it.
 *
 * The one check worth having. Anything inside a building is reachable only through a door,
 * so flooding inward from the surrounding ground and then demanding that every walkable cell
 * was reached catches, in one pass: a building with no door, a door that opens onto a bed, a
 * back room walled off by a typo, and an occupant standing somewhere nobody can get to.
 */
const reachableFromOutside = (template: TownTemplate): Set<string> => {
    const width = sketchWidth(template.sketch);
    const height = sketchHeight(template.sketch);

    // One cell of margin all round, standing in for the street the building sits on.
    const inBounds = (x: number, y: number) =>
        x >= -1 && y >= -1 && x <= width && y <= height;

    const passable = (x: number, y: number): boolean => {
        const glyph = glyphAt(template, x, y);
        // Outside the sketch, or a cell the sketch does not paint: open ground.
        return glyph === TRANSPARENT || glyphWalkable(glyph);
    };

    const key = (x: number, y: number) => `${x},${y}`;
    const seen = new Set<string>();
    const queue: Array<[number, number]> = [[-1, -1]];
    seen.add(key(-1, -1));

    while (queue.length > 0) {
        const [x, y] = queue.pop() as [number, number];
        ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Array<[number, number]>).forEach(([dx, dy]) => {
            const nx = x + dx;
            const ny = y + dy;
            if (!inBounds(nx, ny) || seen.has(key(nx, ny)) || !passable(nx, ny)) return;
            seen.add(key(nx, ny));
            queue.push([nx, ny]);
        });
    }

    return seen;
};

const countGlyph = (template: TownTemplate, wanted: string): number =>
    template.sketch.reduce(
        (total, row) => total + [...row].filter(glyph => glyph === wanted).length,
        0
    );

/**
 * Every sketch a part can actually be built from — its own, plus its family's.
 *
 * Step 4 of the town plan: a part declares a family and a size class instead of owning its
 * drawings, so "the designs for this part" is a question with two answers and this is the
 * one the generator cares about.
 */
const templatesFor = (part: TownPart): TownTemplate[] => {
    const own = TEMPLATES_BY_PART.get(part.id) ?? [];
    const pooled = [...new Set(part.kin.flatMap(id => TEMPLATES_BY_PART.get(id) ?? []))]
        .sort((a, b) => {
            const x = sketchWidth(a.sketch) * sketchHeight(a.sketch);
            const y = sketchWidth(b.sketch) * sketchHeight(b.sketch);
            return x - y || a.id.localeCompare(b.id);
        });

    return [...new Set([...own, ...sliceForClass(pooled, part.sizeClass)])];
};

describe('the town template library', () => {
    /**
     * Every part can be built — by drawings of its own, or by its family's.
     *
     * Step 4 of the town plan separated what a building *is* from what it looks like, so a
     * part may legitimately own no sketches at all: a manor is a large dwelling and a temple
     * is a large sacred building, and neither needed a new floor plan. What must still hold is
     * that *something* can be drawn for every part, which is what `footprintOf` measures.
     */
    it('can build every part in the catalogue, from somewhere', () => {
        TOWN_PARTS.forEach(part => {
            const own = TEMPLATES_BY_PART.get(part.id)?.length ?? 0;
            const borrowed = footprintOf(part.id, { kin: part.kin, sizeClass: part.sizeClass });

            expect(own > 0 || borrowed !== null).toBe(true);
        });
    });

    /** The request, as a number — for the parts that carry their own drawings. */
    it('has ten designs for every part that owns any', () => {
        TOWN_PARTS.filter(part => TEMPLATES_BY_PART.has(part.id)).forEach(part => {
            expect(TEMPLATES_BY_PART.get(part.id)).toHaveLength(DESIGNS_PER_PART);
        });
    });

    /** A part that borrows has to borrow enough to not repeat itself in one settlement. */
    it('gives a borrowing part more than one shape to choose from', () => {
        TOWN_PARTS.filter(part => !TEMPLATES_BY_PART.has(part.id)).forEach(part => {
            const shapes = templatesFor(part);
            expect(shapes.length).toBeGreaterThan(1);
        });
    });

    it('has no design for a part that does not exist', () => {
        const known = new Set(TOWN_PARTS.map(part => part.id));
        TOWN_TEMPLATES.forEach(template => expect(known.has(template.partId)).toBe(true));
    });

    it('gives every design a unique id', () => {
        const ids = TOWN_TEMPLATES.map(template => template.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('gives every design a name worth reading', () => {
        TOWN_TEMPLATES.forEach(template => {
            expect(template.name.length).toBeGreaterThan(2);
        });
    });
});

describe('every sketch', () => {
    it('uses only glyphs the legend knows', () => {
        const legend = new Set([...Object.keys(GLYPHS), TRANSPARENT]);

        TOWN_TEMPLATES.forEach(template => {
            template.sketch.forEach((row, y) => {
                [...row].forEach((glyph, x) => {
                    if (legend.has(glyph)) return;
                    throw new Error(
                        `${template.id}: unknown glyph "${glyph}" at ${x},${y}`
                    );
                });
            });
        });
    });

    it('paints something', () => {
        TOWN_TEMPLATES.forEach(template => {
            const painted = template.sketch.join('').replace(/ /g, '');
            expect(painted.length).toBeGreaterThan(4);
        });
    });

    it('fits in a plot the lattice can produce', () => {
        TOWN_TEMPLATES.forEach(template => {
            expect(sketchWidth(template.sketch)).toBeGreaterThan(1);
            expect(sketchWidth(template.sketch)).toBeLessThanOrEqual(templateBounds.maxWidth);
            expect(sketchHeight(template.sketch)).toBeLessThanOrEqual(templateBounds.maxHeight);
        });
    });

    /**
     * Nothing is sealed off.
     *
     * The charter's connectivity rule, applied one building at a time instead of to the town
     * as a whole. The generator's flood-and-seal pass would turn an unreachable interior into
     * solid ground, so a mistake here is not a crash — it is a building that silently loses
     * its inside, and a shopkeeper who silently ceases to exist.
     */
    it('can be walked into from the street', () => {
        const broken: string[] = [];

        TOWN_TEMPLATES.forEach(template => {
            const reached = reachableFromOutside(template);
            const stranded: string[] = [];

            template.sketch.forEach((row, y) => {
                [...row].forEach((glyph, x) => {
                    if (glyph === TRANSPARENT || !glyphWalkable(glyph)) return;
                    if (!reached.has(`${x},${y}`)) stranded.push(`${x},${y}(${glyph})`);
                });
            });

            if (stranded.length > 0) {
                broken.push(
                    `${template.id}: stranded ${stranded.join(' ')}\n` +
                    template.sketch.map(row => `    |${row}|`).join('\n')
                );
            }
        });

        // Every offender at once: fixing sketches one failure per run is not a way to live.
        if (broken.length > 0) {
            throw new Error(`${broken.length} sealed design(s):\n\n${broken.join('\n\n')}`);
        }
    });

    /** The occupant is the point of a business. Two of them is a bug; none is fine. */
    it('never has more than one occupant', () => {
        TOWN_TEMPLATES.forEach(template => {
            expect(countGlyph(template, '@')).toBeLessThanOrEqual(1);
        });
    });
});

describe('designs by kind', () => {
    /** A building with no door is a wall with ambitions. */
    it('gives every building at least one door', () => {
        TOWN_PARTS.filter(part => part.kind === 'building').forEach(part => {
            (TEMPLATES_BY_PART.get(part.id) ?? []).forEach(template => {
                expect(countGlyph(template, '+')).toBeGreaterThan(0);
            });
        });
    });

    /** A business with nobody minding it is a shed. */
    it('puts somebody in every design for a trade', () => {
        const empty: string[] = [];

        TOWN_PARTS.filter(part => part.role).forEach(part => {
            (TEMPLATES_BY_PART.get(part.id) ?? []).forEach(template => {
                if (countGlyph(template, '@') !== 1) empty.push(template.id);
            });
        });

        expect(empty).toEqual([]);
    });

    /** A settlement is where you regroup. Nothing hostile is authored into one. */
    /**
     * Checked against the *designs* rather than against the legend.
     *
     * It used to assert that no glyph anywhere meant `spawn_point`, which was true only
     * because nothing in the game had ever needed one — dungeons carved their own content
     * procedurally. Dungeon elements are drawn now and `X` is exactly what they are for, so
     * the rule this test is really about is the charter's: a settlement is where you regroup,
     * and nothing hostile is authored into one.
     */
    it('never spawns anything, whatever the legend offers', () => {
        const hostile = Object.entries(GLYPHS)
            .filter(([, glyph]) => glyph.placement === 'spawn_point' || glyph.placement === 'trap')
            .map(([character]) => character);

        expect(hostile.length).toBeGreaterThan(0);

        const offenders = TOWN_TEMPLATES.filter(template =>
            template.sketch.some(row => hostile.some(glyph => row.includes(glyph))));

        expect(offenders.map(template => template.id)).toEqual([]);
    });

    /**
     * Ten of a thing that are all the same shape is one thing, ten times.
     *
     * This is the test that actually holds the request: buildings were "different size
     * rectangles" and the point of drawing them by hand was that they stop being.
     */
    it('varies the footprint within every kind', () => {
        TOWN_PARTS.forEach(part => {
            const shapes = new Set(templatesFor(part).map(template =>
                `${sketchWidth(template.sketch)}x${sketchHeight(template.sketch)}`));

            expect(shapes.size).toBeGreaterThan(1);
        });
    });

    /** And varies what is inside them, not only how big they are. */
    it('varies the contents within every kind', () => {
        TOWN_PARTS.forEach(part => {
            const bodies = new Set(templatesFor(part).map(t => t.sketch.join('|')));
            expect(bodies.size).toBe(templatesFor(part).length);
        });

        TOWN_PARTS.filter(part => TEMPLATES_BY_PART.has(part.id)).forEach(part => {
            expect(templatesFor(part).length).toBeGreaterThanOrEqual(DESIGNS_PER_PART);
        });
    });

    /** Furniture is the difference between an inn and a box called Inn. */
    it('furnishes the buildings', () => {
        const furnishings = new Set(['=', 'B', 'b', 'H', 'M', 'A', 'p', 's', 'c', 'o']);

        TOWN_PARTS.filter(part => part.kind === 'building').forEach(part => {
            (TEMPLATES_BY_PART.get(part.id) ?? []).forEach(template => {
                const has = template.sketch.some(row =>
                    [...row].some(glyph => furnishings.has(glyph)));
                if (!has) throw new Error(`${template.id} is an empty box`);
            });
        });
    });
});

describe('templatesFitting', () => {
    it('offers nothing for a plot nothing fits in', () => {
        expect(templatesFitting('inn', 2, 2)).toEqual([]);
    });

    it('never offers a design that would not fit', () => {
        TOWN_PARTS.forEach(part => {
            templatesFitting(part.id, 8, 6).forEach(template => {
                expect(template.dimensions.width).toBeLessThanOrEqual(8);
                expect(template.dimensions.height).toBeLessThanOrEqual(6);
            });
        });
    });

    it('offers more as a plot grows', () => {
        const small = TOWN_PARTS.reduce(
            (total, part) => total + templatesFitting(part.id, 6, 5).length, 0);
        const large = TOWN_PARTS.reduce(
            (total, part) => total + templatesFitting(part.id, 15, 10).length, 0);

        expect(large).toBeGreaterThan(small);
    });

    /**
     * Every kind has to be buildable somewhere, or a part in the catalogue is a part the
     * generator can never place — weighted, described, and unreachable.
     */
    it('can place every kind on the largest plot', () => {
        TOWN_PARTS.filter(part => TEMPLATES_BY_PART.has(part.id)).forEach(part => {
            expect(templatesFitting(part.id, templateBounds.maxWidth, templateBounds.maxHeight).length)
                .toBe(DESIGNS_PER_PART);
        });
    });

    it('has nothing to say about a part it has never heard of', () => {
        expect(templatesFitting('helipad', 20, 20)).toEqual([]);
    });
});
