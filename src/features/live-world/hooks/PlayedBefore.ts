import { createContext } from 'react';

/** Whether whoever plays has clearly played for a while: then nobody shows them the first keys. */
export const PlayedBefore = createContext(false);

/** So many days on the calendar are no first minutes any more. */
export const MANY_DAYS = 14;
