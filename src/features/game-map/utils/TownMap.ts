/**
 * The whole of a town on one map: every quarter, laid where it lies.
 *
 * A settlement too big for one map is several quarters, each its own map, joined by streets
 * (`CityGeneration.buildCityInstance`). The minimap shows the quarter the party is in, which
 * leaves no way to see the town as a town — where the market is from here, which quarter the
 * chapel is in, how far it is to the gate on the other side. This is that view.
 *
 * ## How the quarters line up
 *
 * Each quarter is measured around its own buildings, so its grid starts wherever they do, and
 * two quarters' cell `0,0` are unrelated places. What every quarter shares is the middle of the
 * settlement, recorded on each one as `Room.anchor`. A cell's place in the town is therefore its
 * place on its own map less the anchor, and the quarters fall into position side by side.
 *
 * The edges overlap a little (a building on a boundary hangs over it), so where two quarters
 * both have ground, the first one to draw it keeps it; the core is drawn first.
 *
 * A map with no anchor — a settlement saved before anchors existed, or a single-map place — is
 * drawn as it is, at the origin, which for a town of one map is the whole of it anyway.
 *
 * Pure, like the minimap's renderer, so the drawing is tested without a canvas.
 */

import { Position, Room, RoomCell } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { colourAt, crossingsOn, VOID_COLOUR, PARTY_COLOUR } from './LocalMap';
import { atHeight } from './ReliefPictures';
import { levelIn } from './Relief';
import { findPlacements } from './Spawning';
import { personAt } from './Strangers';
import { townsfolkNames } from './Townsfolk';

export interface TownQuarter {
    /** The map this quarter is. */
    instanceId: string;
    /** What it is called — *"the South Quarter"*, or the town's own name for the core. */
    name: string;
    /** Where the middle of its ground is on the town map, for its label. */
    centre: Position;
}

export interface TownMapDrawing {
    /** One pixel per cell, RGBA, `width × height`. */
    pixels: Uint8ClampedArray;
    width: number;
    height: number;
    quarters: TownQuarter[];
    /** Where the party is standing on the town map, if they are in one of its quarters. */
    party: Position[];
    /**
     * Where a street crosses into the next quarter, on the town map — both ends of each, since
     * each quarter has its own. Painted magenta (`CROSSING_COLOUR`).
     */
    crossings: Position[];
    /**
     * The ways out of town, on the town map: one mark for each gate, and marks spaced along an
     * open edge, which is all way out (`exitMarks`). Drawn as green diamonds.
     */
    exits: Position[];
    /**
     * Where each quarter's cell `0,0` lands on the town map, by map id: a cell `at` on that map
     * is at `at + offset` here. For laying anything else over the drawing.
     */
    offsets: Record<string, Position>;
}

/** A street into the next quarter, on the town map. Magenta, as asked: nothing else is. */
export const CROSSING_COLOUR = '#ff00ff';

/** How far apart the marks along one open edge of town are, in cells. */
export const EXIT_SPACING = 18;

/**
 * Where to mark the ways out, given every way-out cell on the town map.
 *
 * A walled town's gate is a cell or two, and gets one mark in the middle of it. An open
 * settlement has no gate: every cell of its outer edge is a way out (`CityGeneration`, *a hamlet
 * in a field*), hundreds of them, and a diamond on each would be a green rope round the town.
 * So the cells are grouped by touching, and a group longer than `EXIT_SPACING` is marked every
 * `EXIT_SPACING` cells along it instead — enough to say *the edge is open here*.
 */
export const exitMarks = (cells: Position[]): Position[] => {
    const key = (at: Position) => `${at.x},${at.y}`;
    const unvisited = new Map(cells.map(at => [key(at), at]));
    const marks: Position[] = [];

    cells.forEach(start => {
        if (!unvisited.delete(key(start))) return;

        const group: Position[] = [];
        const queue = [start];
        while (queue.length > 0) {
            const at = queue.pop() as Position;
            group.push(at);
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const next = unvisited.get(key({ x: at.x + dx, y: at.y + dy }));
                    if (next && unvisited.delete(key(next))) queue.push(next);
                }
            }
        }

        const middle = {
            x: group.reduce((total, at) => total + at.x, 0) / group.length,
            y: group.reduce((total, at) => total + at.y, 0) / group.length
        };
        const apart = (a: Position, b: Position) =>
            Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

        if (group.length <= EXIT_SPACING) {
            /* A gate: its cell nearest the middle, which is on it even when the group bends. */
            marks.push(group.reduce((best, at) =>
                (at.x - middle.x) ** 2 + (at.y - middle.y) ** 2
                    < (best.x - middle.x) ** 2 + (best.y - middle.y) ** 2 ? at : best));
            return;
        }

        /* An open edge: walked round its middle, a mark wherever none is near yet. */
        const round = [...group].sort((a, b) =>
            Math.atan2(a.y - middle.y, a.x - middle.x) - Math.atan2(b.y - middle.y, b.x - middle.x)
            || a.x - b.x || a.y - b.y);
        const placed: Position[] = [];
        round.forEach(at => {
            if (placed.every(other => apart(at, other) >= EXIT_SPACING)) placed.push(at);
        });
        marks.push(...placed);
    });

    return marks;
};

/** Ground a settlement is made of, before anybody built on it: the verges. */
const BARE: ReadonlySet<string> = new Set(['grass', 'sand', 'snow', 'rubble', 'dirt']);

/**
 * How much a cell on one quarter's map should count where another quarter's map covers it too.
 * See the note in `drawTownMap`.
 */
const weightOf = (cell: RoomCell, edge: boolean): number => {
    if (edge || cell.type === 'exit' || cell.type === 'entrance') return 0;
    if (BARE.has(cell.type)) return 1;
    if (cell.type === 'path' || cell.type === 'steps') return 2;
    return 3;
};

const rgb = (colour: string): [number, number, number] => [
    parseInt(colour.slice(1, 3), 16),
    parseInt(colour.slice(3, 5), 16),
    parseInt(colour.slice(5, 7), 16)
];

/**
 * Lay a town's quarters into one drawing.
 *
 * @param quarters every map of the settlement, the core first — the order
 *   `buildCityInstance` makes them in, and the order the session keeps them.
 * @param quarterName what to call each, given its map; the caller trims *"Yewdale, the North
 *   Quarter"* to *"the North Quarter"* the way the minimap's label does.
 */
export const drawTownMap = (
    quarters: MapInstance[],
    templates: Map<string, Room>,
    quarterName: (map: MapInstance) => string = map => map.name
): TownMapDrawing | null => {
    const placed = quarters.flatMap(map => {
        const room = templates.get(map.rooms[0]?.roomTemplateId ?? '');
        if (!room) return [];
        /* Its cells' place in the town: where they are on this map, less the shared middle. */
        const shift = { x: -(room.anchor?.x ?? 0), y: -(room.anchor?.y ?? 0) };
        return [{ map, room, shift }];
    });
    if (placed.length === 0) return null;

    const minX = Math.min(...placed.map(one => one.shift.x));
    const minY = Math.min(...placed.map(one => one.shift.y));
    const maxX = Math.max(...placed.map(one => one.shift.x + one.room.dimensions.width));
    const maxY = Math.max(...placed.map(one => one.shift.y + one.room.dimensions.height));
    const width = maxX - minX;
    const height = maxY - minY;

    const pixels = new Uint8ClampedArray(width * height * 4);
    const [vr, vg, vb] = rgb(VOID_COLOUR);
    for (let at = 0; at < width * height; at++) {
        pixels[at * 4] = vr;
        pixels[at * 4 + 1] = vg;
        pixels[at * 4 + 2] = vb;
        pixels[at * 4 + 3] = 255;
    }

    /* Each quarter's ground, in town cells, how much each cell matters, and the middle of it. */
    const grounds = placed.map(({ room, shift }) => {
        const cells: Array<{ at: number; x: number; y: number; cell: RoomCell; weight: number }> = [];
        let sumX = 0;
        let sumY = 0;
        const outside = (x: number, y: number) => {
            const there = room.cells[y]?.[x];
            return !there || there.type === 'void';
        };
        room.cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!cell || cell.type === 'void') return;
            const tx = x + shift.x - minX;
            const ty = y + shift.y - minY;
            const edge = outside(x + 1, y) || outside(x - 1, y) || outside(x, y + 1) || outside(x, y - 1);
            cells.push({ at: ty * width + tx, x: tx, y: ty, cell, weight: weightOf(cell, edge) });
            sumX += tx;
            sumY += ty;
        }));
        const middle = cells.length > 0
            ? { x: sumX / cells.length, y: sumY / cells.length }
            : { x: 0, y: 0 };
        return { cells, middle };
    });

    /*
     * Where two quarters both have ground, what is actually there decides whose it is.
     *
     * Each quarter's map is measured round its own buildings with a generous margin, so
     * neighbours overlap a great deal — 40,786 shared cells over six measured towns — and in
     * 17,020 of them only one side had anything on it: a building or a road on one map, bare
     * verge on the other. Every building is on exactly one map, so the map with something on a
     * cell is the one that is right about it. A building beats a road, a road beats bare
     * ground, and bare ground beats a quarter's own boundary — its wall or its edge, which is
     * the line round *that map* and not round the town. Only a tie goes to the quarter whose
     * middle is nearer.
     *
     * The first version split by the nearer middle alone, which let one quarter's empty margin
     * lie over its neighbour's buildings; reported as quarters drawn too far up and across.
     */
    const owner = new Int16Array(width * height).fill(-1);
    const best = new Float32Array(width * height).fill(-1);
    const nearest = new Float32Array(width * height).fill(Infinity);
    grounds.forEach(({ cells, middle }, index) => cells.forEach(({ at, x, y, weight }) => {
        const reach = (x - middle.x) ** 2 + (y - middle.y) ** 2;
        if (weight > best[at] || (weight === best[at] && reach < nearest[at])) {
            best[at] = weight;
            nearest[at] = reach;
            owner[at] = index;
        }
    }));

    const towns: TownQuarter[] = [];

    grounds.forEach(({ cells, middle }, index) => {
        const { room, shift } = placed[index];
        cells.forEach(({ at, x, y, cell }) => {
            if (owner[at] !== index) return;
            /* (Its place on its own map again, for how high it lies.) */
            const [r, g, b] = atHeight(rgb(colourAt(cell)), levelIn(room.heights, x - shift.x + minX, y - shift.y + minY));
            pixels[at * 4] = r;
            pixels[at * 4 + 1] = g;
            pixels[at * 4 + 2] = b;
        });

        if (cells.length > 0) {
            towns.push({
                instanceId: placed[index].map.id,
                name: quarterName(placed[index].map),
                centre: { x: Math.round(middle.x), y: Math.round(middle.y) }
            });
        }
    });

    /* The party, wherever in the town they are standing. */
    const party = placed.flatMap(({ map, shift }) => map.entities
        .filter(entity => entity.faction === 'party' && !entity.incapacitated)
        .map(entity => ({
            x: entity.position.x + shift.x - minX,
            y: entity.position.y + shift.y - minY
        })));

    /*
     * The crossings between quarters: each end of every `district` connection, on the map it
     * belongs to. Painted before the party, so a party standing on one is still drawn.
     */
    const crossings = placed.flatMap(({ map, room, shift }) => crossingsOn(map, room.id)
        .map(at => ({ x: at.x + shift.x - minX, y: at.y + shift.y - minY })));

    /*
     * The ways out of town, where they are drawn: a quarter's gate under a neighbour's building
     * is not a gate anybody will find on this map.
     */
    const exits = exitMarks(grounds.flatMap(({ cells }, index) => cells
        .filter(({ at, cell }) => owner[at] === index
            && (cell.type === 'exit' || cell.type === 'entrance'))
        .map(({ x, y }) => ({ x, y }))));

    const [cr, cg, cb] = rgb(CROSSING_COLOUR);
    crossings.forEach(at => {
        if (at.x < 0 || at.y < 0 || at.x >= width || at.y >= height) return;
        const index = (at.y * width + at.x) * 4;
        pixels[index] = cr;
        pixels[index + 1] = cg;
        pixels[index + 2] = cb;
    });

    /* The party last, so standing on a crossing they are still white. */
    const [pr, pg, pb] = rgb(PARTY_COLOUR);
    party.forEach(at => {
        if (at.x < 0 || at.y < 0 || at.x >= width || at.y >= height) return;
        const index = (at.y * width + at.x) * 4;
        pixels[index] = pr;
        pixels[index + 1] = pg;
        pixels[index + 2] = pb;
    });

    const offsets = Object.fromEntries(placed.map(({ map, shift }) =>
        [map.id, { x: shift.x - minX, y: shift.y - minY }]));

    return { pixels, width, height, quarters: towns, party, crossings, exits, offsets };
};

/* ---- The people of the town ------------------------------------------------ */

export interface TownPerson {
    /** The marker they stand on, which is who they are. */
    id: string;
    name: string;
    /** *"the hedge wizard"*, *"a townsperson"* — as the street names them. */
    title: string;
    /** What they are grouped under in the list: the title without its article, capitalised. */
    trade: string;
    /** The map they are on, and where on it. */
    mapId: string;
    at: Position;
}

/** *"the keeper of the chapel"* → *"Keeper of the chapel"*. */
const tradeOf = (title: string): string => {
    const bare = title.replace(/^(the|a|an)\s+/i, '');
    return bare.charAt(0).toUpperCase() + bare.slice(1);
};

/**
 * Everybody standing about in a town, in every quarter, named as the street names them.
 *
 * The same seeded draw the map makes for each person (`usePlaySession.peopleAt`:
 * `personAt`), so the name in the list is the name on the
 * tooltip and in the conversation. Not anybody who has gone off with the party.
 */
export const peopleInTown = (
    quarters: MapInstance[],
    templates: Map<string, Room>,
    seed: number
): TownPerson[] => {
    /* The settlement's names, so the list agrees with the street — see `utils/Townsfolk.ts`. */
    const names = townsfolkNames(quarters, templates, seed);

    return quarters.flatMap(map => {
        const departed = new Set(map.rooms.flatMap(room => room.departedPlacements ?? []));

        return findPlacements(map, templates)
            .filter(marker => marker.placement === 'npc_location' && !departed.has(marker.id))
            .map(marker => {
                const npc = personAt({ seed, map, marker, name: names.get(marker.id) });
                return {
                    id: marker.id,
                    name: npc.name,
                    title: npc.title,
                    trade: tradeOf(npc.title),
                    mapId: map.id,
                    at: marker.position
                };
            });
    });
};

/* ---- The buildings of the town --------------------------------------------- */

export interface TownBuilding {
    id: string;
    /** *Smithy*, *Guildhall*: what the town's own plan calls it. */
    name: string;
    /** The kind it is (`town/parts`). */
    part: string;
    mapId: string;
    /** Where to go to be in it: a cell that can be stood on. */
    at: Position;
    /** The middle of it, for its label. */
    middle: Position;
}

/** What a visitor looks for first: labeled before anything else where there is no room for all. */
const SOUGHT = [
    'inn', 'guildhall', 'adventurers_guild', 'smithy', 'tavern', 'chapel', 'temple', 'general_store', 'market_square', 'notice_board',
    'apothecary', 'armourer', 'guesthouse', 'stable', 'town_hall', 'village_council', 'fletcher', 'bowyer', 'enchanter', 'healers_house'
];

const soughtAt = (part: string): number => {
    const at = SOUGHT.indexOf(part);
    return at < 0 ? SOUGHT.length : at;
};

/** Every building of a town that has a name, in every quarter of it. Those a visitor looks for come first. */
export const buildingsInTown = (quarters: MapInstance[], templates: Map<string, Room>): TownBuilding[] =>
    quarters.flatMap(map => map.rooms.flatMap(instance => {
        const room = templates.get(instance.roomTemplateId);
        return (room?.landmarks ?? []).map((one, index): TownBuilding => {
            const middle = { x: one.at.x + Math.floor(one.width / 2), y: one.at.y + Math.floor(one.height / 2) };
            let at = middle;
            let nearest = Infinity;
            for (let y = one.at.y; y < one.at.y + one.height; y++) {
                for (let x = one.at.x; x < one.at.x + one.width; x++) {
                    const away = Math.hypot(x - middle.x, y - middle.y);
                    if (away >= nearest || !room!.cells[y]?.[x]?.walkable) continue;
                    nearest = away;
                    at = { x, y };
                }
            }
            const shift = ({ x, y }: Position): Position => ({ x: x + instance.origin.x, y: y + instance.origin.y });
            return { id: `building:${map.id}:${index}`, name: one.name, part: one.part, mapId: map.id, at: shift(at), middle: shift(middle) };
        });
    })).sort((a, b) => soughtAt(a.part) - soughtAt(b.part) || a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1));

/**
 * The buildings whose name there is room for on the map: in their order, each only where it does
 * not lie on one that is there already. The others are a dot, and say their name when pointed at.
 *
 * @param at where a building lies on the drawing, in pixels.
 */
export const labelsThatFit = (
    buildings: TownBuilding[],
    at: (building: TownBuilding) => Position,
    size: { width: number; height: number }
): Set<string> => {
    const taken: Array<{ x: number; y: number; w: number }> = [];
    const shown = new Set<string>();
    buildings.forEach(building => {
        const { x, y } = at(building);
        const w = building.name.length * 6 + 10;
        if (x - w / 2 < 0 || x + w / 2 > size.width || y < 8 || y > size.height - 8) return;
        if (taken.some(one => Math.abs(one.x - x) < (one.w + w) / 2 && Math.abs(one.y - y) < 16)) return;
        taken.push({ x, y, w });
        shown.add(building.id);
    });
    return shown;
};
