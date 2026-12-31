/**
 * Prestige and levels — the plan's *Base level & prestige*.
 *
 * ## Prestige
 *
 * A base's prestige is worked out from what it has and what it has done (`prestigeParts`):
 *
 * | Source | Prestige |
 * | --- | --- |
 * | A building | 4, and 2 for each tier of its finest wall material (`Materials.ts`), and 2 more serving a purpose |
 * | A greenhouse, besides | 2 a cold frame, 4 a greenhouse, 6 heated, 10 a conservatory |
 * | A raid won | 8 |
 * | A den cleared | 4 |
 * | A layer opened below | 6 |
 * | A member stationed | 2, and 2 more with a role |
 * | The rooms' comfort | 1 for each point of their average (`Comfort.ts`) |
 * | Decor | What each piece gives (`data/Decor.ts`) |
 *
 * ## Never less
 *
 * Prestige and level only ever rise from what is built and done: the best a base has reached is
 * kept (`Base.prestige`, recorded by `recordPrestige` as the base is caught up), and a wall
 * taken down or a member moved on does not lower it (`prestigeOf`).
 *
 * ## Levels
 *
 * | Level | Name | At | Unlocks |
 * | --- | --- | --- | --- |
 * | 1 | Camp | 0 | Founding; Builders and Militia (`BASIC_ROLES`) |
 * | 2 | Outpost | 15 | Every role; the base waypoint |
 * | 3 | Holdfast | 50 | One more place at every post, tile and building a role works (`levelSlots`) |
 * | 4 | Keep | 110 | The conservatory (`Greenhouses.ts`) |
 * | 5 | Stronghold | 200 | |
 *
 * Specializations, visitors, recruits and envoys join their levels with their own sections.
 * Higher prestige also draws bigger raids (`Raids.raidStrength`). Numbers are placeholders.
 *
 * Pure.
 */

import { withArticle } from '../../../shared/utils/Words';
import { Base } from '../types/Base';
import { RoleId } from '../data/Roles';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { materialTier } from '../data/Materials';
import { Building, detectBuildings, servingBuildings } from './Buildings';
import { detectGreenhouses, GreenhouseTier } from './Greenhouses';
import { layersOf, layerOf, storedTile } from './BaseTiles';
import { averageComfort } from './Comfort';
import { decorDef } from '../data/Decor';
import { masterStations } from './Stations';

export interface BaseLevel {
    level: number;
    name: string;
    /** The prestige it takes. */
    at: number;
    /** What it opens, in a few words, for the overview. */
    unlocks: string;
}

export const BASE_LEVELS: BaseLevel[] = [
    { level: 1, name: 'Camp', at: 0, unlocks: 'Builders and Militia' },
    { level: 2, name: 'Outpost', at: 15, unlocks: 'every role, and the base waypoint' },
    { level: 3, name: 'Holdfast', at: 50, unlocks: 'one more place at every post and tile a role works' },
    { level: 4, name: 'Keep', at: 110, unlocks: 'the conservatory' },
    { level: 5, name: 'Stronghold', at: 200, unlocks: 'nothing yet' }
];

/** The roles a Camp has; every other wants an Outpost. */
export const BASIC_ROLES: RoleId[] = ['builder', 'militia'];
/** The level each needs. */
export const OUTPOST = 2;
/** The prestige a master station gives (`Stations.ts`). */
export const MASTER_STATION = 6;
export const HOLDFAST = 3;
export const KEEP = 4;

const BUILDING = 4;
const PER_WALL_TIER = 2;
const PURPOSE = 2;
const GREENHOUSE: Record<GreenhouseTier, number> = { cold_frame: 2, greenhouse: 4, heated: 6, conservatory: 10 };
const RAID_WON = 8;
const DEN_CLEARED = 4;
const LAYER_OPENED = 6;
const STATIONED = 2;
/** Prestige for each point of the rooms' average comfort. */
const COMFORT_PRESTIGE = 1;
const IN_A_ROLE = 2;

/** The finest material tier in a building's walls (and doors). */
const wallTier = (base: Base, depth: number, building: Building): number => {
    const layer = layerOf(base, depth);
    if (!layer) return 0;
    const inside = new Set(building.interior.map(at => `${at.x},${at.y}`));
    let best = 0;
    building.interior.forEach(at => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const next = { x: at.x + dx, y: at.y + dy };
        if (inside.has(`${next.x},${next.y}`)) return;
        const tile = storedTile(layer, next);
        const recipe = tile?.state === 'built' ? tileRecipe(tile.recipe ?? '') : undefined;
        const choice = recipe && tile?.variant ? materialChoice(recipe, tile.variant) : undefined;
        choice?.consumes.forEach(one => { best = Math.max(best, materialTier(one.item)); });
        if (choice && choice.consumes.length === 0) best = Math.max(best, 1);
    }));
    return best;
};

export interface PrestigePart {
    what: string;
    points: number;
}

/** Where a base's prestige comes from now, by source. */
export const prestigeParts = (base: Base): PrestigePart[] => {
    const parts: PrestigePart[] = [];
    let buildings = 0;
    let glass = 0;
    layersOf(base).forEach(layer => {
        const serving = new Set(servingBuildings(base, layer.depth).map(one => one.building.id));
        detectBuildings(base, layer.depth).forEach(building => {
            buildings += BUILDING + PER_WALL_TIER * wallTier(base, layer.depth, building) + (serving.has(building.id) ? PURPOSE : 0);
        });
        /* As built, whatever the level lets it be: the level is what this works out. */
        detectGreenhouses(base, layer.depth, { ungated: true }).forEach(one => { glass += GREENHOUSE[one.tier]; });
    });
    if (buildings > 0) parts.push({ what: 'buildings', points: buildings });
    if (glass > 0) parts.push({ what: 'greenhouses', points: glass });
    /* The rooms' comfort, averaged (`Comfort.ts`), and the decor about (`data/Decor.ts`). */
    const comfort = Math.round(averageComfort(base) * COMFORT_PRESTIGE);
    if (comfort > 0) parts.push({ what: 'comfort', points: comfort });
    let decor = 0;
    layersOf(base).forEach(layer => Object.values(layer.chunks).forEach(chunk => Object.values(chunk.tiles ?? {}).forEach(tile => {
        if (tile.state === 'built') decor += decorDef(tile.recipe)?.prestige ?? 0;
    })));
    if (decor > 0) parts.push({ what: 'decor', points: decor });
    /* A Stronghold's master stations (`Stations.ts`). */
    const masters = masterStations(base).length * MASTER_STATION;
    if (masters > 0) parts.push({ what: 'master stations', points: masters });
    const raids = (base.raidsWon ?? 0) * RAID_WON;
    if (raids > 0) parts.push({ what: 'raids won', points: raids });
    const dens = Object.values(base.dens ?? {}).filter(one => one.state === 'cleared').length * DEN_CLEARED;
    if (dens > 0) parts.push({ what: 'dens cleared', points: dens });
    const layers = Math.max(0, layersOf(base).length - 1) * LAYER_OPENED;
    if (layers > 0) parts.push({ what: 'layers opened', points: layers });
    const stationed = (base.stationed ?? []).length * STATIONED + (base.stationed ?? []).filter(one => one.role).length * IN_A_ROLE;
    if (stationed > 0) parts.push({ what: 'members and their roles', points: stationed });
    return parts;
};

/* Worked out once for each base as it is: a base is never changed in place, only replaced. */
const NOW = new WeakMap<Base, number>();

/** Prestige from what the base has and has done now. */
export const prestigeNow = (base: Base): number => {
    const known = NOW.get(base);
    if (known !== undefined) return known;
    const points = prestigeParts(base).reduce((sum, one) => sum + one.points, 0);
    NOW.set(base, points);
    return points;
};

/** A base's prestige: the most it has reached, which never falls. */
export const prestigeOf = (base: Base): number => Math.max(base.prestige ?? 0, prestigeNow(base));

/** The level a prestige reaches. */
export const levelFor = (prestige: number): BaseLevel =>
    [...BASE_LEVELS].reverse().find(one => prestige >= one.at) ?? BASE_LEVELS[0];

/** A base's level, from the most prestige it has reached. */
export const levelOf = (base: Base): BaseLevel => levelFor(prestigeOf(base));

/** The next level up, if there is one. */
export const nextLevel = (base: Base): BaseLevel | null => BASE_LEVELS.find(one => one.level === levelOf(base).level + 1) ?? null;

/** The base with its best prestige kept, so it never falls. */
export const recordPrestige = (base: Base): Base => {
    const best = prestigeOf(base);
    return best === (base.prestige ?? 0) ? base : { ...base, prestige: best };
};

/** Places a level adds at every post, tile and building a role works: one at a Holdfast. */
export const levelSlots = (base: Base): number => (levelOf(base).level >= HOLDFAST ? 1 : 0);

/** Why a role cannot be taken up at a base of this level, or `null`. */
export const levelRoleRefusal = (base: Base, role: RoleId, name: string): string | null => {
    if (BASIC_ROLES.includes(role) || levelOf(base).level >= OUTPOST) return null;
    const next = BASE_LEVELS[OUTPOST - 1];
    return `${base.name} is ${withArticle(levelOf(base).name)}: ${withArticle(name)} wants an ${next.name} (level ${next.level}, ${next.at} prestige).`;
};
