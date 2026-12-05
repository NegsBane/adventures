/**
 * Tools that wear out: the crude tools.
 *
 * ## Why they exist
 *
 * Crafting had no way in. Every tool a recipe asks for (a hearth, a hammer, a pot to boil in)
 * was made with tools of its own, and the loops closed: a hearth's bellows need leather,
 * leather needs curing salt, salt needs a pot to boil in, and a pot is forged at a hearth. A
 * party with nothing but what it could gather could make none of them.
 *
 * So each tool role has a **crude** tool, made from raw materials alone with no tools at all
 * (`crafting/data/Gear.ts`): a crude stone pot, a crude clay forge, a crude stone hammer.
 * They fill the same roles (`Smithy.TOOL_ROLES`, listed last, so a proper tool is always taken
 * first), and they clear ground as the first tier of their kind (`bases/data/Tools.ts`).
 *
 * ## Why the proper tool is still worth making
 *
 * A crude tool wears out. It gives `Item.wearsOut` uses (each craft attempt it is used in,
 * each tile it clears) and then breaks. The uses spent on the copy in use are kept on its pack
 * entry (`wear`), the way a wand's charges are, because an item id is shared by every copy.
 * A crude tool works only from a pack: the base's store counts items, not copies.
 *
 * Pure.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../types/Item';

/** Whether an item wears out: a crude tool. */
export const wearsOut = (item: Item | undefined): boolean => (item?.wearsOut ?? 0) > 0;

/** Uses left on the copy in use of a crude tool somebody carries, or `null` if it never wears. */
export const usesLeft = (who: Character, item: Item): number | null => {
    if (!wearsOut(item)) return null;
    const entry = (who.inventory?.items ?? []).find(one => one.itemId === item.id && one.quantity > 0);
    return entry ? Math.max(0, item.wearsOut! - (entry.wear ?? 0)) : null;
};

/**
 * One use of a crude tool somebody carries: its copy in use wears, and breaks at its last use,
 * the next copy (if any) starting fresh. Hands back the changed member and whether it broke.
 * Unchanged for a tool that does not wear, or one they do not carry.
 */
export const wearOne = (who: Character, item: Item): { who: Character; broke: boolean } => {
    if (!wearsOut(item)) return { who, broke: false };
    const items = who.inventory?.items ?? [];
    const at = items.findIndex(one => one.itemId === item.id && one.quantity > 0);
    if (at < 0) return { who, broke: false };
    const entry = items[at];
    const spent = (entry.wear ?? 0) + 1;
    const broke = spent >= item.wearsOut!;
    const next = broke
        ? (entry.quantity > 1 ? [{ ...entry, quantity: entry.quantity - 1, wear: undefined }] : [])
        : [{ ...entry, wear: spent }];
    return {
        who: { ...who, inventory: { ...who.inventory, items: [...items.slice(0, at), ...next, ...items.slice(at + 1)] } },
        broke
    };
};
