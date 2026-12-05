/**
 * Light or dark: chosen in Settings, or left to the device.
 *
 * The colours themselves are tokens on `:root` in `index.css`; the dark set is the same tokens
 * redefined under `[data-theme="dark"]`. This puts that attribute on the page. Applied once
 * before the first paint (`main.tsx`), so a dark choice does not open on a white flash, and
 * again whenever the choice — or, for *match my device*, the device — changes (`useTheme`).
 *
 * Remembered in the browser rather than in a save, like the other choices about how the game is
 * shown (`useRemembered`): it belongs to the screen it is played on, not to the run.
 */

export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_KEY = 'adventures.theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** What was chosen, or light — the game's look before there was a choice. */
export const storedTheme = (): ThemeChoice => {
    try {
        const stored = JSON.parse(window.localStorage.getItem(THEME_KEY) ?? 'null');
        return stored === 'dark' || stored === 'system' ? stored : 'light';
    } catch {
        return 'light';
    }
};

/** The theme a choice comes to now: the device's, for *match my device*. */
export const resolveTheme = (choice: ThemeChoice): 'light' | 'dark' => {
    if (choice !== 'system') return choice;
    try {
        return window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light';
    } catch {
        return 'light';
    }
};

export const applyTheme = (choice: ThemeChoice): void => {
    const theme = resolveTheme(choice);
    document.documentElement.dataset.theme = theme;
    /* And the browser's own parts — scrollbars, form controls — to match. */
    document.documentElement.style.colorScheme = theme;
};

/** Calls back when the device switches between light and dark; returns how to stop listening. */
export const onDeviceThemeChange = (callback: () => void): (() => void) => {
    const query = window.matchMedia?.(DARK_QUERY);
    if (!query) return () => undefined;
    query.addEventListener('change', callback);
    return () => query.removeEventListener('change', callback);
};
