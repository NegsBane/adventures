/**
 * What stands and grows between the houses of a town: yards with their fences and beds, trees along
 * the streets, stalls on the square, orchards and fields on what is left.
 *
 * A town's map says "grass" for all of it, and in three dimensions that was a lawn with a house here
 * and there. This is for the eye alone, as the houses are (`Homes.ts`): the rules know the ground
 * there as free, so it changes no save and no map, and a town somebody has been in gets it too.
 *
 * ## Nobody is shut in or out
 *
 * On the stage a fence is a fence. So nothing is put anywhere that a street needs: only on open
 * ground and in the middle of the square, never before a door, on a stair, at a way out or where
 * somebody stands. And each solid thing is set down only where the ground around it stays in one
 * piece without it (`stays`), so whatever could be walked to before still can. A fence that would
 * close a yard leaves its last length out: that is its gate.
 *
 * What is left after the houses' own yards, the streets and the square is used up piece by piece
 * (`Grounds.ts`): in a town that stands close there is no bare ground but where people walk.
 */

import { CELL_TYPES, CellType, Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { findPlacements } from '../../game-map/utils/Spawning';
import { STAIR_CELLS, WALK_UP } from '../../game-map/utils/Relief';
import { furnishLodging, LODGING_ROLES } from '../../game-map/data/town/Furnish';
import { createRng, hashSeed, Rng } from '../../../shared/utils/Rng';
import { FREE, greensOf, hasHomes, Home, homesOf, outOfTown, STREET } from './Homes';
import { dressGreens, Site, fillGround } from './Grounds';
import type { Layout } from './Places';

/** What stands in the way. The rest of what is laid here is walked over: beds, crops, flowers. */
const SOLID = new Set(['tree', 'fruit_tree', 'pine', 'palm', 'hedge', 'fence', 'stone_fence', 'bench', 'barrel', 'crate', 'sacks', 'market_stall',
    'cart', 'wagon', 'wheelbarrow', 'haystack', 'beehives', 'trough', 'lumber_yard', 'coop', 'well', 'signpost', 'lumber_rack', 'cart_shed',
    'tannery', 'grave', 'weapon_rack', 'ornamental_tree', 'shrubs', 'cactus']);
/** What winter takes: under snow the ground is only white. */
const SUMMER = new Set(['flowers', 'grain_field', 'vegetable_field', 'garden_plot', 'berry_bushes', 'vine_rows', 'herb_field', 'mushroom_bed', 'desert_orchard']);

/** How the flat maps draw what only the stage has a word for. */
const DRAWN_AS: Record<string, CellType> = {
    fruit_tree: 'tree', pine: 'tree', palm: 'tree', stone_fence: 'fence', sacks: 'crate', market_stall: 'counter', cart: 'crate', wagon: 'crate',
    wheelbarrow: 'crate', haystack: 'grain_field', beehives: 'crate', trough: 'crate', signpost: 'sign', shrubs: 'hedge', cactus: 'hedge'
};
export const drawnAs = (kind: string): CellType => DRAWN_AS[kind] ?? (kind as CellType);

/** No more solid things than this in one place: each is drawn, and each throws a shadow. */
const MOST = 480;
/** What the rest of the ground is used for may come to so many more. */
const MOST_IN_ALL = 720;
/** And no more of everything together, beds and flowers too. */
const MOST_LAID = 1500;
/** Of the 49 cells around one, so many have to be paved for it to lie on a square, and not on a street or a crossing. */
const SQUARE = 32;
/** The square of open ground that gets a field or an orchard, and how many are tilled: crops cost more to draw than trees. */
const FIELD = { width: 11, height: 9 };
const MOST_FIELDS = 5;

/** What lies on a town's free ground, by the cell's place in the layout. The same for the same town. */
export type Yards = Map<number, string>;

/** What stands on a town's free ground: its houses, its yards, and the courts where the ground is trodden bare. */
export interface Town { homes: Home[]; yards: Yards; earth: Set<number> }

/** Of each town's room: its houses and its yards. A town does not change. */
const known = new WeakMap<Room, Town>();
export const townOf = (map: MapInstance, templates: Map<string, Room>, layout: Layout): Town => {
    const room = templates.get(map.rooms[0]?.roomTemplateId ?? '');
    if (!hasHomes(map) || !room) return { homes: [], yards: new Map(), earth: new Set() };
    let made = known.get(room);
    if (!made) {
        const homes = homesOf(map, templates, layout);
        made = { homes, ...yardsOf(map, templates, layout, homes) };
        known.set(room, made);
    }
    return made;
};

/** The layout with its yards in it, for the stage. Under snow only what stands above it. */
export const withYards = (map: MapInstance, templates: Map<string, Room>, layout: Layout, snowed = false): Layout => {
    const { homes, yards, earth } = townOf(map, templates, layout);
    if (yards.size === 0 && homes.length === 0) return layout;
    const kinds = [...layout.kinds];
    const unders = new Map(layout.unders ?? []);
    /*
     * In the mountains and the swamp the ground between the houses is rubble on the map. Heaps of stones
     * on every step of it, and in every kitchen, are not what a town stands on: here and there one lies.
     */
    const under = snowed ? 'snow' : 'grass';
    kinds.forEach((kind, at) => {
        if (kind !== 'rubble') return;
        if (hashSeed(`${map.id}:heap:${at}`) % 11 > 0) kinds[at] = under;
        else unders.set(at, under);
    });
    homes.forEach(({ x, y, w, h }) => {
        for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) if (kinds[cy * layout.width + cx] === 'rubble') kinds[cy * layout.width + cx] = under;
    });
    if (!snowed) earth.forEach(at => { if (FREE.has(kinds[at])) kinds[at] = 'dirt'; });
    yards.forEach((kind, at) => {
        /* (Stalls stand on the paving, beds on a floor, everything else on ground that is still open.) */
        if (FREE.has(kinds[at]) ? kinds[at] === 'snow' && SUMMER.has(kind) : !STREET.has(kinds[at]) && kinds[at] !== 'floor') return;
        /* On the ground that was there, and not on that of the street beside it. */
        if (SOLID.has(kind)) unders.set(at, kinds[at] === 'rubble' ? under : kinds[at]);
        kinds[at] = kind;
    });
    return { ...layout, kinds, unders };
};

export const yardsOf = (map: MapInstance, templates: Map<string, Room>, layout: Layout, homes: Home[]): Pick<Town, 'yards' | 'earth'> => {
    const { width, height, kinds, heights } = layout;
    const rng = createRng(hashSeed(`${map.id}:yards`));
    const yards: Yards = new Map();
    const earth = new Set<number>();
    const close = (map.layout ?? 1) >= 3;
    let most = MOST;
    const at = (x: number, y: number): number => y * width + x;
    const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height;

    /* ---- What is there already ---- */
    const open = new Uint8Array(width * height);
    kinds.forEach((kind, i) => { open[i] = CELL_TYPES[kind as CellType]?.walkable ? 1 : 0; });
    homes.forEach(({ x, y, w, h }) => { for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) open[at(cx, cy)] = 0; });
    /** Ground that stays clear: before doors, around people and stairs, and at the ways out. */
    const clear = new Uint8Array(width * height);
    const keep = (x: number, y: number, reach: number): void => {
        for (let cy = y - reach; cy <= y + reach; cy++) for (let cx = x - reach; cx <= x + reach; cx++) if (inside(cx, cy)) clear[at(cx, cy)] = 1;
    };
    kinds.forEach((kind, i) => {
        const x = i % width, y = Math.floor(i / width);
        if (kind === 'exit' || kind === 'entrance') keep(x, y, 2);
        else if (kind === 'door' || STAIR_CELLS.has(kind as CellType)) keep(x, y, 1);
    });
    findPlacements(map, templates).forEach(({ position }) => keep(position.x - layout.minX, position.y - layout.minY, 1));
    homes.forEach(({ x, y, w, h, door }) => {
        const [fx, fy] = [[x + Math.floor((w - 1) / 2), y + h], [x + w, y + Math.floor((h - 1) / 2)], [x + Math.floor((w - 1) / 2), y - 1], [x - 1, y + Math.floor((h - 1) / 2)]][door];
        keep(fx, fy, 1);
    });

    /** Whether the ground around a cell stays in one piece when something stands on it. */
    const stays = (x: number, y: number): boolean => {
        const ring = AROUND.map(([dx, dy]) => inside(x + dx, y + dy) && open[at(x + dx, y + dy)] === 1
            && (!heights || Math.abs(heights[at(x + dx, y + dy)] - heights[at(x, y)]) <= WALK_UP));
        if (ring.every(Boolean)) return true;
        /* Around it once: how many stretches of open ground there are that somebody could come from. */
        const start = ring.indexOf(false);
        let pieces = 0;
        for (let i = 1, side = false; i <= 8; i++) {
            const k = (start + i) % 8;
            if (ring[k]) side = side || k % 2 === 1;
            else { if (side) pieces++; side = false; }
        }
        return pieces === 1;
    };
    const even = (x: number, y: number): boolean => !heights
        || [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => !inside(x + dx, y + dy) || Math.abs(heights[at(x + dx, y + dy)] - heights[at(x, y)]) <= WALK_UP);
    let solid = 0;
    const free = (x: number, y: number): boolean => inside(x, y) && open[at(x, y)] === 1 && !clear[at(x, y)] && FREE.has(kinds[at(x, y)]) && !yards.has(at(x, y));
    const put = (x: number, y: number, kind: string, paved = false): boolean => {
        const i = at(x, y);
        if (!(paved ? inside(x, y) && open[i] === 1 && !clear[i] && STREET.has(kinds[i]) && !yards.has(i) : free(x, y)) || !even(x, y)) return false;
        if (SOLID.has(kind)) {
            if (solid >= most || !stays(x, y)) return false;
            open[i] = 0;
            solid++;
        }
        yards.set(i, kind);
        return true;
    };
    const sandy = kinds.filter(kind => kind === 'sand').length > kinds.filter(kind => kind === 'grass').length;
    const pick = (from: Rng, words: string): string => from.pick(words.split(' '));
    const tree = (from: Rng): string => (sandy ? 'palm' : from.bool(0.45) ? 'fruit_tree' : 'tree');

    /* ---- Beds and a fire where rooms are let: a town of the first layout had a bare hall there (`town/Furnish.ts`) ---- */
    if ((map.layout ?? 1) < 2) findPlacements(map, templates).forEach(({ position, properties }) => {
        if (!LODGING_ROLES.has(String(properties?.role ?? ''))) return;
        const people = new Set(findPlacements(map, templates).map(one => `${one.position.x},${one.position.y}`));
        furnishLodging({
            kindAt: spot => (inside(spot.x, spot.y) ? kinds[at(spot.x, spot.y)] : undefined),
            keeps: spot => people.has(`${spot.x + layout.minX},${spot.y + layout.minY}`),
            put: (spot, kind) => { yards.set(at(spot.x, spot.y), kind); open[at(spot.x, spot.y)] = 0; }
        }, { x: position.x - layout.minX, y: position.y - layout.minY }, rng.derive(`lodging:${position.x},${position.y}`));
    });

    /* ---- Stalls and what belongs to them, on the square: paving that is broad all around, and not a street ---- */
    const market = rng.derive('market');
    const wide: Array<{ x: number; y: number }> = [];
    const greens = greensOf(map, templates, layout);
    const site: Site = {
        width, height, free, sandy, full: () => solid >= most || yards.size >= MOST_LAID, out: outOfTown(map, templates, layout),
        put: (x, y, kind, paved) => {
            if (kind !== 'dirt') return put(x, y, kind, paved);
            if (!free(x, y)) return false;
            earth.add(at(x, y));
            return true;
        }
    };
    dressGreens(site, greens, rng.derive('greens'));
    kinds.forEach((kind, i) => {
        if (!STREET.has(kind)) return;
        const x = i % width, y = Math.floor(i / width);
        let paved = 0;
        for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) {
                const street = inside(x + dx, y + dy) && STREET.has(kinds[at(x + dx, y + dy)]);
                if (!street && Math.max(Math.abs(dx), Math.abs(dy)) <= 1) return;
                paved += street ? 1 : 0;
            }
        }
        if (paved >= SQUARE) wide.push({ x, y });
    });
    const stalls: Array<{ x: number; y: number }> = [];
    market.shuffle(wide).forEach(spot => {
        if (stalls.length >= 7 || stalls.some(one => Math.max(Math.abs(one.x - spot.x), Math.abs(one.y - spot.y)) < 3)) return;
        if (!put(spot.x, spot.y, market.bool(0.72) ? 'market_stall' : pick(market, 'cart wagon'), true)) return;
        stalls.push(spot);
        put(spot.x + (market.bool() ? 1 : -1), spot.y, pick(market, 'sacks barrel crate'), true);
    });

    /* ---- A yard behind each house, or beside it ---- */
    homes.forEach((home, index) => {
        const own = rng.derive(`home:${index}`);
        if (own.bool(0.3)) return;
        const deep = own.int(3, 4);
        /* Behind it as wide as the lot and one step more on each side. `far`: from the house to the end of the yard. */
        const back = [[0, -1], [-1, 0], [0, 1], [1, 0]][home.door];
        const along = home.door % 2 === 0 ? home.w : home.h;
        const cellOf = (across: number, off: number): [number, number] => (home.door % 2 === 0
            ? [home.x - 1 + across, back[1] < 0 ? home.y - 1 - off : home.y + home.h + off]
            : [back[0] < 0 ? home.x - 1 - off : home.x + home.w + off, home.y - 1 + across]);
        const rail = sandy ? 'stone_fence' : own.pickWeighted([{ value: 'fence', weight: 5 }, { value: 'hedge', weight: 3 }, { value: 'stone_fence', weight: 3 }]);
        const fits = [...Array((along + 2) * deep).keys()].filter(i => free(...cellOf(i % (along + 2), Math.floor(i / (along + 2))))).length;
        if (fits < (along + 2) * deep * 0.8) return;
        for (let off = 0; off < deep; off++) { put(...cellOf(0, off), rail); }
        for (let across = 1; across <= along; across++) put(...cellOf(across, deep - 1), rail);
        for (let off = deep - 1; off >= 0; off--) put(...cellOf(along + 1, off), rail);
        /* Beds in rows along the fence, a tree, and what a household has lying about. */
        const use = own.pickWeighted([{ value: 'garden', weight: 6 }, { value: 'orchard', weight: 3 }, { value: 'work', weight: 4 }]);
        for (let off = 0; off < deep - 1; off++) {
            for (let across = 1; across <= along; across++) {
                const [x, y] = cellOf(across, off);
                if (use === 'garden' && off > 0 && across !== 1 && own.bool(0.75)) put(x, y, pick(own, 'garden_plot garden_plot vegetable_field flowers flowers'));
                else if (use === 'orchard' && (across + off) % 2 === 0 && own.bool(0.7)) put(x, y, tree(own));
                else if (use === 'work' && own.bool(0.2)) put(x, y, pick(own, 'lumber_yard barrel crate haystack coop wheelbarrow trough sacks'));
            }
        }
        if (use === 'garden' && own.bool(0.6)) put(...cellOf(1, deep - 2), pick(own, sandy ? 'palm barrel' : 'fruit_tree beehives wheelbarrow barrel'));
    });

    /* ---- Along the streets: trees, benches, a cart that somebody left ---- */
    const verge = rng.derive('verge');
    const beside: Array<{ x: number; y: number }> = [];
    kinds.forEach((_, i) => {
        const x = i % width, y = Math.floor(i / width);
        if (free(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside(x + dx, y + dy) && STREET.has(kinds[at(x + dx, y + dy)]))) beside.push({ x, y });
    });
    const lined: Array<{ x: number; y: number }> = [];
    verge.shuffle(beside).forEach(spot => {
        if (lined.length >= beside.length / 9 || lined.some(one => Math.max(Math.abs(one.x - spot.x), Math.abs(one.y - spot.y)) < 4)) return;
        const kind = verge.pickWeighted([
            { value: tree(verge), weight: 10 }, { value: 'bench', weight: 3 }, { value: 'cart', weight: 1.4 }, { value: 'wagon', weight: 0.7 }, { value: 'barrel', weight: 1.5 },
            { value: 'trough', weight: 1 }, { value: 'signpost', weight: 0.7 }, { value: 'well', weight: 0.5 }, { value: 'flowers', weight: 3 }
        ]);
        if (put(spot.x, spot.y, kind)) lined.push(spot);
    });

    /* ---- And the ground that is left: fields, orchards, meadows with a few trees ---- */
    const country = rng.derive('fields');
    const shift = { x: country.int(0, FIELD.width - 1), y: country.int(0, FIELD.height - 1) };
    const fields: Array<{ x: number; y: number }> = [];
    if (!close) for (let y = shift.y; y + FIELD.height < height; y += FIELD.height) for (let x = shift.x; x + FIELD.width < width; x += FIELD.width) fields.push({ x, y });
    let tilled = 0;
    country.shuffle(fields).forEach(({ x: fx, y: fy }) => {
        const cells: Array<[number, number]> = [];
        for (let y = fy + 1; y < fy + FIELD.height - 1; y++) for (let x = fx + 1; x < fx + FIELD.width - 1; x++) cells.push([x, y]);
        if (cells.filter(([x, y]) => free(x, y)).length < cells.length * 0.9) return;
        const more = tilled < MOST_FIELDS ? 1 : 0;
        const use = country.pickWeighted([{ value: 'grain', weight: sandy ? 0 : 3 * more }, { value: 'greens', weight: 2 * more }, { value: 'orchard', weight: 3 }, { value: 'copse', weight: 7 }, { value: 'pasture', weight: 1.5 }, { value: 'meadow', weight: 1.5 }]);
        const right = fx + FIELD.width - 2, bottom = fy + FIELD.height - 2;
        const rail = sandy || country.bool(0.4) ? 'stone_fence' : 'fence';
        if (use === 'grain' || use === 'greens') {
            tilled++;
            /* Two strips with a path between them, a fence along one side, and something that waits for the harvest. */
            const crop = use === 'grain' ? 'grain_field' : pick(country, 'vegetable_field berry_bushes vine_rows');
            for (let y = fy + 2; y < bottom; y++) for (let x = fx + 2; x < right; x++) if (y !== fy + 4) put(x, y, crop);
            for (let x = fx + 1; x <= right; x++) put(x, fy + 1, rail);
            put(right, bottom, pick(country, 'haystack cart wheelbarrow'));
        } else if (use === 'orchard') {
            for (let y = fy + 2; y <= bottom - 1; y += 2) for (let x = fx + 2; x <= right - 1; x += 2) if (country.bool(0.85)) put(x, y, sandy ? 'palm' : 'fruit_tree');
            if (country.bool(0.5)) put(right, fy + 1, 'beehives');
        } else if (use === 'copse') {
            for (let k = 0; k < 14; k++) {
                const x = country.int(fx + 1, right), y = country.int(fy + 1, bottom);
                put(x, y, sandy ? 'palm' : country.bool(0.88) ? 'tree' : 'berry_bushes');
            }
        } else if (use === 'pasture') {
            for (let x = fx + 1; x <= right; x++) { put(x, fy + 1, rail); put(x, bottom, rail); }
            for (let y = fy + 2; y < bottom; y++) { put(fx + 1, y, rail); put(right, y, rail); }
            put(fx + 3, fy + 3, 'haystack');
            put(right - 2, bottom - 2, 'trough');
            if (country.bool(0.5)) put(right - 2, fy + 3, tree(country));
        } else {
            for (let k = 0; k < 5; k++) put(country.int(fx + 1, right), country.int(fy + 1, bottom), 'flowers');
            put(country.int(fx + 2, right - 1), country.int(fy + 2, bottom - 1), tree(country));
        }
    });

    most = MOST_IN_ALL;
    fillGround(site, rng.derive('ground'));
    return { yards, earth };
};

/** The eight cells around one, in a ring: the odd ones are its sides. */
const AROUND = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
