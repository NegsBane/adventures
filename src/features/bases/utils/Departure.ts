/**
 * What a base's people do for the party as it leaves — the Healers' and the Cooking team's part
 * of *Roles* (`Roles.ts`). Kept apart from `Roles.ts` because it draws on the store
 * (`Goods.ts`), and the store asks `Roles.ts` how much its Quartermasters add.
 *
 * - **Healers** see the party off whole: the downed back up, every injury mended, every condition
 *   gone. They tend those stationed here the same way, a day at a time (`CatchUp.ts`).
 * - **A Cooking team** feeds the party from the food in the store, a portion each, for as many as
 *   there is food for. The meal is the game's own (`Character.fed`), so it lasts until the next.
 *
 * Pure.
 */

import { Character, Nourishment } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { activeInjuries } from '../../character-builder/utils/Injuries';
import { describeBonuses } from '../../crafting/utils/Fed';
import { Base } from '../types/Base';
import { roleStrength, staffOf } from './Roles';
import { classOfItem, goodsOf, takeItems } from './Goods';

/** The largest meal a Cooking team serves, in points of bonus. */
export const MAX_MEAL_TIER = 4;

/** Whole: up, every injury mended, every condition gone. A copy. */
const madeWhole = (who: Character): Character => ({
    ...who,
    currentHealth: who.maxHealth,
    injuries: (who.injuries ?? []).map(one => (one.scarred ? one : { ...one, scarred: true })),
    conditions: undefined
});

/** Whether there is anything for a healer to do for somebody. */
export const needsTending = (who: Character): boolean =>
    who.currentHealth < who.maxHealth || activeInjuries(who).length > 0 || (who.conditions?.length ?? 0) > 0;

/** Make everybody here who needs it whole. Hands back only those changed. */
export const tend = (people: Character[]): Character[] => people.filter(needsTending).map(madeWhole);

/** The meal a Cooking team of this strength serves. */
export const mealFrom = (base: Base, strength: number): Nourishment => {
    const tier = Math.max(1, Math.min(MAX_MEAL_TIER, Math.round(strength)));
    const most = Math.ceil(tier / 2);
    const rest = tier - most;
    return {
        name: `${base.name}'s table`,
        tier,
        bonuses: rest > 0 ? { constitution: most, strength: rest } : { constitution: most }
    };
};

/**
 * What the base's Healers and Cooking team do for the party as it leaves: the party whole, and
 * fed from the store's food, a portion each, for as many as there is food for.
 */
export const departureFor = (options: {
    base: Base;
    members: Character[];
    people: Map<string, Character>;
    items: Item[];
}): { base: Base; changed: Character[]; entries: string[] } => {
    const { members, people, items } = options;
    let base = options.base;
    const changed = new Map<string, Character>();
    const entries: string[] = [];

    const healers = staffOf(base, 'healer', people);
    if (healers.length > 0) {
        const tended = tend(members);
        tended.forEach(one => changed.set(one.id, one));
        if (tended.length > 0) {
            entries.push(`${healers.map(one => one.name).join(' and ')} see${healers.length === 1 ? 's' : ''} the party off whole.`);
        }
    }

    const cooks = staffOf(base, 'cook', people);
    if (cooks.length > 0) {
        const byId = new Map(items.map(item => [item.id, item]));
        const food = Object.entries(goodsOf(base).items)
            .filter(([id, count]) => count > 0 && classOfItem(byId.get(id)) === 'food')
            .map(([id]) => id);
        const meal = mealFrom(base, roleStrength(base, 'cook', people));
        let fed = 0;
        members.forEach(member => {
            const id = food.find(one => (goodsOf(base).items[one] ?? 0) > 0);
            if (!id) return;
            base = takeItems(base, id, 1).base;
            const who = changed.get(member.id) ?? member;
            changed.set(member.id, { ...who, fed: { ...who.fed, meal } });
            fed++;
        });
        entries.push(fed === 0
            ? `The kitchen at ${base.name} has no food in the store to cook.`
            : `The cooks at ${base.name} send ${fed === members.length ? 'the party' : `${fed} of the party`} off fed: ${describeBonuses(meal.bonuses)} until the next meal.`);
    }

    return { base, changed: [...changed.values()], entries };
};
