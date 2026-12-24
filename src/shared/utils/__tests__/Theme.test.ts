/**
 * Light or dark: what is remembered, what it comes to, and what is put on the page.
 */

import { applyTheme, resolveTheme, storedTheme, THEME_KEY } from '../Theme';

const deviceIsDark = (dark: boolean) => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
        matches: dark && query.includes('dark'),
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn()
    })) as unknown as typeof window.matchMedia;
};

describe('the theme', () => {
    /* Storage is a mock in the tests (`test/setup.ts`): say what it holds. */
    const holding = (value: string | null) =>
        (window.localStorage.getItem as jest.Mock).mockImplementation((key: string) => (key === THEME_KEY ? value : null));

    it('is light until something else is chosen', () => {
        holding(null);
        expect(storedTheme()).toBe('light');
        holding(JSON.stringify('dark'));
        expect(storedTheme()).toBe('dark');
        holding('not json');
        expect(storedTheme()).toBe('light');
    });

    it('follows the device when asked to', () => {
        deviceIsDark(true);
        expect(resolveTheme('system')).toBe('dark');
        deviceIsDark(false);
        expect(resolveTheme('system')).toBe('light');
        expect(resolveTheme('dark')).toBe('dark');
    });

    it('puts the theme on the page, for the stylesheet and for the browser\'s own controls', () => {
        applyTheme('dark');
        expect(document.documentElement.dataset.theme).toBe('dark');
        expect(document.documentElement.style.colorScheme).toBe('dark');
        applyTheme('light');
        expect(document.documentElement.dataset.theme).toBe('light');
    });
});
