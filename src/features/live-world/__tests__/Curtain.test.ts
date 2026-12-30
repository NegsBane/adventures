import { createCurtain } from '../utils/Curtain';

const land = { do: 'land', x: 3, y: 4 };
const place = { do: 'place', w: 10, h: 10 };
const loading = (left: number) => ({ say: 'loading' as const, left });

describe('the curtain over the live world', () => {
    it('is open before any place is told', () => {
        expect(createCurtain().hides).toBe(false);
    });

    it('falls with the order for another place, not when the stage first answers', () => {
        const curtain = createCurtain();
        expect(curtain.told(land)).toBe(true);
        expect(curtain.hides).toBe(true);
    });

    it('stays for a town and for a floor of a dungeon as for the country', () => {
        const curtain = createCurtain();
        curtain.told(place);
        expect(curtain.hides).toBe(true);
    });

    it('does not fall for anything else that is told', () => {
        const curtain = createCurtain();
        expect(curtain.told({ do: 'sky', hour: 12 })).toBe(false);
        expect(curtain.told({ do: 'party', members: [] })).toBe(false);
        expect(curtain.told({ do: 'cell', x: 1, y: 1, kind: 'floor' })).toBe(false);
        expect(curtain.hides).toBe(false);
    });

    it('rises when the new place says that nothing is left', () => {
        const curtain = createCurtain();
        curtain.told(land);
        expect(curtain.heard(loading(26))).toBe(false);
        expect(curtain.heard(loading(3))).toBe(false);
        expect(curtain.hides).toBe(true);
        expect(curtain.heard(loading(0))).toBe(true);
        expect(curtain.hides).toBe(false);
    });

    it('does not rise for what the place before still has to say', () => {
        const curtain = createCurtain();
        curtain.told(place);
        /* The stage has not obeyed yet: this is the end of the old place's loading. */
        expect(curtain.heard(loading(0))).toBe(false);
        expect(curtain.hides).toBe(true);
        curtain.heard(loading(4));
        expect(curtain.heard(loading(0))).toBe(true);
    });

    it('stays through the ground rising, the party coming and the chunks that are asked for', () => {
        const curtain = createCurtain();
        curtain.told(land);
        curtain.heard(loading(1));
        expect(curtain.heard({ say: 'chunk', x: 0, y: 0 })).toBe(false);
        expect(curtain.heard({ say: 'stands' })).toBe(false);
        expect(curtain.heard({ say: 'cell', id: 'a', x: 1, y: 1, led: true })).toBe(false);
        expect(curtain.hides).toBe(true);
    });

    it('falls again for the next place, and waits for that one', () => {
        const curtain = createCurtain();
        curtain.told(place);
        curtain.heard(loading(2));
        curtain.heard(loading(0));
        expect(curtain.told(land)).toBe(true);
        expect(curtain.heard(loading(0))).toBe(false);
        expect(curtain.hides).toBe(true);
    });

    it('says nothing new when a place is told while it is down already', () => {
        const curtain = createCurtain();
        curtain.told(place);
        expect(curtain.told(land)).toBe(false);
        curtain.heard(loading(5));
        /* The first place had begun to load: that does not count for the second. */
        const again = createCurtain();
        again.told(place);
        again.heard(loading(5));
        again.told(land);
        expect(again.heard(loading(0))).toBe(false);
        expect(again.hides).toBe(true);
    });

    it('leaves a picture that is shown alone', () => {
        const curtain = createCurtain();
        expect(curtain.heard(loading(3))).toBe(false);
        expect(curtain.heard(loading(0))).toBe(false);
        expect(curtain.hides).toBe(false);
    });
});
