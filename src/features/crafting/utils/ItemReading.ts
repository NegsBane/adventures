/**
 * An item, in full: its own numbers, and whatever it does in any slot or bench.
 *
 * `items/utils/Describe.ts` says what the record says — category, damage, armour, weight. What
 * a thing *does* is spread across a dozen vocabularies, each in its own feature: magic, food, a
 * container's room, a tool's bonus, camp gear, stealth wear, a social item. The pack's reading
 * line put them together, and a recipe wants exactly the same sentence about what it makes, so
 * it lives here where both can reach it.
 *
 * Here rather than in `items/`, because it reads the magic and crafting features and the item
 * module may not depend on either — the cycle `describeItem` already takes `describeMagic` as an
 * argument to avoid.
 */

import { Item } from '../../items/types/Item';
import { describeItem, DescribeOptions } from '../../items/utils/Describe';
import { describeMagic } from '../../magic/utils/DescribeGear';
import { describeContainer } from '../../items/utils/Containers';
import { describeGatheringTool } from '../../items/utils/GatheringTools';
import { describeCampGear } from '../../items/utils/CampGear';
import { describeSocialItem } from '../../items/utils/SocialItems';
import { describeStealthWear } from '../../items/utils/StealthGear';
import { describeExplorationGear } from '../../items/utils/ExplorationGear';
import { isTool, describeTool } from '../../items/utils/Tools';
import { describeFood } from './Kitchen';

/**
 * Everything worth knowing about an item, as sentences.
 *
 * Magic or food when it is either, since nothing is both. Otherwise every slot it does something
 * in, joined — a herbal pouch holds things and forages, a hood is a belt tool and stealth wear.
 * `options` as `describeItem` takes them: a shop leaves out the catalogue price.
 */
export const readItem = (item: Item, options: DescribeOptions = {}): string =>
    describeItem(item, one => {
        const carried = [
            isTool(one) ? `On the belt: ${describeTool(one)}` : null,
            describeContainer(one), describeGatheringTool(one), describeCampGear(one),
            describeSocialItem(one), describeStealthWear(one), describeExplorationGear(one)
        ].filter(Boolean).join(' ');
        return describeMagic(one) ?? describeFood(one) ?? (carried || null);
    }, options);
