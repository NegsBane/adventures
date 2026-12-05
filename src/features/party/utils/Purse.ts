/**
 * Coin arriving in the shared purse.
 *
 * ADR-006 keeps inventory per character and the purse shared, which leaves one question this
 * file answers: what happens to money a character already had when they join a party. A
 * profession's starting gold is set on the character at creation, because a character exists
 * before a party does — the Character Builder makes people who may never join one — so the
 * money waits on them until there is somewhere for it to go.
 *
 * ## Why on load rather than on recruitment
 *
 * There are four ways into a party: founding one, being hired at a guild, being recruited in
 * the street, and being swapped in from the reserve. Absorbing at each of them is four places
 * to forget. Absorbing on load is one place that every route passes through, at the cost of a
 * one-session delay that nobody can observe, since the purse is not shown mid-creation.
 *
 * ## Why it is cleared
 *
 * Clearing the character's own gold is the entire mechanism that stops it being absorbed
 * again on the next load. There is no ledger and no "already counted" flag: absent *is* the
 * flag, which matches how `focus`, `charges` and `conditions` are handled elsewhere — absent
 * means the default for what you are.
 */

import { Character } from '../../character-builder/types/Character';
import { Price } from '../../items/types/Item';
import { Party } from '../types/Party';
import { toCopper, fromCopper } from '../../trade/utils/Pricing';

export interface AbsorbResult {
    /** The party, with a fuller purse. The same object when nobody was carrying anything. */
    party: Party;
    /** The members whose gold moved, already cleared. Empty when nothing moved. */
    carriers: Character[];
}

/**
 * Move every member's unbanked gold into the party purse.
 *
 * Mutates the carried characters — the same objects the caller is holding in its `byId` map —
 * so that a view rendered from either sees one answer. Returns them so they can be saved.
 */
export const absorbStartingGold = (
    party: Party,
    byId: Map<string, Character>
): AbsorbResult => {
    const carriers: Character[] = [];
    let copper = toCopper(party.gold);

    [...party.memberIds, ...party.reserveIds].forEach(id => {
        const member = byId.get(id);
        if (!member?.gold) return;

        const carried = toCopper(member.gold);
        delete member.gold;

        /* Cleared even when it was zero: an empty wallet is still a wallet to hand over. */
        if (carried > 0) copper += carried;
        carriers.push(member);
    });

    if (carriers.length === 0) return { party, carriers };

    const gold: Price = fromCopper(copper);
    return {
        party: { ...party, gold, updatedAt: new Date() },
        carriers
    };
};
