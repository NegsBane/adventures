/**
 * The compass on the overland's minimap: where north is, as the player looks.
 *
 * The minimap itself never turns: north is up on it. The live world's camera does turn, so the
 * compass is what ties the two together. Its top is the way the player looks, and its needle
 * points to where north lies from there: looking west, the needle and its N point to the right.
 *
 * The stage tells the camera's turn as `yaw` in radians (`pose`, in `native/README.md`): 0 looks
 * north, and it grows as the camera turns to the left, so a quarter turn looks west.
 */

const TURN = 360;

/** Degrees between 0 and 360, whatever came in. Anything that is not a number is north. */
const wrapped = (degrees: number): number => (Number.isFinite(degrees) ? ((degrees % TURN) + TURN) % TURN : 0);

/** The way the camera looks, in degrees from north through east: 90 is east. */
export const bearingOf = (yaw: number): number => wrapped(-yaw * 180 / Math.PI);

/** How far the needle is turned from the top, in degrees with the clock, to point north. */
export const needleTurn = (yaw: number): number => wrapped(-bearingOf(yaw));

/**
 * The needle's next turn, from the one it shows: the nearest one that points the same way. From
 * 350 to 10 degrees it goes on to 370 and never back around the whole dial.
 */
export const turnedToward = (shown: number, wanted: number): number => {
    const off = wrapped(wanted - shown);
    return shown + (off > TURN / 2 ? off - TURN : off);
};

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;

/** The way the camera looks, in a word: one of eight. */
export const wayOf = (yaw: number): typeof WAYS[number] => WAYS[Math.round(bearingOf(yaw) / 45) % WAYS.length];
