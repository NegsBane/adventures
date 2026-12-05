/**
 * A figure wears what is in its slots — chest, back, head, feet, legs, hands — not what its
 * class wears.
 */

import { OUTFITS, PLAIN, PLAIN_FEET, SLOT_LOOKS, Wear, dressFrom, outfitFor, capeFor } from '../data/Outfits';
import { dressedLook } from '../data/Classes';
import { figureOf } from '../utils/Figures';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { getValidSlotsForItem } from '../../character-builder/utils/EquipmentManager';
import { makeCharacter } from '../../../test/characterFactory';
import { Character } from '../../character-builder/types/Character';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';

const named = (name: string): Item => {
    const item = ALL_ITEMS.find(one => one.name === name);
    if (!item) throw new Error(`No item called ${name}`);
    return item;
};

/** A human of a class, in whatever is given. */
const person = (classId: string, equipment: Record<string, string> = {}): Character => {
    const who = makeCharacter({ id: `${classId}-${Object.values(equipment).join('-')}`, equipment });
    return { ...who, sex: 'female', characterClass: { ...who.characterClass, id: classId } };
};

const NOTHING: Wear = dressFrom({});
const front = (character: Character) => figureOf(character)!.look.parts.front;
const inSlot = (slot: 'chest' | 'head' | 'feet' | 'legs' | 'hands') =>
    ALL_ITEMS.filter(item => item.category === 'Armor' && getValidSlotsForItem(item).includes(slot));

describe('what a figure wears on its body', () => {
    it('dresses everybody in a plain shirt and breeches with nothing in the chest slot', () => {
        expect(outfitFor(undefined)).toBe(PLAIN);
        expect(PLAIN.garment).toBe('tunic');
        expect(figureOf(person('wizard'))?.look).toBe(dressedLook('wizard', NOTHING, 'female'));
    });

    /** Asked for by name: Samurai Armour is drawn as Samurai Armour. */
    it('draws the armour that is worn', () => {
        expect(outfitFor(named('Samurai Armor')).id).toBe('samurai');
        expect(outfitFor(named('Chainmail')).id).toBe('mail');
        expect(outfitFor(named('Robes of Protection')).garment).toBe('robe');
        expect(outfitFor(named('Hide Armor')).garment).toBe('furs');
        expect(outfitFor(named('Full Plate')).garment).toBe('armour');
        expect(outfitFor(named('Leather Armor')).garment).toBe('tunic');
    });

    it('dresses every piece of chest armour in the catalogue in something', () => {
        expect(inSlot('chest').length).toBeGreaterThan(30);
        inSlot('chest').forEach(item => expect(outfitFor(item)).not.toBe(PLAIN));
    });

    it('dresses armour no rule names by how much it protects', () => {
        const heavy: Item = { id: 'x', name: 'Mystery Harness', weight: 30, category: 'Armor', armorValue: 6 };
        const light: Item = { id: 'y', name: 'Mystery Vest', weight: 4, category: 'Armor', armorValue: 1 };
        expect(outfitFor(heavy).garment).toBe('armour');
        expect(outfitFor(light).id).toBe('leather');
    });

    it('draws every outfit, both cuts, distinctly', () => {
        const torsos = new Set(OUTFITS.map(outfit => dressedLook('fighter', { ...NOTHING, outfit }, 'male').parts.front.torso));
        expect(torsos.size).toBe(OUTFITS.length);
        OUTFITS.forEach(outfit =>
            expect(dressedLook('fighter', { ...NOTHING, outfit }, 'female').parts.front.torso)
                .not.toBe(dressedLook('fighter', { ...NOTHING, outfit }, 'male').parts.front.torso));
    });
});

describe('the head, the feet, the legs and the hands', () => {
    it('leaves the head bare, the feet in plain shoes, and the legs and hands as they are, with nothing worn', () => {
        expect(NOTHING.head).toBeUndefined();
        expect(NOTHING.feet).toBe(PLAIN_FEET);
        expect(NOTHING.legs).toBeUndefined();
        expect(NOTHING.hands).toBeUndefined();
        expect(front(person('wizard')).headgear).toBeUndefined();
    });

    it('draws what is on the head, from the drawings there were and two new helms', () => {
        expect(dressFrom({ head: named('Great Helm') }).head?.headgear).toBe('greatHelm');
        expect(dressFrom({ head: named('Kettle Hat') }).head?.headgear).toBe('kettleHat');
        expect(dressFrom({ head: named('Nasal Helm') }).head?.headgear).toBe('helmet');
        expect(dressFrom({ head: named('Coif') }).head?.headgear).toBe('hood');
        expect(dressFrom({ head: named('Skullcap') }).head?.headgear).toBe('helmet');
        expect(dressFrom({ head: named('Cap') }).head?.headgear).toBe('cap');
        expect(dressFrom({ head: named('Circlet of the Adept') }).head?.headgear).toBe('circlet');
        expect(dressFrom({ head: named('Bandana / Mask / Scarf') }).head?.headgear).toBe('scarf');
    });

    it('draws what is on the feet, the legs and the hands', () => {
        expect(dressFrom({ feet: named('Sabatons') }).feet.footwear).toBe('sabatons');
        expect(dressFrom({ feet: named('Silk Slippers') }).feet.footwear).toBe('slippers');
        expect(dressFrom({ legs: named('Greaves') }).legs?.legPlates).toBe('greaves');
        expect(dressFrom({ legs: named('Cuisses') }).legs?.legPlates).toBe('cuisses');
        expect(dressFrom({ legs: named('Poleyns') }).legs?.legPlates).toBe('poleyns');
        expect(dressFrom({ hands: named('Gauntlets') }).hands?.handwear).toBe('gauntlets');
        expect(dressFrom({ hands: named('Bracers') }).hands?.handwear).toBe('bracers');
        expect(dressFrom({ hands: named('Fur-lined gloves / boots') }).hands?.handwear).toBe('gloves');
    });

    it('dresses every piece of head, feet, legs and hands armour in the catalogue in something', () => {
        inSlot('head').forEach(item => expect(dressFrom({ head: item }).head).toBeDefined());
        inSlot('feet').forEach(item => expect(dressFrom({ feet: item }).feet).not.toBe(PLAIN_FEET));
        inSlot('legs').forEach(item => expect(dressFrom({ legs: item }).legs).toBeDefined());
        inSlot('hands').forEach(item => expect(dressFrom({ hands: item }).hands).toBeDefined());
    });

    /** Each one changes the part it is worn on, and only that part. */
    it('changes the drawing where it is worn', () => {
        const bare = front(person('fighter'));
        const helmed = front(person('fighter', { head: named('Great Helm').id }));
        expect(helmed.headgear).toBeDefined();
        expect(helmed.torso).toBe(bare.torso);

        expect(front(person('fighter', { feet: named('Sabatons').id })).legFront).not.toBe(bare.legFront);
        expect(front(person('fighter', { legs: named('Greaves').id })).legFront).not.toBe(bare.legFront);
        expect(front(person('fighter', { hands: named('Gauntlets').id })).armFront).not.toBe(bare.armFront);
    });

    it('draws every look of every slot, in all three views', () => {
        const looks: Wear[] = [
            ...SLOT_LOOKS.head.map(head => ({ ...NOTHING, head })),
            ...SLOT_LOOKS.feet.map(feet => ({ ...NOTHING, feet })),
            ...SLOT_LOOKS.legs.map(legs => ({ ...NOTHING, legs })),
            ...SLOT_LOOKS.hands.map(hands => ({ ...NOTHING, hands }))
        ];
        looks.forEach(wear => {
            const look = dressedLook('rogue', wear, 'male');
            (['front', 'back', 'side'] as const).forEach(view => expect(look.parts[view].legFront).toBeTruthy());
            if (wear.head) (['front', 'back', 'side'] as const).forEach(view => expect(look.parts[view].headgear).toBeTruthy());
        });
    });
});

describe('the figure', () => {
    it('changes with the chest slot and not with the class', () => {
        const samurai = named('Samurai Armor').id;
        expect(front(person('fighter', { chest: samurai })).torso).toBe(front(person('warlock', { chest: samurai })).torso);
        expect(front(person('fighter', { chest: samurai })).torso).not.toBe(front(person('fighter')).torso);
    });

    /** What is in the hands is what is held, whatever the class — a wizard with a sword holds a sword. */
    it('holds what is in the main hand, and not the class’s weapon', () => {
        const sword = named('Longsword').id;
        expect(front(person('wizard', { main_hand: sword })).held).toBe(front(person('fighter', { main_hand: sword })).held);
        expect(front(person('wizard', { main_hand: sword })).held)
            .not.toBe(front(person('wizard', { main_hand: named('Wooden Staff').id })).held);
    });

    it('draws a finer or a forged piece as the piece it was made from', () => {
        const plate = named('Full Plate').id;
        const plain = figureOf(person('fighter', { chest: plate }))!.look;
        expect(figureOf(person('fighter', { chest: `${plate}~rare` }))!.look).toBe(plain);
        expect(figureOf(person('fighter', { chest: `crafted_${plate}_123` }))!.look).toBe(plain);
    });

    it('wears a cloak from the back slot as a cape', () => {
        const cloak = named("Traveler's cloak / Hood");
        expect(capeFor(cloak)).toBeDefined();
        expect(capeFor(named('Longsword'))).toBeUndefined();
        expect(front(person('rogue', { back: cloak.id })).cape).toContain(capeFor(cloak) as string);
    });
});

describe('the class hats, as items', () => {
    /** The hats the classes wore, now things a character can put on. */
    it('draws the wizard’s hat, the monk’s headband and the leaf crown as the classes drew them', () => {
        expect(dressFrom({ head: named("Wizard's Hat") }).head?.headgear).toBe('wizardHat');
        expect(dressFrom({ head: named("Monk's Headband") }).head?.headgear).toBe('headband');
        expect(dressFrom({ head: named('Leaf Crown') }).head?.headgear).toBe('leafCrown');
        ["Wizard's Hat", "Monk's Headband", 'Leaf Crown']
            .forEach(name => expect(getValidSlotsForItem(named(name))).toEqual(['head']));
    });

    it('sets a new wizard, monk or druid out wearing theirs', () => {
        const made = (classId: string) =>
            CharacterStorage.createBaseCharacter('Wren', 'user', 'human', classId, 'hunter', 'folk_hero', 'human_warrior');
        expect(made('wizard').equipment.head).toBe(named("Wizard's Hat").id);
        expect(made('monk').equipment.head).toBe(named("Monk's Headband").id);
        expect(made('druid').equipment.head).toBe(named('Leaf Crown').id);
        expect(front(made('wizard')).headgear).toBeDefined();
    });
});

describe('the main hand and the off hand', () => {
    it('draws a weapon with the class drawing that matches it', () => {
        const held = (name: string) => dressFrom({ mainHand: named(name) }).held;
        expect(held('Longsword')).toBe('sword');
        expect(held('Dagger')).toBe('dagger');
        expect(held('Mace')).toBe('mace');
        expect(held('Battleaxe')).toBe('axe');
        expect(held('Longbow')).toBe('bow');
        expect(held('Wooden Staff')).toBe('staff');
        expect(held('Arcane Orb')).toBe('orb');
        expect(held('Halberd')).toBe('spear');
        expect(held('Warhammer')).toBe('hammer');
        expect(held('Flame-tongue Sword')).toBe('sword');
        expect(held('Heavy Crossbow')).toBe('bow');
    });

    /** Asked for: a class weapon with no item of its own gets one. */
    it('has an item for every class weapon there was no item for', () => {
        expect(dressFrom({ mainHand: named('Lute') }).held).toBe('lute');
        expect(dressFrom({ mainHand: named("Druid's Staff") }).held).toBe('leafstaff');
        expect(dressFrom({ mainHand: named('Eldritch Flame') }).held).toBe('flame');
        expect(dressFrom({ offHand: named('Spellbook') }).offhand).toBe('tome');
        expect(getValidSlotsForItem(named('Spellbook'))).toEqual(['off_hand']);
    });

    it('draws every weapon in the catalogue as something', () => {
        ALL_ITEMS.filter(item => item.category === 'Weapon' && item.slot !== 'ammunition')
            .forEach(item => expect(dressFrom({ mainHand: item }).held).toBeDefined());
    });

    it('draws a shield, a book or a second blade in the off hand', () => {
        expect(dressFrom({ offHand: named('Kite Shield') }).offhand).toBe('shield');
        expect(dressFrom({ offHand: named('Dagger') }).offhand).toBe('dagger');
        expect(dressFrom({}).offhand).toBeUndefined();
    });

    /** How it fights follows what is held: a bow shoots, an empty hand punches. */
    it('fights and carries as what it holds', () => {
        const archer = dressedLook('wizard', dressFrom({ mainHand: named('Longbow') }), 'female');
        expect(archer.animations.melee.tracks.some(track => track.bone === 'arrow')).toBe(true);
        const empty = front(person('fighter'));
        expect(empty.held).toBeFalsy();
        /* A monk's empty hands are still wrapped. */
        expect(front(person('monk')).armFront).toContain('#f4ecd8');
        expect(front(person('fighter')).armFront).not.toContain('#f4ecd8');
    });

    it('sets a new character out holding their class’s weapon', () => {
        const made = (classId: string) =>
            CharacterStorage.createBaseCharacter('Wren', 'user', 'human', classId, 'hunter', 'folk_hero', 'human_warrior');
        expect(made('bard').equipment.main_hand).toBe(named('Lute').id);
        expect(made('druid').equipment.main_hand).toBe(named("Druid's Staff").id);
        expect(made('warlock').equipment.main_hand).toBe(named('Eldritch Flame').id);
        expect(made('warlock').equipment.off_hand).toBe(named('Spellbook').id);
        expect(made('wizard').equipment.off_hand).toBe(named('Spellbook').id);
        expect(made('rogue').equipment.off_hand).toBe(named('Dagger').id);
    });
});
