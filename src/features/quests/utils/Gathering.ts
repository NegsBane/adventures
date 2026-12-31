/**
 * What counts for a gathering job, and where it comes from.
 *
 * "Gather 3 wild food" said neither what counts nor where to look, and the answer is a kind one:
 * anything of that kind does, wherever the party has it from, what is in the packs already included.
 */

import { Item } from '../../items/types/Item';
import { QuestStep } from '../types/Quest';

const SOURCES: Record<string, string> = {
    Food: 'anything to eat counts, what is in the packs already included: berries, fruit and game from the country around, or bought at a market, or cooked',
    'General Gear': 'any plain tool or odd thing in the packs counts, but nothing somebody wears: out of chests, off the fallen, bought at a market, or made'
};

/** What counts and where it is found, or null for a step that says so itself. */
export const whereToGather = (step: Pick<QuestStep, 'kind' | 'itemCategory' | 'sourceName'>): string | null =>
    step.kind === 'collect' && !step.sourceName && step.itemCategory ? SOURCES[step.itemCategory] ?? null : null;

/** Never given away for a job that asks for odds and ends: a grant of land is filed beside the rope. */
const KEPT = /^base charter$/i;

/**
 * Whether one thing out of a pack counts for a step. The one answer for the counting and for the
 * handing over (`HandOver.ts`), so that what is taken is what was counted. Nothing enchanted: a wand
 * is filed under general gear too, and nobody who asks for lamp oil means it.
 */
export const countsFor = (step: Pick<QuestStep, 'kind' | 'itemCategory'>, item: Item | undefined): boolean =>
    step.kind === 'collect' && item !== undefined && item.category === step.itemCategory
        && item.magic === undefined && !KEPT.test(item.name);
