/**
 * Camping gear, stealth gear and social items — three slots' worth of things a party carries.
 *
 * Checked against the real catalogue, because all three are recognised by name.
 */

import { ALL_ITEMS } from '../../data';
import { Item } from '../../types/Item';
import { isCampGear, partyCamp, MAX_CAMP_REST, MAX_CAMP_WATCH, describeCampGear } from '../CampGear';
import { itemStealth, partyStealth, stealthAvoidance, wornStealth, MAX_STEALTH_AVOIDANCE } from '../StealthGear';
import { isSocialItem, socialBonusFor, socialWornBy } from '../SocialItems';
import { toolBonusFor } from '../Tools';
import { getValidSlotsForItem } from '../../../character-builder/utils/EquipmentManager';
import { modifiersFor } from '../../../character-builder/utils/Circumstance';
import { concealmentOf, MAX_WORN_CONCEALMENT } from '../../../game-map/utils/Stealth';
import { questCheckBonus } from '../../../quests/utils/QuestChecks';
import { makeCharacter } from '../../../../test/characterFactory';
import { isExplorationGear, partyEscape, MAX_ESCAPE, BASE_ESCAPE } from '../ExplorationGear';
import { trapSenseOf } from '../../../game-map/utils/Secrets';
import { cookingChance, recipeFor } from '../../../crafting/utils/Kitchen';
import { gatherChance } from '../../../gathering/utils/Harvest';
import { nodeKindById } from '../../../gathering/data/Nodes';
import { cargoCapacity, CARGO_CAPACITY } from '../../../trade/utils/Cargo';

const named = (name: string): Item => {
    const item = ALL_ITEMS.find(one => one.name === name);
    if (!item) throw new Error(`No item called ${name}`);
    return item;
};

describe('camping gear', () => {
    it('recognises the things a camp is made of, and goes in the camping slot', () => {
        ['Tent (canvas or hide)', 'Bedroll', 'Blanket (wool or fur)', 'Waterskin / Canteen', 'Tinderbox',
            'Folding stool or camp seat', 'Camouflage netting', 'Tripwire (to detect movement)']
            .forEach(name => {
                expect(isCampGear(named(name))).toBe(true);
                expect(getValidSlotsForItem(named(name))).toContain('camping');
            });
        expect(isCampGear(named('Longsword'))).toBe(false);
    });

    /** Counted for the whole party: one member's tent and another's bedroll make a better night. */
    it('adds up everybody’s camping slot, and caps it', () => {
        const tent = named('Tent (canvas or hide)');
        const bedroll = named('Bedroll');
        const one = makeCharacter({ id: 'a', equipment: { camping: tent.id } });
        const two = makeCharacter({ id: 'b', equipment: { camping: bedroll.id } });

        const camp = partyCamp([one, two], ALL_ITEMS);
        expect(camp.rest).toBeCloseTo(0.18);
        expect(camp.watch).toBeCloseTo(0.1);
        expect(camp.from).toEqual([tent.name, bedroll.name]);

        const many = Array.from({ length: 8 }, (_, i) =>
            makeCharacter({ id: `m${i}`, equipment: { camping: named(i % 2 ? 'Camouflage netting' : 'Tent (canvas or hide)').id } }));
        expect(partyCamp(many, ALL_ITEMS).rest).toBe(MAX_CAMP_REST);
        expect(partyCamp(many, ALL_ITEMS).watch).toBe(MAX_CAMP_WATCH);
    });

    it('counts only what is in the slot, not what is in the pack', () => {
        const packed = makeCharacter({ inventoryItems: [{ itemId: named('Tent (canvas or hide)').id, quantity: 1 }] });
        expect(partyCamp([packed], ALL_ITEMS).from).toEqual([]);
    });

    it('says what it does', () => {
        expect(describeCampGear(named('Tent (canvas or hide)'))).toMatch(/\+10% health back, 10% less chance/);
    });
});

describe('stealth gear', () => {
    it('gives the hood, the slippers and the cloak a stealth', () => {
        expect(itemStealth(named('Black cloth / Hood (stealth wear)'))).toBe(2);
        expect(itemStealth(named('Silk Slippers'))).toBe(2);
        expect(itemStealth(named("Traveler's cloak / Hood"))).toBe(1);
        expect(itemStealth(named('Longsword'))).toBe(0);
    });

    /** Asked for: the hood goes in the tool slot, the slippers on the feet with armour. */
    it('wears each where it belongs', () => {
        expect(getValidSlotsForItem(named('Black cloth / Hood (stealth wear)'))).toEqual(['utility']);
        expect(toolBonusFor(named('Black cloth / Hood (stealth wear)'), 'stealth')).toBe(2);
        expect(getValidSlotsForItem(named('Silk Slippers'))).toEqual(['feet']);
        expect(named('Silk Slippers').armorValue).toBeGreaterThan(0);
        expect(getValidSlotsForItem(named('Bandana / Mask / Scarf'))).toEqual(['head']);
    });

    /** More members dressed for it is better: party stealth is a sum, not the worst. */
    it('adds up what the whole party has on', () => {
        const hood = named('Black cloth / Hood (stealth wear)');
        const slippers = named('Silk Slippers');
        const scout = makeCharacter({ id: 's', equipment: { utility: hood.id, feet: slippers.id } });
        const friend = makeCharacter({ id: 'f', equipment: { utility: hood.id } });
        const packed = makeCharacter({ id: 'p', inventoryItems: [{ itemId: hood.id, quantity: 1 }] });

        expect(wornStealth(scout, ALL_ITEMS)).toBe(4);
        expect(partyStealth([scout, friend, packed], ALL_ITEMS)).toBe(6);
    });

    it('takes a share off encounters, never more than half', () => {
        expect(stealthAvoidance(0)).toBe(0);
        expect(stealthAvoidance(4)).toBeCloseTo(0.2);
        expect(stealthAvoidance(50)).toBe(MAX_STEALTH_AVOIDANCE);
    });

    it('makes the wearer harder to notice on a map, within limits', () => {
        const plain = makeCharacter({ id: 'plain' });
        const dressed = makeCharacter({
            id: 'dressed',
            equipment: { utility: named('Black cloth / Hood (stealth wear)').id, feet: named('Silk Slippers').id }
        });
        expect(concealmentOf(dressed, ALL_ITEMS) - concealmentOf(plain, ALL_ITEMS)).toBe(MAX_WORN_CONCEALMENT);
    });
});

describe('social items', () => {
    it('go in the social slot', () => {
        ['Signet ring (non-magical)', 'Musical instrument (lute, flute, etc.)', 'Dice / Playing cards', 'Perfume vial (rare)']
            .forEach(name => {
                expect(isSocialItem(named(name))).toBe(true);
                expect(getValidSlotsForItem(named(name))).toEqual(['social']);
            });
    });

    it('help only the skills they suit, a little', () => {
        expect(socialBonusFor(named('Musical instrument (lute, flute, etc.)'), 'performance')).toBe(3);
        expect(socialBonusFor(named('Musical instrument (lute, flute, etc.)'), 'persuasion')).toBe(0);
        const perfume = named('Perfume vial (rare)');
        expect(['persuasion', 'deception', 'performance'].map(skill => socialBonusFor(perfume, skill))).toEqual([1, 1, 1]);
    });

    /** Said as a reason when the check is made, like a tool on the belt. */
    it('counts in a check, with its own reason', () => {
        const ring = named('Signet ring (non-magical)');
        const envoy = makeCharacter({ equipment: { social: ring.id } });

        const social = socialWornBy(envoy, 'persuasion', ALL_ITEMS);
        expect(social).toEqual({ name: ring.name, by: 2 });
        const applied = modifiersFor({ character: envoy, skillId: 'persuasion', around: { social } });
        expect(applied.reasons).toContainEqual({ because: `with ${ring.name}`, by: 2 });
        expect(applied.total).toBe(2);
    });

    it('counts when a job asks for the skill', () => {
        const envoy = makeCharacter({ equipment: { social: named('Signet ring (non-magical)').id } });
        expect(questCheckBonus(envoy, 'persuasion', ALL_ITEMS) - questCheckBonus(envoy, 'persuasion')).toBe(2);
    });
});

describe('medical kits and the nightrunner’s kit', () => {
    /** Each tier better than the last on the belt, and none more than the +3 every tool is held to. */
    it('climbs in tiers on the belt', () => {
        const medicine = ['Bandages', 'Field Dressing Kit', "Physician's Kit", "Surgeon's Kit"]
            .map(name => toolBonusFor(named(name), 'medicine'));
        expect(medicine).toEqual([1, 2, 3, 3]);
        expect(toolBonusFor(named("Surgeon's Kit"), 'investigation')).toBe(3);
        ['Field Dressing Kit', "Physician's Kit", "Surgeon's Kit"]
            .forEach(name => expect(getValidSlotsForItem(named(name))).toEqual(['utility']));
    });

    it('makes the nightrunner’s kit the best stealth on the belt, and muffled boots stealthy armour', () => {
        expect(toolBonusFor(named("Nightrunner's Kit"), 'stealth')).toBe(3);
        expect(itemStealth(named("Nightrunner's Kit"))).toBe(3);
        expect(getValidSlotsForItem(named('Muffled Boots'))).toEqual(['feet']);
        expect(itemStealth(named('Muffled Boots'))).toBe(1);
        expect(named('Muffled Boots').armorValue).toBe(2);
    });
});

describe('belt tools for traps, cooking and gathering', () => {
    it('makes the pole, the bearings and the marbles trap tools, and nothing else', () => {
        expect(toolBonusFor(named('10-foot pole (trap checking)'), 'traps')).toBe(3);
        expect(toolBonusFor(named('Ball bearings (detect slants/traps)'), 'traps')).toBe(2);
        expect(toolBonusFor(named('Glass marbles (for checking slopes)'), 'traps')).toBe(1);
        expect(toolBonusFor(named('10-foot pole (trap checking)'), 'investigation')).toBe(0);
        expect(getValidSlotsForItem(named('10-foot pole (trap checking)'))).toEqual(['utility']);
    });

    it('makes meat hooks help cooking and an animal call help gathering, on the belt', () => {
        expect(toolBonusFor(named('Meat hooks'), 'cooking')).toBe(2);
        expect(toolBonusFor(named('Animal call (bird, deer, etc.)'), 'gathering')).toBe(2);
        expect(getValidSlotsForItem(named('Meat hooks'))).toEqual(['utility']);
        expect(getValidSlotsForItem(named('Animal call (bird, deer, etc.)'))).toEqual(['utility']);
    });
});

describe('what those tools and carts do', () => {
    it('lets the best trap tool in the party count toward noticing a trap', () => {
        const prodder = makeCharacter({ id: 'p', equipment: { utility: named('10-foot pole (trap checking)').id } });
        const roller = makeCharacter({ id: 'r', equipment: { utility: named('Glass marbles (for checking slopes)').id } });
        expect(trapSenseOf([roller, prodder], ALL_ITEMS)).toBe(3);
        expect(trapSenseOf([makeCharacter()], ALL_ITEMS)).toBe(0);
    });

    it('raises the chance of cooking with meat hooks on the belt', () => {
        const stew = recipeFor('Hunter\'s Stew')!;
        const cook = makeCharacter({ attributes: { intuition: 2 } });
        const hooked = makeCharacter({ attributes: { intuition: 2 }, equipment: { utility: named('Meat hooks').id } });
        expect(cookingChance(hooked, stew, ALL_ITEMS)).toBeGreaterThan(cookingChance(cook, stew, ALL_ITEMS));
    });

    it('raises the chance of gathering with an animal call on the belt, beside a gathering tool', () => {
        const trail = nodeKindById('game_trail')!;
        const knife = named('Hunting knife / Skinning knife');
        const hunter = makeCharacter({ attributes: { intuition: 2 }, equipment: { gathering: knife.id } });
        const calling = makeCharacter({
            attributes: { intuition: 2 },
            equipment: { gathering: knife.id, utility: named('Animal call (bird, deer, etc.)').id }
        });
        expect(gatherChance(calling, trail, ALL_ITEMS)).toBeGreaterThan(gatherChance(hunter, trail, ALL_ITEMS));
    });

    /** A wagon with nothing in the shafts carries nothing; a hand cart is pushed. */
    it('adds a cart’s hold to the trade loads, and a wagon’s only with a team', () => {
        expect(cargoCapacity([])).toBe(CARGO_CAPACITY);
        expect(cargoCapacity(['hand_cart'])).toBe(CARGO_CAPACITY + 8);
        expect(cargoCapacity(['covered_wagon'])).toBe(CARGO_CAPACITY);
        expect(cargoCapacity(['covered_wagon', 'pack_mules'])).toBe(CARGO_CAPACITY + 24);
        expect(cargoCapacity(['hand_cart', 'covered_wagon', 'riding_horse'])).toBe(CARGO_CAPACITY + 24);
    });
});

describe('exploration gear', () => {
    const EXPLORING = ['Compass (rare/expensive in low-tech worlds)', 'Chalk (marking walls or floors)',
        'Notebook or field journal', 'Snowshoes / Crampons'];

    it('goes in the exploration slot', () => {
        EXPLORING.forEach(name => {
            expect(isExplorationGear(named(name))).toBe(true);
            expect(getValidSlotsForItem(named(name))).toEqual(['exploration']);
        });
        expect(isExplorationGear(named('Longsword'))).toBe(false);
    });

    /** Like stealth: everybody's slot, added — on top of a small chance anybody has. */
    it('adds up the whole party’s chance to escape, from a small base, to a cap', () => {
        const compass = named('Compass (rare/expensive in low-tech worlds)');
        const journal = named('Notebook or field journal');
        expect(partyEscape([makeCharacter()], ALL_ITEMS)).toBe(BASE_ESCAPE);
        expect(partyEscape([], ALL_ITEMS)).toBe(0);
        const two = [
            makeCharacter({ id: 'a', equipment: { exploration: compass.id } }),
            makeCharacter({ id: 'b', equipment: { exploration: journal.id } })
        ];
        expect(partyEscape(two, ALL_ITEMS)).toBeCloseTo(BASE_ESCAPE + 0.25);
        const many = Array.from({ length: 8 }, (_, i) => makeCharacter({ id: `m${i}`, equipment: { exploration: compass.id } }));
        expect(partyEscape(many, ALL_ITEMS)).toBe(MAX_ESCAPE);
    });

    it('counts only what is in the slot, not what is in the pack', () => {
        const packed = makeCharacter({ inventoryItems: [{ itemId: named('Compass (rare/expensive in low-tech worlds)').id, quantity: 1 }] });
        expect(partyEscape([packed], ALL_ITEMS)).toBe(BASE_ESCAPE);
    });
});
