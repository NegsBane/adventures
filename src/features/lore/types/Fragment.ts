/**
 * The Lore Archive — the overarching story, found rather than told.
 *
 * The vision:
 *
 * > *"The Lore Archive: As you explore, let players find 'Fragments' of the overarching
 * > story in dungeons. Collecting these could unlock new crafting recipes or reveal the
 * > location of the next major story boss on the overworld."*
 *
 * ## Why the story is a collection and not a quest chain
 *
 * A quest chain tells you where to go next. This world is unbounded and
 * position-addressed (ADR-010), so "go to the next marker" would mean generating a path
 * through somewhere the player has no reason to be. Fragments invert it: the story is
 * already everywhere, and exploring assembles it. That fits a world you wander.
 *
 * It also satisfies the charter's hardest rule for narrative:
 *
 * > *"In-Game Clarity. All the information a player needs to succeed should be discoverable
 * > through the World Building and Guild systems… A creative player should be able to
 * > figure it out just by paying attention to the game world."*
 *
 * Every fragment says something plainly. Nothing is a riddle whose answer lives on a wiki.
 *
 * ## Charter constraints
 *
 * - **Accumulated, never expiring.** A fragment found is found. There is no order to
 *   collect them in and nothing is missable.
 * - **No hard gates.** Completing a chapter *reveals* something — it never unlocks the
 *   ability to play. A party that ignores the Archive entirely loses context, not access.
 */

export interface LoreFragment {
    id: string;
    /** Which part of the story this belongs to. */
    chapterId: string;
    title: string;
    /** The text itself. Written to stand alone — a fragment is not half a sentence. */
    text: string;
}

/**
 * What completing a chapter actually gives the party.
 *
 * A vocabulary rather than a `switch`, for the reason everything in this codebase is: a
 * vocabulary can be read, counted, listed in a panel and checked by a test that walks it,
 * and a `switch` on chapter id can do none of those. Adding a chapter is then adding a
 * record, and the four places that ask *can we do this yet* go on working untouched.
 *
 * ## Why a boon is never a key
 *
 * The charter's no-hard-gates rule applies at its strictest here, and the shape of these
 * honours it: every one is something the party could not have **known**, never something
 * they could not have **done**. A party that ignores the Archive entirely can still fight,
 * trade, craft, travel and finish. What they lose is the reason any of it is happening.
 *
 * Which is also why the unlock is always knowledge in the fiction as well as in the code —
 * you cannot take a town until you understand what holding one is worth, and you cannot
 * recover what the old work bound into a thing until you know it is in there. Knowing is
 * the unlock. That is the whole design.
 */
export type ChapterBoonId =
    /** Whose ground this is, read off the map rather than guessed at the gate. */
    | 'reads_the_ground'
    /** What the old work left in a thing, recovered instead of melted for scrap. */
    | 'knows_the_old_work'
    /** Why a town is worth holding — and so, that it can be taken. */
    | 'reads_the_ledger'
    /** Where the lamp is lit, and therefore where this all started. */
    | 'answers_the_lamp';

export interface ChapterBoon {
    id: ChapterBoonId;
    /** One line, in the second person, shown in the Archive beneath the revelation. */
    summary: string;
}

export interface LoreChapter {
    id: string;
    title: string;
    /** Shown once every fragment in the chapter is held. */
    revelation: string;
    /**
     * What completing it opens up.
     *
     * Deliberately soft: a name for something, a reason to go somewhere. Never a key.
     */
    reveals: string;
    /** And the part of it the game acts on. See `ChapterBoonId`. */
    boon: ChapterBoon;
}

export const CHAPTERS: LoreChapter[] = [
    {
        id: 'the_sundering',
        title: 'The Sundering',
        revelation:
            'The four powers were one administration once, and it did not split over faith or ' +
            'gold. It split over who was to be told about the deep places.',
        reveals: 'Why the Crown keeps the roads and the Covenant keeps the silence.',
        boon: {
            id: 'reads_the_ground',
            summary: 'You can tell whose ground you are standing on, and whose you are '
                + 'walking into, without waiting to be told at the gate.'
        }
    },
    {
        id: 'the_deep_works',
        title: 'The Deep Works',
        revelation:
            'The workings under the hills were not mines. Something was being kept in them, ' +
            'and the keeping was a job somebody was paid for, on a schedule, for a long time.',
        reveals: 'The lower floors of a ruin are older than the upper ones, and were built first.',
        boon: {
            id: 'knows_the_old_work',
            summary: 'The old work bound something into everything it made. Knowing that, '
                + 'you can take it back out again instead of melting it for scrap.'
        }
    },
    {
        id: 'the_long_debt',
        title: 'The Long Debt',
        revelation:
            'Every settlement pays something to somebody, and the ledgers all run back to the ' +
            'same hand. Whoever holds a town holds the ledger, which is the only reason holding ' +
            'one is worth anything.',
        reveals: 'A town can change hands, and the party can be the reason it does.',
        boon: {
            id: 'reads_the_ledger',
            summary: 'You know what holding a town is actually worth, which is the only '
                + 'reason anyone would let you take one.'
        }
    },
    /**
     * The fourth, and the one the other three were waiting for.
     *
     * The first three are **history**: an administration that split, a thing that was kept,
     * a levy that pays for the keeping. All true, all about somebody else, and all of it
     * happening long before the game begins. Read in a row they are a very good setting and
     * not a story, because nothing in them is about the person reading.
     *
     * This one is. The prologue has the player pulled out of a rail yard at three in the
     * morning by a white signal lamp and a bell struck underwater, by a voice that sounded
     * *relieved* — `“There you are.”` Nothing in the game has referred to that since. It is
     * the loudest unanswered question in the whole project and it was sitting one sentence
     * away from `deep_works_3`, which lists chain, lamp oil and ninety days of bread and
     * then says: **nothing on this list is for digging.**
     *
     * The join is that the keeping needs a keeper, keepers wear out, and the lamp is how
     * the next one is fetched. The player is not a chosen hero. They are the next shift —
     * which is the one reading that makes the prologue's *"night shift at the rail yard"*
     * and *"if it broke at 3 a.m., it landed on you"* into the setup they obviously are.
     *
     * It is deliberately not a reassuring answer. The charter asks for fail-forward, not for
     * comfort, and *you were fetched because the last one stopped* is a reason to go and
     * look rather than a reason to despair.
     */
    {
        id: 'the_next_shift',
        title: 'The Next Shift',
        revelation:
            'The wardens were not born here either. Each one was fetched when the one before ' +
            'wore out, and the fetching is done with a lamp and a bell, and it has been done ' +
            'on that schedule for a very long time. You were not chosen. You were rostered.',
        reveals: 'Where the lamp is lit — and it is a real place, on the map, reachable.',
        boon: {
            id: 'answers_the_lamp',
            summary: 'You know where you were called from, and therefore where to go and '
                + 'ask about going back.'
        }
    }
];

/**
 * The fragments.
 *
 * A fixed, hand-written table rather than generated text. Generated prose is the one thing
 * procedural systems are reliably bad at, and the charter's "no formulaic content" rule
 * applies most sharply to the writing a player is asked to *read*.
 */
export const FRAGMENTS: LoreFragment[] = [
    {
        id: 'sundering_1',
        chapterId: 'the_sundering',
        title: 'A clerk\'s complaint',
        text: 'Third request for the survey of the lower galleries. I am told the survey exists. ' +
            'I am told I am not to have it. I am told this by people I outrank.'
    },
    {
        id: 'sundering_2',
        chapterId: 'the_sundering',
        title: 'Minutes, partly burned',
        text: '…and the motion carried by one voice, that the matter of the deep works should ' +
            'not be entered in any record kept at the capital. The dissent is noted and the ' +
            'dissenter is not named.'
    },
    {
        id: 'sundering_3',
        chapterId: 'the_sundering',
        title: 'A letter never sent',
        text: 'You will hear that we quarrelled over doctrine. We did not. We quarrelled because ' +
            'I asked what was down there and you decided that asking was the crime.'
    },
    {
        id: 'deep_works_1',
        chapterId: 'the_deep_works',
        title: 'A wage slip',
        text: 'Paid, to the warden of the fourth gallery, for the quarter: full rate, plus the ' +
            'hazard. Signed for by a hand that did not write the name.'
    },
    {
        id: 'deep_works_2',
        chapterId: 'the_deep_works',
        title: 'Scratched into a doorframe',
        text: 'IT DOES NOT SLEEP IT WAITS AND THERE IS A DIFFERENCE'
    },
    {
        id: 'deep_works_3',
        chapterId: 'the_deep_works',
        title: 'An inventory',
        text: 'Chain, heavy, four hundred feet. Lamp oil, thirty barrels. Bread for sixty for ' +
            'ninety days. Nothing on this list is for digging.'
    },
    {
        id: 'long_debt_1',
        chapterId: 'the_long_debt',
        title: 'A tally stick',
        text: 'Notched for eleven years of a levy nobody in the village remembers agreeing to, ' +
            'against a name nobody in the village has met.'
    },
    {
        id: 'long_debt_2',
        chapterId: 'the_long_debt',
        title: 'A steward\'s note',
        text: 'The town pays because the town has always paid. Ask who to and you will be shown ' +
            'a seal. Ask whose seal and you will be shown the door.'
    },
    {
        id: 'long_debt_3',
        chapterId: 'the_long_debt',
        title: 'The ledger\'s first page',
        text: 'Whoever holds the gate holds the book, and whoever holds the book is owed. That ' +
            'is the whole of it. There was never anything else to it.'
    },

    /*
     * The fourth chapter's three, and the register matters more here than anywhere.
     *
     * None of them says *you*. A fragment that addressed the player would be the game
     * explaining its own twist, and the whole point of the Archive is that the player gets
     * there first. What these do instead is put three ordinary documents next to the
     * prologue and let the reader do the arithmetic: a roster with an origin column, a
     * handover note from somebody who also had someone waiting, and a requisition for the
     * apparatus the prologue describes from the wrong end.
     *
     * The third is the one that lands, and it lands because the player has already read the
     * other side of it in the opening minute of the game.
     */
    {
        id: 'next_shift_1',
        chapterId: 'the_next_shift',
        title: 'A roster, ruled in columns',
        text: 'Warden of the fourth gallery. Term, eleven years. Term, four years. Term, ' +
            'nineteen years. Term, one hundred and six days. The last column is headed ' +
            'FETCHED FROM and every entry in it is the same word, and the word is not a place ' +
            'in this country.'
    },
    {
        id: 'next_shift_2',
        chapterId: 'the_next_shift',
        title: 'Left for whoever came next',
        text: 'You will want to know if they let you go home. I asked for thirty years. The ' +
            'honest answer is that nobody here is keeping you — it is that the lamp only ' +
            'ever worked in the one direction, and the people who built it are the people ' +
            'who agreed never to write it down. I had a daughter. Do the work. Keep asking.'
    },
    {
        id: 'next_shift_3',
        chapterId: 'the_next_shift',
        title: 'A requisition, approved',
        text: 'For the calling-house: lamp oil of the white grade, forty barrels. One bell, ' +
            'struck below the waterline, to the old tuning. Two attendants who can be relied ' +
            'upon to say nothing afterwards. Note that the subject arrives confused and ' +
            'should be told nothing on the first day. They are always easier on the second.'
    }
];

export const FRAGMENTS_BY_ID = new Map(FRAGMENTS.map(fragment => [fragment.id, fragment]));

export const fragmentsInChapter = (chapterId: string): LoreFragment[] =>
    FRAGMENTS.filter(fragment => fragment.chapterId === chapterId);
