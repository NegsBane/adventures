/**
 * The people in a town.
 *
 * Two kinds, and the distinction is the whole design:
 *
 * - **Residents** — the innkeeper, the smith, the watchman on the tower. They belong to a
 *   building and they are what makes it a business rather than a shed.
 * - **Townsfolk** — anybody, standing anywhere. A street with nobody on it is a diagram.
 *
 * ## Almost nobody joins you
 *
 * Every person is worth speaking to, and **almost none of them will come with you**. That is
 * deliberate: a companion should be an event you remember, not a thing you farm by walking
 * a circuit of the market. Filling a party is meant to take days of play.
 *
 * The alternative — marking the recruitable ones — would be worse in both directions. It
 * makes every other NPC pointless to approach, and it turns finding a companion into reading
 * a map rather than talking to people.
 *
 * Whether a given person will join is seeded from *where they are standing*, so it is fixed
 * per marker and cannot be re-rolled by leaving and coming back. Deterministic acquisition
 * (ADR-005) applies to people as much as to loot.
 */

import { Rng } from '../../../shared/utils/Rng';
import { voiceFor, hasOwnVoice, namedFrom } from './TownVoices';
import { personName, leaningOf } from './Names';

/**
 * How often a conversation ends with somebody joining.
 *
 * Low on purpose. At roughly one in twenty-five, a town of a dozen people is usually worth
 * nothing but flavour, and a companion is several settlements apart.
 */
export const RECRUIT_CHANCE = 0.04;

/** The same, for people met in the wild — rarer still; nobody is out there by choice. */
export const WILDERNESS_RECRUIT_CHANCE = 0.02;



/** What somebody minding a particular kind of building is called, and says. */


/** People with nowhere in particular to be. */


export interface TownNpc {
    name: string;
    /** "the innkeeper", "a townsperson". */
    title: string;
    /** One line of what they say. */
    line: string;
    /** True when this person will join the party if asked. Rare by design. */
    recruitable: boolean;
}

/**
 * The person at a particular spot.
 *
 * Pure in the seed it is handed, so the same doorway always holds the same person saying
 * the same thing — and, critically, the same answer to whether they will come with you.
 */
export const describeNpc = (rng: Rng, options: {
    role?: string;
    recruitChance?: number;
    /**
     * How many times the party has spoken to them already. The first time they say their
     * seeded line; after that the rest of their voice in turn, so everything they have to
     * say can be heard. It used to be the one line for ever, and the woman with the basket
     * — whose last line is the only one in the prologue that points anywhere — never said
     * it at all in a world where the seed had picked another.
     */
    turn?: number;
    /**
     * The name the settlement has given them, when it has — see `utils/Townsfolk.ts`, which keeps
     * a town's names apart. The name is still drawn here and then set aside, so everything drawn
     * after it (their line, whether they would come with you) is exactly what it always was.
     */
    name?: string;
}): TownNpc => {
    const { role, recruitChance = RECRUIT_CHANCE, turn = 0 } = options;

    /*
     * Read from the loaded table rather than the constants above it.
     *
     * The words below `ROLE_VOICES` are what the game *ships* with; what it *speaks* comes
     * from storage, seeded from them on first run — see `TownVoices.ts`. Until that seeding
     * has happened the table is these same constants, so nothing changes shape and nothing
     * has to wait for a database before a town can be walked into.
     */
    const { title, lines } = voiceFor(role);
    const own = hasOwnVoice(role);

    const drawn = personName(rng, namedFrom(), leaningOf(title));
    const name = options.name ?? drawn;
    const seeded = rng.pick(lines);
    const line = turn > 0 && lines.length > 1
        ? lines[(Math.max(0, lines.indexOf(seeded)) + turn) % lines.length]
        : seeded;

    return {
        /*
         * Generated, with the authored list folded in — see `Names.ts`.
         *
         * `namedFrom()` was the whole answer and it is twenty-two names, so the second town
         * a player walked into held somebody they had already met. It is now the *style*
         * the generator imitates and about a third of the draws, which keeps an edited name
         * frequent enough to notice without making the world feel small.
         */
        name,
        title,
        line,
        /*
         * Someone minding a business is half as likely to walk away from it as a stranger
         * in the street — they have a trade here, and a reason to stay.
         */
        recruitable: rng.bool(own ? recruitChance / 2 : recruitChance)
    };
};

/**
 * Re-exported from where the words now live.
 *
 * Kept so that "the titles of the trades" is still answerable from the file about the
 * people in a town, which is where a reader looks for it.
 */
export { ROLE_TITLES } from './TownVoices';
