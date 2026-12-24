/**
 * The roles a stationed member can fill — the plan's *Roles* (`bases/utils/Roles.ts` for the rules).
 *
 * Only the roles whose work exists yet are here. The rest come with what they work in: Watch /
 * scouts with the watchtower, Militia with raids, Couriers with waypoints, and Trader and
 * Innkeeper with visitors. The Mining team, Lumber crew, Artisans and Farmhands work the
 * production tiles (`Producers.ts`).
 */

import { CharacterAttributes } from '../../character-builder/types/Character';
import { PurposeId } from '../utils/Buildings';
import { ProducerId } from './Producers';
import { CROP_IDS, fieldRecipeId } from './Crops';

export type RoleId = 'builder' | 'quartermaster' | 'healer' | 'cook' | 'miner' | 'lumberjack' | 'artisan' | 'farmhand' | 'militia' | 'watch' | 'courier' | 'trader' | 'innkeeper';

export interface RoleDef {
    id: RoleId;
    name: string;
    /** Several of them: *Healers*. */
    plural: string;
    /**
     * The building it works in, by purpose; its slots come from those buildings. `null` works
     * anywhere at the base and has no limit: a Builder needs only materials in the store.
     */
    building: PurposeId | null;
    /**
     * The production tiles it works instead (`Producers.ts`): `PRODUCER_SLOTS` slots at each one
     * built. With these, `building` is `null`.
     */
    producers?: ProducerId[];
    /**
     * The posts it stands at, by tile recipe (`TileRecipes.ts`): one slot at each one built and
     * whole, on top of any its building gives. A watchtower for a Watch, a guard post for Militia.
     */
    posts?: string[];
    /** Slots at each post: one when absent. */
    postSlots?: number;
    /**
     * The skill and the attribute the role's bonus grows with. A Builder's skill is the one the
     * tile being built uses (`TileRecipes.ts`), so it has none of its own here.
     */
    skill: string | null;
    attribute: keyof CharacterAttributes;
    /** What it does, in a sentence. */
    does: string;
}

export const ROLES: Record<RoleId, RoleDef> = {
    builder: {
        id: 'builder', name: 'Builder', plural: 'Builders', building: null, skill: null, attribute: 'strength',
        does: 'Finishes the tiles the party has started building, from the store, a day at a time. Faster with the skill the tile uses.'
    },
    quartermaster: {
        id: 'quartermaster', name: 'Quartermaster', plural: 'Quartermasters', building: 'storehouse',
        skill: 'investigation', attribute: 'knowledge',
        does: 'The storehouses hold more. More with Investigation and Knowledge.'
    },
    healer: {
        id: 'healer', name: 'Healer', plural: 'Healers', building: 'infirmary', skill: 'medicine', attribute: 'intuition',
        does: 'Tends everyone stationed here, and the party leaves whole: the downed back up, injuries mended, conditions gone.'
    },
    cook: {
        id: 'cook', name: 'Cook', plural: 'Cooking team', building: 'kitchen', skill: 'cooking', attribute: 'intuition',
        does: 'Feeds the party as it leaves, from the food in the store: a meal that lasts until the next. Better with Cooking.'
    },
    miner: {
        id: 'miner', name: 'Miner', plural: 'Mining team', building: null, producers: ['quarry', 'mine', 'clay_pit'],
        skill: 'mining', attribute: 'strength',
        does: 'Works the quarry, the mine and the clay pit, every day, into the store; and the party\'s own mining clears give more. Better with Mining.'
    },
    lumberjack: {
        id: 'lumberjack', name: 'Lumberjack', plural: 'Lumber crew', building: null, producers: ['lumber_yard'],
        skill: 'woodcutting', attribute: 'strength',
        does: 'Works the lumber yard, every day, into the store. Better with Woodcutting.'
    },
    artisan: {
        id: 'artisan', name: 'Artisan', plural: 'Artisans', building: null, producers: ['smelter', 'tannery', 'glassworks'],
        skill: 'crafting', attribute: 'knowledge',
        does: 'Works the smelter, the tannery and the glassworks, turning what is in the store into ingots, leather and glass. Better with Crafting.'
    },
    farmhand: {
        id: 'farmhand', name: 'Farmhand', plural: 'Farmhands', building: null, producers: ['well', 'fishing_pier', 'garden_plot', 'keg', ...CROP_IDS.map(crop => fieldRecipeId(crop) as ProducerId)],
        skill: 'farming', attribute: 'constitution',
        does: 'Works the well, the fishing pier and the garden plot, every day, into the store. Better with Farming.'
    },
    militia: {
        id: 'militia', name: 'Militia', plural: 'Militia', building: 'barracks', posts: ['guard_post'],
        skill: 'melee_weapons', attribute: 'strength',
        does: 'Fights in raids with more armour, and starts a raid ready at the watchtowers and guard posts. Room in a barracks or at a guard post. Better with Melee weapons.'
    },
    watch: {
        id: 'watch', name: 'Watch', plural: 'Watch', building: null, posts: ['watchtower'],
        skill: 'perception', attribute: 'intuition',
        does: 'Keeps the watchtower: a raid\'s warning says how many are coming, what they are, and from which side. Better with Perception.'
    },
    courier: {
        id: 'courier', name: 'Courier', plural: 'Couriers', building: null, posts: ['base_waypoint'], postSlots: 2,
        skill: 'athletics', attribute: 'strength',
        does: 'Carries the base\'s goods along its routes, through its base waypoint to the bases linked to it: a trip every two days, as much as they can carry between them. Two at each base waypoint.'
    },
    innkeeper: {
        id: 'innkeeper', name: 'Innkeeper', plural: 'Innkeepers', building: 'tavern', skill: 'persuasion', attribute: 'charisma',
        does: 'Keeps the tavern: evenings come oftener and are better, and recruits come to the base oftener (Tavern events, Recruits).'
    },
    trader: {
        id: 'trader', name: 'Trader', plural: 'Traders', building: null, posts: ['market_stall'],
        skill: 'persuasion', attribute: 'charisma',
        does: 'Keeps the market stall: travelling traders come oftener to a base with one, and a Trader at it gets better prices from them (Visitors).'
    }
};

export const ROLE_IDS = Object.keys(ROLES) as RoleId[];

export const isRoleId = (id: string | null | undefined): id is RoleId => !!id && id in ROLES;
