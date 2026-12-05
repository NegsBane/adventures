/**
 * §7.8 the Lore Archive, and §7.7 the story it unlocks.
 */

import {
    CHAPTERS,
    ChapterBoonId,
    FRAGMENTS,
    fragmentsInChapter
} from '../types/Fragment';
import {
    holdsFragment,
    recordFragment,
    fragmentAt,
    chapterProgress,
    completedChapters,
    heldFragments,
    archiveProgress,
    understandsTheLedger,
    readsTheGround,
    knowsTheOldWork,
    answersTheLamp,
    boonsEarned,
    hasBoon
} from '../utils/Archive';

const WORLD_SEED = 20260912;

const allOf = (chapterId: string) => fragmentsInChapter(chapterId).map(f => f.id);

/**
 * The chapter that pays out a given boon, found rather than named.
 *
 * Asking by boon is what the game does now, so the tests ask the same way — and a chapter
 * reordered, renamed or inserted before this one breaks none of them.
 */
const chapterWith = (boon: ChapterBoonId) =>
    CHAPTERS.find(chapter => chapter.boon.id === boon)!;

const CLAIM_CHAPTER = chapterWith('reads_the_ledger').id;

describe('the story table', () => {
    it('gives every fragment a chapter that exists', () => {
        const chapterIds = new Set(CHAPTERS.map(chapter => chapter.id));
        FRAGMENTS.forEach(fragment => expect(chapterIds.has(fragment.chapterId)).toBe(true));
    });

    it('gives every chapter fragments to find', () => {
        CHAPTERS.forEach(chapter => {
            expect(fragmentsInChapter(chapter.id).length).toBeGreaterThan(0);
        });
    });

    it('has no duplicate ids', () => {
        const ids = FRAGMENTS.map(fragment => fragment.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    /** A fragment is not half a sentence — each one has to stand on its own. */
    it('writes each fragment as something readable by itself', () => {
        FRAGMENTS.forEach(fragment => {
            expect(fragment.title.length).toBeGreaterThan(0);
            expect(fragment.text.length).toBeGreaterThan(20);
        });
    });

    it('names what each chapter reveals', () => {
        CHAPTERS.forEach(chapter => {
            expect(chapter.revelation.length).toBeGreaterThan(20);
            expect(chapter.reveals.length).toBeGreaterThan(0);
        });
    });
});

describe('recording fragments', () => {
    it('starts empty', () => {
        expect(archiveProgress([])).toEqual({ held: 0, total: FRAGMENTS.length });
    });

    it('files one', () => {
        const archive = recordFragment([], FRAGMENTS[0].id);
        expect(holdsFragment(archive, FRAGMENTS[0].id)).toBe(true);
    });

    it('never files the same one twice', () => {
        const once = recordFragment([], FRAGMENTS[0].id);
        expect(recordFragment(once, FRAGMENTS[0].id)).toBe(once);
    });

    it('does not mutate the archive it is given', () => {
        const archive: string[] = [];
        recordFragment(archive, FRAGMENTS[0].id);
        expect(archive).toEqual([]);
    });

    /** Read in the story's order, not the order stumbled across. */
    it('lists held fragments in the order the story tells them', () => {
        const shuffled = [FRAGMENTS[4].id, FRAGMENTS[0].id, FRAGMENTS[2].id];
        const held = heldFragments(shuffled).map(fragment => fragment.id);

        expect(held).toEqual(
            FRAGMENTS.filter(f => shuffled.includes(f.id)).map(f => f.id)
        );
    });

    it('ignores an id that is not a fragment', () => {
        expect(archiveProgress(['not_a_fragment']).held).toBe(0);
    });
});

describe('what a place is holding', () => {
    const place = {
        worldSeed: WORLD_SEED,
        locationId: 'loc_dungeon_1_1',
        depth: 2,
        position: { x: 7, y: 9 }
    };

    /** A fragment read and then lost on reload is worse than one never found. */
    it('is the same on every visit', () => {
        expect(fragmentAt({ ...place, archive: [] }))
            .toEqual(fragmentAt({ ...place, archive: [] }));
    });

    it('differs between places', () => {
        const found = new Set(
            [1, 2, 3, 4, 5, 6, 7, 8].map(x =>
                fragmentAt({ ...place, position: { x, y: 3 }, archive: [] })?.id)
        );
        expect(found.size).toBeGreaterThan(1);
    });

    /** Exploring should keep yielding new story rather than repeating itself. */
    it('never offers something already held', () => {
        let archive: string[] = [];

        for (let attempt = 0; attempt < FRAGMENTS.length; attempt++) {
            const fragment = fragmentAt({ ...place, position: { x: attempt, y: 1 }, archive });
            if (!fragment) break;
            expect(archive).not.toContain(fragment.id);
            archive = recordFragment(archive, fragment.id);
        }

        expect(archive.length).toBeGreaterThan(1);
    });

    it('gives nothing once the whole story is held', () => {
        const everything = FRAGMENTS.map(fragment => fragment.id);
        expect(fragmentAt({ ...place, archive: everything })).toBeNull();
    });

    it('works in negative space', () => {
        expect(fragmentAt({ ...place, position: { x: -12, y: -40 }, archive: [] })).not.toBeNull();
    });
});

describe('chapter progress', () => {
    it('reports nothing complete on an empty archive', () => {
        expect(completedChapters([])).toEqual([]);
    });

    it('reports a chapter complete once every fragment is held', () => {
        const chapter = CHAPTERS[0];
        const complete = completedChapters(allOf(chapter.id));

        expect(complete.map(entry => entry.id)).toEqual([chapter.id]);
    });

    it('does not report a chapter complete one fragment short', () => {
        const chapter = CHAPTERS[0];
        const nearly = allOf(chapter.id).slice(0, -1);

        expect(completedChapters(nearly)).toEqual([]);
    });

    it('counts progress per chapter', () => {
        const chapter = CHAPTERS[0];
        const [entry] = chapterProgress([allOf(chapter.id)[0]]);

        expect(entry.held).toHaveLength(1);
        expect(entry.total).toBe(fragmentsInChapter(chapter.id).length);
        expect(entry.complete).toBe(false);
    });
});

/**
 * §7.7: knowing something is the unlock.
 *
 * Territory has been changeable since Slice 6 with nothing in play that triggered it. The
 * Archive is that trigger — the party can take a town once they have read why holding one
 * is worth anything.
 */
describe('understanding the ledger', () => {
    it('is false before anything is found', () => {
        expect(understandsTheLedger([])).toBe(false);
    });

    it('is false with a different chapter complete', () => {
        const other = CHAPTERS.find(chapter => chapter.id !== CLAIM_CHAPTER)!;
        expect(understandsTheLedger(allOf(other.id))).toBe(false);
    });

    it('is false one fragment short', () => {
        expect(understandsTheLedger(allOf(CLAIM_CHAPTER).slice(0, -1))).toBe(false);
    });

    it('is true once the chapter is whole', () => {
        expect(understandsTheLedger(allOf(CLAIM_CHAPTER))).toBe(true);
    });

    it('names a chapter that actually exists', () => {
        expect(CHAPTERS.map(chapter => chapter.id)).toContain(CLAIM_CHAPTER);
    });
});

/**
 * The payout vocabulary.
 *
 * Every chapter owes the party something, and the four things it can owe are a closed set —
 * which is what lets four unrelated parts of the game ask *may we do this yet* without any
 * of them knowing a chapter id. The tests below are mostly about that closure holding.
 */
describe('what a finished chapter pays out', () => {
    it('gives every chapter a boon, so none of them is only decoration', () => {
        CHAPTERS.forEach(chapter => {
            expect(chapter.boon).toBeDefined();
            expect(chapter.boon.summary.length).toBeGreaterThan(20);
        });
    });

    /**
     * Two chapters paying out the same thing would make one of them unreachable in
     * practice — the second would grant what the party already had, and the Archive would
     * quietly have a chapter that did nothing.
     */
    it('gives no two chapters the same one', () => {
        const ids = CHAPTERS.map(chapter => chapter.boon.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('pays out nothing at all to a party that has found nothing', () => {
        expect(boonsEarned([])).toEqual([]);
    });

    it('pays out on the last fragment of a chapter and not before', () => {
        CHAPTERS.forEach(chapter => {
            const whole = allOf(chapter.id);

            expect(hasBoon(whole.slice(0, -1), chapter.boon.id)).toBe(false);
            expect(hasBoon(whole, chapter.boon.id)).toBe(true);
        });
    });

    /** Found is found — a boon cannot be lost, because a fragment cannot be. */
    it('pays out every boon to a party that has found everything', () => {
        const everything = FRAGMENTS.map(fragment => fragment.id);
        expect(boonsEarned(everything).map(boon => boon.id).sort())
            .toEqual(CHAPTERS.map(chapter => chapter.boon.id).sort());
    });

    /**
     * And the named readers agree with the general one. These are what the rest of the game
     * actually calls, and a named reader drifting from its boon would be a payout that the
     * Archive says has happened and the game does not honour.
     */
    it('agrees with itself, whichever way it is asked', () => {
        const everything = FRAGMENTS.map(fragment => fragment.id);

        expect(readsTheGround(everything)).toBe(hasBoon(everything, 'reads_the_ground'));
        expect(knowsTheOldWork(everything)).toBe(hasBoon(everything, 'knows_the_old_work'));
        expect(understandsTheLedger(everything)).toBe(hasBoon(everything, 'reads_the_ledger'));
        expect(answersTheLamp(everything)).toBe(hasBoon(everything, 'answers_the_lamp'));

        [readsTheGround, knowsTheOldWork, understandsTheLedger, answersTheLamp]
            .forEach(reader => expect(reader([])).toBe(false));
    });
});

/**
 * The fourth chapter, which is the one that is about the player.
 *
 * The first three are history — an administration that split, a thing that was kept, a levy
 * that pays for the keeping — and none of them refers to the person reading them. The
 * prologue ends with a voice saying *"There you are"* and nothing in the game had picked
 * that up since. This is the pickup, so what is worth asserting is that it is *joined*
 * rather than merely present.
 */
describe('the story the prologue opened', () => {
    const shift = chapterWith('answers_the_lamp');

    it('is a chapter like any other, found the same way', () => {
        expect(fragmentsInChapter(shift.id).length).toBeGreaterThanOrEqual(3);
        fragmentsInChapter(shift.id).forEach(fragment => {
            expect(FRAGMENTS).toContain(fragment);
        });
    });

    /**
     * The prologue's two images, from the other side of the transaction. A reader who has
     * played the opening should recognise the apparatus in a requisition form, which is the
     * whole trick — the game never explains it.
     */
    it('describes the lamp and the bell the player was taken by', () => {
        const text = fragmentsInChapter(shift.id).map(one => one.text).join(' ').toLowerCase();

        expect(text).toContain('lamp');
        expect(text).toContain('bell');
    });

    /** And never says *you were*, because the player is supposed to get there first. */
    it('leaves the reader to work out that it is about them', () => {
        fragmentsInChapter(shift.id).forEach(fragment => {
            expect(fragment.text.toLowerCase()).not.toMatch(/\byou were (taken|fetched|called)\b/);
        });
    });

    it('is still only knowledge, and gates nothing that can be played', () => {
        expect(shift.boon.summary).toMatch(/know|where/i);
    });
});
