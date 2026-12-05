/**
 * Potions, salves and the things a physician carries.
 *
 * ## Which potions
 *
 * Magic cannot be made, *except simple potions* — so what is here is what an alchemist with a
 * still and a basket of herbs could plausibly bottle: healing, mending, an antidote, a cleansing
 * draught, a vial of venom, lamp oil, and the two alchemical weapons the smithy left for this
 * bench (Exploding Potion, Greek Fire). The Flask of Fire is left out: it casts Fireball, which
 * is a wizard's work and not a brewer's.
 *
 * ## Three skills
 *
 * - **Alchemy** — anything bottled: potions, spirits, the fire-weapons.
 * - **Herbalism** — salves and poultices, worked from fresh herbs by hand.
 * - **Medicine** — dressings a physician makes for their own use: bandages, splints, slings.
 * - The steel instruments — scalpel, saw, forceps — are forged, so they are **Smithing**.
 *
 * Every potion is bottled in a Glass Vial (`Smithy.ts` `REFINING`), so a party that wants to
 * brew needs glass first, which needs stone and coal and a glassblower's pipe.
 */

import type { Blueprint, ToolRole } from './Smithy';

const IRON = 'Iron ingots / Bars';
const VIAL = 'Glass Vial';

const apothecary = (
    name: string,
    skill: 'alchemy' | 'herbalism' | 'medicine' | 'smithing' | 'crafting',
    consumes: Array<[string, number]>,
    tools: ToolRole[]
): Blueprint => ({
    name,
    discipline: 'medicine',
    skill,
    consumes: consumes.map(([item, count]) => ({ item, count })),
    tools
});

export const APOTHECARY: Blueprint[] = [
    // === POTIONS ===
    apothecary('Potion of Healing', 'alchemy', [['Healing Moss', 2], ['Fresh Water', 1], [VIAL, 1]], ['alchemy', 'boiling']),
    apothecary('Antidote', 'alchemy', [['Feverfew', 2], ['Honey', 1], [VIAL, 1]], ['alchemy', 'mortar']),
    apothecary('Cleansing Draught', 'alchemy', [['Feverfew', 1], ['Healing Moss', 1], ['Herbal Mixes', 1], [VIAL, 1]], ['alchemy', 'boiling']),
    apothecary('Draught of Mending', 'alchemy', [['Healing Moss', 3], ['Feverfew', 1], ['Honey', 1], [VIAL, 1]], ['alchemy', 'boiling', 'mortar']),
    apothecary('Vial of Venom', 'alchemy', [['Nightshade', 2], [VIAL, 1]], ['alchemy', 'mortar']),
    apothecary('Flask of Lamp Oil', 'alchemy', [['Lard', 2], [VIAL, 1]], ['boiling']),
    apothecary('Exploding Potion', 'alchemy', [['Coal', 2], ['Salt (for curing meat)', 1], [VIAL, 1]], ['alchemy', 'mortar']),
    apothecary('Greek Fire', 'alchemy', [['Lard', 2], ['Coal', 1], [VIAL, 1]], ['alchemy', 'boiling']),
    apothecary('Alcohol (cleaning wounds)', 'alchemy', [['Grapes', 2], [VIAL, 1]], ['alchemy', 'boiling']),

    // === SALVES AND DRESSINGS ===
    apothecary('Salves & poultices (herbal only)', 'herbalism', [['Healing Moss', 1], ['Lard', 1], ['Herbal Mixes', 1]], ['mortar']),
    apothecary('Bandages', 'medicine', [['Wool', 2]], ['sewing', 'boiling']),
    apothecary('Tourniquet', 'medicine', [['Leather', 1], ['Timber', 1]], ['awl']),
    apothecary('Splint', 'medicine', [['Timber', 1], ['Wool', 1]], ['saw']),
    apothecary('Sling (for arms)', 'medicine', [['Wool', 1]], ['sewing']),

    // === MEDICAL KITS ===
    /*
     * Three tiers, each made from the one below and the instruments it adds, worn on the belt for
     * Medicine (`items/utils/Tools.ts`): +2, +3, and +3 with Investigation as well. This is what
     * the loose dressings and instruments above are for — on their own they sit in a pack,
     * rolled into a kit they are how a party's physician gets better at the work without a level.
     */
    apothecary('Field Dressing Kit', 'medicine', [['Bandages', 2], ['Splint', 1], ['Sling (for arms)', 1], ['Tourniquet', 1]], ['sewing']),
    apothecary("Physician's Kit", 'medicine', [['Field Dressing Kit', 1], ['Alcohol (cleaning wounds)', 1], ['Salves & poultices (herbal only)', 1], ['Sewing needle (for wounds)', 1], ['Tweezers / Forceps', 1]], []),
    apothecary("Surgeon's Kit", 'medicine', [["Physician's Kit", 1], ['Surgical scalpel / Knife', 1], ['Bone saw', 1], ['Alcohol (cleaning wounds)', 1]], ['boiling']),

    // === INSTRUMENTS ===
    apothecary('Sewing needle (for wounds)', 'smithing', [[IRON, 1]], ['hearth', 'hammer', 'whetstone']),
    apothecary('Tweezers / Forceps', 'smithing', [['Steel Ingot', 1]], ['hearth', 'hammer', 'whetstone']),
    apothecary('Surgical scalpel / Knife', 'smithing', [['Steel Ingot', 1], ['Timber', 1]], ['hearth', 'anvil', 'hammer', 'whetstone']),
    apothecary('Bone saw', 'smithing', [['Steel Ingot', 1], ['Timber', 1]], ['hearth', 'anvil', 'hammer', 'whetstone']),
    apothecary('Herb grinder', 'crafting', [['Stone', 1], ['Timber', 1]], ['chisel']),
    apothecary('Water boiling pot', 'smithing', [[IRON, 2]], ['hearth', 'anvil', 'hammer'])
];
