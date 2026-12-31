/**
 * Settings: the switches that used to sit on the map, gathered behind the Games menu.
 */

import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsDialog } from '../SettingsDialog';
import { GamesMenu } from '../GamesMenu';
import { useLiveWorld } from '../../../live-world';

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

describe('the art style', () => {
    const live = { on: true, quality: 'medium', style: 'anime', sensitivity: 1, inverted: false, volume: 0.8 } as const;

    it('shows the choice as it stands, and changes nothing else with it', async () => {
        const props = open({ live, onLive: jest.fn() });
        expect(screen.getByRole('radio', { name: 'Anime' })).toBeChecked();
        await userEvent.click(screen.getByRole('radio', { name: 'Realistic' }));
        expect(props.onLive).toHaveBeenCalledWith({ ...live, style: 'realistic' });
        await userEvent.click(screen.getByRole('radio', { name: 'Pixel Art' }));
        expect(props.onLive).toHaveBeenLastCalledWith({ ...live, style: 'pixelArt' });
    });

    it('is Anime for whoever has not chosen, also with settings from before there was a choice', () => {
        const getItem = window.localStorage.getItem as jest.Mock;
        const withSaved = (saved: object | null) => {
            getItem.mockReturnValue(saved && JSON.stringify(saved));
            return renderHook(() => useLiveWorld()).result.current.settings;
        };
        expect(withSaved(null).style).toBe('anime');
        expect(withSaved({ on: true, quality: 'high', sensitivity: 1, inverted: false, volume: 0.5 })).toMatchObject({ style: 'anime', quality: 'high' });
        expect(withSaved({ ...live, style: 'realistic' }).style).toBe('realistic');
        expect(withSaved({ ...live, style: 'pixelArt' }).style).toBe('pixelArt');
        getItem.mockReset();
    });
});
