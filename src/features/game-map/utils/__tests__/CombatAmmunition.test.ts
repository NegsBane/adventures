/**
 * What a quiver does to a swing.
 *
 * The rule the slot exists to pose is *which weapon were you planning to use* — so the two
 * assertions that matter are that a **fitting** quiver is worth something and that a
 * **non-fitting** one is worth exactly nothing. A slot that helped whatever you put in it
 * would be a flat upgrade for carrying one, which is the opposite of a decision.
 */

import { resolveAttack, getEquippedAmmunition, ammunitionFor } from '../Combat';
import { makeCharacter } from '../../../../test/characterFactory';
import { Item } from '../../../items/types/Item';

const bow: Item = {
    id: 'bow', name: 'Longbow', weight: 3, category: 'Weapon', damage: '1d8'
};
const crossbow: Item = {
    id: 'xbow', name: 'Heavy Crossbow', weight: 8, category: 'Weapon', damage: '1d10'
};
const sword: Item = {
    id: 'sword', name: 'Longsword', weight: 8, category: 'Weapon', damage: '1d8'
};
const bodkins: Item = {
    id: 'bodkins', name: 'Quiver of Bodkin Arrows', weight: 3, category: 'Weapon',
    slot: 'ammunition', damageBonus: 2
};
const fireArrows: Item = {
    id: 'fire', name: 'Quiver of Fire Arrows', weight: 3, category: 'Weapon',
    slot: 'ammunition', element: 'fire'
};

const ITEMS = [bow, crossbow, sword, bodkins, fireArrows];

/**
 * The dice, pinned to a decisive hit and then the lowest damage roll.
 *
 * The order is the one `Combat.test.ts` documents: the attacker's roll, the defender's, the
 * skill progression, then the damage dice. Attacker high and defender low is a hit; the
 * reverse is the miss it was written as first, which is why two of these failed.
 *
 * Margin matters here beyond hit-or-miss: bonus damage is `margin / 10`, so a *decisive*
 * hit is pinned rather than a marginal one and the comparisons below stay stable.
 */
const pinned = () => {
    let at = 0;
    const values = [0.98, 0, 0.99, 0];
    jest.spyOn(Math, 'random').mockImplementation(() =>
        values[Math.min(at++, values.length - 1)]);
};

const archer = (equipment: Record<string, string>) =>
    makeCharacter({ name: 'Wren', equipment });

afterEach(() => jest.restoreAllMocks());

describe('reading the quiver', () => {
    it('finds what is in the ammunition slot', () => {
        const who = archer({ main_hand: 'bow', ammunition: 'bodkins' });
        expect(getEquippedAmmunition(who, ITEMS)?.id).toBe('bodkins');
    });

    it('reports what the pairing is worth when the two go together', () => {
        const who = archer({ main_hand: 'bow', ammunition: 'bodkins' });
        expect(ammunitionFor(who, ITEMS)?.damage).toBe(2);
    });

    /**
     * `null` for both of the cases that look alike from here and are not — nothing equipped,
     * and something equipped that does not fit. The caller tells them apart where it matters.
     */
    it('reports nothing when the quiver does not fit what is in hand', () => {
        expect(ammunitionFor(archer({ main_hand: 'xbow', ammunition: 'bodkins' }), ITEMS))
            .toBeNull();
        expect(ammunitionFor(archer({ main_hand: 'sword', ammunition: 'bodkins' }), ITEMS))
            .toBeNull();
        expect(ammunitionFor(archer({ main_hand: 'bow' }), ITEMS)).toBeNull();
    });
});

describe('what it does to the blow', () => {
    const swing = (equipment: Record<string, string>) => {
        pinned();
        const defender = makeCharacter({ name: 'Goblin' });
        return resolveAttack({
            attacker: archer(equipment), defender, items: ITEMS, rollFn: () => 0, distance: 5
        });
    };

    it('adds its damage when the quiver fits the bow', () => {
        const bare = swing({ main_hand: 'bow' });
        const armed = swing({ main_hand: 'bow', ammunition: 'bodkins' });

        expect(armed.rawDamage).toBe(bare.rawDamage + 2);
    });

    /**
     * The decision the slot exists for. Bodkins in a crossbow are two pieces of equipment
     * with nothing to say to each other, and that is a real answer rather than an oversight.
     */
    it('adds nothing at all when it does not fit', () => {
        const bare = swing({ main_hand: 'xbow' });
        const armed = swing({ main_hand: 'xbow', ammunition: 'bodkins' });

        expect(armed.rawDamage).toBe(bare.rawDamage);
    });

    it('adds nothing to a sword, whatever is in the quiver', () => {
        const bare = swing({ main_hand: 'sword' });
        const armed = swing({ main_hand: 'sword', ammunition: 'bodkins' });

        expect(armed.rawDamage).toBe(bare.rawDamage);
    });

    /**
     * An elemental quiver carries no flat damage and an element instead, which routes
     * through the same `elementMultiplier` a spell does — so what it is worth depends on
     * what is being shot at, which is the trade that makes choosing one a decision.
     */
    it('lends its element to a weapon that has none of its own', () => {
        const defender = makeCharacter({ name: 'Goblin' });
        pinned();

        const result = resolveAttack({
            attacker: archer({ main_hand: 'bow', ammunition: 'fire' }),
            defender, items: ITEMS, rollFn: () => 0
        });

        expect(result.hit).toBe(true);
        expect(result.rawDamage).toBeGreaterThan(0);
    });
});
