/**
 * Townsfolk as figures: the same person as their portrait, dressed for their trade, drawn the
 * same way every time, and not all breathing in step.
 */

import { npcFigure } from '../NpcFigures';
import { npcLooks } from '../NpcPortraits';

describe('npcFigure', () => {
    it('is the same figure every time for the same person', () => {
        const once = npcFigure({ name: 'Wren Hale', title: 'the smith', role: 'smith' });
        const again = npcFigure({ name: 'Wren Hale', title: 'the smith', role: 'smith' });
        expect(again.figure).toEqual(once.figure);
        expect(again.phase).toBe(once.phase);
    });

    it('has the face of their portrait', () => {
        const { figure } = npcFigure({ name: 'Wren Hale', role: 'smith' });
        const looks = npcLooks('Wren Hale', 'smith');
        const head = figure.race.heads[figure.sex].front.head!;
        expect(head).toContain(looks.skin);
        expect(figure.look.parts.front.torso).toContain(looks.body);
    });

    it('is a woman or a man as the title says', () => {
        expect(npcFigure({ name: 'Dunstan Pike', title: 'a woman with a basket', role: 'witness' }).figure.sex).toBe('female');
        expect(npcFigure({ name: 'Elowen Ash', title: 'an old man by the well' }).figure.sex).toBe('male');
    });

    it('dresses for the trade', () => {
        const watchman = npcFigure({ name: 'Alder Voss', title: 'the watchman', role: 'watchman' }).figure.look;
        const smith = npcFigure({ name: 'Alder Voss', title: 'the smith', role: 'smith' }).figure.look;
        const magistrate = npcFigure({ name: 'Alder Voss', title: 'the magistrate', role: 'magistrate' }).figure.look;
        /* A helmet and a spear; a hammer and a leather apron; a tall hat and a chain of office. */
        expect(watchman.parts.front.headgear).toContain('#9aa0a8');
        expect(watchman.parts.front.held).toBeDefined();
        expect(smith.parts.front.held).toBeDefined();
        expect(smith.parts.front.robe).toContain('#5c3a1e');
        expect(magistrate.parts.front.torso).toContain('#e0b93a');
        expect(magistrate.parts.front.headgear).toContain('#c9a43a');
        /* Somebody with no trade carries nothing. */
        expect(npcFigure({ name: 'Alder Voss', title: 'a townsperson' }).figure.look.parts.front.held).toBeUndefined();
    });

    it('breathes on a beat of its own', () => {
        const phases = new Set(['Alder Voss', 'Brenna Hale', 'Cedric Moor', 'Dunstan Pike', 'Elowen Ash']
            .map(name => npcFigure({ name }).phase));
        expect(phases.size).toBeGreaterThan(1);
    });
});
