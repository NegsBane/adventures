/**
 * Hover an item in a list, and read it: what it is, its numbers, and what it does.
 *
 * The words are the pack's own (`crafting/utils/ItemReading.readItem`), so a sword reads the
 * same on a shop shelf as in a pack. A shop leaves out the catalogue price: its own price is on
 * the Buy button, and a second figure beside it would contradict it. The tip itself, and where
 * it goes, is the shared one (`shared/components/HoverTip`).
 */

import { Item } from '../../items/types/Item';
import { readItem } from '../../crafting/utils/ItemReading';
import { useHoverTip } from '../../../shared/components/HoverTip/HoverTip';

export { placeTip } from '../../../shared/components/HoverTip/HoverTip';

/** Item tips for a list: spread `rowProps(item)` onto each row, and render `tip` once anywhere. */
export const useItemTip = (options: { price?: boolean } = {}) => {
    const { targetProps, tip } = useHoverTip<Item>(item => item.id, item => (
        <>
            <strong className="hover-tip-title">{item.name}</strong>
            <p className="hover-tip-text">{readItem(item, { price: options.price })}</p>
        </>
    ));
    return { rowProps: targetProps, tip };
};
