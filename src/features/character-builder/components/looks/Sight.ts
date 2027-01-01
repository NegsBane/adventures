import type { Part } from '../../../live-world/utils/Showing';

/** What the picture should show while somebody's looks are changed: a part of them, and how. */
export interface Sight {
    part: Part;
    /** The face that shows it best, such as a grin for teeth; empty: their own. */
    expression: string;
    /** Whether clothes would hide it: a body, skin, a tattoo. */
    bare: boolean;
}

/** All of them, as they are: before anything was touched. */
export const WHOLE: Sight = { part: 'body', expression: '', bare: false };
