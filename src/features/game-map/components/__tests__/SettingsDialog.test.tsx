/**
 * Settings: the switches that used to sit on the map, gathered behind the Games menu.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsDialog } from '../SettingsDialog';
import { GamesMenu } from '../GamesMenu';

const open = (overrides: Partial<React.ComponentProps<typeof SettingsDialog>> = {}) => {
    const props = {
        isOpen: true,
        onClose: jest.fn(),
        encountersOn: true,
        onToggleEncounters: jest.fn(),
        showRange: false,
        onShowRange: jest.fn(),
        ...overrides
    };
    render(<SettingsDialog {...props} />);
    return props;
};

describe('the settings dialog', () => {
    it('shows both switches as they stand', () => {
        open({ encountersOn: true, showRange: false });
        expect(screen.getByRole('checkbox', { name: /Random encounters/ })).toBeChecked();
        expect(screen.getByRole('checkbox', { name: /Show movement range/ })).not.toBeChecked();
    });

    it('turns the movement range on', async () => {
        const props = open();
        await userEvent.click(screen.getByRole('checkbox', { name: /Show movement range/ }));
        expect(props.onShowRange).toHaveBeenCalledWith(true);
    });

    it('toggles encounters for this game', async () => {
        const props = open();
        await userEvent.click(screen.getByRole('checkbox', { name: /Random encounters/ }));
        expect(props.onToggleEncounters).toHaveBeenCalledTimes(1);
    });

    it("sets how fast the enemy's turns play out", async () => {
        const onEnemyPace = jest.fn();
        open({ enemyPace: 'normal', onEnemyPace });
        expect(screen.getByRole('radio', { name: 'Normal' })).toBeChecked();
        await userEvent.click(screen.getByRole('radio', { name: 'Instant' }));
        expect(onEnemyPace).toHaveBeenCalledWith('instant');
    });

    /** Encounters belong to a game, so with no game there is nothing to switch. */
    it('leaves out the per-game setting when there is no game', () => {
        open({ encountersOn: undefined });
        expect(screen.queryByRole('checkbox', { name: /Random encounters/ })).not.toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: /Show movement range/ })).toBeInTheDocument();
    });
});

describe('the Games menu', () => {
    it('opens the settings', async () => {
        const onOpenSettings = jest.fn();
        render(<GamesMenu gameName="Wren's Journey" onOpenGames={jest.fn()} onNewGame={jest.fn()}
            onOpenSettings={onOpenSettings} />);

        await userEvent.click(screen.getByRole('button', { name: 'Games' }));
        await userEvent.click(screen.getByRole('menuitem', { name: /Settings/ }));
        expect(onOpenSettings).toHaveBeenCalledTimes(1);
    });
});

describe('the theme', () => {
    it('shows the choice as it stands, and changes it', async () => {
        const props = open({ theme: 'light', onTheme: jest.fn() });
        expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
        await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));
        expect(props.onTheme).toHaveBeenCalledWith('dark');
        await userEvent.click(screen.getByRole('radio', { name: 'Match my device' }));
        expect(props.onTheme).toHaveBeenCalledWith('system');
    });
});
