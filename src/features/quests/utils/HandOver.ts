/**
 * What a job to gather things takes when it is handed in.
 *
 * The things were asked for, so whoever asked gets them: without this the party was paid for three
 * days of berries and went on eating them, and the next job of the kind was done before it was taken.
 * The cheapest go first, and nothing that somebody wears (that is not in a pack), so that a job for
 * "general gear" never takes the good rope for the frayed one. Taken is exactly what was counted: both
 * ask `Gathering.countsFor`.
 *
 * It is said before it is done: the one who asked shows what they would take (`given`), and which other
 * job that leaves short (`leavesShort`).
 *
 * Pure.
 */

import { Character } from '../../character-builder/types/Character';
import { removeFromInventory } from '../../character-builder/utils/EquipmentManager';
import { Item } from '../../items/types/Item';
import { worthOf } from '../../items/utils/Worth';
import { toCopper } from '../../trade/utils/Pricing';
import { Quest } from '../types/Quest';
import { countsFor } from './Gathering';
import { recountCollected } from './QuestProgress';

export interface HandedOver {
    /** Those whose packs are lighter for it, as they are now. */
    changed: Character[];
    /** What was given, by name and number, in the order it was taken. */
    given: Array<{ name: string; count: number }>;
}

export const handOver = (quest: Pick<Quest, 'steps'>, members: Character[], catalog: Item[]): HandedOver => {
    const byId = new Map(catalog.map(item => [item.id, item]));
    const now = new Map(members.map(one => [one.id, one]));
    const given = new Map<string, number>();
    const changed = new Set<string>();

    quest.steps.filter(step => step.kind === 'collect').forEach(step => {
        let wanted = step.required;
        const offers = [...now.values()].flatMap(who => who.inventory.items.flatMap(entry => {
            const item = byId.get(entry.itemId);
            return item && countsFor(step, item) ? [{ who: who.id, item, count: entry.quantity }] : [];
        })).sort((a, b) => toCopper(worthOf(a.item)) - toCopper(worthOf(b.item)) || b.count - a.count);

        offers.forEach(offer => {
            const count = Math.min(wanted, offer.count);
            if (count <= 0) return;
            wanted -= count;
            now.set(offer.who, removeFromInventory(now.get(offer.who)!, offer.item.id, count));
            changed.add(offer.who);
            given.set(offer.item.name, (given.get(offer.item.name) ?? 0) + count);
        });
    });

    return {
        changed: [...changed].map(id => now.get(id)!),
        given: [...given].map(([name, count]) => ({ name, count }))
    };
};

/** Every thing in the packs of these people, one id for each. */
export const inPacks = (members: Character[]): string[] =>
    members.flatMap(who => who.inventory.items.flatMap(entry => Array<string>(Math.max(0, entry.quantity)).fill(entry.itemId)));

/**
 * A job as it would stand if it were taken on now: with what is in the packs already counted. For an
 * offer, which counts nothing yet.
 */
export const asCarried = (quest: Quest, members: Character[], catalog: Item[]): Quest =>
    recountCollected([{ ...quest, status: 'active' }], inPacks(members), catalog)[0];

export interface LeftShort { title: string; have: number; required: number }

/** The other jobs in hand that had what they ask for, or some of it, and have less once this one is handed in. */
export const leavesShort = (quest: Quest, quests: Quest[], members: Character[], catalog: Item[]): LeftShort[] => {
    const { changed } = handOver(quest, members, catalog);
    if (changed.length === 0) return [];
    const after = members.map(one => changed.find(other => other.id === one.id) ?? one);

    return quests.filter(one => one.status === 'active' && one.id !== quest.id).flatMap(one => {
        const [now, then] = [asCarried(one, members, catalog), asCarried(one, after, catalog)];
        const at = then.steps.findIndex((step, index) => step.kind === 'collect' && step.progress < now.steps[index].progress);
        return at < 0 ? [] : [{ title: one.title, have: then.steps[at].progress, required: then.steps[at].required }];
    });
};

/** *"3 × Wild Greens, Roast"*. */
export const givenSaid = (given: HandedOver['given']): string =>
    given.map(one => (one.count > 1 ? `${one.count} × ${one.name}` : one.name)).join(', ');
