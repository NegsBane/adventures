/**
 * Work: the unit clearing and building are measured in.
 *
 * One action by the party is one work — a step's worth of time on the base clock, spent on a
 * tile instead of on walking. A Builder does a set amount a day while the party is away. The
 * plan's tile times (Short, Medium, Long) are amounts of work; the numbers are placeholders
 * for balancing. Skill speeding the work up comes with the *Clearing* section.
 */

/** What one action by the party does. */
export const WORK_PER_ACTION = 1;

export type WorkSize = 'short' | 'medium' | 'long';

/** How much work each tile time is. Placeholders for balancing. */
export const WORK: Record<WorkSize, number> = {
    short: 6,
    medium: 15,
    long: 36
};

/**
 * Some work put into a tile: the progress after it, and whether that finished the job.
 * Progress never runs past what is needed, and no work is never negative.
 */
export const putWork = (progress: number | undefined, work: number, needed: number): { progress: number; done: boolean } => {
    const after = Math.min(needed, Math.max(0, progress ?? 0) + Math.max(0, work));
    return { progress: after, done: after >= needed };
};

/**
 * Whose name a piece of work is told under.
 *
 * The one of the party who is best at it sets the pace and makes the roll, wherever they are. On
 * the flat map all of them are to be seen. In the live world only the leader is, and the log named
 * somebody who was not there: so the leader works, and the best of them says how it is done. The
 * numbers are the same.
 */
export const workedBy = (skilled: string, seen?: string): { name: string; advice: string } =>
    (seen && seen !== skilled
        ? { name: seen, advice: ` with ${skilled}${/s$/i.test(skilled) ? "'" : "'s"} advice` }
        : { name: skilled, advice: '' });

/** How many actions a job of this much work takes at one work an action. */
export const actionsFor = (needed: number, perAction = WORK_PER_ACTION): number =>
    Math.ceil(needed / Math.max(perAction, Number.EPSILON));
