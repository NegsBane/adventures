/**
 * How the run went has to be seen: Escape and Enter are pressed in the fight that kills, and took
 * the page away before anybody had read it.
 */

import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeCharacter } from '../../../../test/characterFactory';
import { GameOverDialog } from '../GameOverDialog';

const stats = {
    daysSurvived: 3, monstersSlain: 1, townsFound: 1, dungeonsFound: 0, dungeonsCleared: 0, quartersTaken: 0, questsCompleted: 0,
    fragmentsFound: 0, regionsExplored: 1, companions: 0, highestLevel: 1, purse: { gold: 0, silver: 0, copper: 0 }
} as unknown as React.ComponentProps<typeof GameOverDialog>['stats'];

describe('the end of a run', () => {
    let now = 0;
    beforeEach(() => { now = 1000; jest.spyOn(performance, 'now').mockImplementation(() => now); });
    afterEach(() => jest.restoreAllMocks());

    const open = () => {
        const onContinue = jest.fn();
        render(<GameOverDialog partyName="Wren's Journey" hero={makeCharacter()} fellAt="in the cellar" stats={stats} onContinue={onContinue} />);
        return onContinue;
    };
    const press = (key: string, repeat = false) => act(() => { fireEvent.keyDown(document.body, { key, repeat }); });

    it('is not skipped by a key that was meant for the fight', () => {
        const onContinue = open();
        press('Enter');
        now += 3000;
        press('Enter', true);
        expect(onContinue).not.toHaveBeenCalled();
        press('Enter');
        expect(onContinue).toHaveBeenCalledTimes(1);
    });

    it('is not skipped by Escape at all, and by its button at any time', () => {
        const onContinue = open();
        now += 3000;
        press('Escape');
        expect(onContinue).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'To the hall of fame' }));
        expect(onContinue).toHaveBeenCalledTimes(1);
    });
});
