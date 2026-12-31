/**
 * What the party can tell of a tile before it founds a base there: what stands on the ground, what
 * can be made there, and whether there is water for boats. Asked before the charter is given up
 * (`components/FoundingDialog.tsx`), because the tile is chosen once and what a base is good for
 * comes of it.
 *
 * Pure.
 */

import { withArticle } from '../../../shared/utils/Words';
import { Position } from '../../room-editor/types/Room';
import { Biome, BIOMES } from '../../world/types/Biome';
import { CROPS, CROP_IDS } from '../data/Crops';
import { PRODUCERS } from '../data/Producers';
import { OPEN_KIND, SURFACE_TABLES, tileKind } from '../data/TileKinds';
import { Base } from '../types/Base';
import { createBase, FoundingGround } from './Founding';
import { portSite } from './Shipping';
import { directionTo } from './Overview';
import { WorldLocation } from '../../world/types/World';
import { locationById } from '../../world/utils/ChunkGeneration';

export interface Prospect {
    biome: Biome;
    /** What the base is called if nobody gives it another name. */
    name: string;
    /** What stands on the ground, the commonest first: *tree, brush and boulder, with open glade between*. */
    ground: string;
    /** The production tiles that make most here, by name. */
    production: string[];
    /** The crops that grow here, by name. */
    crops: string[];
    /** Whether a dock can be built: a coast or a river. */
    port: boolean;
}

/** A kind of thing has to be so common to be named: not the one ruin in a hundred tiles. */
const COMMON = 5;

const listed = (words: string[]): string =>
    (words.length <= 1 ? words[0] ?? '' : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export const prospectOf = (options: { position: Position; ground: FoundingGround; worldSeed: number; partyId: string; bases: Base[]; day: number }): Prospect => {
    const biome = options.ground.biomeAt(options.position);
    const draft = createBase({ ...options, biome });
    const common = SURFACE_TABLES[biome].filter(([, weight]) => weight >= COMMON).sort((a, b) => b[1] - a[1])
        .map(([id]) => tileKind(id)?.name.toLowerCase() ?? id);
    const open = OPEN_KIND[biome];
    return {
        biome,
        name: draft.name,
        ground: `${listed(common)}${open ? `, with open ${tileKind(open)?.name.toLowerCase() ?? open} between` : ''}`,
        production: Object.values(PRODUCERS).filter(one => !one.crop && one.fits?.includes(biome)).map(one => one.name.toLowerCase()),
        crops: CROP_IDS.map(id => CROPS[id]).filter(crop => crop.biomes.includes(biome)).map(crop => crop.name.toLowerCase()),
        port: portSite(draft)
    };
};

/** The nearest town the party knows, and how far it is: *Wolfhaven lies 6 tiles north-east*. */
export const townNear = (worldSeed: number, known: string[], from: Position): string | null => {
    const far = (at: Position) => Math.max(Math.abs(at.x - from.x), Math.abs(at.y - from.y));
    const town = known.map(id => locationById(worldSeed, id))
        .filter((place): place is WorldLocation => place?.kind === 'city')
        .sort((a, b) => far(a.position) - far(b.position))[0];
    return town ? `${town.name} lies ${directionTo(from, town.position)}` : null;
};

/** The same in sentences, for the window: a line each. */
export const prospectLines = (prospect: Prospect): string[] => [
    `${BIOMES[prospect.biome].name}: ${prospect.ground}. The camp's own ground is clear; the rest is cleared tile by tile.`,
    prospect.production.length > 0
        ? `Best made here: ${listed(prospect.production.map(one => (one.endsWith('s') ? one : `${withArticle(one)}`)))}. Anywhere else those make half as much.`
        : 'No mine, quarry or lumber yard is at home here: they make half of what they could.',
    prospect.crops.length > 0 ? `Grows here: ${listed(prospect.crops)}.` : 'No crop grows here in the open.',
    ...(prospect.port ? ['There is water for boats: a dock can be built.'] : [])
];
