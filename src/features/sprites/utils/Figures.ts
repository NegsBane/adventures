/**
 * A character as a figure on the map: which race's head, which class's body, which cut — and,
 * since the clothes stopped being the class's, what they are wearing (`data/Outfits.ts`).
 *
 * For the eight playable races in the twelve classes, and every monster in the roster
 * (`data/Monsters.ts`), which is drawn as itself whatever class it was handed. Anyone else — a
 * recruit of some race with no head drawn yet — keeps the token they had, and `figureOf` says so
 * by returning null. Whoever has looks of their own is drawn in them (`Likeness.ts`). Townsfolk are
 * not characters, and have figures of their own (`game-map/utils/NpcFigures.ts`).
 */

import { Character } from '../../character-builder/types/Character';
import { handsOf } from '../../character-builder/utils/Hands';
import { hashSeed } from '../../../shared/utils/Rng';
import { ClassLook, RaceLook, SpriteSex } from '../types';
import { RACE_LOOKS } from '../data/Races';
import { CLASS_DESIGNS, dressedLook } from '../data/Classes';
import { dressFrom, heldForItem } from '../data/Outfits';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { monsterFigure } from '../data/Monsters';
import { ownLook } from './Likeness';

/**
 * The cut they are drawn in: what was chosen, or for someone made before it could be, one worked
 * out from who they are — never from their name — so it is the same every time they are drawn.
 */
export const figureSexOf = (character: Pick<Character, 'id' | 'sex'>): SpriteSex =>
    character.sex ?? (hashSeed(`figure:${character.id}`) % 2 === 0 ? 'female' : 'male');

export interface Figure {
    race: RaceLook;
    look: ClassLook;
    sex: SpriteSex;
}

/** Their figure, or null for anyone the figures cannot draw yet. */
export const figureOf = (character: Character): Figure | null => {
    const race = RACE_LOOKS.find(one => one.id === character.race?.id);
    /*
     * A monster is its kind, holding what it carries; its class only decides its spells. Asked
     * of the monster, not only of the race: an orc is a playable race and a monster both, and an
     * orc in the party is drawn as one of the party.
     */
    if (character.race?.id && (!race || character.controlType === 'monster')) {
        /* Holding what it carries, by the same vocabulary as the party (`Outfits.heldForItem`). */
        const monster = monsterFigure(character.race.id, character.race.name,
            heldForItem(wornItem(handsOf(character).main)));
        if (monster) return monster;
    }
    const design = CLASS_DESIGNS.find(one => one.id === character.characterClass?.id);
    if (!race || !design) return null;
    const sex = figureSexOf(character);
    /*
     * Dressed in what is in every slot that shows — chest, back, head, feet, legs, hands — not
     * in the class's own clothes; see `data/Outfits.ts`. Nothing in the chest is a plain shirt
     * and breeches, and nothing on the head a bare head.
     */
    const slot = (name: keyof NonNullable<Character['equipment']>) => wornItem(character.equipment?.[name]);
    const hands = handsOf(character);
    const wear = dressFrom({
        chest: slot('chest'), back: slot('back'), head: slot('head'),
        feet: slot('feet'), legs: slot('legs'), hands: slot('hands'),
        mainHand: wornItem(hands.main), offHand: wornItem(hands.off)
    });
    const own = ownLook(character, sex);
    return { race: own ?? race, look: dressedLook(design.id, wear, sex, own?.skin), sex };
};

const CATALOGUE = new Map(ALL_ITEMS.map(item => [item.id, item]));

/**
 * The item behind an equipment id, from the catalogue the game ships with.
 *
 * Read here rather than handed in, because a figure is drawn from a character in a dozen places
 * and none of them has the item list to hand — and all a figure needs of an item is its name.
 * A finer version (`195~uncommon`) or a forged one (`crafted_195_…`) is drawn as the piece it
 * was made from, which has the same name underneath.
 */
export const wornItem = (id: string | undefined): Item | undefined => {
    if (!id) return undefined;
    const plain = id.startsWith('crafted_') ? id.split('_')[1] : id.split('~')[0];
    return CATALOGUE.get(id) ?? CATALOGUE.get(plain);
};
