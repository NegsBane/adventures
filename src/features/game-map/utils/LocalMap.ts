/**
 * The minimap for the map you are standing on, as pixels.
 *
 * The overworld has had one since ADR-010 made the world unbounded (`MiniMap.ts`); the places
 * inside it never did, and they have quietly grown to need one more. A nine-quarter city is
 * nine maps of up to 185 × 109 cells, and a dungeon floor is drawn at a tile size that fits
 * perhaps thirty by twenty on screen at once. The main view shows the party and their immediate
 * surroundings; nothing showed the *shape* of the place.
 *
 * ## The same split as the overworld's, for the same reason
 *
 * Everything here is a pure function from map state to colours, and the component that wraps it
 * does nothing but push the result into an `ImageData`. So the rules that matter — what counts
 * as a wall, what a way out looks like, how big the thing is — are testable without a rendering
 * context, and a failure points at the rule rather than at jsdom.
 *
 * ## Fog, now that there is fog
 *
 * This used to say *no fog, deliberately* — the main view drew the whole floor including rock
 * the party had never walked past, so a minimap that hid it would have shown **less** than the
 * screen it sits on top of, which is the wrong way round for a summary. It ended: *if fog of
 * war arrives for the main view, it arrives here too.*
 *
 * It has, so it has. A minimap showing the shape of a floor the main view is hiding would be
 * worse than either choice on its own: it would make the fog decorative, and it would hand the
 * player the layout of the place through the corner of the screen. Reported exactly so.
 *
 * `explored` is optional and absent means *no fog here*, which is how a town keeps its whole
 * map — see `Fog.fogApplies`.
 */

import { Position, RoomCell, CellType, CELL_TYPES } from '../../room-editor/types/Room';
import { MapEntity, MapInstance } from '../../world/types/World';
import { seasonColourFor } from './TerrainPictures';
import { atHeight } from './ReliefPictures';
import { levelIn } from './Relief';

/**
 * How large the minimap may be drawn, in CSS pixels.
 *
 * This is a ceiling on **upscaling**, not on size. The budget exists for the small maps: a
 * 40 × 25 ambush at one pixel per cell is a postage stamp, and nothing about it is legible, so
 * it is drawn at four or five pixels a cell instead.
 *
 * A map larger than the budget is drawn **one pixel per cell and is simply that big** — a city
 * quarter measures 197 × 143, which is over the numbers below and is still a reasonable overlay
 * on a map view several times wider. The alternative is fractional downscaling, which is the one
 * thing pixel art must not do: `image-rendering: pixelated` at a fractional ratio gives some
 * cells two screen pixels and their neighbours one, and a straight town wall comes out visibly
 * ragged. Better honestly large than dishonestly neat.
 */
export const LOCAL_MAX_WIDTH = 224;
export const LOCAL_MAX_HEIGHT = 160;

/**
 * In the corner of the map the minimap of a place is drawn this many times as wide and as high
 * as `localScale` alone makes it, where the window has room: the same cells, each twice as large,
 * so a door, a stair and the party's own dot can be told apart at a glance. A small window, and
 * the dialog that shows the map in large, keep the size `localScale` gives (`MiniMap.cornerFit`).
 */
export const LOCAL_CORNER_ZOOM = 2;

/**
 * Screen pixels per cell: the largest whole number that fits the budget, and never below one.
 *
 * Whole for the reason above. One is the floor, which is what makes the budget a ceiling on
 * enlargement rather than a promise about the result.
 */
export const localScale = (width: number, height: number): number => {
    if (width <= 0 || height <= 0) return 1;

    return Math.max(1, Math.min(
        Math.floor(LOCAL_MAX_WIDTH / width),
        Math.floor(LOCAL_MAX_HEIGHT / height)
    ));
};

/** Nothing there at all — outside the map, or a hole in it. */
export const VOID_COLOUR = '#12121a';
/** A way off this map — stairs, a shaft, a tunnel across. */
export const WAY_COLOUR = '#e8a33d';
/** The way out to the overworld. */
export const OUT_COLOUR = '#3fbf6f';
/** The party. */
export const PARTY_COLOUR = '#ffffff';
/** Anything that wants to kill them. */
export const HOSTILE_COLOUR = '#e03131';
/**
 * Ground the party has not seen.
 *
 * The same near-black `.dungeon-cell.unseen` uses, so the corner of the screen and the
 * middle of it agree about what *not yet* looks like. Distinct from `VOID_COLOUR`, which
 * is the edge of the drawn world and means something else.
 */
export const UNSEEN_COLOUR = '#0b0c10';

/** Cell types that lead somewhere else, and so are worth overriding the tile's own colour. */
const WAYS: CellType[] = [
    'stairs_up', 'stairs_down', 'hatch_up', 'hatch_down',
    'elevator_up', 'elevator_down', 'tunnel'
];

/**
 * What one cell is worth, before anybody is standing on it.
 *
 * **The tile's own colour**, off the same `CELL_TYPES` table the main view draws from. The first
 * version collapsed everything into two colours — walkable and not — on the reasoning that a
 * single pixel has no room to say more than *could I be here*. That reasoning holds underground,
 * where a floor is a floor and the interesting question really is where the rock is, and it is
 * quite wrong above it: a town is grass, paving, water, gardens and roofs, and flattening all of
 * that gave a beige blob with no town in it. A minimap that does not look like the map is a
 * second thing to learn rather than a summary of the first.
 *
 * ## The two overrides, and why they are worth breaking that rule for
 *
 * A way off the map keeps the colour it is **ringed** in on the main view rather than the colour
 * it is *drawn* in — amber for another floor or quarter, green for the way out. Those rings are
 * the convention a player has just learned, and at one pixel the real types are indistinguishable
 * anyway: a `stairs_down` is grey among grey rock, and an `exit` is red, which is the colour of
 * everything trying to kill you.
 */
export const colourAt = (cell: RoomCell | undefined): string => {
    if (!cell || cell.type === 'void') return VOID_COLOUR;
    if (cell.type === 'exit' || cell.type === 'entrance') return OUT_COLOUR;
    if (WAYS.includes(cell.type)) return WAY_COLOUR;

    /* In the season's colours on a base's surface (`TerrainPictures.setSeasonLook`). */
    return seasonColourFor(cell.type) ?? CELL_TYPES[cell.type]?.color ?? VOID_COLOUR;
};

const rgb = (colour: string): [number, number, number] => [
    parseInt(colour.slice(1, 3), 16),
    parseInt(colour.slice(3, 5), 16),
    parseInt(colour.slice(5, 7), 16)
];

/**
 * Where a street on this map crosses into the next quarter of town: this map's end of every
 * `district` connection. Empty anywhere that is not a quarter of a larger town.
 *
 * @param roomId the map's room *template* id, which is what a connection names.
 */
export const crossingsOn = (map: Pick<MapInstance, 'connections'>, roomId: string): Position[] =>
    map.connections
        .filter(street => street.kind === 'district')
        .flatMap(street => [
            street.fromRoomId === roomId ? street.fromCell : null,
            street.toRoomId === roomId ? street.toCell : null
        ])
        .filter((at): at is Position => at !== null);

/**
 * The ways out of town on this map, one per gate: each run of touching `exit` cells on the same
 * side of the map, with the cell nearest its middle to mark it by. A gate is often several
 * cells wide, and a dot on every one of those cells would be a green line, not a marker.
 *
 * By side, because an open village's way out is its **whole rim**, rounded at the corners. As
 * one run it would be one dot somewhere on a ring; as runs of cells touching square-on, the
 * corners' diagonal steps made thirty. A side apiece gives four, one in the middle of each.
 * Diagonal neighbours count as touching for the same reason.
 */
export const exitsOn = (cells: RoomCell[][]): { at: Position; cells: Position[] }[] => {
    const height = cells.length;
    const width = cells[0]?.length ?? 0;
    const side = (at: Position) => {
        const gaps = [at.y, height - 1 - at.y, at.x, width - 1 - at.x];
        return gaps.indexOf(Math.min(...gaps));
    };

    const seen = new Set<string>();
    const exits: { at: Position; cells: Position[] }[] = [];

    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.type !== 'exit' || seen.has(`${x},${y}`)) return;

        const facing = side({ x, y });
        const run: Position[] = [];
        const queue: Position[] = [{ x, y }];
        seen.add(`${x},${y}`);
        while (queue.length > 0) {
            const here = queue.shift()!;
            run.push(here);
            [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => {
                const next = { x: here.x + dx, y: here.y + dy };
                if (cells[next.y]?.[next.x]?.type !== 'exit' || seen.has(`${next.x},${next.y}`)) return;
                if (side(next) !== facing) return;
                seen.add(`${next.x},${next.y}`);
                queue.push(next);
            });
        }

        const middle = {
            x: run.reduce((sum, at) => sum + at.x, 0) / run.length,
            y: run.reduce((sum, at) => sum + at.y, 0) / run.length
        };
        const distance = (at: Position) => Math.abs(at.x - middle.x) + Math.abs(at.y - middle.y);
        exits.push({ at: run.reduce((best, at) => (distance(at) < distance(best) ? at : best)), cells: run });
    }));

    return exits;
};

export interface LocalMapSource {
    /** The cells of the map, in map coordinates. */
    cells: RoomCell[][];
    /** Everybody on it. */
    entities: MapEntity[];
    /** Whose tile to draw in white. */
    partyIds: Set<string>;
    /**
     * Cells the party has seen, keyed `"x,y"`. Absent means this map is not fogged.
     *
     * Map coordinates, which is the same space `entity.position` is already in here.
     */
    explored?: Set<string> | null;
    /** How high each cell lies (`Room.heights`), `[y][x]` as `cells`: hills are lighter. */
    heights?: number[][];
}

/**
 * One RGBA byte run, one pixel per cell.
 *
 * People are painted last and over everything, because where they are is the question the
 * minimap is most often being asked. A downed hostile is not drawn: it is no longer a thing to
 * avoid, and leaving it red would send the player back across the floor for a corpse.
 */
export const renderLocalMap = (source: LocalMapSource): {
    pixels: Uint8ClampedArray;
    width: number;
    height: number;
} => {
    const height = source.cells.length;
    const width = source.cells[0]?.length ?? 0;
    const pixels = new Uint8ClampedArray(Math.max(0, width * height * 4));

    const seen = (x: number, y: number): boolean =>
        !source.explored || source.explored.has(`${x},${y}`);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const [r, g, b] = seen(x, y)
                ? atHeight(rgb(colourAt(source.cells[y]?.[x])), levelIn(source.heights, x, y))
                : rgb(UNSEEN_COLOUR);
            const at = (y * width + x) * 4;
            pixels[at] = r;
            pixels[at + 1] = g;
            pixels[at + 2] = b;
            pixels[at + 3] = 255;
        }
    }

    const paint = (position: Position, colour: string): void => {
        if (position.x < 0 || position.y < 0 || position.x >= width || position.y >= height) return;
        /* Nobody is drawn standing on ground the party cannot see. */
        if (!seen(position.x, position.y)) return;
        const [r, g, b] = rgb(colour);
        const at = (position.y * width + position.x) * 4;
        pixels[at] = r;
        pixels[at + 1] = g;
        pixels[at + 2] = b;
        pixels[at + 3] = 255;
    };

    source.entities.forEach(entity => {
        if (source.partyIds.has(entity.id)) return;
        if (entity.incapacitated) return;
        paint(entity.position, HOSTILE_COLOUR);
    });

    source.entities.forEach(entity => {
        if (!source.partyIds.has(entity.id)) return;
        paint(entity.position, PARTY_COLOUR);
    });

    return { pixels, width, height };
};

/**
 * A map of many rooms as one sheet of cells — a base, which is a room for every chunk — with the
 * corner it starts at, so map positions can be put on it.
 *
 * With `around` and a window size, only that much of it, centred on `around` as the overland's
 * minimap is on the party (`MiniMap.windowAround`): a base grows without limit, and a minimap of
 * all of it would shrink to nothing. Cells outside every room are `void`.
 */
export const stitchRooms = (
    instance: MapInstance,
    templates: Map<string, { cells: RoomCell[][]; heights?: number[][] }>,
    view?: { around: Position; width: number; height: number }
): { cells: RoomCell[][]; heights?: number[][]; origin: Position } => {
    const placed = instance.rooms
        .map(room => ({ origin: room.origin, cells: templates.get(room.roomTemplateId)?.cells, heights: templates.get(room.roomTemplateId)?.heights }))
        .filter((one): one is { origin: Position; cells: RoomCell[][]; heights: number[][] | undefined } => one.cells !== undefined && one.cells.length > 0);
    if (placed.length === 0) return { cells: [], origin: { x: 0, y: 0 } };

    let minX = Math.min(...placed.map(one => one.origin.x));
    let minY = Math.min(...placed.map(one => one.origin.y));
    let maxX = Math.max(...placed.map(one => one.origin.x + one.cells[0].length - 1));
    let maxY = Math.max(...placed.map(one => one.origin.y + one.cells.length - 1));
    if (view) {
        const width = Math.min(view.width, maxX - minX + 1);
        const height = Math.min(view.height, maxY - minY + 1);
        const left = Math.max(minX, Math.min(maxX - width + 1, view.around.x - Math.floor(width / 2)));
        const top = Math.max(minY, Math.min(maxY - height + 1, view.around.y - Math.floor(height / 2)));
        minX = left;
        minY = top;
        maxX = left + width - 1;
        maxY = top + height - 1;
    }

    const empty: RoomCell = { type: 'void', walkable: false };
    const cells: RoomCell[][] = Array.from({ length: maxY - minY + 1 }, () => Array.from({ length: maxX - minX + 1 }, () => empty));
    const heights = placed.some(one => one.heights) ? cells.map(row => row.map(() => 0)) : undefined;
    placed.forEach(({ origin, cells: own, heights: levels }) => own.forEach((row, y) => row.forEach((cell, x) => {
        const at = { x: origin.x + x - minX, y: origin.y + y - minY };
        if (at.y < 0 || at.y >= cells.length || at.x < 0 || at.x >= cells[0].length) return;
        cells[at.y][at.x] = cell;
        if (heights) heights[at.y][at.x] = levelIn(levels, x, y);
    })));
    return { cells, ...(heights ? { heights } : {}), origin: { x: minX, y: minY } };
};
