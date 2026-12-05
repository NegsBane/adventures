/**
 * Loading the authored catalogue, from files.
 *
 * ## What changed, and why
 *
 * Every one of these lists used to be **seeded into IndexedDB** from a shipped TypeScript
 * table and read back out, so that the in-app editors could write over it. That made the
 * browser's storage the source of truth for content nobody *playing* the game is supposed to
 * author, and it had two costs that were paid every day:
 *
 * - a spell edited on one machine existed nowhere else, because a database is per-origin;
 * - every build that added content had to reconcile itself with whatever was already in the
 *   store, which is what all the `missingBuiltIns` merging was for.
 *
 * The editors are a **development tool** and are not part of the game. So the game reads
 * files, the tool writes files, and IndexedDB goes back to holding only what a *run*
 * produces: parties, sessions, the characters a player made, worlds.
 *
 * ## Failure is survivable, deliberately
 *
 * Every catalogue has a shipped table behind it, and a fetch that fails falls back to it
 * rather than stopping the game. A missing asset file is a content problem — the game runs,
 * slightly out of date — and refusing to start over one would be the hard fail the charter
 * rules out. It says so loudly in the console, which is where a developer will look.
 */

/**
 * Where the catalogue lives — `public/assets/`, the one copy, which the editor writes in place.
 *
 * Relative to the page, not to the site's root, so the same build works wherever it is served:
 * at `/` in development, under `/adventures/` on GitHub Pages, and at `app://adventures/` in
 * the desktop app. The game is a single page that never changes its address, so "relative to
 * the page" always means the folder `index.html` is in.
 */
export const ASSET_PATH = 'assets';

/**
 * One catalogue, fetched, with the shipped table as the floor.
 *
 * The fallback is a **function** rather than a value so that the shipped table is only
 * touched when it is needed — several of them are large, and the common path does not read
 * them at all.
 */
export const loadCatalogue = async <T>(
    file: string,
    shipped: () => T[]
): Promise<T[]> => {
    try {
        const response = await fetch(`${ASSET_PATH}/${file}`);
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

        const records = await response.json();
        if (!Array.isArray(records)) throw new Error('not a list');

        /*
         * An empty file is treated as a failure rather than as an empty catalogue, for the
         * reason `setSpellbook` already gives about an empty list: a read that comes back
         * with nothing is far likelier to be a broken file than a deliberate decision to
         * ship a game with no spells in it.
         */
        if (records.length === 0) throw new Error('empty');

        return records as T[];
    } catch (error) {
        console.error(
            `⚠️ Could not load ${file}; using the shipped list instead.`, error
        );
        return shipped();
    }
};
