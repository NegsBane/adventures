/**
 * The curtain is in the picture's frame as soon as another place is told — not when the stage
 * first answers: until then the stage shows the open sea where the country has yet to rise.
 */


import { act, render } from '@testing-library/react';
import { LiveCanvas } from '../components/LiveCanvas';
import { stage } from '../utils/Stage';

/** The one stage, without an engine behind it: what it would say is said here. */
const inner = stage as unknown as {
    load: () => Promise<void>;
    become: (state: string) => void;
    hear: (text: string) => void;
};
const says = (report: object) => act(() => inner.hear(JSON.stringify(report)));
const curtain = (): string | null => document.querySelector('.live-curtain')?.textContent ?? null;

describe('the picture of the live world', () => {
    beforeAll(() => {
        jest.spyOn(inner, 'load').mockResolvedValue(undefined);
        act(() => inner.become('ready'));
    });

    it('is hidden from the order for another place until the stage has all of it', () => {
        render(<LiveCanvas />);
        expect(curtain()).toBeNull();

        /* Out of a town into the country: the curtain is there before the stage has said a word. */
        act(() => stage.tell({ do: 'land', x: 3, y: 4 }));
        expect(stage.hidden).toBe(true);
        expect(curtain()).toBe('The world takes shape…');

        /* The town before had nothing left to load: that is not news of the country. */
        says({ say: 'loading', left: 0 });
        expect(curtain()).not.toBeNull();

        says({ say: 'loading', left: 26 });
        says({ say: 'chunk', x: 0, y: 0 });
        says({ say: 'stands' });
        says({ say: 'loading', left: 1 });
        expect(curtain()).not.toBeNull();

        says({ say: 'loading', left: 0 });
        expect(stage.hidden).toBe(false);
        expect(curtain()).toBeNull();
    });

    it('is hidden at once for a town, a dungeon or a base as well, and for a view that comes later', () => {
        act(() => stage.tell({ do: 'place', w: 12, h: 9, inside: true }));
        /* The view that shows the place is put up only now, as when the game goes from the road into a house. */
        render(<LiveCanvas />);
        expect(curtain()).toBe('The world takes shape…');
        says({ say: 'loading', left: 4 });
        says({ say: 'loading', left: 0 });
        expect(curtain()).toBeNull();
    });

    it('stays open for what changes within a place', () => {
        render(<LiveCanvas />);
        act(() => stage.tell({ do: 'cell', x: 1, y: 2, kind: 'open_chest' }, { do: 'sky', hour: 18 }, { do: 'party', members: [] }));
        expect(curtain()).toBeNull();
    });
});
