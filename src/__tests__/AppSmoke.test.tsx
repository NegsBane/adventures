/**
 * Mounts the real App, unmocked.
 *
 * Added after a blank-page report: every other check verified that modules were *served*
 * (HTTP 200), which proves nothing about whether the app renders. This asserts the app
 * actually mounts and gets past initialization.
 *
 * ## What it used to assert, and why that is gone
 *
 * Two of these tests opened a menu and switched between sections — Game Map, Items, Room
 * Editor, Character Builder, Spells, Conditions. Five of those six were authoring tools that
 * a **player** could open, and they are gone now. With one entry left the menu
 * went with them, so what is worth asserting is the opposite: that the game is the whole of
 * what mounts, and that none of the tools can be reached from it.
 */
import { render, screen } from '@testing-library/react';
import App from '../App';

describe('App', () => {
    it('mounts and renders the shell', async () => {
        render(<App />);
        expect(await screen.findByText('Adventures', {}, { timeout: 8000 })).toBeInTheDocument();
    });

    /*
     * A fresh mount with nothing saved lands on the title page: a new game is the way on, and
     * there is nothing to continue.
     */
    it('gets past initialization to the title page', async () => {
        render(<App />);

        expect(await screen.findByRole('button', { name: /New game/ }, { timeout: 8000 })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Continue/ })).not.toBeInTheDocument();
    });

    /**
     * The half of the split a player would notice. A menu with one thing on it is a menu
     * that is only there because it used to have six.
     */
    it('has no section menu to open', async () => {
        render(<App />);
        await screen.findByText('Adventures', {}, { timeout: 8000 });

        expect(screen.queryByRole('button', { name: /menu/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    });

    it('offers no way into the authoring tools', async () => {
        render(<App />);
        await screen.findByText('Adventures', {}, { timeout: 8000 });

        [/room editor/i, /character builder/i, /spell book/i, /conditions/i]
            .forEach(name => expect(screen.queryByText(name)).not.toBeInTheDocument());
    });

    /**
     * Help still has to be reachable without knowing which key opens it.
     *
     * Awaited rather than read straight off the first paint: the button is on the game's
     * own title bar now, rather than floating over the window, so it arrives with the game
     * and not with the loading screen.
     */
    it('still offers help', async () => {
        render(<App />);

        expect(await screen.findByRole(
            'button', { name: /help/i }, { timeout: 8000 }
        )).toBeInTheDocument();
    });
});
