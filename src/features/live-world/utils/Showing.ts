/**
 * A small stage for looking at one person: a character while they are being made.
 *
 * The same engine, the same bodies and the same gear as in play (`Looks.lookOfCharacter`), so
 * what is shown is what will walk out into the world. The place is a cobbled clearing with trees
 * well back from the middle, where a camera that goes around somebody never meets a trunk.
 */

import { Character } from '../../character-builder/types/Character';
import { Order } from '../types';
import { lookOfCharacter } from './Looks';

/** The one who is shown. Nobody in a game has this id, so a game's own party replaces them. */
export const SHOWN = 'shown';

/** Cells along each side of the clearing. A cell is 3 m. */
const SIDE = 15;
const MIDDLE = (SIDE - 1) / 2;

/** What stands on a cell: cobbles underfoot in the middle, grass around, trees at the edge. */
const kindAt = (x: number, y: number): number => {
    const far = Math.max(Math.abs(x - MIDDLE), Math.abs(y - MIDDLE));
    if (far <= 1) return 1;
    /* Not a wall of trees: gaps, by a pattern that is the same every time. */
    if (far >= 5 && (x * 7 + y * 13) % 5 < 2) return (x + y) % 3 === 0 ? 3 : 2;
    return 0;
};

/**
 * The clearing. They look south, into the morning sun, so their face is lit.
 */
export const showPlace = (): Order => {
    const cells: number[] = [];
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) cells.push(kindAt(x, y));
    return {
        do: 'place',
        w: SIDE,
        h: SIDE,
        inside: false,
        seed: 7,
        legend: ['grass', 'cobbles', 'tree', 'pine'],
        cells,
        start: [MIDDLE, MIDDLE, Math.PI],
        around: 'grass',
        hour: 9.5,
        weather: 'clear'
    };
};

/** What of somebody the picture shows. The creator looks at what is being changed (the catalog's `focus`). */
export type Part = 'body' | 'back' | 'upper' | 'arms' | 'lower' | 'feet' | 'head' | 'side' | 'face' | 'eyes' | 'mouth';

export interface Sight {
    part: Part;
    /** 2 shows everything twice as large. */
    zoom: number;
    /** From how high it is seen, radians; under 0 from below. */
    tilt: number;
}

/** The camera in front of them, going around at `turn` radians a second (`native/README.md`, `portrait`). */
export const showCamera = (turn: number, angle?: number, sight?: Sight): Order => ({
    do: 'portrait', on: true, turn, far: 1.3,
    ...(angle === undefined ? {} : { angle }),
    ...(sight ? { of: sight.part, zoom: sight.zoom, tilt: sight.tilt } : {})
});

/** Back to the camera of the game. */
export const showOver = (): Order => ({ do: 'portrait', on: false });

/** What of a look is only worn. */
const WORN = ['suit', 'headgear', 'hat', 'hatTrim', 'legPlates', 'plates', 'handwear', 'hands', 'cape', 'wears', 'boots'];

/**
 * How they are shown. `undressed`: in their underclothes and with empty hands, to see what a slider does to
 * the body. It is only for the picture: what they wear stays theirs.
 */
const shown = (character: Character, undressed: boolean): ReturnType<typeof lookOfCharacter> => {
    const { look, arms } = lookOfCharacter(character);
    if (!undressed || !look.folk) return { look, arms };
    const body = Object.fromEntries(Object.entries(look.folk).filter(([word]) => !WORN.includes(word)));
    return {
        look: { ...look, look: `${look.look}-bare`, folk: { ...body, garment: 'none', footwear: 'bare', undressed: true } },
        arms: { weapon: 'fists', other: 'none' }
    };
};

/** The party of one: them, as they are dressed now. Told again, it changes them where they stand. */
export const showParty = (character: Character, undressed = false): Order => {
    const { look, arms } = shown(character, undressed);
    const { size, ...body } = look;
    return {
        do: 'party',
        led: SHOWN,
        members: [{ id: SHOWN, name: '', ...body, size, arms, health: 1, peaceful: true }]
    };
};

/**
 * They look different now, where they stand: a slider that is being dragged. The world answers `dressed` with the same number
 * when it can be seen, and wants no other before that.
 */
export const showChange = (character: Character, n: number, undressed = false): Order => {
    const { size, ...body } = shown(character, undressed).look;
    return { do: 'redress', id: SHOWN, ...body, size, n };
};

/** What is in their hands: with something else in them they are put there anew. */
export const armsKey = (character: Character, undressed = false): string => JSON.stringify(shown(character, undressed).arms);

/** The same for the same body and gear: whether anything has to be told again. */
export const showKey = (character: Character, undressed = false): string => JSON.stringify(shown(character, undressed));
