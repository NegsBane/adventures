/**
 * Building materials, ranked in tiers — the plan's *Building material tiers*.
 *
 * The ladder is new and belongs to base building. A material's tier sets which station tier
 * its tiles need, how much prestige they score and how long raiders take to break them; those
 * readers come with *Construction*, *Crafting stations*, *Prestige* and *Raids*.
 *
 * Matched on the item's exact name, as recipes are. Essences from the forge are not catalogue
 * items (`crafting/types/Essence.ts`), so they are ranked by the word `essence`.
 */

export interface MaterialTier {
    tier: number;
    name: string;
    materials: string[];
}

export const MATERIAL_TIERS: MaterialTier[] = [
    { tier: 1, name: 'Rough', materials: ['Timber', 'Stone', 'Clay', 'Wool', 'Raw Hide'] },
    {
        tier: 2, name: 'Worked',
        materials: ['Leather', 'Rope (silk or hemp, 50 ft)', 'Glass', 'Coal', 'Tar', 'Copper Ingot', 'Bronze Ingot']
    },
    { tier: 3, name: 'Forged', materials: ['Iron ingots / Bars', 'Nails / Rivets'] },
    { tier: 4, name: 'Fine', materials: ['Steel Ingot', 'Silver Ingot'] },
    { tier: 5, name: 'Rare', materials: ['Rough Gems', 'essence'] }
];

const BY_NAME = new Map(MATERIAL_TIERS.flatMap(one => one.materials.map(name => [name, one] as const)));

/** A material's tier, or 0 if it is not a building material. */
export const materialTier = (name: string): number =>
    BY_NAME.get(name)?.tier ?? (/essence/i.test(name) ? 5 : 0);

/** The tier's name: Rough, Worked, Forged, Fine or Rare. */
export const materialTierName = (tier: number): string | undefined =>
    MATERIAL_TIERS.find(one => one.tier === tier)?.name;
