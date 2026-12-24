/**
 * The tool in your hand, and what it is good for.
 *
 * ## Worn, like the quiver
 *
 * The same arrangement `Ammunition.ts` argues for at length, and it was asked for in the
 * same words: a thing that occupies a slot, never runs down, does nothing at all on its own,
 * and makes one particular kind of effort better. A crowbar is not a consumable and counting
 * uses of a set of lockpicks is a bookkeeping game this one is not playing.
 *
 * What it costs is the **slot**. One utility item at a time, several kinds of problem, and
 * the party has to guess which they are walking into — which is the same decision the quiver
 * asks and the reason both are interesting at all. A slot that could hold everything would
 * be a slot nobody thought about.
 *
 * ## A vocabulary, matched on names
 *
 * Every open list in this codebase works this way and for the same reason: the catalogue is
 * the player's to edit. A rule naming the thirteen `Intrusion Tools` that shipped would stop
 * working the moment somebody authored a fourteenth, and a `switch` cannot be authored as data.
 *
 * So a kind is a pattern, a list of skills it helps, and how much. Adding *a lantern that
 * helps you search* is a row here.
 *
 * ## Never the only way
 *
 * Every bonus below is small and none of them is required by anything. The charter's line is
 * that gold never buys survival: a locked door yields to Athletics with no tool at all, and
 * lockpicks make it quick rather than possible. A tool that was the only route through would
 * be a spec-check wall wearing a friendlier name.
 */

import { Item } from '../types/Item';

export interface ToolKind {
    id: string;
    /** What the tool is called. */
    words: RegExp;
    /** The skills it helps, by id. */
    helps: string[];
    /**
     * How much it is worth.
     *
     * Two or three, against checks that sit in the mid-teens. Enough to be the difference on
     * a near thing and never enough to make the skill beside the point — a set of picks in
     * the hands of somebody with no `sleight_of_hand` is still somebody with no
     * `sleight_of_hand`.
     */
    by: number;
    /** For the tooltip: what carrying it is for. */
    label: string;
}

export const TOOL_KINDS: ToolKind[] = [
    {
        id: 'picks',
        /*
         * `skeleton key` and `false key` are in the catalogue as separate lines and are the
         * same job. `pick` alone would catch an *Ice axe or pick* and a pickaxe, so the
         * pattern asks for the plural or for the word `lock` beside it.
         */
        words: /lockpick|picklock|lock pick|skeleton key|false key/i,
        helps: ['sleight_of_hand'],
        by: 3,
        label: 'For locks, and quietly.'
    },
    {
        /*
         * The blunt answer, and it helps the *other* road through a locked door rather than
         * the same one. A crowbar is no use at all to somebody picking a lock — which is
         * what stops the utility slot from being a single strictly-best item.
         */
        id: 'lever',
        words: /crowbar|pry bar|prybar|jemmy/i,
        helps: ['athletics'],
        by: 3,
        label: 'For anything that would rather stay shut.'
    },
    {
        id: 'cutters',
        words: /wire saw|glass cutter|bolt cutter|shears/i,
        helps: ['sleight_of_hand', 'crafting'],
        by: 2,
        label: 'For getting through a thing rather than past it.'
    },
    {
        id: 'mirror',
        words: /mirror|ear horn|dust pouch/i,
        helps: ['perception', 'investigation'],
        by: 2,
        label: 'For finding out what is there before it finds out about you.'
    },
    {
        id: 'rope',
        words: /rope|grapple|grappling|climbing/i,
        helps: ['athletics', 'acrobatics'],
        by: 2,
        label: 'For going up, down, or across.'
    },
    {
        /*
         * The hood, the smoke and the grease in one roll — made from them on the gear bench.
         * Before `shroud`, because its name is not a hood's but it is the better of the two.
         */
        id: 'nightrunner',
        words: /nightrunner/i,
        helps: ['stealth'],
        by: 3,
        label: 'For going where nobody should see you go.'
    },
    {
        /*
         * Worn for not being seen, and on the belt as it was asked for:
         * a hood and a dark cloth pulled out when the moment comes. It also counts toward the
         * party's stealth on the road — see `StealthGear.ts`.
         */
        id: 'shroud',
        words: /black cloth|stealth wear/i,
        helps: ['stealth'],
        by: 2,
        label: 'For not being seen.'
    },
    {
        id: 'masker',
        words: /scent masker/i,
        helps: ['stealth'],
        by: 1,
        label: 'For not being smelled.'
    },
    /*
     * For traps, which are not a skill.
     *
     * `traps` sits in `helps` where a skill id would, and is asked for by the three places a
     * trap is dealt with: noticing one in passing and as somebody steps on it
     * (`game-map/utils/Secrets.ts`), and searching for or disarming one on a map. Not
     * Perception or Investigation themselves, because a ten-foot pole is no help in finding a
     * hidden door or reading a ledger — it finds the plate before somebody's foot does.
     */
    {
        id: 'pole',
        words: /10-foot pole|ten-foot pole/i,
        helps: ['traps'],
        by: 3,
        label: 'For finding the plate before your foot does.'
    },
    {
        id: 'bearings',
        words: /ball bearings/i,
        helps: ['traps'],
        by: 2,
        label: 'Rolled ahead: they find the slope, the seam and the tripwire.'
    },
    {
        id: 'marbles',
        words: /glass marbles/i,
        helps: ['traps'],
        by: 1,
        label: 'Rolled ahead, to see where the floor leans.'
    },
    {
        id: 'hooks',
        words: /meat hooks/i,
        helps: ['cooking'],
        by: 2,
        label: 'For hanging, dressing and roasting meat properly.'
    },
    {
        id: 'call',
        words: /animal call/i,
        helps: ['gathering'],
        by: 2,
        label: 'For bringing the game to you.'
    },
    /*
     * Medical kits, in three tiers, each made from the one below and the instruments it adds
     * (`crafting/data/Apothecary.ts`). Most specific first, so a *Surgeon's Kit* is not read as
     * any other kind of kit.
     *
     * A loose roll of bandages was worth +3 on its own, which left nothing for a kit to be better
     * than. It is +1 now — something, and the start of the climb.
     *
     * Three is the most any tool gives (the test of that is the charter's *a nudge, not a
     * crutch*), so the surgeon's kit is not a bigger number than the physician's. It is a
     * second use: the instruments that open a wound also read one, and it helps Investigation
     * as much as Medicine — what made this, and when.
     */
    {
        id: 'surgeons-kit',
        words: /surgeon.s kit/i,
        helps: ['medicine', 'investigation'],
        by: 3,
        label: 'For the work nobody else in the party could do, and for reading a wound.'
    },
    {
        id: 'physicians-kit',
        words: /physician.s kit/i,
        helps: ['medicine'],
        by: 3,
        label: 'For cleaning, closing and dressing a wound properly.'
    },
    {
        id: 'field-kit',
        words: /field dressing kit/i,
        helps: ['medicine'],
        by: 2,
        label: 'For binding and splinting where the fight was.'
    },
    {
        id: 'kit',
        words: /healer.s kit|medical kit/i,
        helps: ['medicine'],
        by: 3,
        label: 'For the work that has to be done before the camp is made.'
    },
    {
        id: 'bandages',
        words: /bandage/i,
        helps: ['medicine'],
        by: 1,
        label: 'Something to bind a wound with.'
    }
];

/** The kind of tool an item is, if it is one. */
export const toolKindOf = (item: Item | null | undefined): ToolKind | undefined =>
    item ? TOOL_KINDS.find(kind => kind.words.test(item.name)) : undefined;

/** Whether an item can go in the utility slot at all. */
export const isTool = (item: Item | null | undefined): boolean =>
    toolKindOf(item) !== undefined;

/**
 * What this tool is worth to this particular effort, and nothing at all to any other.
 *
 * Zero rather than absent when it does not help, so a caller may add it unconditionally —
 * the fault this shape prevents is a crowbar quietly improving a Medicine check because
 * somebody wrote `?? DEFAULT` one line too far out.
 */
export const toolBonusFor = (item: Item | null | undefined, skillId: string): number => {
    const kind = toolKindOf(item);
    return kind && kind.helps.includes(skillId) ? kind.by : 0;
};

/** One line for the tooltip: what it is, and what it is for. */
export const describeTool = (item: Item): string => {
    const kind = toolKindOf(item);
    if (!kind) return item.name;

    return `${kind.label} +${kind.by} to ${kind.helps.join(', ')}.`;
};
