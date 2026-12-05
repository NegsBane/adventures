/**
 * The one property every catalogue in this game depends on and none of them checked.
 *
 * Spells, conditions, monster races, town voices, rooms and items are all lists of records
 * with an `id`, all editable by the player, and all read the same way — `find` for one,
 * `filter` for several. A **duplicate id** is silent in every one of those: `find` returns
 * whichever came first, `filter` returns both, and nothing anywhere says a word.
 *
 * `sap_strength` shipped twice for a day. It was caught because a warlock declaring three
 * spells resolved four and somebody happened to count, which is not a way to find bugs.
 *
 * ## A startup audit rather than a test
 *
 * The lists that matter are not only the shipped ones. A player can add a spell in the editor
 * and give it the id of one that already exists; a save can carry a catalogue seeded by an
 * older build. A test over `BUILT_IN_SPELLS` would catch the first kind and none of the rest,
 * so this runs over **what the game is actually about to use**, every start.
 *
 * It reports and carries on. A duplicate is a content fault rather than a broken engine —
 * everything still works, slightly wrongly — and refusing to start over one would be a hard
 * fail the charter has no room for.
 */

export interface CatalogueProblem {
    /** Which list, in the words a console reader needs. */
    catalogue: string;
    id: string;
    count: number;
}

/**
 * Ids that appear more than once, with how many times.
 *
 * Takes the shape rather than a named type, so one function serves six catalogues that share
 * nothing but the field this is about.
 */
export const duplicateIds = <T extends { id: string }>(records: T[]): Map<string, number> => {
    const seen = new Map<string, number>();
    records.forEach(record => seen.set(record.id, (seen.get(record.id) ?? 0) + 1));

    const repeated = new Map<string, number>();
    seen.forEach((count, id) => {
        if (count > 1) repeated.set(id, count);
    });

    return repeated;
};

/**
 * Check several catalogues at once.
 *
 * Returns every problem rather than the first, for the reason `spellProblems` does: a caller
 * showing these wants the whole list, and a run that stops at the first one hides the rest
 * behind however long it takes to fix it.
 */
export const catalogueProblems = (
    catalogues: Array<{ name: string; records: Array<{ id: string }> }>
): CatalogueProblem[] => catalogues.flatMap(({ name, records }) =>
    [...duplicateIds(records)].map(([id, count]) => ({ catalogue: name, id, count })));

/**
 * Whether saving this record under this id would make a second one.
 *
 * The editor half of the same rule the startup audit reports on. The audit tells a
 * developer that a catalogue is already wrong; this is what stops a player making it
 * wrong — the spell, condition and race forms all validate a record before saving and
 * none of them asked whether the name was already spoken for.
 *
 * Compares against **everything else in the list**, so re-saving a record under its own
 * id is fine and only a collision with a *different* one is refused. That distinction is
 * the whole reason this cannot be `duplicateIds` applied to the list plus the draft: the
 * commonest save in any of these editors is an edit to something that already exists.
 */
export const idTaken = <T extends { id: string }>(
    id: string,
    existing: T[],
    /** The record being edited, which is allowed to keep its own id. */
    editing?: T
): boolean => existing.some(record =>
    record.id === id && record.id !== editing?.id);

/** The sentence to show when it is. */
export const takenMessage = (id: string, what: string): string =>
    `There is already a ${what} with the id "${id}". `
    + 'Two of anything under one id is a coin toss: whichever is found first wins.';

/** One line per problem, for the console. */
export const describeProblem = (problem: CatalogueProblem): string =>
    `${problem.catalogue}: "${problem.id}" appears ${problem.count} times. `
    + 'Whichever is found first wins, and anything reading the list gets both.';
