/**
 * What the land a town stands on does to the town.
 *
 * A settlement in the dunes and one in the snow were identical: the same green verges, the
 * same mix of buildings, the same everything. The world already knows a great deal about
 * where you are — nine biomes with resources, scarcities and travel costs — and none of it
 * reached the streets.
 *
 * Two things carry the difference, and deliberately only two:
 *
 * 1. **The ground between the buildings.** Grass in the meadows, sand in the desert, snow on
 *    the tundra, peat-dark rubble in the swamp. This is most of the effect, because it is
 *    most of what is on screen.
 * 2. **What gets built.** A weight multiplier per part, drawn from what the region actually
 *    has and lacks. A forest town has longhouses and a mill; a mountain town has smithies and
 *    no orchard; a desert town has a well on every corner and nothing green.
 *
 * ## A favour has to land on something that is drawn
 *
 * Measured on 2026-10-10, forty Towns in every biome. Most of these show: the desert digs
 * three wells to the forest's two, the mountains build several times the smithies of the
 * meadows. Two did not, and why is worth keeping.
 *
 * - **Warehouses** came out the same on the coast and in the mountains, because most of them
 *   were not chosen by the plots at all but grown against the town wall (`MURAL_PARTS`),
 *   which knew nothing of the land. The wall now weighs its choices by these favours too.
 * - **A market row** is almost never what a plot draws — it is one of a hundred and forty
 *   things competing for each — so nearly every one is the shop the player was promised
 *   (`ESSENTIAL_SERVICES`), and a favour cannot move a promise. On the coast, where trade had
 *   already put up stalls and the promise was kept by one, it built the *fewest*. So the trade
 *   favour is on the stall as well, which the plots do draw; the market keeps its own for the
 *   larger places where one is drawn.
 *
 * Not a *third* thing: nothing here gates. Every part remains possible in every biome, and a
 * multiplier of zero is never used — the charter's rule against locking content out applies
 * to scenery as much as to loot. A desert town *can* have a garden; it is simply a surprise.
 */

import { CellType } from '../../room-editor/types/Room';
import { Biome } from '../../world/types/Biome';

export interface TownTheme {
    /** Ground outside the paved core — the verges, greens and waste ground. */
    verge: CellType;
    /** What stands in the open where a garden might otherwise be. */
    planting: CellType;
    /** Weight multipliers by part id. Absent means 1; never 0. */
    favours: Record<string, number>;
    /** One clause about the place, folded into the map's description. */
    flavour: string;
}

const common = (verge: CellType, planting: CellType, favours: Record<string, number>, flavour: string):
    TownTheme => ({ verge, planting, favours, flavour });

export const TOWN_THEMES: Record<Biome, TownTheme> = {
    [Biome.Ocean]: common('sand', 'grass', {
        warehouse: 2.5, market: 1.8, stall: 1.8, tannery: 1.4, mill: 0.5, granary: 0.6
    }, 'salt on everything, and gulls in the rafters'),

    [Biome.Coast]: common('sand', 'grass', {
        warehouse: 2.2, market: 1.8, stall: 1.8, tavern: 1.3, stable: 0.7, mill: 0.6
    }, 'salt on everything, and the tide two streets away'),

    [Biome.Grassland]: common('grass', 'tree', {
        granary: 1.8, mill: 1.6, stable: 1.5, market: 1.3, stall: 1.3, tannery: 0.8
    }, 'wide fields either side of the road'),

    [Biome.Forest]: common('grass', 'tree', {
        longhouse: 2.0, mill: 1.5, tannery: 1.4, warehouse: 1.2, market: 0.8, stall: 0.8
    }, 'timber to the eaves, and the forest close on every side'),

    [Biome.Hills]: common('grass', 'hedge', {
        smithy: 1.6, stable: 1.4, granary: 1.2, warehouse: 0.8
    }, 'built in terraces up the slope'),

    [Biome.Mountains]: common('rubble', 'hedge', {
        smithy: 2.2, watchtower: 1.8, warehouse: 1.3, garden: 0.4, granary: 0.6
    }, 'cut into the rock, and cold in the shadow of it'),

    [Biome.Desert]: common('sand', 'hedge', {
        well: 2.6, bathhouse: 1.8, market: 1.5, stall: 1.5, warehouse: 1.2, garden: 0.3, mill: 0.5
    }, 'shuttered against the glare, and every well spoken for'),

    [Biome.Swamp]: common('rubble', 'hedge', {
        tannery: 2.0, apothecary: 1.8, mill: 0.6, granary: 0.5, stable: 0.6
    }, 'boards over the wet ground, and the smell of the peat cuttings'),

    [Biome.Tundra]: common('snow', 'hedge', {
        longhouse: 2.2, tannery: 1.5, bathhouse: 1.4, garden: 0.3, mill: 0.4
    }, 'low roofs banked against the wind')
};

/** The theme for a biome, falling back to grassland for anything unrecognised. */
export const themeFor = (biome?: string): TownTheme =>
    TOWN_THEMES[biome as Biome] ?? TOWN_THEMES[Biome.Grassland];

/** How much more or less likely a part is here. Always positive. */
export const favour = (theme: TownTheme, partId: string): number =>
    Math.max(0.2, theme.favours[partId] ?? 1);
