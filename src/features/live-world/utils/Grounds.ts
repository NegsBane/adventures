/**
 * The ground of a town that nobody has built on, piece by piece, down to the last corner between two
 * houses: a bed behind the kitchen, a yard with the wood stacked in it, a well with a tree over it,
 * a pen, an orchard.
 *
 * `Yards.ts` lays what belongs to a house, a street or the square, and leaves the rest as lawn. This
 * takes that rest apart into the largest rectangles it holds and makes something of each: in the
 * old town courts of beaten earth, where people work and draw water; toward the wall gardens, fields
 * and animals. It lays things only through `put`, which lets nothing stand where it would shut
 * anybody in or out.
 */

import { Rng } from '../../../shared/utils/Rng';

export interface Site {
    width: number;
    height: number;
    /** Whether something can be laid on a cell: open ground with nothing on it. */
    free(x: number, y: number): boolean;
    /** Lays something there, or says that it cannot stand there. `paved`: on a street's paving, and not beside it. */
    put(x: number, y: number, kind: string, paved?: boolean): boolean;
    /** How far out of the middle of town a cell lies (`Homes.outOfTown`). */
    out(x: number, y: number): number;
    /** Whether there is as much as can be drawn. What is left then stays lawn: bare earth with nothing on it is no court. */
    full(): boolean;
    /** Sand all around: palms and walls of stone, and nothing that needs rain. */
    sandy: boolean;
}

interface Piece { x: number; y: number; w: number; h: number }

/** No piece is larger than this: a field in a town is no farm, and a court between houses smaller still. */
const LARGEST = 9;
const LARGEST_COURT = 6;
/** A strip narrower than this is a corner to put something in, and no garden. */
const NARROW = 3;

const pick = (rng: Rng, words: string): string => rng.pick(words.split(' '));

/** The free ground as rectangles, the largest first. What is left over are single cells and strips. */
export const piecesOf = (site: Pick<Site, 'width' | 'height' | 'free' | 'out'>): Piece[] => {
    const { width, height } = site;
    const open = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) open[y * width + x] = site.free(x, y) ? 1 : 0;
    /** The largest rectangle whose upper left corner is a cell. */
    const from = (x: number, y: number): Piece => {
        let best: Piece = { x, y, w: 0, h: 0 };
        const largest = site.out(x, y) < 0.9 ? LARGEST_COURT : LARGEST;
        for (let h = 1, most = largest; h <= largest && y + h <= height; h++) {
            let w = 0;
            while (w < most && x + w < width && open[(y + h - 1) * width + x + w]) w++;
            most = w;
            if (w === 0) break;
            /* A square is worth more than a strip of the same size. */
            if (w * h * Math.min(w, h) > best.w * best.h * Math.min(best.w, best.h)) best = { x, y, w, h };
        }
        return best;
    };
    const pieces: Piece[] = [];
    const worth = (one: Piece): number => one.w * one.h * Math.min(one.w, one.h);
    let found: Piece[] = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (open[y * width + x]) found.push(from(x, y));
    while (found.length > 0) {
        found.sort((a, b) => worth(b) - worth(a) || a.y - b.y || a.x - b.x);
        const next: Piece[] = [];
        found.forEach(one => {
            let whole = true;
            for (let y = one.y; y < one.y + one.h && whole; y++) for (let x = one.x; x < one.x + one.w; x++) if (!open[y * width + x]) { whole = false; break; }
            if (!whole) { if (open[one.y * width + one.x]) next.push(from(one.x, one.y)); return; }
            pieces.push(one);
            for (let y = one.y; y < one.y + one.h; y++) for (let x = one.x; x < one.x + one.w; x++) open[y * width + x] = 0;
        });
        found = next;
    }
    return pieces;
};

/** Makes something of every piece of free ground. */
export const fillGround = (site: Site, rng: Rng): void => {
    const { put, sandy } = site;
    const tree = (): string => (sandy ? 'palm' : rng.bool(0.4) ? 'fruit_tree' : 'tree');
    /*
     * Each town has its own ways: carts or wagons, racks for boards or for hides. Every kind of thing has several
     * models, and all of them at once would take the room of a second town on the graphics card.
     */
    const cart = pick(rng, 'cart cart wagon'), rack = pick(rng, 'lumber_rack tannery'), bush = pick(rng, sandy ? 'cactus desert_orchard' : 'shrubs berry_bushes');
    /** Things here and there on a piece, more the larger it is, and most of them along its sides, as people put them down. */
    const strew = (one: Piece, words: string, each: number): void => {
        for (let k = Math.round(one.w * one.h / each); k > 0; k--) {
            const along = rng.bool(0.75), across = rng.bool();
            const x = along && !across ? one.x + (rng.bool() ? 0 : one.w - 1) : rng.int(one.x, one.x + one.w - 1);
            const y = along && across ? one.y + (rng.bool() ? 0 : one.h - 1) : rng.int(one.y, one.y + one.h - 1);
            put(x, y, pick(rng, words));
        }
    };
    const rail = (): string => (sandy ? 'stone_fence' : pick(rng, 'fence fence hedge stone_fence'));
    /* From the middle outward, so that it is the rim that stays lawn where there is more ground than can be used. */
    const ring = (one: Piece): number => Math.floor(site.out(one.x + one.w / 2, one.y + one.h / 2) * 4);
    piecesOf(site).map(one => ({ one, out: ring(one) })).sort((a, b) => a.out - b.out).forEach(({ one }) => {
        if (site.full()) return;
        const { x, y, w, h } = one;
        const right = x + w - 1, bottom = y + h - 1;
        const short = Math.min(w, h), long = Math.max(w, h);
        const out = site.out(x + w / 2, y + h / 2);
        const inTown = rng.next() > (out - 0.55) / 0.6;
        const every = (lay: (cx: number, cy: number) => void): void => { for (let cy = y; cy <= bottom; cy++) for (let cx = x; cx <= right; cx++) lay(cx, cy); };
        const somewhere = (): [number, number] => [rng.int(x, right), rng.int(y, bottom)];

        if (short < NARROW) {
            /* A strip or a corner: beside a house something always stands about. */
            const use = pick(rng, inTown ? 'goods goods wood tree green earth' : 'tree green green wood bed');
            if (inTown && use !== 'green') every((cx, cy) => put(cx, cy, 'dirt'));
            if (use === 'goods') strew(one, 'barrel crate sacks barrel wheelbarrow', Math.min(4, w * h));
            else if (use === 'wood') put(...somewhere(), pick(rng, `lumber_yard ${rack} lumber_yard`));
            else if (use === 'tree' && long > 1) put(...somewhere(), tree());
            else if (use === 'green') every((cx, cy) => { if (rng.bool(0.3)) put(cx, cy, pick(rng, sandy ? bush : `flowers flowers ${bush}`)); });
            else if (use === 'bed') every((cx, cy) => { if (rng.bool(0.6)) put(cx, cy, pick(rng, sandy ? 'desert_orchard' : 'garden_plot vegetable_field flowers')); });
            return;
        }

        if (inTown) {
            const use = rng.pickWeighted([
                { value: 'well', weight: long >= 4 ? 3 : 1 }, { value: 'work', weight: 4 }, { value: 'garden', weight: 3 },
                { value: 'trees', weight: 2 }, { value: 'store', weight: 3 }, { value: 'wash', weight: 1.5 }
            ]);
            if (use !== 'garden') every((cx, cy) => put(cx, cy, 'dirt'));
            const mx = x + Math.floor(w / 2), my = y + Math.floor(h / 2);
            if (use === 'well') {
                put(mx, my, 'well');
                put(x, y, tree());
                put(right, my, 'bench');
                put(mx, bottom, pick(rng, 'trough barrel bench'));
                strew(one, 'barrel bench flowers sacks', 14);
            } else if (use === 'work') {
                put(x, y, 'lumber_yard');
                put(right, y, rack);
                put(x, bottom, pick(rng, `${cart} wheelbarrow`));
                if (short > 4) put(mx, my, tree());
                strew(one, `lumber_yard barrel crate sacks ${rack} wheelbarrow`, 9);
            } else if (use === 'garden') {
                every((cx, cy) => { if (cx > x && cx < right && cy > y && cy < bottom) put(cx, cy, pick(rng, sandy ? 'desert_orchard flowers' : 'garden_plot herb_field flowers vegetable_field')); });
                put(x, y, tree());
                put(right, bottom, pick(rng, 'beehives barrel bench'));
            } else if (use === 'trees') {
                put(mx, my, sandy ? 'palm' : 'tree');
                put(mx - 1, my, 'bench');
                put(right, y, bush);
                put(x, bottom, 'flowers');
                strew(one, `${tree()} bench flowers ${bush}`, 12);
            } else if (use === 'store') {
                strew(one, 'barrel crate sacks haystack crate barrel', 5);
                put(mx, my, rng.bool() ? cart : tree());
            } else {
                put(x, my, rack);
                put(right, my, rack);
                put(mx, y, 'trough');
                if (short > 4) put(mx, my, tree());
                strew(one, 'barrel trough coop sacks', 10);
            }
            return;
        }

        const use = rng.pickWeighted([
            { value: 'garden', weight: 5 }, { value: 'orchard', weight: 4 }, { value: 'pen', weight: short >= 4 ? 3.5 : 0 }, { value: 'field', weight: short >= 5 && !sandy ? 4 : 0 },
            { value: 'copse', weight: 3 }, { value: 'hay', weight: 1.5 }, { value: 'yard', weight: 1.5 }
        ]);
        const fence = rail();
        if (use === 'garden') {
            /* Beds in rows with paths between, and a fence along the back. */
            for (let cx = x; cx <= right; cx++) put(cx, y, fence);
            for (let cy = y + 1; cy <= bottom; cy++) {
                const crop = pick(rng, sandy ? 'desert_orchard flowers' : 'garden_plot vegetable_field vegetable_field herb_field berry_bushes flowers vine_rows');
                if ((cy - y) % 3 !== 0) for (let cx = x + 1; cx < right; cx++) put(cx, cy, crop);
            }
            put(right, bottom, pick(rng, 'beehives wheelbarrow barrel'));
        } else if (use === 'orchard') {
            for (let cy = y; cy <= bottom; cy += 2) for (let cx = x + (cy - y) / 2 % 2; cx <= right; cx += 2) if (rng.bool(0.85)) put(cx, cy, sandy ? 'palm' : 'fruit_tree');
            put(right, bottom, pick(rng, 'beehives sacks bench'));
        } else if (use === 'pen') {
            for (let cx = x; cx <= right; cx++) { put(cx, y, fence); put(cx, bottom, fence); }
            for (let cy = y + 1; cy < bottom; cy++) { put(x, cy, fence); put(right, cy, fence); }
            every((cx, cy) => { if (rng.bool(0.3)) put(cx, cy, 'dirt'); });
            put(x + 1, y + 1, pick(rng, 'coop haystack'));
            put(right - 1, bottom - 1, 'trough');
        } else if (use === 'field') {
            const crop = pick(rng, 'grain_field grain_field vegetable_field vine_rows');
            const path = y + Math.floor(h / 2);
            every((cx, cy) => put(cx, cy, cy === path ? 'dirt' : crop));
            put(right, y, pick(rng, `haystack ${cart} wheelbarrow`));
        } else if (use === 'copse') {
            for (let k = 0; k < Math.ceil(w * h / 5); k++) put(...somewhere(), sandy ? 'palm' : pick(rng, `tree tree tree ${bush}`));
            for (let k = 0; k < 3; k++) put(...somewhere(), 'flowers');
        } else if (use === 'hay') {
            for (let k = 0; k < Math.ceil(w * h / 9); k++) put(...somewhere(), 'haystack');
            put(right, bottom, cart);
        } else {
            every((cx, cy) => put(cx, cy, 'dirt'));
            put(x, y, pick(rng, 'cart_shed lumber_yard'));
            put(right, y, 'lumber_yard');
            put(right, bottom, cart);
            strew(one, 'barrel haystack lumber_yard wheelbarrow', 10);
        }
    });
};

/** What grows and stands on the open places that a town has a name for, by its part (`Room.greens`). */
const GREENS: Record<string, { rows?: string; plants?: string; things?: string; paved?: string }> = {
    orchard: { rows: 'fruit_tree', things: 'beehives bench' },
    allotments: { plants: 'garden_plot vegetable_field vegetable_field berry_bushes', things: 'wheelbarrow barrel' },
    vineyard: { plants: 'vine_rows', things: 'cart' },
    hop_garden: { plants: 'vine_rows', things: 'sacks' },
    reagent_garden: { plants: 'herb_field herb_field mushroom_bed' },
    garden: { plants: 'flowers flowers herb_field', things: 'bench ornamental_tree' },
    park: { plants: 'flowers', things: 'tree tree bench ornamental_tree' },
    apiary: { plants: 'flowers', things: 'beehives beehives beehives' },
    pasture: { things: 'haystack trough tree' },
    sheepfold: { things: 'haystack trough' },
    pound: { things: 'trough haystack' },
    horse_trough: { things: 'trough trough' },
    threshing_floor: { things: 'haystack haystack sacks cart' },
    cart_yard: { things: 'cart wagon wheelbarrow cart' },
    carriage_yard: { things: 'wagon wagon' },
    midden: { things: 'barrel haystack' },
    graveyard: { things: 'grave grave grave grave tree' },
    milestone: { things: 'signpost' },
    drill_yard: { things: 'weapon_rack weapon_rack barrel' },
    market_square: { paved: 'market_stall market_stall market_stall sacks' },
    pedlars_pitch: { paved: 'market_stall cart sacks' },
    livestock_market: { paved: 'trough haystack cart' },
    yard: { paved: 'cart barrel lumber_yard' }
};

/** Dresses a town's named open places as what they are: an orchard was a lawn with one tree on it. */
export const dressGreens = (site: Site, greens: Array<Piece & { part: string }>, rng: Rng): void => greens.forEach(({ part, x, y, w, h }) => {
    const has = GREENS[part];
    if (!has) return;
    const cells: Array<[number, number]> = [];
    for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) cells.push([cx, cy]);
    if (has.rows) cells.forEach(([cx, cy]) => { if ((cx + cy) % 2 === 0 && cx % 2 === x % 2) site.put(cx, cy, site.sandy ? 'palm' : has.rows!); });
    has.things?.split(' ').forEach(kind => { rng.shuffle([...cells]).some(at => site.put(...at, kind)); });
    has.paved?.split(' ').forEach(kind => { rng.shuffle([...cells]).some(at => site.put(...at, kind, true)); });
    if (has.plants && !site.sandy) cells.forEach(([cx, cy]) => { if (rng.bool(0.8)) site.put(cx, cy, pick(rng, has.plants!)); });
});
