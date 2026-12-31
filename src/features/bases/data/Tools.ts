/**
 * Clearing tools and their tiers.
 *
 * ## A vocabulary, matched on names
 *
 * The same arrangement as the gathering tools (`items/utils/GatheringTools.ts`): an item is a
 * tool by its name, so the catalogue can be edited without touching code and a tool added later
 * is covered if its name says what it is. This does **not** use the item quality tiers (Common
 * to Mythical), which most tools cannot take. A tool's tier here is what kind of tool it is: a
 * hatchet will fell a tree, and only a steel felling axe brings down an ancient one.
 *
 * Each kind is read highest tier first, so a *Steel Pickaxe* is a tier-2 pickaxe and not also
 * a tier-1 one. Magic never counts: a wand is not a crowbar, whatever it is called.
 *
 * ## Never used up
 *
 * A tool is reused and is never consumed. It counts held in hand (any equipment slot), in a
 * pack, or in the base's storage — wherever the party could reach it.
 *
 * Except a **crude** tool (`items/utils/Wear.ts`): it counts as the first tier of its kind, only
 * from a pack, wears with each tile it clears (`crudeToolFor`), and cannot dig a way down.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { ClearingTool } from './TileKinds';
import { wearsOut } from '../../items/utils/Wear';
import { GEAR } from '../../crafting/data/Gear';

export interface ToolTier {
    tier: number;
    words: RegExp;
    /** The catalogue's tool at this tier, for saying what is needed. */
    name: string;
}

/** Each clearing tool, highest tier first. The plan's *Tools* table. */
export const TOOL_TIERS: Record<ClearingTool, ToolTier[]> = {
    axe: [
        { tier: 3, words: /steel felling axe/i, name: 'Steel Felling Axe' },
        { tier: 2, words: /felling axe/i, name: 'Felling Axe' },
        { tier: 1, words: /hatchet/i, name: 'Hatchet' }
    ],
    pickaxe: [
        { tier: 3, words: /dwarven drill/i, name: 'Dwarven Drill' },
        { tier: 2, words: /steel pickaxe/i, name: 'Steel Pickaxe' },
        { tier: 1, words: /pickaxe|mattock/i, name: 'Pickaxe / Mattock' }
    ],
    shovel: [
        { tier: 2, words: /steel spade/i, name: 'Steel Spade' },
        { tier: 1, words: /\bshovel\b/i, name: 'Shovel' }
    ],
    crowbar: [
        { tier: 1, words: /crowbar|pry bar/i, name: 'Crowbar' }
    ],
    sickle: [
        { tier: 2, words: /scythe/i, name: 'Scythe' },
        { tier: 1, words: /sickle/i, name: 'Sickle' }
    ],
    hoe: [
        { tier: 1, words: /\bhoe\b/i, name: 'Hoe' }
    ]
};

/** What a tool kind is called in a sentence. */
export const TOOL_NAMES: Record<ClearingTool, string> = {
    axe: 'an axe', pickaxe: 'a pickaxe', shovel: 'a shovel', crowbar: 'a crowbar', sickle: 'a sickle', hoe: 'a hoe'
};

/** The tier this item is as this kind of tool, or 0 if it is not one. */
export const toolTierOf = (item: Item | undefined, tool: ClearingTool): number => {
    if (!item || item.magic) return 0;
    return TOOL_TIERS[tool].find(one => one.words.test(item.name))?.tier ?? 0;
};

/** Everything the party could pick up and use: packs, hands, and the base's storage. */
export interface ToolSource {
    members: Character[];
    items: Item[];
    /** Item ids and how many of each the base holds. */
    stored?: Record<string, number>;
}

/**
 * Every item id within reach, once each. A crude tool (`items/utils/Wear.ts`) counts only from
 * a pack, where its wear is kept, never from the store; and not at all with `crude: false`.
 */
const reachable = (source: ToolSource, crude = true): Set<string> => {
    const byId = new Map(source.items.map(item => [item.id, item]));
    const ids = new Set<string>();
    const proper = (id: string) => !wearsOut(byId.get(id));
    source.members.forEach(member => {
        (member.inventory?.items ?? []).forEach(entry => { if (entry.quantity > 0 && (crude || proper(entry.itemId))) ids.add(entry.itemId); });
        Object.values(member.equipment ?? {}).forEach(id => { if (id && proper(id)) ids.add(id); });
    });
    Object.entries(source.stored ?? {}).forEach(([id, count]) => { if (count > 0 && proper(id)) ids.add(id); });
    return ids;
};

/**
 * The best tool of this kind within reach, and its tier — 0 and no name when there is none. Of
 * two at the same tier, the one that does not wear out.
 */
export const bestTool = (
    tool: ClearingTool,
    source: ToolSource,
    crude = true
): { tier: number; name: string | null; crude: boolean } => {
    const byId = new Map(source.items.map(item => [item.id, item]));
    let best: { tier: number; name: string | null; crude: boolean } = { tier: 0, name: null, crude: false };
    reachable(source, crude).forEach(id => {
        const item = byId.get(id);
        const tier = toolTierOf(item, tool);
        const worn = wearsOut(item);
        if (tier > best.tier || (tier === best.tier && tier > 0 && best.crude && !worn)) best = { tier, name: item!.name, crude: worn };
    });
    return best;
};

/**
 * The crude tool that would do this work, and who carries it, when nothing better that is
 * enough is to hand: what wears when the work is done. `null` when a proper tool will do.
 */
export const crudeToolFor = (
    tool: ClearingTool | null,
    tier: number,
    source: ToolSource
): { item: Item; holder: Character } | null => {
    if (!tool || tier <= 0) return null;
    const best = bestTool(tool, source);
    if (!best.crude || best.tier < tier) return null;
    const item = source.items.find(one => one.name === best.name);
    const holder = item ? source.members.find(member =>
        (member.inventory?.items ?? []).some(entry => entry.itemId === item.id && entry.quantity > 0)) : undefined;
    return item && holder ? { item, holder } : null;
};

/**
 * Why this tool and tier are not to hand, or `null` if they are. `crude: false` for work a crude
 * tool cannot do: digging a way down.
 */
export const toolShortfall = (
    tool: ClearingTool | null,
    tier: number,
    source: ToolSource,
    options: { crude?: boolean } = {}
): string | null => {
    if (!tool || tier <= 0) return null;
    if (bestTool(tool, source, options.crude ?? true).tier >= tier) return null;
    const least = [...TOOL_TIERS[tool]].reverse().find(one => one.tier >= tier);
    return tier <= 1
        ? `${TOOL_NAMES[tool]}, a ${least?.name ?? tool} or better`
        : `${TOOL_NAMES[tool]} of tier ${tier}: a ${least?.name ?? tool} or better`;
};

/** Where the crude tools are made, in the words on the screen. */
const BY_HAND = 'on the Crafting tab of a character\'s sheet, under Tools & Gear';

/** *"a crude stone hatchet (1 stone, 1 timber)"*: the makeshift tool of a kind, or `null` where there is none. */
const makeshiftOf = (tool: ClearingTool): string | null => {
    const made = GEAR.find(one => /^crude /i.test(one.name) && TOOL_TIERS[tool].some(tier => tier.words.test(one.name)));
    return made ? `a ${made.name.toLowerCase()} (${made.consumes.map(({ item, count }) => `${count} ${item.toLowerCase()}`).join(', ')})` : null;
};

/**
 * What a party without this tool can make for itself with bare hands, in a sentence; `null` where it
 * would not do: harder ground than a crude tool clears, or a tool that has no crude one. Nothing told
 * a player of them, and in a town with no axe to sell the first tree was the end of it.
 */
export const makeshiftHint = (tool: ClearingTool | null, tier: number): string | null => {
    const made = tool && tier <= 1 ? makeshiftOf(tool) : null;
    return made ? `You can make ${made} by hand, ${BY_HAND}.` : null;
};

/** Said once, as a base is founded. */
export const FIRST_TOOLS = `Trees and rock take tools, and no shop is needed for the first ones: with bare hands you can make ${
    (['axe', 'pickaxe'] as const).map(makeshiftOf).join(' and ')}, ${BY_HAND}. Brush gives timber, and small rocks give stone. Better ones are sold in towns: axes by a sawyer, pickaxes by a smith.`;
