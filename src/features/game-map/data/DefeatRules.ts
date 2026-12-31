/**
 * The two rules for the end of a whole party, in words: the new-game page asks for one of them
 * (`components/NewGameSetup.tsx`), and the settings change it while the game goes on
 * (`components/SettingsDialog.tsx`). What they do is told in `GameSession.onDefeat`.
 */

import { DefeatRule } from '../types/GameSession';

export const DEFEAT_RULES: ReadonlyArray<{ value: DefeatRule; label: string; means: string }> = [
    {
        value: 'end',
        label: 'The journey ends',
        means: 'Death is final. Once everybody is down the game is over, and the journey goes into the hall of fame.'
    },
    {
        value: 'gaol',
        label: 'Wake in a gaol',
        means: 'The gentler rule. Once everybody is down you wake in a cell with everything you carried, break out, and play on.'
    }
];
