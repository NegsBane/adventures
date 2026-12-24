import { useEffect } from 'react';
import { useRemembered } from './useRemembered';
import { applyTheme, onDeviceThemeChange, storedTheme, THEME_KEY, ThemeChoice } from '../utils/Theme';

/**
 * The theme chosen in Settings, put on the page as it changes — and, for *match my device*, as
 * the device changes too. See `utils/Theme.ts`.
 */
export const useTheme = (): [ThemeChoice, (choice: ThemeChoice) => void] => {
    const [choice, setChoice] = useRemembered<ThemeChoice>(THEME_KEY, storedTheme());

    useEffect(() => {
        applyTheme(choice);
        if (choice !== 'system') return undefined;
        return onDeviceThemeChange(() => applyTheme('system'));
    }, [choice]);

    return [choice, setChoice];
};
