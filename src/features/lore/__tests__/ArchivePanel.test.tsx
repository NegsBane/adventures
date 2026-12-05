/**
 * The Archive, on screen.
 *
 * `Archive.test.ts` guards the rules — which chapters are whole, what each pays out. What it
 * cannot see is whether the player is ever *told*, and a payout nobody notices is a payout
 * that mostly did not happen. Three of the four boons take effect somewhere else entirely —
 * a tooltip on the overworld, a salvage in a workshop, a place four hundred tiles away — so
 * this panel is the only page in the game where all four are visible at once, and it is
 * where they get announced.
 */

import { render, screen } from '@testing-library/react';
import { ArchivePanel } from '../components/ArchivePanel';
import { CHAPTERS, FRAGMENTS, fragmentsInChapter, ChapterBoonId } from '../types/Fragment';

const allOf = (chapterId: string) => fragmentsInChapter(chapterId).map(one => one.id);

const chapterWith = (boon: ChapterBoonId) =>
    CHAPTERS.find(chapter => chapter.boon.id === boon)!;

describe('before anything is found', () => {
    it('says where to look rather than showing an empty list', () => {
        render(<ArchivePanel archive={[]} />);
        expect(screen.getByText(/look for scraps of writing/i)).toBeInTheDocument();
    });
});

describe('a chapter that is not finished yet', () => {
    const partial = allOf(CHAPTERS[0].id).slice(0, 1);

    it('shows what has been found and counts what has not', () => {
        render(<ArchivePanel archive={partial} />);

        const fragment = fragmentsInChapter(CHAPTERS[0].id)[0];
        expect(screen.getByText(fragment.title)).toBeInTheDocument();
        expect(screen.getByText(`1/${fragmentsInChapter(CHAPTERS[0].id).length}`))
            .toBeInTheDocument();
    });

    /** Seeing the gaps is what tells a player there is more, without a system saying so. */
    it('keeps the revelation back, and the payout with it', () => {
        render(<ArchivePanel archive={partial} />);

        expect(screen.queryByText(CHAPTERS[0].revelation)).not.toBeInTheDocument();
        expect(screen.queryByText(CHAPTERS[0].boon.summary)).not.toBeInTheDocument();
    });
});

describe('a chapter that is whole', () => {
    it('gives up its revelation', () => {
        render(<ArchivePanel archive={allOf(CHAPTERS[0].id)} />);
        expect(screen.getByText(CHAPTERS[0].revelation)).toBeInTheDocument();
    });

    /**
     * And says what it changed, which is the part that was missing. The revelation is the
     * story; this is the receipt — and without it the player has no way to connect a
     * paragraph about an old administration to a label that has appeared on their map.
     */
    it('says what it changed as well as what it told you', () => {
        render(<ArchivePanel archive={allOf(CHAPTERS[0].id)} />);
        expect(screen.getByText(CHAPTERS[0].boon.summary)).toBeInTheDocument();
    });

    it('announces every payout once the whole story is held', () => {
        render(<ArchivePanel archive={FRAGMENTS.map(one => one.id)} />);

        CHAPTERS.forEach(chapter => {
            expect(screen.getByText(chapter.boon.summary)).toBeInTheDocument();
        });
    });
});

/**
 * The one line in the Archive that asks the player to go somewhere.
 *
 * Everything else here is a record of something already found. This is a direction, and it
 * is the vision's *"reveal the location of the next major story boss on the overworld"* —
 * so it is drawn at the top rather than under the chapter that earned it, because by then
 * the panel is a long read and the single actionable sentence in the game's whole story
 * should not need scrolling to.
 */
describe('where the lamp is lit', () => {
    const whole = FRAGMENTS.map(one => one.id);
    const lamp = { name: 'The Calling House', where: '398 tiles east of you, at 312, 4' };

    it('is not offered until the chapter that finds it is whole', () => {
        render(<ArchivePanel archive={allOf(CHAPTERS[0].id)} />);
        expect(screen.queryByText(/Calling House/)).not.toBeInTheDocument();
    });

    it('names the place and says how to get there', () => {
        render(<ArchivePanel archive={whole} lamp={lamp} />);

        const note = screen.getByRole('note');
        expect(note).toHaveTextContent('The Calling House');
        expect(note).toHaveTextContent('398 tiles east');
    });

    it('is drawn before the chapters, not after them', () => {
        const { container } = render(<ArchivePanel archive={whole} lamp={lamp} />);

        const note = screen.getByRole('note');
        const firstChapter = container.querySelector('.archive-chapter')!;

        /* `DOCUMENT_POSITION_FOLLOWING` — the chapter comes after the note. */
        expect(note.compareDocumentPosition(firstChapter) & Node.DOCUMENT_POSITION_FOLLOWING)
            .toBeTruthy();
    });

    /**
     * The panel is handed a finished sentence rather than coordinates, and that is the
     * shape of the whole feature: the place exists in every world from the first tick, so
     * this is a **reveal** and not a spawn. Nothing here computes where anything is.
     */
    it('shows whatever it is given, without opinions about geography', () => {
        render(<ArchivePanel archive={whole} lamp={{ name: 'Somewhere', where: 'nearby' }} />);
        expect(screen.getByRole('note')).toHaveTextContent('Somewhere — nearby.');
    });
});

/**
 * The fourth chapter is the one that is about the player, and the only place the game ever
 * gets to say so is here — the fragments themselves deliberately never address the reader.
 */
describe('the chapter the prologue was waiting for', () => {
    it('reads as the answer to the question the opening asked', () => {
        const shift = chapterWith('answers_the_lamp');
        render(<ArchivePanel archive={allOf(shift.id)} />);

        expect(screen.getByText(shift.revelation)).toBeInTheDocument();
        expect(screen.getByText(shift.revelation)).toHaveTextContent(/fetched|rostered/i);
    });
});
