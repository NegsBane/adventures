/**
 * Procedural settlements.
 *
 * Every city in the world loaded the same hand-authored town square until now. This builds
 * one per location instead, seeded from the location so a town is always the same town
 * (ADR-005). Follows the pattern `DungeonGeneration` established: build a `Room` template,
 * then a `MapInstance` referencing it. The template is read-only once built (ADR-004).
 *
 * ## This generator does not draw buildings
 *
 * It used to, and that was the problem. However irregular the wall and the street grid got,
 * an inn was still a hollow rectangle with a door in one side, and the shape of an inn is
 * part of what an inn *is*.
 *
 * Buildings are now **elements**: ordinary rooms in `rooms.json`, marked `Room.element`,
 * read out of storage through an `ElementLibrary`. The generator stamps them; it does not
 * design them. That is what makes a design something a player can open and tweak, and a new
 * kind of building something a player can draw rather than something that needs a code
 * change. See `room-editor/utils/Elements.ts` for what that costs.
 *
 * ## The town around them
 *
 * - **Size** comes from a population (`TownSizes`), and the extent is *measured* around the
 *   sites the plot stream produced rather than chosen in advance — see `town/PlotStream.ts`.
 * - **Shape** is a seeded irregular outline, star-shaped about the nucleus so it cannot lobe
 *   into bays the party has to walk round, and fitted to enclose every building.
 * - **What gets built** comes from need rather than a lottery (`town/Pressure.ts`), biased by
 *   the land (`world/utils/SettlementTraits.ts`) and by which quarter a site falls in
 *   (`town/Districts.ts`).
 * - **Ground** is three surfaces: the biome's verge (grass, sand, snow, rubble) by default,
 *   paving where the buildings are, and floorboards only indoors.
 * - **The edge** is masonry with gates if the tier is walled, and an open field boundary you
 *   can cross in any direction if it is not. Beyond it is nothing at all — `void` — rather
 *   than the acre of solid rock a rectangular map used to bury a town in.
 *
 * ## Charter notes
 *
 * - **Never a maze.** Sites keep a street's width of open ground from each other, and a final
 *   pass floods from the entry and seals anything it could not reach — so "every cell is
 *   reachable" is an invariant of the output rather than an argument about the construction.
 * - **Safe ground.** No `spawn_point` markers are placed. A settlement is where you regroup.
 * - **Discovery, not menus.** Companions are found by walking up to people, using the same
 *   `npc_location` marker as anywhere else.
 */

import { Room, RoomCell, CellType, CELL_TYPES, Position } from '../../room-editor/types/Room';
import { ElementLibrary, ElementDesign, buildElementLibrary } from '../../room-editor/utils/Elements';
import { MapInstance, Connection } from '../../world/types/World';
import { Biome } from '../../world/types/Biome';
import { Rng } from '../../../shared/utils/Rng';
import { FactionId, FACTIONS } from '../../factions/types/Faction';
import {
    SettlementTraits, deriveTraits, favourFor
} from '../../world/utils/SettlementTraits';
import {
    TownPart, TOWN_PARTS, TOWN_PARTS_BY_ID, TownCategory, designQuery
} from './TownElements';
import { kinOf } from './town/Families';
import { layRoads, DOORSTEP } from './town/Roads';
import {
    District, districtFavour, categoryForSite
} from './town/Districts';
import {
    PlotSite, PlotShape, streamPlots, bounds, plotsFor, populationAt
} from './town/PlotStream';
import {
    pressureFor, wantedCount, meetsRequirements, missingServices,
    ESSENTIAL_SERVICES, GUARANTEE_FROM
} from './town/Pressure';
import {
    TownSize, pickTownSize, TOWN_SIZES_BY_ID, sizeFor, areaFor, MAP_BUDGET,
    MAX_TOWN_WIDTH, MAX_TOWN_HEIGHT
} from './TownSizes';
import { TownTheme, themeFor, favour } from './TownThemes';
import { BUILT_IN_ELEMENTS } from './town/BuiltInElements';
import { lightStreets } from './town/Lamps';
import { raiseGround } from './town/Relief';
import { drawnTogether, openLanes } from './town/Close';
import { furnishLodging, LODGING_ROLES } from './town/Furnish';

/**
 * The library used when a caller has none.
 *
 * Exists so tests, tools and any code path that has not yet been threaded through storage
 * still generate a real town. The running game passes the player's own library instead, which
 * is the whole point of the exercise.
 */
export const BUILT_IN_LIBRARY: ElementLibrary = buildElementLibrary(BUILT_IN_ELEMENTS, 'town');

/**
 * The largest a settlement can be.
 *
 * Kept as exports because things that size buffers or assert bounds need a ceiling, and
 * because a town no longer *has* one width — it has a population, its extent is measured
 * around what that population built, and `TownSizes.CANVAS_HEADROOM` is how far past the
 * target that measurement may land. Step 8 of the plan splits larger settlements into
 * district maps and lifts the clamp that keeps this reachable.
 */
export const CITY_WIDTH = MAX_TOWN_WIDTH;
export const CITY_HEIGHT = MAX_TOWN_HEIGHT;

/**
 * How towns are laid out now. A town is made again from its seed whenever it is loaded, so a change
 * to the generator would change a town somebody has been in: whatever a newer version adds is asked
 * for by its number (`CityOptions.layout`), and a map keeps the number it was first made with
 * (`MapInstance.layout`).
 *
 * - **1**, or none: level ground everywhere, and a few people on the streets.
 * - **2**: hills and terraces with stairs (`town/Relief.ts`), livelier streets, and beds where
 *   rooms are let (`town/Furnish.ts`).
 * - **3**: the same buildings on less than half the ground, with lanes through what lies between
 *   them (`town/Close.ts`), and maps of a town's quarters that are smaller by as much.
 */
export const TOWN_LAYOUT = 3;

/** Narrowest open ground between plots. */
const STREET = 2;

/*
 * `PAVED_REACH` was here — how far paving spread from a plot before the ground went back to the
 * biome's verge. It is `DOORSTEP` in `town/Roads.ts` now, it is one rather than three, and it
 * measures from the **building** rather than the plot. See the note where `pave` used to be.
 */

/**
 * Clearance kept between the outermost plots and the town's boundary.
 *
 * One cell is enough and two is too many. The boundary ring is exactly the outermost cells
 * of the footprint, so a plot with one clear cell all round it cannot contain a ring cell —
 * which is what stops the town wall from being drawn through somebody's kitchen. Two cells
 * looked safer and emptied the small tiers, where four columns of clearance is most of the
 * town.
 */
const EDGE_MARGIN = 1;

/** How far an island's pier runs out past its rim: the planks over the water, then the way off. */
const PIER_REACH = 3;

interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * A site, and which part of town it is in.
 *
 * `district` is null for a plot placed without regard to any of them, which is most of
 * them — a town is mostly houses and the houses go between everything else.
 */
interface Plot extends Rect {
    district: TownCategory | null;
    /** How far out this sits, from the plot stream. Decides the quarter — see below. */
    ring: number;
}

/* ---- The outline -------------------------------------------------------- */

interface Footprint {
    /** Whether a cell is inside the town's boundary. */
    contains(x: number, y: number): boolean;
    centre: Position;
}


/**
 * The town's outline: an ellipse with a seeded wobble.
 *
 * Deliberately expressed as *radius as a function of angle* rather than as noise over the
 * plane. Noise would give a prettier coastline and an unusable town — islands, isthmuses and
 * bays that the party cannot walk between. A radial boundary cannot do any of that: it is
 * star-shaped about the centre by construction, so every point inside it has a straight line
 * of open ground back to the middle before anything is built on it.
 */
const townFootprint = (
    rng: Rng,
    size: TownSize,
    centre: Position,
    plots: Rect[]
): Footprint => {
    /*
     * Small amplitudes, because the wobble only ever adds.
     *
     * The old outline wobbled either side of a fixed radius and could afford to be generous. This
     * one starts at the radius that contains every building and can only push outward, so three
     * waves at the old amplitude reached half again as far and swallowed the whole rectangle —
     * the town filled its map corner to corner and there was no outside left.
     */
    const waves = [2, 3, 5].map(frequency => ({
        frequency,
        amplitude: rng.float(0.02, 0.05),
        phase: rng.float(0, Math.PI * 2)
    }));

    // A margin of two keeps the whole outline inside the grid, so the border of the template
    // is always empty and the town never touches the edge of its own map.
    const halfWidth = size.width / 2 - 2;
    const halfHeight = size.height / 2 - 2;

    const reach = (x: number, y: number) =>
        Math.hypot((x - centre.x) / halfWidth, (y - centre.y) / halfHeight);

    /*
     * The outline has to contain what was already built inside it.
     *
     * Before Step 6 the boundary came first and plots were rejected for falling outside it. Now
     * the plots come first — they are a stream that cannot be allowed to know how big the town
     * is — so the boundary is measured to fit round them. This is the furthest any corner of any
     * building reaches, and the outline never goes inside it.
     */
    const built = plots.reduce((furthest, plot) => Math.max(
        furthest,
        reach(plot.x - EDGE_MARGIN, plot.y - EDGE_MARGIN),
        reach(plot.x + plot.width + EDGE_MARGIN, plot.y - EDGE_MARGIN),
        reach(plot.x - EDGE_MARGIN, plot.y + plot.height + EDGE_MARGIN),
        reach(plot.x + plot.width + EDGE_MARGIN, plot.y + plot.height + EDGE_MARGIN)
    ), 0.25);

    /*
     * Wobble outward only.
     *
     * The old outline wobbled either side of a fixed radius, which is prettier and would now cut
     * corners off buildings on the edge of town. Adding only ever pushes the boundary away from
     * them, so containment is guaranteed by construction rather than checked afterwards.
     */
    const radiusAt = (angle: number): number => {
        const wobble = waves.reduce(
            (sum, wave) => sum + wave.amplitude * (1 + Math.sin(angle * wave.frequency + wave.phase)) / 2,
            0
        );
        /*
         * Not clamped to the inscribed ellipse, on purpose.
         *
         * The map is the box around a disc of sites, and a site that is well out along both axes
         * has a normalised radius a little over one — so capping the outline at the inscribed
         * ellipse cut the corner off exactly the buildings the boundary was measured to contain.
         * `contains` already keeps a void border round the grid, which is what the cap was
         * really for.
         */
        return built * (1 + wobble);
    };

    return {
        centre,
        contains: (x, y) => {
            if (x < 1 || y < 1 || x >= size.width - 1 || y >= size.height - 1) return false;
            const radius = reach(x, y);
            if (radius === 0) return true;
            return radius <= radiusAt(Math.atan2((y - centre.y) / halfHeight, (x - centre.x) / halfWidth));
        }
    };
};

/**
 * The town's ground, and nothing outside it.
 *
 * Outside the outline is `void` rather than `wall`. A rectangular map filled its corners with
 * solid rock, which drew as an acre of brown masonry with a settlement embedded in it — the
 * town looked like a cave system with a village in the middle. `void` draws as nothing, so
 * what is on screen is the town and the ground it stands on.
 */
const openGrid = (footprint: Footprint, size: TownSize, theme: TownTheme): RoomCell[][] =>
    Array.from({ length: size.height }, (_, y) =>
        Array.from({ length: size.width }, (_, x): RoomCell =>
            footprint.contains(x, y)
                ? { type: theme.verge, walkable: true }
                : { type: 'void', walkable: false })
    );

/* ---- Where the plots go ------------------------------------------------- */


/**
 * Where the buildings go: the first N sites of the settlement's own plot stream.
 *
 * This has been four things, and the last change is a different *kind* of change.
 *
 * A fixed grid clipped to the outline emptied the town. Horizontal bands fixed that and made
 * a town read as strips broken into fields. Rejection-sampled scatter fixed *that* and gave a
 * settlement no history at all: every plot was drawn against the same final population, so a
 * town of eighty people and the same town at eight hundred had nothing in common.
 *
 * Step 6 replaces the sampling with an **ordered stream** (`town/PlotStream.ts`). Sites come
 * out nearest-the-nucleus first, each one depends on the seed and its own index and nothing
 * else, and population decides only where to stop reading. That one restriction is what makes
 * a larger settlement *contain* the smaller one rather than replace it.
 *
 * ## Why this cannot strand anyone
 *
 * Every site keeps `STREET` cells of open ground from every other, and the outline is measured
 * to enclose them all with `EDGE_MARGIN` to spare — so the ground between them is one connected
 * web with a ring around the outside, and the wall, when there is one, never cuts through a
 * building. `sealUnreachable` at the end is the backstop for anything a player's own oversized
 * design manages to close off.
 */
const CANVAS_MARGIN = 3;

/** Odd, so the nucleus is a cell rather than the crack between four. */
const odd = (value: number): number => {
    const whole = Math.max(9, Math.round(value));
    return whole % 2 === 0 ? whole + 1 : whole;
};

interface Frame {
    width: number;
    height: number;
    /** Where nucleus-relative (0, 0) landed on this grid. */
    nucleus: Position;
}

/**
 * The grid a set of sites needs, and where the settlement's origin falls on it.
 *
 * Taken over *whichever* sites it is handed, which is the whole of what Step 8 needed from the
 * geometry: a quarter of a city is framed round its own ground exactly as a village is framed
 * round all of it, and neither knows the other exists.
 */
const frameFor = (sites: PlotSite[]): Frame => {
    const box = bounds(sites, CANVAS_MARGIN);
    const width = odd(box.right - box.left);
    const height = odd(box.bottom - box.top);

    // Centre what was measured inside what was rounded up to, so the margin stays even.
    return {
        width,
        height,
        nucleus: {
            x: Math.round(-box.left + (width - (box.right - box.left)) / 2),
            y: Math.round(-box.top + (height - (box.bottom - box.top)) / 2)
        }
    };
};

/** Put nucleus-relative sites onto a framed grid. */
const placeSites = (sites: PlotSite[], nucleus: Position): Plot[] =>
    sites.map(site => ({
        x: site.x + nucleus.x,
        y: site.y + nucleus.y,
        width: site.width,
        height: site.height,
        ring: site.ring,
        district: categoryForSite(site.ring, site.index)
    }));

/**
 * Every site the settlement stands on, in the order it built them.
 *
 * `reserved` shapes the first few so that a settlement always has ground for the services it may
 * come to owe. It is passed for *every* settlement regardless of size — a camp never reads far
 * enough to reach those indices — because a reservation that depended on what this particular
 * settlement owed would depend on its population, and site four would change when the town grew.
 */
const sitesFor = (
    seed: number,
    size: TownSize,
    reserved: PlotShape[],
    close: boolean
): PlotSite[] => {
    const sites = streamPlots(seed, plotsFor(size.population), STREET, reserved);
    return close ? drawnTogether(sites) : sites;
};

/**
 * How a settlement is cut into maps.
 *
 * A **tiling**, centred on the nucleus, one map to a tile. Tried as angular wedges first and that
 * was wrong for a reason worth writing down: a map is a rectangle, and the bounding box of a
 * sixty-degree wedge of a city is very nearly the bounding box of the whole city. Seven quarters
 * came out at two hundred and eighty cells across apiece, every one of them mostly empty, and the
 * budget the split exists to respect was broken worse by splitting than by not.
 *
 * A tile's bounding box *is* its area, which is the only shape that has that property, so the
 * budget holds by construction.
 *
 * Centred rather than cornered so that tile zero is the middle of town. A settlement that fits on
 * one map therefore lands wholly inside one tile instead of straddling four.
 *
 * ## Divided evenly, not cut to a fixed size
 *
 * The tiles were a fixed size, centred on the nucleus. A town a little larger than one tile then
 * came out as a full core with a sliver on every side: a Large Town of five maps, four of them
 * strips thirty cells deep with a building or two in each, and a city whose Northwest Quarter was
 * one house. Reported from the town map, which made every sliver visible at once.
 *
 * So the town's extent is now divided into as few tiles as fit (`TILE_WIDTH` and `TILE_HEIGHT` are
 * the *largest* a tile may be), of equal size. A town 260 cells across is two quarters of 130,
 * not one of 194 and two slivers. What is still thin after that — the corner of a round town,
 * which a rectangle cuts badly — is folded into its neighbours where it fits (`quartersOf`).
 */
/**
 * A tile is smaller than a map by what can hang over its edge.
 *
 * A site is assigned to a tile by its *centre*, so a building on the boundary reaches half its
 * width into the next one — and the canvas measured round a tile then adds the margin on top. A
 * tile the full size of a map therefore produces a map a good deal larger than a map.
 */
const TILE_OVERHANG_X = 24;
const TILE_OVERHANG_Y = 20;

const TILE_WIDTH = MAX_TOWN_WIDTH - TILE_OVERHANG_X;
const TILE_HEIGHT = MAX_TOWN_HEIGHT - TILE_OVERHANG_Y;

/**
 * A town that stands close is cut into smaller tiles: as many quarters as it had, each on so much less
 * ground. A map holds as many houses as can be drawn at once (`live-world/utils/Homes.ts`), so a
 * larger one would have bare ground again.
 */
const CLOSE_TILE = { width: 118, height: 90 };
/**
 * And its core has all the ground around the square, this far each way. Where a town is two tiles
 * across their seam runs through its middle: the square then stood alone in a corner of the core with
 * the next quarter's walls around it, and was filled in as ground nobody can reach.
 */
const CORE = { x: 20, y: 16 };

/** How a settlement's extent is divided, in nucleus-relative cells. */
interface Tiling {
    left: number;
    top: number;
    /** One tile's size: the span divided evenly, never more than `TILE_WIDTH` × `TILE_HEIGHT`. */
    width: number;
    height: number;
    across: number;
    down: number;
    /** The column and row the nucleus is in, which become tile 0, 0. */
    zeroX: number;
    zeroY: number;
    /** How far around the middle all ground is the core's, whatever tile it lies in. */
    core?: Position;
}

const centreOf = (site: PlotSite): Position => ({
    x: site.x + site.width / 2,
    y: site.y + site.height / 2
});

const tilings = new WeakMap<PlotSite[], Tiling>();

/** The tiling for a settlement's sites. Pure in them, and remembered per list: `close` is said by whoever asks first (`quartersOf`). */
const tilingFor = (sites: PlotSite[], close = false): Tiling => {
    const known = tilings.get(sites);
    if (known) return known;

    const centres = sites.map(centreOf);
    const left = Math.min(0, ...centres.map(at => at.x));
    const right = Math.max(0, ...centres.map(at => at.x));
    const top = Math.min(0, ...centres.map(at => at.y));
    const bottom = Math.max(0, ...centres.map(at => at.y));

    const across = Math.max(1, Math.ceil((right - left) / (close ? CLOSE_TILE.width : TILE_WIDTH)));
    const down = Math.max(1, Math.ceil((bottom - top) / (close ? CLOSE_TILE.height : TILE_HEIGHT)));
    const width = Math.max(1, (right - left) / across);
    const height = Math.max(1, (bottom - top) / down);

    const column = (x: number) => Math.max(0, Math.min(across - 1, Math.floor((x - left) / width)));
    const row = (y: number) => Math.max(0, Math.min(down - 1, Math.floor((y - top) / height)));

    const tiling = { left, top, width, height, across, down, zeroX: column(0), zeroY: row(0), ...(close && across * down > 1 ? { core: CORE } : {}) };
    tilings.set(sites, tiling);
    return tiling;
};

/** Which tile a site falls in, numbered from the one the nucleus is in. */
const tileOf = (site: PlotSite, tiling: Tiling): { tx: number; ty: number } =>
    tileAt(centreOf(site), tiling);

/** Which tile a point falls in, numbered from the one the nucleus is in. */
const tileAt = (at: Position, tiling: Tiling): { tx: number; ty: number } => {
    if (tiling.core && Math.abs(at.x) <= tiling.core.x && Math.abs(at.y) <= tiling.core.y) return { tx: 0, ty: 0 };
    const column = Math.max(0, Math.min(tiling.across - 1, Math.floor((at.x - tiling.left) / tiling.width)));
    const row = Math.max(0, Math.min(tiling.down - 1, Math.floor((at.y - tiling.top) / tiling.height)));
    return { tx: column - tiling.zeroX, ty: row - tiling.zeroY };
};

type Tile = { tx: number; ty: number };

/**
 * The fewest sites a tile needs to be a quarter of its own, if its buildings can go elsewhere.
 *
 * Any tile holding even one building used to be a map: a city came out with a Northwest Quarter
 * that was one house and a wall round it, reached by its own street, with nothing in it worth the
 * walk. Reported with the town map open on exactly that. A tile with fewer sites than this is
 * folded into the quarters beside it — but only when they still fit on a map afterwards
 * (`MAX_TOWN_WIDTH`, `MAX_TOWN_HEIGHT`). Folding unconditionally drew a Large Town as one map
 * 261 cells across, against a ceiling of 218, so a thin tile that cannot be absorbed stays a
 * quarter.
 */
export const MIN_QUARTER_SITES = 8;

/** The kept tile whose middle is nearest a site, for a site whose own tile was folded away. */
const nearestTile = (at: Position, tiles: Tile[], tiling: Tiling): number => {
    const { x: cx, y: cy } = at;
    let best = 0;
    let bestReach = Infinity;
    tiles.forEach((other, index) => {
        const middleX = tiling.left + (other.tx + tiling.zeroX + 0.5) * tiling.width;
        const middleY = tiling.top + (other.ty + tiling.zeroY + 0.5) * tiling.height;
        const reach = (middleX - cx) ** 2 + (middleY - cy) ** 2;
        if (reach < bestReach) {
            bestReach = reach;
            best = index;
        }
    });
    return best;
};

/** Which of `tiles` a site is drawn on: its own, or the nearest when its own is not kept. */
const tileIndexOf = (site: PlotSite, tiles: Tile[], tiling: Tiling): number =>
    tileIndexAt(centreOf(site), tiles, tiling);

/** The same for a point: the quarter whose share of the town it lies on. */
const tileIndexAt = (at: Position, tiles: Tile[], tiling: Tiling): number => {
    const tile = tileAt(at, tiling);
    const found = tiles.findIndex(other => other.tx === tile.tx && other.ty === tile.ty);
    return found >= 0 ? found : nearestTile(at, tiles, tiling);
};

/**
 * Which quarter owns each cell of one quarter's map: whose building it is under, else whose
 * share of the town it lies on. See where it is used in `generateCityLevel`.
 *
 * A building claims its doorstep too (`DOORSTEP`), so the paving round a house on a seam is the
 * house's quarter's, and a seam never runs between a door and the street in front of it.
 * Rasterised once per map, over this map's own grid only.
 */
const quarterOwner = (
    sites: PlotSite[],
    tiles: Tile[],
    layout: Frame,
    size: { width: number; height: number }
): ((x: number, y: number) => number) => {
    const tiling = tilingFor(sites);
    const owned = new Int16Array(size.width * size.height).fill(-1);

    sites.forEach(site => {
        const left = site.x + layout.nucleus.x - DOORSTEP;
        const top = site.y + layout.nucleus.y - DOORSTEP;
        const right = left + site.width + DOORSTEP * 2;
        const bottom = top + site.height + DOORSTEP * 2;
        if (right < 0 || bottom < 0 || left >= size.width || top >= size.height) return;

        const quarter = tileIndexOf(site, tiles, tiling);
        for (let y = Math.max(0, top); y < Math.min(size.height, bottom); y++) {
            for (let x = Math.max(0, left); x < Math.min(size.width, right); x++) {
                owned[y * size.width + x] = quarter;
            }
        }
    });

    return (x, y) => {
        if (x < 0 || y < 0 || x >= size.width || y >= size.height) return -1;
        const claimed = owned[y * size.width + x];
        if (claimed >= 0) return claimed;
        return tileIndexAt({ x: x - layout.nucleus.x, y: y - layout.nucleus.y }, tiles, tiling);
    };
};

/** Whether every quarter drawn from these tiles still fits on a map. */
const allFit = (sites: PlotSite[], tiles: Tile[], tiling: Tiling): boolean =>
    tiles.every((_, index) => {
        if (!sites.some(site => tileIndexOf(site, tiles, tiling) === index)) return true;
        const frame = quarterFrame(sites, tiles, index);
        return frame.width <= MAX_TOWN_WIDTH && frame.height <= MAX_TOWN_HEIGHT;
    });

/**
 * The grid one quarter is drawn on: round its buildings **and** its whole share of the town.
 *
 * Framed round its buildings alone, a quarter's map stopped wherever its last building did, and
 * where its neighbour's did the same there was ground belonging to nobody — a black strip down
 * the middle of the town on the town map. Each tile the quarter owns (its own, and any thin one
 * folded into it) is taken to the edge of the settlement on its outer sides, and the frame is
 * drawn round all of it. A settlement of one map is framed as it always was.
 */
const quarterFrame = (sites: PlotSite[], tiles: Tile[], index: number): Frame => {
    const tiling = tilingFor(sites);
    const mine = sites.filter(site => tileIndexOf(site, tiles, tiling) === index);
    if (tiles.length <= 1) return frameFor(mine.length > 0 ? mine : sites);

    const town = bounds(sites, CANVAS_MARGIN);
    const corners: PlotSite[] = [];
    if (tiling.core && tiles[index].tx === 0 && tiles[index].ty === 0) corners.push(
        { ...sites[0], x: -tiling.core.x, y: -tiling.core.y, width: 0, height: 0 },
        { ...sites[0], x: tiling.core.x, y: tiling.core.y, width: 0, height: 0 }
    );
    for (let row = 0; row < tiling.down; row++) {
        for (let column = 0; column < tiling.across; column++) {
            const left = tiling.left + column * tiling.width;
            const top = tiling.top + row * tiling.height;
            const middle = { x: left + tiling.width / 2, y: top + tiling.height / 2 };
            if (tileIndexAt(middle, tiles, tiling) !== index) continue;

            const x0 = column === 0 ? town.left : left;
            const x1 = column === tiling.across - 1 ? town.right : left + tiling.width;
            const y0 = row === 0 ? town.top : top;
            const y1 = row === tiling.down - 1 ? town.bottom : top + tiling.height;
            corners.push(
                { ...sites[0], x: Math.floor(x0), y: Math.floor(y0), width: 0, height: 0 },
                { ...sites[0], x: Math.ceil(x1), y: Math.ceil(y1), width: 0, height: 0 }
            );
        }
    }

    return frameFor([...mine, ...corners]);
};

/**
 * The tiles a settlement actually occupies, the middle of town first.
 *
 * Sorted by distance from the nucleus so quarter zero is always the core — which is where the
 * party arrives, where the square is, and what everything else joins on to. Thin tiles are
 * folded into their neighbours where they fit (`MIN_QUARTER_SITES`), thinnest first.
 */
export const quartersOf = (sites: PlotSite[], close = false): Tile[] => {
    const tiling = tilingFor(sites, close);
    const seen = new Map<string, { tile: Tile; count: number }>();

    sites.forEach(site => {
        const tile = tileOf(site, tiling);
        const key = `${tile.tx},${tile.ty}`;
        const had = seen.get(key);
        seen.set(key, { tile, count: (had?.count ?? 0) + 1 });
    });

    let kept = [...seen.values()].map(one => one.tile);

    [...seen.values()]
        .filter(one => one.count < MIN_QUARTER_SITES && !(tiling.core && one.tile.tx === 0 && one.tile.ty === 0))
        .sort((a, b) => a.count - b.count || a.tile.ty - b.tile.ty || a.tile.tx - b.tile.tx)
        .forEach(thin => {
            if (kept.length <= 1) return;
            const without = kept.filter(tile => tile !== thin.tile);
            if (allFit(sites, without, tiling)) kept = without;
        });

    return kept.sort((a, b) =>
        (a.tx ** 2 + a.ty ** 2) - (b.tx ** 2 + b.ty ** 2)
        || a.ty - b.ty || a.tx - b.tx);
};

/** Which quarter a site belongs to, given the settlement's tiles. */
export const quarterOf = (
    sites: PlotSite[],
    at: number,
    tiles: Tile[]
): number => tileIndexOf(sites[at], tiles, tilingFor(sites));

/**
 * How many maps a settlement of this size is likely to need.
 *
 * An estimate from the ground it covers, for callers and tests that want the number without
 * generating the town. The real count comes from `quartersOf`, which knows where the buildings
 * actually landed.
 */
export const quartersFor = (population: number): number =>
    Math.max(1, Math.ceil(areaFor(population) / MAP_BUDGET));

const setCell = (
    cells: RoomCell[][],
    at: Position,
    type: CellType,
    placement?: RoomCell['placementType']
): void => {
    const row = cells[at.y];
    if (!row || !row[at.x]) return;
    row[at.x] = {
        type,
        /*
         * Read off the table rather than restated here.
         *
         * True of every type this generator currently writes, and a trap the moment it
         * writes another: water, a tree and a fence are none of them walls and none of them
         * walkable. The dungeon generator had the identical line and it *was* a bug there,
         * the day §10's materials arrived — rock, masonry and warped stone are all walls,
         * and every one came out walkable. Closed here before it costs the same day twice.
         */
        walkable: CELL_TYPES[type].walkable,
        ...(placement ? { placementType: placement } : {})
    };
};


/*
 * Paving used to be laid here, three cells out from every **plot**, before anything was
 * stamped — on the reasoning that adjacent aprons would overlap and the lanes between
 * buildings would join up on their own.
 *
 * They did join up. They joined up into a single paved slab with buildings standing in it.
 * A plot is larger than the building that goes on it, and three cells beyond that in every
 * direction is most of the gap to the next plot, so "the lanes" were whatever verge the paving
 * happened not to reach. A third of every settlement came out paved, which is why the streets
 * that were drawn on top of it — rings then, lanes now — could not be seen at all.
 *
 * There is no need for it now that streets are laid deliberately: `town/Roads.ts` puts a
 * doorstep round each building that was **actually drawn**, rather than round the plot it might
 * have filled, and joins them with lanes that go somewhere.
 */

/**
 * Stamp an element onto the map.
 *
 * A `void` cell in the element leaves the ground alone, which is what lets a building be
 * L-shaped or have a yard bitten out of a corner — the leftover cells keep whatever was
 * already there, so the garden behind a house is grass without anybody drawing grass.
 *
 * The occupant's trade is applied here as a fallback. Built-in elements already carry it, but
 * a design a player draws will have a bare `npc_location` on it, and somebody standing in a
 * smithy should speak as a smith without the player having to know that.
 *
 * ## And somebody is put there when the drawing forgot to
 *
 * The fallback above only fires when the design **has** an `npc_location`, and measuring forty
 * generated settlements said that is not something to rely on: of the seventy-eight trades that
 * offer the player a service, **forty-nine never had a person standing in them in any town** —
 * including every specialist worth walking to. A cutler was built, took a plot, painted a
 * shopfront, and had nobody behind the counter.
 *
 * It is not a missing glyph in the catalogue — nearly every drawing carries an `@`. It is that a
 * plot takes whichever design *fits*, and the small ones often have no cell to spare for the
 * occupant. So the building exists, the part knows its trade, and the trade is written on
 * nothing.
 *
 * A part that declares a role is a part with somebody in it. Where the drawing said so, that
 * stands; where it did not, the middlemost free cell inside becomes the counter. Which is the
 * argument the fallback above already makes, carried one step further: the player should not
 * have to know which drawing their fletcher happened to get.
 */
const stamp = (
    cells: RoomCell[][],
    design: Room,
    at: Position,
    role?: string
): Position[] => {
    const painted: Position[] = [];
    let occupied = false;

    design.cells.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.type === 'void') return;

        const target = { x: at.x + x, y: at.y + y };
        const targetRow = cells[target.y];
        if (!targetRow || !targetRow[target.x]) return;

        /*
         * The **building** decides the trade, not the drawing it borrowed.
         *
         * This used to skip a cell whose design already named a role, and that reads as
         * caution — leave what the author wrote alone. It was the bug. Designs are shared
         * across a *family*: a cutler, a tinker and a cheesemonger all draw from the
         * workshop pool, and every shipped design has its author's trade baked into its `@`
         * by `BuiltInElements`. So a cutler that borrowed a mason's drawing put a **mason**
         * behind the counter, and the guard is what stopped its own trade being written.
         *
         * Measured across forty settlements: forty-nine of the seventy-eight trades that
         * offer a service never once had somebody of that trade standing in them. The
         * specialists were hit hardest, because a specialist is rare and therefore almost
         * never gets one of its own few drawings — the armourer had a person 13 times, the
         * cutler, the fletcher, the bowyer and the ironmonger never.
         *
         * The part is the more specific fact and it wins. A drawing is a floor plan; what
         * the building *is* was decided by the settlement.
         */
        const needsRole = cell.placementType === 'npc_location' && role !== undefined;

        if (cell.placementType === 'npc_location') occupied = true;

        targetRow[target.x] = {
            ...cell,
            ...(needsRole ? { properties: { ...(cell.properties ?? {}), role } } : {})
        };
        painted.push(target);
    }));

    if (role !== undefined && !occupied) {
        /*
         * The middlemost free cell, which is where a counter goes.
         *
         * Free means walkable and carrying no marker of its own: a chest, a trap or a spawn
         * point is something the drawing decided, and putting a person on top of one would
         * take the other away. Middlemost, because the edge of a building is its doorway and
         * its walls — somebody standing in a doorway reads as somebody leaving.
         */
        const free = painted.filter(one => {
            const cell = cells[one.y]?.[one.x];
            return cell !== undefined && cell.walkable && !cell.placementType;
        });

        if (free.length > 0) {
            const middle = {
                x: free.reduce((total, one) => total + one.x, 0) / free.length,
                y: free.reduce((total, one) => total + one.y, 0) / free.length
            };

            const post = free.reduce((best, one) =>
                Math.abs(one.x - middle.x) + Math.abs(one.y - middle.y)
                    < Math.abs(best.x - middle.x) + Math.abs(best.y - middle.y)
                    ? one : best);

            cells[post.y][post.x] = {
                ...cells[post.y][post.x],
                placementType: 'npc_location',
                properties: { ...(cells[post.y][post.x].properties ?? {}), role }
            };
        }
    }

    return painted;
};

/**
 * Seal anything the party could not reach from the entry.
 *
 * An earlier generator argued connectivity from its construction. An irregular outline
 * crossed with an irregular lattice and a library of hand-drawn buildings — one of which a
 * player may have edited five minutes ago — does not admit that argument, so the guarantee is
 * made directly: flood from the entry and turn every walkable cell the flood missed into
 * solid ground.
 *
 * Four-directional on purpose. Movement may allow diagonals, and a four-connected result is
 * eight-connected too — so sealing conservatively can only ever leave a town *more* crossable
 * than the check requires, never less.
 */
/**
 * How much cut-off ground is worth cutting a door for.
 *
 * Four cells: the least that can be a room rather than a nook. Below it the answer is
 * still to fill in — a single cell behind a hedge is scenery, and putting a doorway
 * through a wall to reach it would be stranger than the wall.
 */
const WORTH_A_DOOR = 4;

/** How many doors one map may be given. A bound, not a budget; it is rarely reached. */
const BREACHES = 6;

const sealUnreachable = (cells: RoomCell[][], from: Position): void => {
    const key = (x: number, y: number) => `${x},${y}`;

    const around = (at: Position): Position[] => [
        { x: at.x + 1, y: at.y },
        { x: at.x - 1, y: at.y },
        { x: at.x, y: at.y + 1 },
        { x: at.x, y: at.y - 1 }
    ];

    const reachable = (): Set<string> => {
        const seen = new Set<string>([key(from.x, from.y)]);
        const queue: Position[] = [from];

        while (queue.length > 0) {
            const at = queue.pop() as Position;
            around(at).forEach(next => {
                const id = key(next.x, next.y);
                if (seen.has(id)) return;
                const cell = cells[next.y]?.[next.x];
                if (!cell || !cell.walkable) return;
                seen.add(id);
                queue.push(next);
            });
        }

        return seen;
    };

    /** Everything walkable the flood did not find, grouped into the pieces it is in. */
    const stranded = (seen: Set<string>): Position[][] => {
        const counted = new Set<string>();
        const pieces: Position[][] = [];

        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!cell.walkable || seen.has(key(x, y)) || counted.has(key(x, y))) return;

            const piece: Position[] = [];
            const queue: Position[] = [{ x, y }];
            counted.add(key(x, y));

            while (queue.length > 0) {
                const at = queue.pop() as Position;
                piece.push(at);
                around(at).forEach(next => {
                    const id = key(next.x, next.y);
                    if (counted.has(id) || seen.has(id)) return;
                    if (cells[next.y]?.[next.x]?.walkable !== true) return;
                    counted.add(id);
                    queue.push(next);
                });
            }

            pieces.push(piece);
        }));

        return pieces;
    };

    /*
     * ---- A door before a wall ------------------------------------------------
     *
     * Filling in was the whole of this pass, and it is the right answer for a cell or
     * two of ground trapped behind a hedge. It is the wrong answer for a **room**,
     * and the difference is what the player sees: measured over 2,435 stamped
     * buildings, one came out with nothing walkable inside it — a boathouse whose
     * interior the flood could not reach, filled in and left standing as a solid
     * block of wall with the water and the barrels still embedded in it. Reported
     * exactly so: *a room they cannot enter because it is filled with impassable
     * stone*.
     *
     * So anything big enough to be a room is offered a doorway first. The cell cut is
     * one that already has open ground on one side and the cut-off piece on the
     * other — a wall one cell thick between the two — which is the only kind of
     * breach that can be made without knowing what the wall belongs to.
     *
     * It cannot make the map worse. Every cut turns something impassable into
     * something passable, so the flood after it reaches strictly more than the flood
     * before, and whatever is still cut off is filled in exactly as it always was.
     */
    let seen = reachable();

    for (let cut = 0; cut < BREACHES; cut++) {
        const rooms = stranded(seen).filter(piece => piece.length >= WORTH_A_DOOR);
        if (rooms.length === 0) break;

        const inside = new Set(rooms.flat().map(at => key(at.x, at.y)));

        let doorway: Position | null = null;
        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (doorway || cell.walkable) return;
            const sides = around({ x, y });
            if (!sides.some(one => seen.has(key(one.x, one.y)))) return;
            if (!sides.some(one => inside.has(key(one.x, one.y)))) return;
            doorway = { x, y };
        }));

        if (!doorway) break;

        /*
         * A door, rather than simply clearing the cell.
         *
         * It is nearly always a building wall being cut, and a gap in a wall reads as
         * damage where a door reads as the way in. On the rare occasion it is a fence
         * or a hedge a door is still the honest drawing: something put there to be
         * gone through.
         */
        const at: Position = doorway;
        cells[at.y][at.x] = { ...cells[at.y][at.x], type: 'door', walkable: true };
        seen = reachable();
    }

    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.walkable && !seen.has(key(x, y))) {
            row[x] = { type: 'wall', walkable: false };
        }
    }));
};

/** A part, the element used for it, and where it ended up. */
export interface PlacedPart {
    part: TownPart;
    design: ElementDesign;
    rect: Rect;
    /**
     * True for the one thing the settlement formed around — see §8.1.
     *
     * It is placed outside the plot stream, at the heart of the square rather than on a site, so
     * anything walking this list alongside `plots` has to know to skip it.
     */
    nucleus?: boolean;
}

export interface CityLevel {
    room: Room;
    /** Where the party arrives — just inside the main way in. */
    entry: Position;
    /** The open square, for anything that wants to place something central. */
    plaza: Rect;
    /** Plots that were built on, for tests and later faction work. */
    buildings: Rect[];
    /** Everything the town is made of, for tests and for describing a place. */
    parts: PlacedPart[];
    /** The quarters the town was laid out around, and where their centres fell. */
    districts: District[];
    /**
     * Where the settlement started, and the origin its plot stream is measured from.
     *
     * The map is measured around the sites, so the *grid* origin moves as a settlement grows
     * while the nucleus does not. Anything comparing two sizes of the same town has to subtract
     * this first — see the monotonicity tests.
     */
    nucleus: Position;
    /** The sites themselves, before anything was stamped on them. */
    plots: Rect[];
    /** Which quarter of its settlement this map is, and how many there are in all. */
    quarter: number;
    quarters: number;
    /** Every tile the settlement occupies, the core first. The whole map of the place. */
    tiles: Array<{ tx: number; ty: number }>;
    /** How big a settlement this is. */
    size: TownSize;
    /** Cells inside the boundary — the town's own area, not the grid's. */
    footprint: number;
}

/** What people look for by its name though it is no building. Nobody asks the way to a horse trough. */
const SOUGHT_OUTDOORS = new Set(['market_square', 'notice_board', 'fountain', 'graveyard', 'quay', 'pier', 'park', 'festival_ground', 'livestock_market']);

/** So many times the people of the first layout are on the streets since the second: two dozen in a town, and not eight. */
const LIVELIER = 2.6;
/** And as many as that in a town that is drawn together, whose maps are smaller by so much. */
const CLOSER = 1.7;

/** The roles that issue a Base Charter (`trade/utils/Services.ts`). */
export const CHARTER_ROLES = ['reeve', 'clerk', 'elder'];

export interface CityOptions {
    rng: Rng;
    name: string;
    difficulty?: number;
    /** Who holds the town. Changes how it is built, not merely what it is called. */
    faction?: FactionId;
    /** The land it stands on. Decides the ground and biases what gets built. */
    biome?: string;
    /** Force a tier by name. Left out, `population` decides; left out too, the seed does. */
    sizeId?: string;
    /**
     * How many people live here — the number everything else is derived from.
     *
     * Extent, plot count, how built-up it is and what the place is *called* all follow from
     * this one figure (`TownSizes`). The world carries it on every settlement; a caller
     * without one gets a draw from the seed, shaped by how far out the place is.
     */
    population?: number;
    /**
     * What kind of place this is. Left out, it is derived from the biome and the holder.
     *
     * The world carries one on every settlement (`WorldLocation.traits`) because only the
     * chunk generator knows the surrounding terrain. Deriving a fallback here means a
     * caller with nothing but a name and a seed still gets a town with character, rather
     * than the averaged-out one every caller used to get.
     */
    traits?: SettlementTraits;
    /**
     * Which quarter of a larger settlement to draw, if it has more than one.
     *
     * Left out, the core is drawn — so a caller that asks for a City and expects one map gets the
     * middle of it rather than a grid four times the size of the budget. `buildCityInstance` is
     * what asks for the rest.
     */
    quarter?: number;
    /**
     * Whether it stands on the coast or beside it (`WorldLocation.shore`) — which is what puts
     * a boatwright in its streets. See `BOATWRIGHT_BESIDE_COAST`.
     */
    shore?: 'on' | 'beside';
    /** Whether it stands on a river or beside one (`WorldLocation.river`): a river town keeps a boatwright too. */
    river?: 'on' | 'beside';
    /** Where the buildings come from. Defaults to the designs the game ships with. */
    library?: ElementLibrary;
    /** Which version of the layout to draw: that of the map somebody has been on. Left out, the newest (`TOWN_LAYOUT`). */
    layout?: number;
}

/**
 * Generate one settlement.
 *
 * @param difficulty Scales how built-up the town is and how large a tier it is likely to be.
 *                   It never gates anything.
 */
/**
 * What a settlement is willing to build against its own wall.
 *
 * Short and unglamorous on purpose. A mural building is a building that could not get a
 * proper site — lean-to housing, a watch post that wants the height anyway, a store that
 * needs one wall it did not have to pay for. Nobody puts the temple in the rampart.
 *
 * Ordered by how likely each is: the first entry is drawn far more often than the last,
 * because what actually accretes against a wall is people with nowhere else to go.
 */
const MURAL_PARTS = [
    'tenement', 'cottage', 'house', 'watch_post', 'guardhouse',
    'worker_housing', 'warehouse', 'smithy'
];

/**
 * How often each is drawn, before the land has its say: the first far more than the last.
 *
 * The odds the list always had (it was drawn as `floor(u² × n)`, which lands on entry *i* with
 * probability √((i+1)/n) − √(i/n)), written out so they can be weighed by the ground.
 */
const MURAL_ODDS = MURAL_PARTS.map((_, at) =>
    Math.sqrt((at + 1) / MURAL_PARTS.length) - Math.sqrt(at / MURAL_PARTS.length));

/** How many the settlement grows, as a share of the length of its wall. */
const MURAL_PER_RING_CELLS = 90;
/** Around a town that stands close: a shorter wall, with as many built against it as before. */
const MURAL_PER_CLOSE_RING_CELLS = 58;

/**
 * Build against the inside of the town wall.
 *
 * Each candidate takes a run of ring cells on one side of town and extends inward. The
 * checks are all of the "is this ground free" kind and all of them are cheap, because
 * the expensive question — is the town still crossable — is answered once at the end by
 * `sealUnreachable` rather than approximated here.
 */
const growIntoWall = (options: {
    cells: RoomCell[][];
    footprint: Footprint;
    ring: Position[];
    rng: Rng;
    library: ElementLibrary;
    designsOn: (part: TownPart, width: number, height: number) => ElementDesign[];
    avoid: Position[];
    placed: PlacedPart[];
    buildings: Rect[];
    size: { width: number; height: number };
    /**
     * Ground reserved for something stamped later — the square's well or fountain. In a town
     * of several quarters the seams meet in the middle of it, and a lean-to grown against a seam
     * wall was raised over the well.
     */
    reserved?: Rect | null;
    /**
     * How much likelier the land makes a part — the same multipliers pass one applies.
     *
     * The wall was blind to the land, and it was most of the warehouses: over twenty Towns in
     * each of five biomes, the plots chose under one warehouse in all (mountains, grassland)
     * to nearly three (the coast), and the wall then added eight more in every biome alike,
     * which is how the coast and the mountains came out with the same count.
     */
    likelihood?: (part: TownPart) => number;
    /** So much wall for each of them: left out, `MURAL_PER_RING_CELLS`. */
    wallEach?: number;
}): void => {
    const {
        cells, footprint, ring, rng, designsOn, avoid, placed, buildings, size,
        likelihood = () => 1, wallEach = MURAL_PER_RING_CELLS
    } = options;

    const odds = MURAL_PARTS.flatMap((id, at) => {
        const part = TOWN_PARTS_BY_ID.get(id);
        return part ? [{ value: part, weight: MURAL_ODDS[at] * likelihood(part) }] : [];
    });

    const wanted = Math.floor(ring.length / wallEach);
    if (wanted <= 0) return;

    const barred = new Set(avoid.map(at => `${at.x},${at.y}`));

    /** Which way is into town from a boundary cell, as a unit step. */
    const facing = (at: Position): Position => {
        const dx = footprint.centre.x - at.x;
        const dy = footprint.centre.y - at.y;
        return Math.abs(dx) >= Math.abs(dy)
            ? { x: Math.sign(dx) || 1, y: 0 }
            : { x: 0, y: Math.sign(dy) || 1 };
    };

    for (let attempt = 0, built = 0; attempt < wanted * 30 && built < wanted; attempt++) {
        const anchor = ring[rng.int(0, ring.length - 1)];
        const step = facing(anchor);

        const part = rng.pickWeighted(odds);

        /* Small, because the ground between the wall and the first lane is small. */
        const designs = designsOn(part, 8, 6).filter(one => one.width <= 8 && one.height <= 6);
        if (designs.length === 0) continue;

        const design = rng.pick(designs);

        /*
         * The rect, with the anchor on its outer edge.
         *
         * Drawn at the design's own orientation. The first version turned it to face
         * the wall, which cannot work: a sketch is a plan of a building, not a shape,
         * and a rotated one puts the hearth against the door. So the building keeps its
         * own dimensions and only its *position* depends on which side of town it is.
         */
        const vertical = step.x !== 0;
        const width = design.width;
        const height = design.height;

        const rect: Rect = {
            x: step.x < 0 ? anchor.x - width + 1 : anchor.x,
            y: step.y < 0 ? anchor.y - height + 1 : anchor.y,
            width,
            height
        };

        if (rect.x < 1 || rect.y < 1) continue;
        if (rect.x + rect.width > size.width - 1) continue;
        if (rect.y + rect.height > size.height - 1) continue;

        /*
         * Free ground, and free means *nobody built here*.
         *
         * Every cell has to be inside the boundary, unclaimed by a placement, and either
         * open ground or the ring itself. A cell that is already wall and is **not** on
         * the ring is somebody else’s building, and growing through the back of it would
         * be the one failure a player would actually notice.
         */
        const onRing = new Set(ring.map(at => `${at.x},${at.y}`));

        /*
         * And not on top of anything already standing.
         *
         * The cell test below asks whether ground is *walkable*, which a neighbour's
         * floor is — so a lean-to could be raised straight through the middle of the
         * house next door, walling off whatever part of it the new front wall cut away.
         * Every one of the buildings that came out partly filled in was somebody else's.
         *
         * Asked of the rects rather than of the cells because that is the question: two
         * buildings may not occupy the same ground, whatever is drawn on it.
         */
        const overlaps = [...placed.map(other => other.rect), ...(options.reserved ? [options.reserved] : [])]
            .some(other =>
                rect.x < other.x + other.width && other.x < rect.x + rect.width
                && rect.y < other.y + other.height && other.y < rect.y + rect.height);
        if (overlaps) continue;

        let free = true;

        for (let y = rect.y; y < rect.y + rect.height && free; y++) {
            for (let x = rect.x; x < rect.x + rect.width && free; x++) {
                const key = `${x},${y}`;
                const cell = cells[y]?.[x];

                if (!cell || !footprint.contains(x, y)) free = false;
                else if (barred.has(key)) free = false;
                else if (cell.placementType) free = false;
                else if (!cell.walkable && !onRing.has(key)) free = false;
            }
        }

        if (!free) continue;

        /*
         * Where the door goes — decided **before** anything is stamped.
         *
         * This is the whole of what was wrong with the first version, and it was worth
         * measuring rather than reasoning about: with the pass on, 36 of 4,098 stamped
         * buildings came out as a solid block with the furniture still inside it, and
         * with it off, one. The mural pass was the cause of thirty-five of them.
         *
         * The old code stamped first, repainted the ring, then cut a door through the
         * middle of the inward face and hoped. A sketch does not put a room behind every
         * cell of its front wall — there is a hearth behind one, a bed behind the next —
         * so the door opened onto the back of the furniture, `sealUnreachable` found the
         * interior unreachable, and filled it in. Which is exactly the report: a building
         * that is all wall with tables and hearths embedded in it.
         *
         * So the doorway is searched for instead, and it has to satisfy both sides:
         * **walkable ground inside the building** to open onto, and **walkable street
         * outside** to be reached from. If no cell on that face has both, the building
         * does not go up. A gap in the row of lean-tos is a far better answer than a
         * sealed block, and it is what the ground would actually do.
         */
        const inwardFace: Position[] = [];
        if (vertical) {
            const x = step.x > 0 ? rect.x + rect.width - 1 : rect.x;
            for (let y = rect.y; y < rect.y + rect.height; y++) inwardFace.push({ x, y });
        } else {
            const y = step.y > 0 ? rect.y + rect.height - 1 : rect.y;
            for (let x = rect.x; x < rect.x + rect.width; x++) inwardFace.push({ x, y });
        }

        /** The design cell behind a point on that face — the room the door would open into. */
        const behind = (at: Position): boolean => {
            const inside = { x: at.x - step.x, y: at.y - step.y };
            const local = { x: inside.x - rect.x, y: inside.y - rect.y };
            return design.room.cells[local.y]?.[local.x]?.walkable === true;
        };

        /** And the street in front of it, which is where somebody knocks from. */
        const street = (at: Position): boolean =>
            cells[at.y + step.y]?.[at.x + step.x]?.walkable === true;

        /**
         * Whether the whole of the building is still one room once the wall is put back.
         *
         * The ring cells inside the rect are repainted to wall after stamping, and a
         * design does not know that is going to happen to it: if its front row was the
         * corridor joining its two halves, putting the town wall through that row leaves
         * one half with no way to the other. `sealUnreachable` then fills the orphan in,
         * and the result is a building with a room-shaped lump of masonry in it.
         *
         * Measured before this check: 17 of 4,098 buildings lost more than a quarter of
         * their floor that way. Flooding the design *minus the row about to become wall*
         * is the cheapest way to ask the question, and it is asked before a single cell
         * is written.
         */
        const wholeFrom = (door: Position): boolean => {
            const open = new Set<string>();

            for (let y = 0; y < design.height; y++) {
                for (let x = 0; x < design.width; x++) {
                    if (design.room.cells[y]?.[x]?.walkable !== true) continue;
                    /* Skip anything the boundary is about to take back. */
                    if (onRing.has(`${rect.x + x},${rect.y + y}`)) continue;
                    open.add(`${x},${y}`);
                }
            }

            const from = { x: door.x - step.x - rect.x, y: door.y - step.y - rect.y };
            const start = `${from.x},${from.y}`;
            if (!open.has(start)) return false;

            const seen = new Set<string>([start]);
            const queue: Position[] = [from];

            while (queue.length > 0) {
                const at = queue.pop() as Position;
                [
                    { x: at.x + 1, y: at.y }, { x: at.x - 1, y: at.y },
                    { x: at.x, y: at.y + 1 }, { x: at.x, y: at.y - 1 }
                ].forEach(next => {
                    const id = `${next.x},${next.y}`;
                    if (seen.has(id) || !open.has(id)) return;
                    seen.add(id);
                    queue.push(next);
                });
            }

            return seen.size === open.size;
        };

        const doorway = inwardFace.find(at => behind(at) && street(at) && wholeFrom(at));
        if (!doorway) continue;

        stamp(cells, design.room, { x: rect.x, y: rect.y }, part.role);

        /* Whatever the drawing did to the boundary, the boundary is a wall again. */
        ring.forEach(at => {
            const inside = at.x >= rect.x && at.x < rect.x + rect.width
                && at.y >= rect.y && at.y < rect.y + rect.height;
            if (inside) setCell(cells, at, 'wall');
        });

        setCell(cells, doorway, 'door');

        buildings.push(rect);
        placed.push({ part, design, rect });
        built++;
    }
};

/**
 * How likely a town *beside* the coast is to have a boatwright. A town *on* it always has one.
 *
 * Before this, a hull could be bought only from a factor, who keeps a warehouse — a building a
 * town of a few hundred people seldom has — and only where the town's own tile was coast. A
 * player who had walked a large world found one coastal town, too small for a warehouse, and
 * nowhere to buy a boat. The boatwright stands in the street, so the size of the town no longer
 * decides it.
 */
export const BOATWRIGHT_BESIDE_COAST = 0.5;

/**
 * Whether this settlement keeps a boatwright: on the coast or a river always, beside either
 * half the time. Its own stream, so nothing else in town moves. A town by no river draws as it
 * always did, so a town in an older world (no `river`) is the same town.
 */
export const keepsBoatwright = (rng: Rng, shore?: 'on' | 'beside', river?: 'on' | 'beside'): boolean =>
    shore === 'on' || river === 'on'
    || ((shore === 'beside' || river === 'beside') && rng.derive('boatwright').bool(BOATWRIGHT_BESIDE_COAST));

export const generateCityLevel = (options: CityOptions): CityLevel => {
    const {
        rng, name, difficulty = 1, faction, biome,
        sizeId, population, library = BUILT_IN_LIBRARY
    } = options;

    const traits = options.traits
        ?? deriveTraits({ seed: rng.seed, biome, factionId: faction, difficulty });

    /*
     * A named tier beats a population beats the seed.
     *
     * `sizeId` is for tests and for anything that wants a particular kind of place;
     * `population` is what the world actually supplies. The fallback draw is what keeps
     * every older caller working and still gives it a settlement with a size worth having.
     */
    const tier = (sizeId ? TOWN_SIZES_BY_ID.get(sizeId) : undefined)
        ?? (population !== undefined ? sizeFor(population) : undefined)
        ?? pickTownSize(rng.derive('size'), difficulty);
    const theme = themeFor(biome);

    /* Out at sea, so ringed by water and reached by pier — see the edge of town, below. */
    const island = biome === Biome.Ocean;

    // Absent a holder the town builds plainly. Keeps every existing caller working and gives
    // "nobody in particular holds this" an honest representation.
    const build = faction
        ? FACTIONS[faction].build
        : { walledPlaza: false, density: 1, marketBias: 0 };

    /*
     * The smallest whole design that could provide each service.
     *
     * Every service, not only the ones this settlement owes: the reservation has to be the
     * same for a hamlet and a city or site four would change shape as a town grew, and
     * `PlotStream` would stop being a prefix of itself.
     *
     * Measured off whole designs rather than a footprint summary, because a part's narrowest
     * drawing and its shortest drawing are usually two different drawings. Measured here
     * because only this scope has the library — and the library is the player's, so somebody
     * who draws a larger inn moves what an inn needs and this moves with it.
     */
    /*
     * A provider, and whatever that provider grows into.
     *
     * §7.4 rebuilds a chapel as a temple and a market row as a market square **on the same
     * ground**, so ground that can hold the chapel but not the temple is ground the chain dies
     * on. It died on exactly that: the reserved sites came out eleven by eight, a market square
     * needs thirteen by seven, and the earliest and largest plots in every settlement in the
     * world were the four a market square could never be promoted onto. No town ever had one.
     *
     * Measuring the upgrade as well costs two cells of width. It is the same argument as the
     * one below it — a reservation is for what the site may *become*, not only for what first
     * stands on it.
     */
    /** The smallest whole design a single part can be built from, if it has any. */
    const smallestFor = (id: string): PlotShape | null => {
        const part = TOWN_PARTS_BY_ID.get(id);
        return (part ? library.allFor(id, designQuery(part)) : []).reduce<PlotShape | null>(
            (best, design) => (best === null
                || design.width * design.height < best.width * best.height
                ? { width: design.width, height: design.height }
                : best),
            null
        );
    };

    /** What a service's providers grow into. A chapel becomes a temple on the same ground. */
    const upgradesOf = (providers: string[]): string[] => TOWN_PARTS
        .filter(part => part.upgradeOf !== undefined && providers.includes(part.upgradeOf))
        .map(part => part.id);

    const serviceShapes = Object.values(ESSENTIAL_SERVICES)
        .map(service => [
            /*
             * Smallest across the providers — any one of them keeps the promise, so the site
             * only has to hold the cheapest.
             */
            [service.providers.map(smallestFor).reduce<PlotShape | null>(
                (best, shape) => (shape === null ? best
                    : best === null || shape.width * shape.height < best.width * best.height
                        ? shape : best),
                null
            )],
            /*
             * But *largest* across what those providers become, because a site that cannot hold
             * the upgrade is a site the chain dies on. It died on exactly this: reserved sites
             * came out eleven by eight, a market square needs thirteen by seven, and the
             * earliest and largest plots in every settlement in the world were the four a
             * market square could never be promoted onto. No town ever had one.
             */
            upgradesOf(service.providers).map(smallestFor)
        ].flat(2).filter((shape): shape is PlotShape => shape !== null)
            .reduce<PlotShape | null>(
                (widest, shape) => (widest === null ? shape : {
                    width: Math.max(widest.width, shape.width),
                    height: Math.max(widest.height, shape.height)
                }),
                null
            ))
        .filter((shape): shape is PlotShape => shape !== null);

    /*
     * Every reserved site is big enough for *any* service, not just the one it was measured for.
     *
     * Sized per service, the sites came out varied — and then the chapel, which fits in nine by
     * six, took the nine-by-eight site reserved for the inn. The chapel is the only thing keeping
     * the healing promise, so the guarantee could not take it back, and the settlement ended up
     * with no bed and no site left that could hold one.
     *
     * Widest width and tallest height across all of them makes the four sites interchangeable, so
     * whichever order they are claimed in the remaining ones still fit whatever is left owing. It
     * costs a village four slightly roomier plots, which is where its institutions were going to
     * stand anyway.
     */
    const roomyEnough: PlotShape = {
        width: Math.max(...serviceShapes.map(shape => shape.width)),
        height: Math.max(...serviceShapes.map(shape => shape.height))
    };

    const reservations = serviceShapes.map(() => roomyEnough);

    /*
     * The stream first, then the map measured around it.
     *
     * This is the inversion Step 6 is *for*. The sites cannot be allowed to know how big the
     * settlement is — that is the whole of the monotonicity guarantee — so the extent is a
     * result rather than an input, and `size` is corrected to what was actually laid out.
     */
    /*
     * Every site the settlement has, then the frame for the one quarter being drawn.
     *
     * The passes below run over **all** of them. That is not an accident of ordering: the pressure
     * model is a claim about the settlement, and running it per quarter would make each map a
     * small self-contained town with its own inn and its own chapel. A city has one temple.
     */
    const layoutVersion = options.layout ?? TOWN_LAYOUT;
    const close = layoutVersion >= 3;
    const sites = sitesFor(rng.seed, tier, reservations, close);
    const tiles = quartersOf(sites, close);
    const quarters = tiles.length;
    const quarter = Math.max(0, Math.min(quarters - 1, options.quarter ?? 0));

    const mine = sites.filter((_, at) => quarterOf(sites, at, tiles) === quarter);
    const drawn = new Set(mine);

    // Framed over the whole settlement for the passes, which only ever read a plot's size.
    const whole = frameFor(sites);
    const layout = quarters > 1
        ? quarterFrame(sites, tiles, quarter)
        : frameFor(mine.length > 0 ? mine : sites);
    const size = { ...tier, width: layout.width, height: layout.height };
    const plots = placeSites(sites, whole.nucleus);

    /*
     * The quarters, reported rather than decided.
     *
     * Each plot was already tagged from its own ring when the stream was read — a property of
     * the *site*, so a building never changes quarter as the settlement grows around it. This
     * is only the list of which quarters this particular settlement ended up having, and
     * where their middles fell, for callers and tests that want to ask.
     */
    const districts: District[] = [...new Set(mine.map(site =>
        categoryForSite(site.ring, site.index)))]
        .filter((category): category is TownCategory => category !== null)
        .map(category => {
            const here = placeSites(mine, layout.nucleus)
                .filter(plot => plot.district === category);
            return {
                category,
                centre: {
                    x: Math.round(here.reduce((t, p) => t + p.x + p.width / 2, 0) / here.length),
                    y: Math.round(here.reduce((t, p) => t + p.y + p.height / 2, 0) / here.length)
                }
            };
        });

    /*
     * The square is the oldest site there is.
     *
     * It used to be whichever plot lay nearest the middle, which was the same thing said less
     * directly — the stream runs outward, so the plot nearest the middle *is* site zero. Saying it
     * the old way went wrong the moment a settlement became several maps: the search ran over every
     * plot in the whole city, in whole-settlement coordinates, and a quarter could end up laying
     * its square on ground that belongs to a different map. Parts came out at minus ninety-one.
     */
    /*
     * A settlement needs enough plots to spare one.
     *
     * The plaza is a *plot left unbuilt*, which works beautifully at four buildings and
     * catastrophically at one: a camp places a single plot, that plot is nearest the middle, and
     * the whole settlement is reserved as a square.
     */
    const MIN_PLOTS_FOR_PLAZA = 4;

    /*
     * Reserved in every quarter, painted only in the one that holds it.
     *
     * The three passes below run over the whole settlement and must give the same answer whichever
     * map is being drawn. Guarding the *reservation* on the quarter instead of the painting left
     * site zero built on everywhere but the core — so every quarter ran a different settlement and
     * a city came out with two temples, which are supposed to be one.
     */
    const plazaIndex = plots.length >= MIN_PLOTS_FOR_PLAZA ? 0 : -1;

    const plazaSize = Math.max(3, Math.min(7, Math.floor(size.width / 5)) | 1);
    const plaza = (plazaIndex >= 0 && drawn.has(sites[0])
        ? placeSites([sites[plazaIndex]], layout.nucleus)[0]
        : undefined) ?? {
        x: Math.max(1, layout.nucleus.x - (plazaSize >> 1)),
        y: Math.max(1, layout.nucleus.y - (plazaSize >> 1)),
        width: plazaSize,
        height: plazaSize
    };

    /*
     * How built-up the place is.
     *
     * Difficulty and the holder both move this, but it decides *building versus open feature*
     * rather than *something versus nothing*. Every plot gets a part — a town with bare gaps
     * reads as unfinished, whereas a yard, a garden or a well is a place.
     */
    const builtChance = Math.min(0.85, (0.5 + difficulty * 0.04) * build.density);

    const buildings: Rect[] = [];
    const placed: PlacedPart[] = [];

    /*
     * What this library can actually build.
     *
     * Read from the library rather than from the catalogue's own summary of it, because the
     * library is the player's: a part whose designs have all been deleted must stop appearing,
     * and a part whose designs have been made bigger must be offered bigger plots.
     */
    const buildable = TOWN_PARTS
        .map(part => ({ part, designs: library.allFor(part.id, designQuery(part)) }))
        .filter(entry => entry.designs.length > 0)
        .map(entry => ({
            part: entry.part,
            widest: Math.max(...entry.designs.map(design => design.width))
        }));

    const buildableById = new Map(buildable.map(entry => [entry.part.id, entry]));

    /*
     * What a settlement needs, in the order it needs it.
     *
     * The old answer was a weighted lottery with a landmark reservation bolted on the front,
     * because a lottery that gives a house twenty-six tickets and an inn five produces towns
     * with no inn in them. `town/Pressure.ts` replaced the lottery; the guarantee that replaced
     * the reservation runs *after* selection, further down.
     *
     * Three passes, and the separation is the point. Choosing every plot before stamping any of
     * them is what lets the guarantee change its mind about a building without having to unpaint
     * one — and it is the shape Step 6's plot stream wants.
     */
    /**
     * The designs a part could use on a given plot, relaxing its size class if it must.
     *
     * A size class is a **preference about which shapes suit a part**, not a refusal to
     * exist on a plot that fits. Kept strict everywhere a part is *chosen* — that is what
     * makes a manor a large dwelling rather than any dwelling — and relaxed in the two places
     * a part has already been given a particular piece of ground and now has to stand on it.
     *
     * Without the relaxation, **every small-to-medium upgrade chain in the catalogue is a coin
     * flip on plot width.** `sliceForClass` cuts strict terciles, so the medium slice of the
     * `hall` pool starts at ten cells wide while a small hall stands on a plot of seven to
     * eleven. A courthouse could be promoted onto a moot hall only when the moot hall happened
     * to have drawn the widest plot in its range; an academy, whose large slice starts at
     * thirteen, could never be promoted onto a school at all. Four parts were unbuildable and
     * two more were one seed away from it.
     *
     * A building that grows into the ground it already holds takes whatever shape that ground
     * can carry. That is what growing into somewhere means.
     */
    const designsOn = (part: TownPart, width: number, height: number) => {
        const strict = library.designsFor(part.id, width, height, designQuery(part));
        if (strict.length > 0) return strict;

        return library.designsFor(part.id, width, height, {
            kin: kinOf(part.family),
            family: part.family
        });
    };

    const built = new Map<string, number>();
    const chosen = new Map<number, { part: TownPart; plot: Plot; stream: Rng }>();
    let placedSoFar = 0;

    /*
     * What the settlement formed around, chosen before anything else is.
     *
     * The nucleus is not something the place decided it needed — it is the reason the place is
     * here at all — so it is picked first and counted like any other building. Picking it last
     * meant a large settlement had already spent every well and every fountain it was allowed
     * and there was nothing left to put in the middle of its own square.
     */
    const heart = TOWN_PARTS_BY_ID.get(rng.derive('nucleus').pick(
        ['well', 'fountain', 'statue', 'garden']));

    if (heart) built.set(heart.id, 1);

    const fittingFor = (plot: Plot, kind: TownPart['kind']) => buildable.filter(entry =>
        entry.part.kind === kind &&
        library.designsFor(
            entry.part.id, plot.width, plot.height, designQuery(entry.part)
        ).length > 0 &&
        // A cottage on a market-sized plot wastes the biggest site in town.
        entry.widest * 2 >= plot.width);

    /* ---- Pass one: what does this settlement want here? ---- */

    plots.forEach((plot, index) => {
        if (index === plazaIndex) return;

        const stream = rng.derive(`plot:${index}`);
        const wantsBuilding = stream.bool(builtChance);

        /*
         * How big this place was when it built this.
         *
         * The question put to the pressure model is *what did this settlement need when it was
         * this size*, not what it needs now — because site twelve was decided when there were
         * eleven buildings here and nobody knew the town would grow. Asking about the final
         * population instead would let every site know the ending, which is both wrong about
         * history and fatal to the prefix guarantee: the same seed at a larger population would
         * rebuild the small town's buildings as different buildings.
         *
         * This is what turns an ordered list of sites into a record of how somewhere grew.
         */
        const were = populationAt(placedSoFar + 1);

        /*
         * A site too small for a building gets a well or a yard, rather than nothing.
         *
         * The smallest building anybody drew is wider than the smallest plot, so on a tight site
         * the building list came back empty and the plot was abandoned — which is why the two
         * smallest tiers generated as empty ground with a road through it. An open feature is the
         * right answer anyway: a corner too small to build on is where the well goes.
         */
        const wanted = fittingFor(plot, wantsBuilding ? 'building' : 'feature');
        const candidates = wanted.length > 0
            ? wanted
            : fittingFor(plot, wantsBuilding ? 'feature' : 'building');

        if (candidates.length === 0) return;

        /*
         * Pressure, then the three things that decide *where* rather than *whether*.
         *
         * `pressureFor` answers the framework's question — what does this settlement most need,
         * given its population, its land and what has already been built. The rest bend that
         * answer to the spot: `build.marketBias` is who holds the town, `favour(theme, ...)` is
         * the ground it stands on, and `districtFavour` is whereabouts in the town this plot is.
         *
         * Weighted rather than greedy on purpose — see the header of `town/Pressure.ts`. Taking
         * the highest pressure every time would make two settlements of the same size on the
         * same ground the same settlement.
         */
        /*
         * Zero pressure means no, and it has to be able to.
         *
         * This used to floor the weight at a thousandth to keep `pickWeighted` from being
         * handed nothing — which quietly made "no" into "unlikely". A part at its quantity
         * ceiling could still be drawn, and so could a fish market a hundred miles inland,
         * because `meetsRequirements` returns zero and zero was being floored away.
         *
         * Parts the model has refused are dropped instead. Note that this is *not* the same
         * as being below a threshold — that keeps `RESIDUAL_PRESSURE`, so a surprise stays
         * possible everywhere and the charter's rule against gating still holds.
         */
        const weighed = candidates
            .map(entry => ({
                value: entry.part,
                weight: pressureFor(entry.part, were, traits, built)
                    * (1 + (entry.part.contents?.length ?? 0) * build.marketBias * 6)
                    * favour(theme, entry.part.id)
                    /*
                     * What the land makes likelier, as opposed to what it makes cheap.
                     *
                     * `TownPartSpec.traits` has been in the catalogue since Step 5, is
                     * documented at length — "this is what makes two towns of the same
                     * size different places" — is declared by a fifth of the parts, and
                     * **was read by nothing at all**. Found while measuring the catalogue
                     * build-out: `favourFor` had a test file and no caller.
                     *
                     * It is not the same lever as `pressures`, which is why both exist.
                     * A pressure moves the population at which a part *first makes
                     * sense*; a bias moves how likely it is to win a plot once it does.
                     * Mineral ground brings the smithy forward to thirty people — that
                     * is the pressure — and also means that when a plot comes up in a
                     * mining town, the smithy is what goes on it.
                     *
                     * The distinction matters more the larger the catalogue gets. Two
                     * hundred parts compete for the same plots seventy-six used to, so a
                     * part that is merely *affordable* on its own ground now loses
                     * almost every draw. This is the lever that says "and here, it wins".
                     */
                    * favourFor(traits, entry.part.traits)
                    * districtFavour(plot.district, entry.part.category)
            }))
            .filter(candidate => candidate.weight > 0);

        if (weighed.length === 0) return;

        const part = stream.pickWeighted(weighed);

        chosen.set(index, { part, plot, stream });
        built.set(part.id, (built.get(part.id) ?? 0) + 1);
        placedSoFar++;
    });

    /* ---- Pass two: the promise to the player (§10.2) ---- */

    /*
     * Some buildings exist because the player needs them, not because the simulation asked.
     *
     * This used to be a reservation at the *front* of selection, which meant the pressure model
     * never got to answer honestly — and it was always at risk of being "fixed" by quietly
     * lowering an inn's threshold until towns had one, which is a lottery again with extra steps.
     *
     * So it runs last and openly: if a settlement large enough to owe the player a bed, healing,
     * a shop and a hire has come out without one, the least-needed building in town becomes it.
     * The pressure model is left free to be wrong, and the player is never stranded by it.
     */
    if (size.population >= GUARANTEE_FROM) {
        missingServices(built, size.population).forEach(service => {
            const providers = (ESSENTIAL_SERVICES[service]?.providers ?? [])
                .map(id => buildableById.get(id))
                .filter((entry): entry is NonNullable<typeof entry> => entry !== undefined);
            if (providers.length === 0) return;

            /*
             * What the town can afford to give up.
             *
             * Not simply "anything that is not a service" — a village of six buildings that
             * has chosen two shrines and an inn has only three plots left, and they are the
             * small ones. Refusing to touch the second shrine was costing the settlement its
             * market, which is a worse outcome by every measure.
             *
             * So a plot may be surrendered unless doing so would leave a service with nobody
             * providing it. Spares are fair game; the last of anything is not.
             */
            const wouldStrand = (partId: string) =>
                Object.values(ESSENTIAL_SERVICES).some(({ providers: group }) =>
                    group.includes(partId) &&
                    group.reduce((total, id) => total + (built.get(id) ?? 0), 0) <= 1);

            /*
             * The newest building in town, not the least needed one.
             *
             * Least-needed reads better and broke monotonicity: how much a settlement still wants
             * something depends on how large it is, so a town and the village it grew from
             * converted *different* buildings and the village stopped being a prefix of the town.
             *
             * Newest-first is a property of the plot stream, which knows nothing about
             * population — and it is the better answer anyway. A town that needs an inn converts
             * something on the edge that went up last year, not the house that has been on the
             * square since there was a square.
             */
            const surrender = [...chosen.entries()]
                .filter(([, choice]) => !wouldStrand(choice.part.id))
                .sort((a, b) => b[0] - a[0]);

            for (const [index, choice] of surrender) {
                const provider = providers.find(entry =>
                    meetsRequirements(entry.part, traits) &&
                    library.designsFor(
                        entry.part.id, choice.plot.width, choice.plot.height,
                        designQuery(entry.part)
                    ).length > 0);
                if (!provider) continue;

                built.set(choice.part.id, Math.max(0, (built.get(choice.part.id) ?? 1) - 1));
                built.set(provider.part.id, (built.get(provider.part.id) ?? 0) + 1);
                chosen.set(index, { ...choice, part: provider.part });
                return;
            }
        });
    }

    /* ---- Pass two and a quarter: somewhere to live ---- */

    /*
     * A settlement has at least one building in it.
     *
     * Not a service, and deliberately not on `ESSENTIAL_SERVICES`: those are owed from
     * population fifty up and the note on them is right that a hamlet below that is owed
     * nothing. This is a smaller claim than any of them — not *the player can do something
     * here*, but **the place is a place**.
     *
     * This is the second of the two reasons a settlement came out empty, and it is the
     * quieter one. The loud one was buildings being chosen and then dropped at stamping
     * because the monument covered their plot; that is fixed where it happens, in pass
     * three. The remainder is settlements where the pressure model, quite reasonably, never
     * picked a building at all: at twenty people a well and a pasture is what the model
     * thinks the place wants, and it is not wrong about that — it simply has no way to know
     * that a settlement with nobody living in it is not a settlement.
     *
     * Neither fix alone is enough, and that is worth recording because it cost a wrong
     * conclusion: with only this pass the failures went from 9 in 24 to 6 in 24 and stopped,
     * because whatever it converted was dropped downstream by the other cause.
     */
    if (![...chosen.values()].some(choice => choice.part.kind === 'building')) {
        /*
         * Dwellings first, then any building at all, humblest of each that fits.
         *
         * A house is the right answer and does not always fit: the smallest dwelling drawing
         * in the library is 5×5 and a hamlet's plots can be shorter than that. A watchtower
         * is 4×6. A settlement with a watchtower in it is a settlement; one with nothing is
         * not.
         */
        const homes = [...TOWN_PARTS]
            .filter(part => part.kind === 'building')
            .sort((one, two) => {
                const dwelling = (part: typeof one) => (part.family === 'dwelling' ? 0 : 1);
                return dwelling(one) - dwelling(two) || one.threshold - two.threshold;
            });

        /*
         * The newest plot, for the reason the promise pass below gives: newest-first is a
         * property of the plot stream and knows nothing about population, so a hamlet and
         * the village it grows into convert the same ground and stay a prefix of each other.
         */
        const surrender = [...chosen.entries()].sort((a, b) => b[0] - a[0]);

        for (const [index, choice] of surrender) {
            /*
             * Measured against the plot **as pass three will frame it**, not as the stream
             * drew it.
             *
             * `choice.plot` is in whole-settlement space and stamping re-frames onto this
             * quarter's grid, where it can be smaller. Checking the wrong one promotes a
             * plot that then cannot hold the building it was promoted for, which is the
             * failure the note in pass three calls *chosen, counted, and never drawn* — and
             * it was the last settlement in forty still coming out empty.
             */
            const here = placeSites([sites[index]], layout.nucleus)[0];
            if (!here) continue;

            const home = homes.find(part =>
                meetsRequirements(part, traits) &&
                library.designsFor(
                    part.id, here.width, here.height, designQuery(part)
                ).length > 0);
            if (!home) continue;

            built.set(choice.part.id, Math.max(0, (built.get(choice.part.id) ?? 1) - 1));
            built.set(home.id, (built.get(home.id) ?? 0) + 1);
            chosen.set(index, { ...choice, part: home });
            break;
        }
    }

    /* ---- Pass two and a half: what grew out of what ---- */

    /*
     * A temple stands where the chapel was.
     *
     * §7.4: when a settlement outgrows a building it rebuilds **on the same ground** rather
     * than putting the larger version somewhere else. The oldest sacred site in town is the
     * one that was always going to end up with the temple on it.
     *
     * ## Why this cannot be left to the pressure model
     *
     * Every site is asked what the settlement needed *when it was that size* — which is what
     * makes the layout a history rather than a snapshot. A temple only becomes affordable
     * towards the end of the stream, and by then the only ground left is the small outer plots
     * a temple does not fit on. Towns of a thousand people came out with no temple and no
     * market square at all, not because they did not want one but because they wanted it too
     * late to have anywhere to put it.
     *
     * Promoting the older building is the answer the framework already gives, and it is the
     * right one for a second reason: a town does not build its temple on the edge. It rebuilds
     * the chapel that has been on that corner since there were forty people here.
     */
    /*
     * The chains cascade, deliberately.
     *
     * The build-out gave the framework's ladders their missing middles — a tutor's room
     * becomes a school becomes a library — and a settlement runs all of it in one pass, so
     * a town large enough for a university climbs to one from the schoolroom it started
     * with. The cost is that the middle rungs are not standing afterwards, which is the
     * point of a chain: the town outgrew them.
     *
     * Measured with a guard against rebuilding the same corner twice, and it is a trade
     * rather than a fix — a school and a theatre appear, a university and an arena stop
     * appearing, and the same sixteen-part tail goes unbuilt either way.
     */
    TOWN_PARTS.filter(part => part.upgradeOf !== undefined).forEach(part => {
        if (pressureFor(part, size.population, traits, built) <= 0) return;
        if (wantedCount(part, size.population, traits, built) === 0) return;

        const entry = buildableById.get(part.id);
        if (!entry) return;

        const grewFrom = part.upgradeOf as string;

        // The oldest one standing, which is the innermost — the stream runs outward.
        const older = [...chosen.entries()]
            .filter(([, choice]) => choice.part.id === grewFrom)
            .sort((a, b) => a[0] - b[0])
            .find(([, choice]) =>
                designsOn(entry.part, choice.plot.width, choice.plot.height).length > 0);
        if (!older) return;

        const [at, choice] = older;
        chosen.set(at, { ...choice, part: entry.part });
        built.set(grewFrom, Math.max(0, (built.get(grewFrom) ?? 1) - 1));
        built.set(part.id, (built.get(part.id) ?? 0) + 1);
    });

    /* ---- The ground it all stands on ---- */

    /*
     * The grid is built *after* the settlement has decided what it is, not before.
     *
     * Nothing in the three passes above touches a cell — they work on sites, sizes and the
     * library — so the map can be measured once the buildings are known rather than guessed at
     * beforehand. That ordering is what Step 8 needs: a district is a *subset* of the sites,
     * and it has to be framed around its own ground rather than the whole settlement's.
     */
    /*
     * Labelled child streams rather than one shared stream (ADR-005).
     *
     * The outline and the quarters each draw an unpredictable number of times, so sharing
     * would mean that a town one harmonic wider also got different buildings.
     */
    const mineHere = placeSites(mine, layout.nucleus);

    /*
     * The outline of the whole settlement, for a town of several maps — so its edge runs on
     * unbroken from one quarter into the next instead of each quarter drawing its own ellipse
     * round itself. Measured once on the settlement's own frame and read through this map's
     * offset from it. A town of one map draws its outline as it always has.
     */
    const outline: Footprint = quarters > 1
        ? (() => {
            const settlement = townFootprint(
                rng.derive('outline'),
                { ...size, width: whole.width, height: whole.height },
                whole.nucleus,
                placeSites(sites, whole.nucleus));
            const dx = whole.nucleus.x - layout.nucleus.x;
            const dy = whole.nucleus.y - layout.nucleus.y;
            return {
                centre: layout.nucleus,
                contains: (x: number, y: number) =>
                    x >= 0 && y >= 0 && x < size.width && y < size.height
                    && settlement.contains(x + dx, y + dy)
            };
        })()
        : townFootprint(rng.derive('outline'), size, layout.nucleus, mineHere);

    /*
     * And only the ground that is this quarter's.
     *
     * The outline is measured round this quarter's own buildings with a margin, and was never cut
     * where the next quarter begins — so two quarters' maps both claimed the strip between them,
     * each with its own wall across the other's streets. Reported from the town map with the
     * quarters' borders drawn on by hand, crossing each other, and from the street: the
     * Northwest Quarter's south wall stood in what was the West Quarter's ground.
     *
     * A cell is this quarter's when it is under (or on the doorstep of) one of its buildings, or
     * when it lies on this quarter's own share of the town and under nobody else's building
     * (\`ownerAt\`). Quarters then meet edge to edge, and in a walled settlement each one's wall
     * stands on the seam.
     */
    const ownerAt = quarters > 1 ? quarterOwner(sites, tiles, layout, size) : null;
    const ours = (x: number, y: number) => !ownerAt || ownerAt(x, y) === quarter;
    const footprint: Footprint = {
        centre: outline.centre,
        contains: (x, y) => outline.contains(x, y) && ours(x, y)
    };

    /**
     * Whether a boundary cell faces another quarter rather than the country outside.
     *
     * A seam between quarters is not the edge of town: a walled quarter is walled along it, but no
     * gate to the overworld is cut there, and an open settlement does not make it a way out.
     */
    const onSeam = (at: Position): boolean => ownerAt !== null && [
        { x: at.x + 1, y: at.y }, { x: at.x - 1, y: at.y },
        { x: at.x, y: at.y + 1 }, { x: at.x, y: at.y - 1 }
    ].some(next => !footprint.contains(next.x, next.y) && !ours(next.x, next.y));

    const cells = openGrid(footprint, size, theme);

    /*
     * The ring roads used to be painted here, and are not.
     *
     * A settlement grows outward in rings, and the line where one ring gave way to the next
     * is where its boundary once was — §8.2's outgrown wall, drawn as a lane round the old
     * edge. The idea is sound and the execution was a bullseye: perfect concentric circles,
     * painted at a fixed radius before anything was built, crossing buildings at random and
     * connecting nothing to anything.
     *
     * Two things were wrong with it and only one was cosmetic. A road is **for** getting
     * from somewhere to somewhere, and a ring drawn without reference to what is on it
     * cannot be for anything. And a perfect circle is the one shape a place that grew by
     * hand never makes.
     *
     * Streets are laid at the end now, from the buildings that were actually drawn and the
     * ways out that actually exist — see `town/Roads.ts`, and the call further down.
     */

    for (let y = plaza.y; y < plaza.y + plaza.height; y++) {
        for (let x = plaza.x; x < plaza.x + plaza.width; x++) setCell(cells, { x, y }, 'path');
    }

    /*
     * ---- The nucleus's ground, reserved before anything is drawn --------
     *
     * §8.1 — a spring, a crossroads, a fire circle — kept through every upgrade until it is
     * the well or the monument in the middle of the square. **The one place in a settlement
     * that never moves however large it grows**, which is a property a test holds and which
     * decides the shape of this.
     *
     * It used to be stamped last, at the centre of the square, with nothing checking whether
     * a building already stood there — so the well went through the middle of somebody's
     * cottage. Measured at ten pairs of overlapping parts across forty settlements, every one
     * of them the nucleus, and every one in a camp, a homestead or a hamlet, where the plaza
     * is a large share of the town and a site can sit over it.
     *
     * The repair cannot be *move the well*: a nucleus that shuffles when the town grows is no
     * longer the fixed point it exists to be, and the first version of this did exactly that
     * and was caught by the test that says so. So the ground is **reserved** here, before the
     * buildings are placed, and a building that cannot avoid it is not drawn. A hamlet that
     * grew over its own square loses a cottage, which is a true thing to say about a hamlet.
     * Losing the well is not.
     *
     * The stamping still happens last, after the paving, for the reason it always did.
     */
    const heartDesign = heart && drawn.has(sites[0])
        ? (() => {
            const designs = library.designsFor(
                heart.id, plaza.width, plaza.height, designQuery(heart));
            return designs.length > 0
                ? rng.derive('nucleus-design').pick(designs)
                : null;
        })()
        : null;

    const heartRect: Rect | null = heartDesign
        ? {
            x: plaza.x + Math.floor((plaza.width - heartDesign.width) / 2),
            y: plaza.y + Math.floor((plaza.height - heartDesign.height) / 2),
            width: heartDesign.width,
            height: heartDesign.height
        }
        : null;

    /** Whether a rect would stand on ground something else has already claimed. */
    const collides = (rect: Rect, other: Rect): boolean =>
        rect.x < other.x + other.width && other.x < rect.x + rect.width
        && rect.y < other.y + other.height && other.y < rect.y + rect.height;

    /* ---- Pass three: draw it ---- */

    /**
     * Whether this settlement has exactly one building to its name.
     *
     * Read once, before anything is drawn, and used only to decide how hard to try when
     * that one building has nowhere to stand. A town with a dozen can afford to lose one to
     * its own square; a hamlet with one cannot, because losing it leaves a field with a well
     * in it.
     */
    const lastBuilding = [...chosen.values()]
        .filter(one => one.part.kind === 'building').length === 1;

    chosen.forEach(({ part: chosenPart, stream }, index) => {
        let part = chosenPart;
        if (!drawn.has(sites[index])) return;

        // Re-framed onto this quarter's grid; `plot` above is in whole-settlement space.
        const here = placeSites([sites[index]], layout.nucleus)[0];

        /*
         * Relaxed here too, and it has to be: a promotion that passes the check above and
         * then fails this one is a building that was chosen, counted, and never drawn.
         */
        const designs = designsOn(part, here.width, here.height);
        if (designs.length === 0) return;

        /*
         * Which design, and where in the plot it sits.
         *
         * The offset is the cheap half of what stops a town reading as a grid: without it every
         * frontage on a street sits on the same line, which is the single most mechanical-looking
         * thing a settlement can do.
         */
        let design = stream.pickWeighted(designs.map(candidate => ({
            value: candidate,
            weight: candidate.weight
        })));

        const at = {
            x: here.x + stream.int(0, here.width - design.width),
            y: here.y + stream.int(0, here.height - design.height)
        };

        const rect: Rect = { x: at.x, y: at.y, width: design.width, height: design.height };

        /*
         * And not on the ground the nucleus has.
         *
         * Every other offset in the site is tried before giving up, nearest the one the
         * stream chose first, so a building only goes unbuilt when the monument genuinely
         * covers its whole plot.
         */
        if (heartRect && collides(rect, heartRect)) {
            /**
             * Somewhere in this plot that the monument does not already have.
             *
             * Every offset the design could sit at, nearest the one the stream chose first,
             * so a building that has to move moves as little as possible.
             */
            const clearFor = (candidate: ElementDesign): Position | null => {
                const spare: Position[] = [];
                for (let y = here.y; y + candidate.height <= here.y + here.height; y++) {
                    for (let x = here.x; x + candidate.width <= here.x + here.width; x++) {
                        spare.push({ x, y });
                    }
                }

                return spare
                    .filter(spot => !collides(
                        {
                            x: spot.x, y: spot.y,
                            width: candidate.width, height: candidate.height
                        },
                        heartRect))
                    .sort((one, two) =>
                        (Math.abs(one.x - at.x) + Math.abs(one.y - at.y))
                        - (Math.abs(two.x - at.x) + Math.abs(two.y - at.y)))[0] ?? null;
            };

            /*
             * ---- A smaller drawing before no building at all -----------------------
             *
             * The chosen design first, then the others from smallest up. This used to give
             * up the moment the chosen one had nowhere to sit, and the note above it argued
             * that was fine: *a hamlet that grew over its own square loses a cottage, which
             * is a true thing to say about a hamlet.*
             *
             * True of one cottage. What was not measured is what it does to the **smallest**
             * settlements, where the plaza is most of the town: there the same rule takes
             * every building, and **6 of 24 settlements at population 20** came out with no
             * building at all — walked in a playtest, one of them is a named place on the
             * world map that is a field of rubble with a well in it. A hamlet that loses its
             * last cottage is not a hamlet.
             *
             * The nucleus still does not move — that is the fixed point this whole pass
             * exists to protect, and a test guards it. What moves is which *drawing* of the
             * building is used: a part has several, they are not all the same size, and a
             * smaller one fits beside the monument where the larger one could not. The
             * settlement keeps its square **and** its cottage, and the cottage is a bit
             * smaller, which is a true thing to say about a hamlet too.
             */
            const byArea = (one: ElementDesign, two: ElementDesign) =>
                (one.width * one.height) - (two.width * two.height);

            let spot = clearFor(design);

            /* A smaller drawing of the same building, smallest last resort first. */
            if (!spot) {
                for (const candidate of designs.filter(one => one !== design).sort(byArea)) {
                    const found = clearFor(candidate);
                    if (found) { design = candidate; spot = found; break; }
                }
            }

            /*
             * And, only when this is the settlement's **last** building, a different one.
             *
             * The step beyond a smaller drawing, and it is needed: measured, every remaining
             * empty settlement was one where the monument covered the plot so completely
             * that no drawing of the chosen part fitted at any size. The smallest dwelling
             * in the library is 5×5; a watchtower is 4×6 and goes where a cottage cannot.
             *
             * Bounded to the last building on purpose. A town with a dozen buildings losing
             * one to its own square is the note this pass was written around and is still
             * true; swapping a chandler for a watchtower there would be the generator
             * second-guessing a settlement that knows what it wants. Here the choice is not
             * between a chandler and a watchtower, it is between a watchtower and nothing.
             */
            if (!spot && part.kind === 'building' && lastBuilding) {
                const others = [...TOWN_PARTS]
                    .filter(one => one.kind === 'building' && one.id !== part.id)
                    .sort((one, two) => {
                        const home = (what: typeof one) => (what.family === 'dwelling' ? 0 : 1);
                        return home(one) - home(two) || one.threshold - two.threshold;
                    });

                for (const other of others) {
                    if (!meetsRequirements(other, traits)) continue;

                    const candidates = designsOn(other, here.width, here.height).sort(byArea);
                    const found = candidates.map(one => ({ one, at: clearFor(one) }))
                        .find(pair => pair.at !== null);

                    if (found?.at) {
                        part = other;
                        design = found.one;
                        spot = found.at;
                        break;
                    }
                }
            }

            if (!spot) return;

            rect.x = spot.x;
            rect.y = spot.y;
            rect.width = design.width;
            rect.height = design.height;
        }

        const painted = stamp(cells, design.room, { x: rect.x, y: rect.y }, part.role);

        if (part.kind === 'building') buildings.push(rect);
        placed.push({ part, design, rect });

        /*
         * Whatever the part is worth looting, beyond what the design already draws.
         *
         * Most shipped designs place their own goods where goods belong. This tops up parts
         * whose catalogue entry says they hold something and whose design did not say where —
         * which includes anything a player has drawn without thinking about loot.
         */
        const bare = painted.filter(at => {
            const cell = cells[at.y]?.[at.x];
            return cell?.type === 'floor' && !cell.placementType;
        });

        (part.contents ?? []).forEach(placement => {
            if (bare.length === 0) return;
            const spot = bare[stream.int(0, bare.length - 1)];
            const cell = cells[spot.y]?.[spot.x];
            if (!cell || cell.placementType) return;
            setCell(cells, spot, 'floor', placement);
        });

        void buildableById;
    });

    /* ---- The edge of town ------------------------------------------------ */

    /**
     * The boundary ring: town ground with nothing on one side of it.
     *
     * What happens to it depends on the tier, and that is the whole of the difference between
     * walking into a hamlet and walking into a city.
     */
    const ring: Position[] = [];
    for (let y = 0; y < size.height; y++) {
        for (let x = 0; x < size.width; x++) {
            if (!footprint.contains(x, y)) continue;
            const open =
                !footprint.contains(x + 1, y) || !footprint.contains(x - 1, y) ||
                !footprint.contains(x, y + 1) || !footprint.contains(x, y - 1);
            if (open) ring.push({ x, y });
        }
    }

    /**
     * The neighbour of a boundary cell that points back into the town.
     *
     * Along the dominant axis only, so the step is always orthogonal. A diagonal one would
     * leave the gate four-connected to nothing — and `sealUnreachable` floods four-directionally,
     * so it would wall up the very gate it was asked to protect.
     */
    const inward = (at: Position): Position => {
        const dx = footprint.centre.x - at.x;
        const dy = footprint.centre.y - at.y;
        return Math.abs(dx) >= Math.abs(dy)
            ? { x: at.x + Math.sign(dx), y: at.y }
            : { x: at.x, y: at.y + Math.sign(dy) };
    };

    const walkableInward = (at: Position): boolean => {
        const step = inward(at);
        return cells[step.y]?.[step.x]?.walkable === true;
    };

    /*
     * An island's edge is the sea.
     *
     * A town out on an ocean tile was drawn like one in a field — every cell of its boundary a
     * way out onto ground that, on the overworld, is open water and can only be reached by
     * boat. So the rim is water and everything beyond it is too, and the only ways in and out
     * are piers (`pierFrom`, below), which is where a boat would put anybody ashore.
     *
     * Ahead of the wall: a rampart round a rock in the sea is the harbour, and the harbour is
     * what is drawn.
     */
    if (island) {
        cells.forEach(row => row.forEach((cell, x) => {
            if (cell.type === 'void') row[x] = { type: 'water', walkable: false };
        }));
        ring.forEach(at => {
            if (!onSeam(at)) setCell(cells, at, 'water');
        });
    } else if (size.walled) {
        ring.forEach(at => setCell(cells, at, 'wall'));
    } else {
        /*
         * An open settlement has no wall, and you leave it the way you arrived.
         *
         * Every cell on the boundary is a way out, which is what "a hamlet in a field" should
         * mean — there is no gate to find and no wall to walk round, and the direction you
         * leave in is the one you were already going.
         */
        /* The outer edge only: a seam with the next quarter is not a way out of town. */
        ring.forEach(at => {
            if (!onSeam(at)) setCell(cells, at, 'exit');
        });
    }

    /*
     * Where the party arrives.
     *
     * The southernmost point of the boundary that has walkable ground immediately inside it.
     * Chosen rather than fixed, because a gate cut at an arbitrary point can open onto the
     * back wall of a warehouse — and a way in you cannot walk through is not a way in.
     */
    /*
     * On the town's outer edge, never on a seam with the next quarter — a gate to the overworld
     * in the wall between two quarters would let the party walk out of the middle of the city.
     *
     * A quarter with no outer edge at all — the core of a city with quarters all round it —
     * has no gate. Forcing one onto a seam cut it into the wall between two quarters, and the
     * ground inside it could be a pocket boxed in by that wall; the reachability pass then
     * walled up everything it could not reach from there, and the core came out solid. The
     * party arrives in its middle instead (`MapEntry.findEntryCell`, with no exit to stand on)
     * and leaves through a quarter that has an edge.
     */
    const outer = ring.filter(at => !onSeam(at));
    const enclosed = ownerAt !== null && outer.length === 0;
    const approachable = (outer.length > 0 ? outer : ring).filter(walkableInward);
    const gateSite: Position | null = enclosed
        ? null
        : approachable.length > 0
            ? approachable.reduce((best, at) => (at.y > best.y ? at : best), approachable[0])
            : ring[0] ?? { x: footprint.centre.x, y: footprint.centre.y };

    /* The walkable ground nearest the middle, for a quarter entered from within the town. */
    const middleGround = (): Position => {
        let best: Position = { x: footprint.centre.x, y: footprint.centre.y };
        let bestReach = Infinity;
        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!cell.walkable || cell.type === 'door') return;
            /* Not where the well or fountain will be stamped, last, over whatever is there. */
            if (heartRect && x >= heartRect.x && x < heartRect.x + heartRect.width
                && y >= heartRect.y && y < heartRect.y + heartRect.height) return;
            const reach = Math.abs(x - footprint.centre.x) + Math.abs(y - footprint.centre.y);
            if (reach < bestReach) {
                bestReach = reach;
                best = { x, y };
            }
        }));
        return best;
    };

    /*
     * The gate, and the cell inside it that roads and the reachability pass work from. That
     * cell used to be painted an `entrance` — a picture of a doorway one step inside the real
     * one, which did nothing. The party arrives on a way out now (`MapEntry.findEntryCell`),
     * so it is left as the ground it is.
     */
    const entry = gateSite ? inward(gateSite) : middleGround();

    /**
     * A pier out across an island's rim, with the way out at its end.
     *
     * Straight out from the town, the opposite way to `inward`, so it is one orthogonal line
     * joined to the street behind it and `sealUnreachable`, which floods four ways, reaches all
     * of it. Planked as `path` over the water, as the shipped quay designs are. The cells are
     * kept so nothing is put down on them later: a person standing on a pier one plank wide
     * would close the only way off the island.
     */
    const pier = new Set<string>();
    const pierFrom = (at: Position): void => {
        const back = inward(at);
        const out = { x: at.x - back.x, y: at.y - back.y };
        const planks: Position[] = [at];
        for (let step = 1; step <= PIER_REACH; step++) {
            const next = { x: at.x + out.x * step, y: at.y + out.y * step };
            if (cells[next.y]?.[next.x]?.type !== 'water') break;
            planks.push(next);
        }
        planks.forEach((plank, index) => {
            setCell(cells, plank, index === planks.length - 1 ? 'exit' : 'path');
            pier.add(`${plank.x},${plank.y}`);
        });
    };

    /* A gate, or on an island a pier. */
    const wayOutAt = (at: Position): void => {
        if (island) pierFrom(at);
        else setCell(cells, at, 'exit');
    };

    if (gateSite) wayOutAt(gateSite);

    /*
     * Buildings grown into the wall.
     *
     * §5.1 deferred this and said why: it is not a drawing problem at all. The boundary
     * is painted as a ring *after* every plot has been stamped, and the plot stream
     * keeps a clear cell between the outermost sites and that ring — so nothing the
     * generator builds can ever touch the wall, and a walled town is a wall with a gap
     * behind it all the way round. Real ones are not. A town runs out of room inside
     * its own defences and builds *against* them, using the wall as a back wall.
     *
     * So what is wanted is elements placed **on that line**, which is this pass.
     *
     * ## The wall stays a wall
     *
     * That is the one property this must not break, and the reason the stamped design
     * is overpainted afterwards rather than trusted. A shipped design puts its door on
     * whichever edge suited the drawing; on three of the four sides of town that edge
     * faces *outward*, and a door in the town wall is a breach. Every cell of the
     * stamp that lies on the ring is repainted to wall, and one door is cut on the
     * inward face — which is how a mural house actually works: you go in from the
     * street, and from outside it is the wall.
     *
     * `sealUnreachable` runs after everything and is the backstop, so the worst case
     * here is a building that becomes solid rather than a town that cannot be crossed.
     */
    if (size.walled && !island) growIntoWall({
        cells, footprint, ring, rng: rng.derive('mural'), library, designsOn,
        avoid: gateSite ? [gateSite, entry] : [entry], placed, buildings, size,
        reserved: heartRect,
        wallEach: close ? MURAL_PER_CLOSE_RING_CELLS : undefined,
        likelihood: part => favour(theme, part.id) * favourFor(traits, part.traits)
    });

    /**
     * The ways out a street is worth running to.
     *
     * Not the same thing as "the exits". An **unwalled** settlement makes every cell of its
     * boundary an exit — that is what "a hamlet in a field" means, there is no gate to find
     * and you leave in the direction you were already going — so a road to every exit would
     * be four hundred roads. What a road wants is the handful of places somebody actually
     * arrives at and departs from.
     *
     * The main gate always. The compass gates of a walled city, which are real and few. And
     * for a settlement that is several quarters, the middle of each side it shares with a
     * neighbour, because that is where a district crossing gets cut (`gateCell`) and a
     * crossing nobody can walk to is a crossing nobody finds.
     */
    const waysOut: Position[] = [entry];

    /*
     * More gates, for somewhere large enough to need them.
     *
     * Spread by compass point rather than at random: a city with three gates all on the south
     * wall is a city with one gate and two decorations.
     */
    /* Never on a seam: an enclosed quarter has no outer wall to cut them in. */
    if (size.walled && size.gates > 0 && !enclosed) {
        const bearings: Array<(at: Position) => number> = [
            at => -at.y,           // north
            at => at.x,            // east
            at => -at.x            // west
        ];

        bearings.slice(0, size.gates).forEach(score => {
            const best = approachable
                .filter(at => at !== gateSite)
                .reduce(
                    (winner, at) => (winner === null || score(at) > score(winner) ? at : winner),
                    null as Position | null
                );
            if (best) {
                wayOutAt(best);
                waysOut.push(inward(best));
            }
        });
    }

    /*
     * And the sides a neighbouring quarter lies on.
     *
     * A quarter does not know which of its neighbours exist — `buildCityInstance` decides
     * that after this function has returned — so all four sides are served. Four spurs is
     * the right answer for a city and would be absurd for a hamlet, which is exactly why
     * this is behind the quarter count.
     */
    if (quarters > 1) {
        const middle = footprint.centre;
        ([
            { x: middle.x, y: 0 },
            { x: middle.x, y: size.height - 1 },
            { x: 0, y: middle.y },
            { x: size.width - 1, y: middle.y }
        ] as Position[]).forEach(side => {
            const nearest = ring.reduce<Position | null>(
                (best, at) => {
                    const reach = Math.abs(at.x - side.x) + Math.abs(at.y - side.y);
                    const closest = best === null
                        ? Infinity
                        : Math.abs(best.x - side.x) + Math.abs(best.y - side.y);
                    return reach < closest ? at : best;
                },
                null
            );
            if (nearest) waysOut.push(inward(nearest));
        });
    }

    const plazaCentre = {
        x: plaza.x + Math.floor(plaza.width / 2),
        y: plaza.y + Math.floor(plaza.height / 2)
    };

    /*
     * ---- The streets ------------------------------------------------------
     *
     * Last, over a finished town, because a road is defined by what it joins and none of
     * that existed until now: which buildings were actually drawn, where their doors ended
     * up, which gates were cut.
     *
     * This also replaces the short paved spur that used to run straight up from the gate
     * towards the middle. That was the one honest road on the map — it went from a real
     * place to a real place — and it is now the first edge of a network that does the same
     * thing for everywhere else.
     */
    layRoads({
        cells,
        verge: theme.verge,
        buildings,
        hub: plazaCentre,
        waysOut
    });
    if (close) openLanes(cells, theme.verge);

    /*
     * A fortifying holder walls the square into a keep.
     *
     * The most visible thing control does to a map: under the Crown or the Covenant you arrive
     * at a guarded enclosure, under the Consortium or the Freeholders at an open market. Two
     * gaps on opposite sides, so the plaza stays crossable.
     */
    if (build.walledPlaza) {
        for (let y = plaza.y; y < plaza.y + plaza.height; y++) {
            for (let x = plaza.x; x < plaza.x + plaza.width; x++) {
                const onEdge =
                    x === plaza.x || y === plaza.y ||
                    x === plaza.x + plaza.width - 1 || y === plaza.y + plaza.height - 1;
                if (onEdge) setCell(cells, { x, y }, 'wall');
            }
        }
        setCell(cells, { x: plazaCentre.x, y: plaza.y }, 'door');
        setCell(cells, { x: plazaCentre.x, y: plaza.y + plaza.height - 1 }, 'door');
    }


    /*
     * Townsfolk, on the streets.
     *
     * A street with nobody on it is a diagram. These stand on paving anywhere in the town,
     * which is also what makes "who will talk to you" unpredictable without making it unfair —
     * everyone says something, and very occasionally somebody will come with you.
     */
    const folk = rng.derive('townsfolk');
    const wanted = Math.round((6 + difficulty) * (size.width / 80) * (layoutVersion >= 2 ? LIVELIER : 1) * (close ? CLOSER : 1));

    for (let attempt = 0, added = 0; attempt < wanted * 40 && added < wanted; attempt++) {
        const at = { x: folk.int(1, size.width - 2), y: folk.int(1, size.height - 2) };
        const cell = cells[at.y]?.[at.x];

        if (!cell || !cell.walkable || cell.placementType) continue;
        if (cell.type !== 'path') continue;
        if (at.x === entry.x && at.y === entry.y) continue;

        setCell(cells, at, 'path', 'npc_location');
        added++;
    }

    /*
     * The nucleus, stamped.
     *
     * Its ground was reserved before the buildings were placed — see the note up there for
     * why, and what happened when it was not. Stamped here, last of all, so that nothing
     * paves over it afterwards.
     */
    if (heart && heartDesign && heartRect) {
        stamp(cells, heartDesign.room, { x: heartRect.x, y: heartRect.y }, heart.role);
        placed.push({ part: heart, design: heartDesign, rect: heartRect, nucleus: true });
    }

    /*
     * Somebody in the square, always.
     *
     * It was set beside the middle of the square before the nucleus was stamped, and the
     * nucleus — a well, a fountain, a statue, a garden — is stamped last, over it: measured
     * over 80 towns, the person was there in none. Placed now, after the stamp, on the free
     * ground nearest the middle that can be walked to.
     */
    const plazaSpot = (() => {
        let best: Position | null = null;
        let bestReach = Infinity;
        for (let y = plaza.y; y < plaza.y + plaza.height; y++) {
            for (let x = plaza.x; x < plaza.x + plaza.width; x++) {
                const cell = cells[y]?.[x];
                if (!cell?.walkable || cell.placementType || cell.type === 'door') continue;
                const reach = Math.abs(x - plazaCentre.x) + Math.abs(y - plazaCentre.y);
                if (reach < bestReach) {
                    bestReach = reach;
                    best = { x, y };
                }
            }
        }
        return best;
    })();
    if (plazaSpot) {
        const ground = cells[plazaSpot.y][plazaSpot.x];
        /*
         * Where nobody here issues papers (no reeve, clerk or elder), whoever stands in the square
         * is the settlement's head, its elder, and sells a Base Charter (`trade/utils/Services.ts`).
         * A homestead of eight had nobody who could, and a party there could never found a base
         * (the base Phase 1 playtest). Only the marker's role: nothing moves.
         */
        const issuing = cells.some(row => row.some(cell => cell.placementType === 'npc_location'
            && CHARTER_ROLES.includes(String(cell.properties?.role ?? ''))));
        cells[plazaSpot.y][plazaSpot.x] = {
            ...ground, placementType: 'npc_location',
            ...(issuing ? {} : { properties: { ...(ground.properties ?? {}), role: 'elder' } })
        };
    }

    /* Beds and a fire for those who let rooms (`town/Furnish.ts`): before the lamps, which go where no hearth is. */
    if (layoutVersion >= 2) placed.forEach(({ rect }, at) => {
        for (let y = rect.y; y < rect.y + rect.height; y++) {
            for (let x = rect.x; x < rect.x + rect.width; x++) {
                const cell = cells[y]?.[x];
                if (cell?.placementType !== 'npc_location' || !LODGING_ROLES.has(String(cell.properties?.role ?? ''))) continue;
                furnishLodging({
                    kindAt: spot => cells[spot.y]?.[spot.x]?.type,
                    keeps: spot => cells[spot.y]?.[spot.x]?.placementType !== undefined,
                    put: (spot, kind) => setCell(cells, spot, kind)
                }, { x, y }, rng.derive(`lodging:${at}`));
                return;
            }
        }
    });

    /*
     * The lamps, for the night (`town/Lamps.ts`). After the nucleus, which stamps over
     * whatever was on its ground, and changing nothing that can be walked on.
     */
    lightStreets({ cells, buildings });

    // Last, and after everything that can raise a wall: the reachability guarantee.
    sealUnreachable(cells, entry);

    /*
     * The boatwright, by the way in: the street nearest the gate, which is the way down to
     * the water as much as any. In the core of a town of several quarters, which is where
     * the party arrives. After the seal, so the street chosen is one that can be walked to.
     * Not when the town built a boathouse, which has a boatwright of its own.
     */
    const boatwrightHere = cells.some(row => row.some(cell =>
        cell.placementType === 'npc_location' && cell.properties?.role === 'boatwright'));
    if ((options.quarter ?? 0) === 0 && !boatwrightHere && keepsBoatwright(rng, options.shore, options.river)) {
        let best: Position | null = null;
        let bestReach = Infinity;
        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (cell.type !== 'path' || !cell.walkable || cell.placementType) return;
            if (x === entry.x && y === entry.y) return;
            if (pier.has(`${x},${y}`)) return;
            const reach = Math.abs(x - entry.x) + Math.abs(y - entry.y);
            if (reach < bestReach) {
                bestReach = reach;
                best = { x, y };
            }
        }));
        if (best) {
            const at: Position = best;
            cells[at.y][at.x] = {
                ...cells[at.y][at.x],
                placementType: 'npc_location',
                properties: { ...(cells[at.y][at.x].properties ?? {}), role: 'boatwright' }
            };
        }
    }

    /* The hills, last of all: over a finished town, where nobody is put down any more. */
    const heights = layoutVersion >= 2
        ? raiseGround({
            cells, rng, entry,
            parts: placed.map(one => one.rect),
            square: plazaIndex >= 0 && drawn.has(sites[0]) ? plaza : null,
            walled: build.walledPlaza,
            close
        })
        : undefined;

    const held = faction ? `, and ${FACTIONS[faction].adjective} colors over the gate` : '';

    return {
        room: {
            /*
             * One id per quarter, and the core keeps the settlement's own.
             *
             * Connections are matched by room id, so quarters sharing one made every street in
             * a city join a map to itself. Suffixing only the outer quarters keeps a
             * single-map settlement — and every save that names one — exactly as it was.
             */
            id: quarter === 0 ? `city_${rng.seed}` : `city_${rng.seed}_q${quarter}`,
            name,
            description: `${size.name}: ${theme.flavour}${held}.`,
            dimensions: { width: size.width, height: size.height },
            cells,
            createdAt: new Date(),
            updatedAt: new Date(),
            tags: [
                'city', 'generated', `size:${size.id}`,
                ...(biome ? [`biome:${biome}`] : []),
                ...(faction ? [`faction:${faction}`] : [])
            ],
            difficulty,
            biome,
            /* The middle of town, which every quarter shares — see `Room.anchor`. */
            anchor: { ...layout.nucleus },
            /* Everything somebody might look for by its name; people know where they live themselves. */
            landmarks: placed.filter(({ part }) => part.category !== 'housing' && (part.kind === 'building' || SOUGHT_OUTDOORS.has(part.id))).map(({ part, rect }) => ({
                part: part.id, name: part.name, at: { x: rect.x, y: rect.y }, width: rect.width, height: rect.height
            })),
            ...(close ? {
                greens: placed.filter(({ part }) => part.kind === 'feature').map(({ part, rect }) => ({ part: part.id, at: { x: rect.x, y: rect.y }, width: rect.width, height: rect.height }))
            } : {}),
            ...(heights ? { heights } : {})
        },
        entry,
        plaza,
        buildings,
        parts: placed,
        districts,
        nucleus: layout.nucleus,
        quarter,
        quarters,
        tiles,
        plots: mineHere.map(plot => ({
            x: plot.x, y: plot.y, width: plot.width, height: plot.height
        })),
        size,
        footprint: cells.reduce(
            (total, row, y) => total + row.filter((_, x) => footprint.contains(x, y)).length,
            0
        )
    };
};

/** Whether two tiles share an edge, which is the only way a street can carry on into one. */
const neighbours = (a: { tx: number; ty: number }, b: { tx: number; ty: number }): boolean =>
    Math.abs(a.tx - b.tx) + Math.abs(a.ty - b.ty) === 1;

/** How far from a way out of town a street into the next quarter may be, in cells. */
const GATE_CLEAR_OF_EXIT = 3;

/**
 * Where a street between two quarters may go, on one quarter's map.
 *
 * Three faults were reported from one town, and each is a rule here:
 *
 * - **Not on somebody.** A townsperson was stood on the crossing, and talking to them meant
 *   stepping onto it and being carried into the next quarter. No marker, and no door.
 * - **Not by the way out.** A crossing in the gap beside the town's exit meant the party,
 *   arriving on the exit, was carried off by its first step, and could only leave by going to
 *   another quarter and back. None within `GATE_CLEAR_OF_EXIT` of an exit.
 * - **Not in a corridor.** A crossing that is the only way along a passage blocks it. At least
 *   three of its four sides are open ground.
 */
const gateCandidates = (level: CityLevel, taken: Set<string>): Position[] => {
    const cells = level.room.cells;
    const exits: Position[] = [];
    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.type === 'exit' || cell.type === 'entrance') exits.push({ x, y });
    }));

    const open = (x: number, y: number) => cells[y]?.[x]?.walkable === true;
    const found: Position[] = [];

    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (!cell.walkable || cell.placementType) return;
        if (cell.type === 'exit' || cell.type === 'entrance' || cell.type === 'door' || cell.type === 'steps') return;
        if (taken.has(`${x},${y}`)) return;
        if ([open(x + 1, y), open(x - 1, y), open(x, y + 1), open(x, y - 1)].filter(Boolean).length < 3) return;
        if (exits.some(at => Math.max(Math.abs(at.x - x), Math.abs(at.y - y)) <= GATE_CLEAR_OF_EXIT)) return;
        found.push({ x, y });
    }));

    return found;
};

/**
 * The two ends of a street between quarters `a` and `b`, lined up.
 *
 * Each end used to be chosen on its own map, as the cell furthest towards the other quarter, so
 * the two had nothing to do with each other: the party stepped through on the west side of the
 * core and arrived well down the West Quarter, which the town map showed plainly. Now both ends
 * are chosen in the settlement's own coordinates — a cell's place on its map less the middle of
 * town, which every quarter shares (`nucleus`). The street goes where the two quarters' ground
 * meets: the cell of `a` nearest the point between the two quarters' middles, and the cell of
 * `b` nearest that. A road is preferred to open ground by a few cells' worth.
 */
const gatePair = (
    a: CityLevel,
    b: CityLevel,
    takenA: Set<string>,
    takenB: Set<string>
): { here: Position; there: Position } | null => {
    const inTown = (level: CityLevel, at: Position): Position =>
        ({ x: at.x - level.nucleus.x, y: at.y - level.nucleus.y });

    const middleOf = (level: CityLevel): Position => {
        let sumX = 0;
        let sumY = 0;
        let count = 0;
        level.room.cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!cell.walkable) return;
            sumX += x - level.nucleus.x;
            sumY += y - level.nucleus.y;
            count++;
        }));
        return count > 0 ? { x: sumX / count, y: sumY / count } : { x: 0, y: 0 };
    };

    const nearest = (level: CityLevel, candidates: Position[], to: Position): Position | null => {
        let best: Position | null = null;
        let bestScore = Infinity;
        candidates.forEach(at => {
            const town = inTown(level, at);
            const road = level.room.cells[at.y][at.x].type === 'path' ? 0 : 4;
            const score = Math.hypot(town.x - to.x, town.y - to.y) + road;
            if (score < bestScore) {
                bestScore = score;
                best = at;
            }
        });
        return best;
    };

    const fromA = gateCandidates(a, takenA);
    const fromB = gateCandidates(b, takenB);
    if (fromA.length === 0 || fromB.length === 0) return null;

    const ma = middleOf(a);
    const mb = middleOf(b);
    const between = { x: (ma.x + mb.x) / 2, y: (ma.y + mb.y) / 2 };

    let here = nearest(a, fromA, between);
    if (!here) return null;
    let there = nearest(b, fromB, inTown(a, here));
    if (!there) return null;

    /*
     * And then each end drawn to the other, a few times over.
     *
     * Where the two quarters' open ground does not meet at the middle — a wall on one side,
     * a building on the other — the first pick on each side can still be a long way apart.
     * Alternating *nearest to the other end* walks the pair along the boundary until they face
     * each other, which is the whole of what lining them up means.
     */
    for (let round = 0; round < 4; round++) {
        const nextHere = nearest(a, fromA, inTown(b, there));
        const nextThere = nextHere ? nearest(b, fromB, inTown(a, nextHere)) : null;
        if (!nextHere || !nextThere) break;
        if (nextHere.x === here.x && nextHere.y === here.y
            && nextThere.x === there.x && nextThere.y === there.y) break;
        here = nextHere;
        there = nextThere;
    }

    return { here, there };
};

/**
 * Build a playable settlement: one map, or several joined at their edges.
 *
 * §3 of the framework. A settlement whose ground will not fit on a grid the game can draw becomes
 * a set of **quarters**, and the party walks from one into the next exactly as it walks down a
 * stairway — the machinery for a location made of several maps already exists, because that is
 * what a dungeon is.
 *
 * What is *not* split is the settlement itself. Every quarter is drawn from the same plot stream
 * and the same pressure model run over the whole population, so a city has one temple and one
 * market square rather than one per map. See `generateCityLevel`.
 */
/**
 * What to call a quarter, from where it lies relative to the middle of town.
 *
 * Every quarter used to carry the settlement's own name, which made a district
 * boundary invisible: the header said Bleakmoor before you crossed and Bleakmoor after, the
 * log said you had arrived somewhere you appeared already to be, and the only honest reading
 * of the screen was that nothing had happened.
 *
 * A compass bearing is the one label that needs no extra data and means something to a
 * player standing in the street. The core keeps the plain name, so a settlement that fits on
 * one map — and every save that names one — is untouched.
 */
const QUARTER_BEARINGS: Record<string, string> = {
    '0,-1': 'North', '1,-1': 'Northeast', '1,0': 'East', '1,1': 'Southeast',
    '0,1': 'South', '-1,1': 'Southwest', '-1,0': 'West', '-1,-1': 'Northwest'
};

const quarterName = (
    name: string,
    tiles: Array<{ tx: number; ty: number }>,
    at: number,
    taken: Set<string>
): string => {
    if (at === 0) return name;

    const dx = Math.sign(tiles[at].tx - tiles[0].tx);
    const dy = Math.sign(tiles[at].ty - tiles[0].ty);
    const bearing = QUARTER_BEARINGS[`${dx},${dy}`] ?? 'Outer';

    /*
     * A big enough city has two quarters on the same bearing — the tiling runs further out
     * than the eight compass points do. The far one is the Outer, and past that they are
     * numbered, because two districts sharing a name is the problem this function exists to
     * solve rather than a smaller version of it.
     */
    for (const prefix of [bearing, `Outer ${bearing}`]) {
        const candidate = `${name}, the ${prefix} Quarter`;
        if (!taken.has(candidate)) {
            taken.add(candidate);
            return candidate;
        }
    }

    const numbered = `${name}, the ${bearing} Quarter (${at})`;
    taken.add(numbered);
    return numbered;
};

export const buildCityInstance = (options: CityOptions & {
    locationId: string;
}): {
    room: Room;
    instance: MapInstance;
    /** Every quarter's template, the core first. */
    rooms: Room[];
    /** Every quarter's instance, the core first. */
    instances: MapInstance[];
} => {
    const baseId = `city_${options.locationId}`;

    // The core first, because it is the one that knows how many quarters there are.
    const core = generateCityLevel({ ...options, quarter: 0 });
    const tiles = core.tiles;
    const levels: CityLevel[] = [core, ...Array.from(
        { length: core.quarters - 1 },
        (_, index) => generateCityLevel({ ...options, quarter: index + 1 })
    )];

    const taken = new Set<string>();

    const instances: MapInstance[] = levels.map((level, index) => {
        const instanceId = index === 0 ? baseId : `${baseId}_Q${index}`;

        return {
            id: instanceId,
            locationId: options.locationId,
            name: quarterName(level.room.name, tiles, index, taken),
            level: index,
            layout: options.layout ?? TOWN_LAYOUT,
            seed: options.rng.seed,
            rooms: [{
                instanceId: `${instanceId}_r0`,
                roomTemplateId: level.room.id,
                origin: { x: 0, y: 0 },
                exploredCells: [],
                consumedPlacements: []
            }],
            connections: [],
            entities: []
        };
    });

    /*
     * Each way through is one connection, held by *both* quarters it joins.
     *
     * `findConnectionAt` matches either end against the map it is standing on, so holding it on
     * both sides is what makes a street work in both directions without a second connection
     * pointing back — the same arrangement the dungeon stairways use.
     */
    /* Cells already holding a street, per quarter, so two streets never share one. */
    const gates = levels.map(() => new Set<string>());

    const join = (a: number, b: number) => {
        const pair = gatePair(levels[a], levels[b], gates[a], gates[b]);
        if (!pair) return;
        const { here, there } = pair;
        gates[a].add(`${here.x},${here.y}`);
        gates[b].add(`${there.x},${there.y}`);

        const connection: Connection = {
            id: `${baseId}_street_${a}_${b}`,
            fromRoomId: levels[a].room.id,
            fromCell: here,
            toRoomId: levels[b].room.id,
            toCell: there,
            kind: 'district'
        };

        instances[a].connections.push(connection);
        instances[b].connections.push(connection);
    };

    /*
     * Every quarter is joined to the ones it shares an edge with.
     *
     * A grid rather than a hub, so a player can cross a city round the outside as well as through
     * the middle, and no quarter is a dead end reached one way only.
     */
    tiles.forEach((tile, a) => tiles.forEach((other, b) => {
        if (b <= a || !neighbours(tile, other)) return;
        join(a, b);
    }));

    /*
     * Anything the tiling left stranded is joined to the core anyway.
     *
     * A settlement is a spiral of buildings, not a solid block, so it can occupy two tiles that
     * touch only at a corner. Leaving that quarter unreachable would be a settlement the party
     * can see on the map and never walk into — the charter's no-hard-fail rule, at the scale of a
     * whole district.
     */
    instances.forEach((instance, at) => {
        if (at === 0 || instance.connections.length > 0) return;
        join(0, at);
    });

    return {
        room: core.room,
        instance: instances[0],
        rooms: levels.map(level => level.room),
        instances
    };
};
