/**
 * How a body moves: the five animations, built for a class from two facts about it.
 *
 * - **How it fights up close** — a swing (anything held: sword, axe, mace, staff, dagger), a shot
 *   (a bow, drawn and loosed) or a punch (a monk's fists); for a creature, a bite (the head
 *   driven forward) or a slam (the whole body heaved up and brought down).
 * - **Whether its magic shows at rest** — a sorcerer's orb glows and sparks while she stands; a
 *   fighter's sword lights only when the fighter calls on something.
 *
 * Everything else is shared, so twelve classes move as one family and a new class needs none of
 * its own. The angles are about the shoulders (`Rig.BONES`): the front arm hangs down and to the
 * left of the figure, so turning it clockwise lifts it out and up, and anticlockwise brings the
 * hand in across the body; the back arm is its mirror.
 *
 * Small at rest, larger in action. Idle is what a figure does most of the time, and anything
 * larger would pull the eye from the rest of the map; a blow or a spell should read across a room.
 */

import { SpriteAnimation, SpriteAnimationName, Track } from '../types';

/**
 * The creatures' blows beyond a bite and a slam (`Bestiary.ts` and the rest):
 *
 * - **sting** — a tail (hung on `cape`) drawn up and driven down over the back, a scorpion's;
 * - **pinch** — both claws (the arms) snapping in, twice, a crab's or a mantis's;
 * - **gore** — the head dropped and driven forward, horns or tusks first;
 * - **pounce** — crouched, sprung clear of the ground, and landed on the foe;
 * - **peck** — three quick jabs of a beak;
 * - **spit** — the head reared back and something flung from the mouth (`arrow`);
 * - **lash** — a tail, a tongue, a strip of cloth whipped across.
 */
export type Melee = 'swing' | 'shoot' | 'punch' | 'bite' | 'slam'
    | 'sting' | 'pinch' | 'gore' | 'pounce' | 'peck' | 'spit' | 'lash';

/**
 * How a creature gets about, where it does not simply walk:
 *
 * - **hop** — a bounce from cell to cell: a hare, a hopping corpse, an umbrella on its one leg;
 * - **slither** — no legs to swing, the body stretching and bunching: a worm, a slug, a serpent;
 * - **scuttle** — many legs in quick small steps: a scorpion, a crab, an ant;
 * - **swim** — the whole body swaying and the tail beating, clear of the ground: a fish;
 * - **flap** — wings beating hard, clear of the ground: a bat, a wasp, a winged devil;
 * - **lumber** — a heavy roll from side to side: a mammoth, an oni;
 * - **prowl** — low to the ground and steady-headed: a big cat, a crocodile.
 */
export type Gait = 'walk' | 'hop' | 'slither' | 'scuttle' | 'swim' | 'flap' | 'lumber' | 'prowl';

/**
 * How a creature moves beyond how it fights (`Creatures.ts`): **hovering** — a ghost, a wisp, an
 * elemental — bobs clear of its shadow rather than stepping; and one with no hands to raise
 * casts with a **roar**, its head thrown up and the magic breaking from its mouth. A person is
 * neither, and needs none of it.
 *
 * A **pulse** is a cast by swelling — a jellyfish's, a lantern's, a fox's foxfire; a **rear**
 * is one up on the hind legs and down again with the ground ringing. The `gait` is how it
 * travels (`Gait`).
 */
export interface Motion {
    hover?: boolean;
    cast?: 'arms' | 'roar' | 'pulse' | 'rear';
    gait?: Gait;
}

/**
 * How long one step of a walk takes, cell to cell — the pace the map walks a held key at
 * (`useDirectionalInput`) and the time a figure takes to slide from one cell to the next. A walk
 * cycle is two of them, one for each foot, so the feet keep pace with the ground.
 */
export const WALK_STEP_MS = 240;

/** A blink, on a rhythm of its own so it does not land on the same beat of every loop. */
const BLINK: Track = {
    bone: 'eyes', duration: 4300, easing: 'linear',
    keys: [{ at: 0 }, { at: 0.92 }, { at: 0.95, scaleY: 0.1 }, { at: 0.98 }, { at: 1 }]
};

/** Sparks rising off whatever glows, one then the other. */
const sparks = (duration: number): Track[] => ['sparkleA', 'sparkleB'].map((bone, index) => ({
    bone: bone as Track['bone'],
    duration,
    delay: -index * duration / 2,
    easing: 'ease-out',
    keys: [
        { at: 0, scaleX: 0.4, scaleY: 0.4, opacity: 0 },
        { at: 0.25, scaleX: 1, scaleY: 1, opacity: 1 },
        { at: 1, x: index === 0 ? -0.9 : 0.8, y: -4, scaleX: 0.5, scaleY: 0.5, opacity: 0 }
    ]
}));

const idle = (glows: boolean): SpriteAnimation => ({
    duration: 2600,
    tracks: [
        { bone: 'body', keys: [{ at: 0 }, { at: 0.5, y: -0.35, scaleY: 1.01 }, { at: 1 }] },
        { bone: 'shadow', keys: [{ at: 0 }, { at: 0.5, scaleX: 0.95 }, { at: 1 }] },
        { bone: 'head', keys: [{ at: 0 }, { at: 0.3, rotate: -1.8, y: 0.12 }, { at: 0.7, rotate: 1.4 }, { at: 1 }] },
        { bone: 'hairBack', keys: [{ at: 0 }, { at: 0.5, rotate: 1.4 }, { at: 1 }] },
        { bone: 'hem', keys: [{ at: 0 }, { at: 0.5, skewX: -1.6 }, { at: 1 }] },
        { bone: 'cape', keys: [{ at: 0 }, { at: 0.5, skewX: -1.2 }, { at: 1 }] },
        { bone: 'armFront', keys: [{ at: 0 }, { at: 0.5, rotate: 4 }, { at: 1 }] },
        { bone: 'armBack', keys: [{ at: 0 }, { at: 0.5, rotate: -2.5 }, { at: 1 }] },
        { bone: 'held', keys: [{ at: 0 }, { at: 0.5, y: glows ? -0.7 : 0, rotate: glows ? 0 : -2 }, { at: 1 }] },
        ...(glows ? [
            {
                bone: 'glow' as const,
                keys: [
                    { at: 0, opacity: 0.55 },
                    { at: 0.5, scaleX: 1.3, scaleY: 1.3, opacity: 1 },
                    { at: 1, opacity: 0.55 }
                ]
            },
            ...sparks(1800)
        ] : []),
        BLINK
    ]
});

const travel = (glows: boolean): SpriteAnimation => ({
    duration: WALK_STEP_MS * 2,
    tracks: [
        { bone: 'body', keys: [{ at: 0 }, { at: 0.25, y: -0.7 }, { at: 0.5 }, { at: 0.75, y: -0.7 }, { at: 1 }] },
        { bone: 'shadow', keys: [{ at: 0 }, { at: 0.25, scaleX: 0.92 }, { at: 0.5 }, { at: 0.75, scaleX: 0.92 }, { at: 1 }] },
        { bone: 'legFront', keys: [{ at: 0, rotate: 14 }, { at: 0.5, rotate: -14 }, { at: 1, rotate: 14 }] },
        { bone: 'legBack', keys: [{ at: 0, rotate: -14 }, { at: 0.5, rotate: 14 }, { at: 1, rotate: -14 }] },
        { bone: 'armFront', keys: [{ at: 0, rotate: -12 }, { at: 0.5, rotate: 12 }, { at: 1, rotate: -12 }] },
        { bone: 'armBack', keys: [{ at: 0, rotate: -12 }, { at: 0.5, rotate: 12 }, { at: 1, rotate: -12 }] },
        { bone: 'hem', keys: [{ at: 0, skewX: 2.5 }, { at: 0.5, skewX: -2.5 }, { at: 1, skewX: 2.5 }] },
        { bone: 'cape', keys: [{ at: 0, skewX: 4 }, { at: 0.5, skewX: 7 }, { at: 1, skewX: 4 }] },
        { bone: 'head', keys: [{ at: 0, rotate: 1.2 }, { at: 0.5, rotate: -1.2 }, { at: 1, rotate: 1.2 }] },
        { bone: 'hairBack', keys: [{ at: 0, rotate: 2 }, { at: 0.5, rotate: -2 }, { at: 1, rotate: 2 }] },
        ...(glows ? [
            {
                bone: 'glow' as const,
                keys: [{ at: 0, opacity: 0.6 }, { at: 0.5, opacity: 0.9, scaleX: 1.15, scaleY: 1.15 }, { at: 1, opacity: 0.6 }]
            },
            ...sparks(900)
        ] : []),
        BLINK
    ]
});

/** Overhead and down across the body, with an arc where the blow passes. */
const swing: Track[] = [
    {
        bone: 'armFront',
        keys: [{ at: 0 }, { at: 0.35, rotate: 130 }, { at: 0.45, rotate: 135 }, { at: 0.56, rotate: -40 },
            { at: 0.75, rotate: -32 }, { at: 1 }]
    },
    { bone: 'armBack', keys: [{ at: 0 }, { at: 0.35, rotate: -18 }, { at: 0.56, rotate: 12 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.35, rotate: 3, y: -0.3 }, { at: 0.56, rotate: -5, y: 0.4 }, { at: 0.8, rotate: -2 }, { at: 1 }] },
    { bone: 'head', keys: [{ at: 0 }, { at: 0.35, rotate: 3 }, { at: 0.56, rotate: -3 }, { at: 1 }] },
    {
        bone: 'slash',
        keys: [{ at: 0, opacity: 0 }, { at: 0.47, opacity: 0, scaleX: 0.7, scaleY: 0.7 },
            { at: 0.55, opacity: 1, scaleX: 1, scaleY: 1 }, { at: 0.72, opacity: 0, scaleX: 1.15, scaleY: 1.15 }, { at: 1, opacity: 0 }]
    }
];

/** The bow raised, the string drawn to the chest, the arrow away to the left. */
const shoot: Track[] = [
    { bone: 'armFront', keys: [{ at: 0 }, { at: 0.3, rotate: 75 }, { at: 0.75, rotate: 75 }, { at: 1 }] },
    /* The bow stays upright while the arm lifts it. */
    { bone: 'held', keys: [{ at: 0 }, { at: 0.3, rotate: -75 }, { at: 0.75, rotate: -75 }, { at: 1 }] },
    { bone: 'armBack', keys: [{ at: 0 }, { at: 0.3, rotate: 20 }, { at: 0.5, rotate: 48 }, { at: 0.54, rotate: 48 }, { at: 0.6, rotate: 10 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.5, rotate: 2 }, { at: 0.6, rotate: -1 }, { at: 1 }] },
    { bone: 'head', keys: [{ at: 0 }, { at: 0.3, rotate: -3 }, { at: 0.75, rotate: -3 }, { at: 1 }] },
    {
        bone: 'arrow',
        keys: [{ at: 0, opacity: 0 }, { at: 0.53, opacity: 0 }, { at: 0.55, opacity: 1 },
            { at: 0.75, x: -14, opacity: 1 }, { at: 0.77, x: -14, opacity: 0 }, { at: 1, opacity: 0 }]
    }
];

/** A step in, the fist driven out to the left, a flash where it lands. */
const punch: Track[] = [
    { bone: 'armFront', keys: [{ at: 0 }, { at: 0.3, rotate: 25 }, { at: 0.42, rotate: 92 }, { at: 0.6, rotate: 92 }, { at: 1 }] },
    { bone: 'armBack', keys: [{ at: 0 }, { at: 0.3, rotate: -25 }, { at: 0.42, rotate: 15 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.3, rotate: 3 }, { at: 0.42, rotate: -5, x: -0.8 }, { at: 0.6, rotate: -5, x: -0.8 }, { at: 1 }] },
    { bone: 'legFront', keys: [{ at: 0 }, { at: 0.42, rotate: 10 }, { at: 0.6, rotate: 10 }, { at: 1 }] },
    { bone: 'legBack', keys: [{ at: 0 }, { at: 0.42, rotate: -8 }, { at: 0.6, rotate: -8 }, { at: 1 }] },
    {
        bone: 'slash',
        keys: [{ at: 0, opacity: 0 }, { at: 0.41, opacity: 0, scaleX: 0.4, scaleY: 0.4 },
            { at: 0.46, opacity: 1, scaleX: 1.1, scaleY: 1.1 }, { at: 0.62, opacity: 0, scaleX: 1.4, scaleY: 1.4 }, { at: 1, opacity: 0 }]
    }
];

/** Reared back, then the head driven forward, and the bite where it closes. */
const bite: Track[] = [
    { bone: 'head', keys: [{ at: 0 }, { at: 0.3, y: -0.8, rotate: -5 }, { at: 0.44, y: 1.6, scaleX: 1.12, scaleY: 1.12 },
        { at: 0.62, y: 1.4, scaleX: 1.1, scaleY: 1.1 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.3, y: -0.5 }, { at: 0.44, y: 0.7 }, { at: 0.62, y: 0.6 }, { at: 1 }] },
    {
        bone: 'slash',
        keys: [{ at: 0, opacity: 0 }, { at: 0.42, opacity: 0, scaleX: 0.5, scaleY: 0.5 },
            { at: 0.47, opacity: 1, scaleX: 1, scaleY: 1 }, { at: 0.66, opacity: 0, scaleX: 1.2, scaleY: 1.2 }, { at: 1, opacity: 0 }]
    }
];

/** Heaved up, every limb lifted, and brought down hard with a ring where it lands. */
const slam: Track[] = [
    { bone: 'body', keys: [{ at: 0 }, { at: 0.35, y: -2, scaleY: 1.05 }, { at: 0.5, y: 0.8, scaleY: 0.92 }, { at: 0.7, y: 0.2 }, { at: 1 }] },
    { bone: 'armFront', keys: [{ at: 0 }, { at: 0.35, rotate: 100 }, { at: 0.5, rotate: 8 }, { at: 1 }] },
    { bone: 'armBack', keys: [{ at: 0 }, { at: 0.35, rotate: -100 }, { at: 0.5, rotate: -8 }, { at: 1 }] },
    {
        bone: 'burst',
        keys: [{ at: 0, opacity: 0 }, { at: 0.48, opacity: 0, scaleX: 0.4, scaleY: 0.4 },
            { at: 0.52, opacity: 1, scaleX: 0.7, scaleY: 0.7 }, { at: 0.8, opacity: 0, scaleX: 1.7, scaleY: 1.7 }, { at: 1, opacity: 0 }]
    }
];

/** The flash where a blow lands, at `at` (and again at each of `again`). */
const flash = (at: number, ...again: number[]): Track => ({
    bone: 'slash',
    keys: [{ at: 0, opacity: 0 }, ...[at, ...again].flatMap(when => [
        { at: when - 0.03, opacity: 0, scaleX: 0.5, scaleY: 0.5 },
        { at: when + 0.02, opacity: 1, scaleX: 1, scaleY: 1 },
        { at: when + 0.12, opacity: 0, scaleX: 1.2, scaleY: 1.2 }
    ]), { at: 1, opacity: 0 }]
});

/** The tail drawn up behind and driven down over the back. */
const sting: Track[] = [
    { bone: 'cape', keys: [{ at: 0 }, { at: 0.32, y: -2.2, scaleY: 1.14, rotate: -6 }, { at: 0.44, y: 2.6, scaleX: 1.12, scaleY: 0.78 },
        { at: 0.62, y: 2.2, scaleX: 1.08, scaleY: 0.82 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.32, y: -0.4 }, { at: 0.44, y: 0.6, scaleY: 0.97 }, { at: 0.62, y: 0.4 }, { at: 1 }] },
    { bone: 'head', keys: [{ at: 0 }, { at: 0.32, y: -0.4 }, { at: 0.44, y: 0.5 }, { at: 1 }] },
    flash(0.46)
];

/** Both claws flung out and snapped in, twice. */
const pinch: Track[] = [
    { bone: 'armFront', keys: [{ at: 0 }, { at: 0.22, rotate: 38 }, { at: 0.36, rotate: -22 }, { at: 0.48, rotate: 30 }, { at: 0.6, rotate: -22 }, { at: 0.8, rotate: -6 }, { at: 1 }] },
    { bone: 'armBack', keys: [{ at: 0 }, { at: 0.22, rotate: -38 }, { at: 0.36, rotate: 22 }, { at: 0.48, rotate: -30 }, { at: 0.6, rotate: 22 }, { at: 0.8, rotate: 6 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.22, y: -0.5 }, { at: 0.36, y: 0.5 }, { at: 0.48, y: -0.4 }, { at: 0.6, y: 0.5 }, { at: 1 }] },
    flash(0.37, 0.61)
];

/** The head dropped, the body gathered, and everything driven forward horns first. */
const gore: Track[] = [
    { bone: 'head', keys: [{ at: 0 }, { at: 0.3, y: 1.4, rotate: 4, scaleY: 0.94 }, { at: 0.44, y: 2.8, scaleX: 1.16, scaleY: 1.16 },
        { at: 0.62, y: 2.4, scaleX: 1.12, scaleY: 1.12 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.3, y: 0.8, scaleY: 0.95 }, { at: 0.44, y: -0.6, scaleY: 1.05 }, { at: 0.62, y: -0.2 }, { at: 1 }] },
    { bone: 'legFront', keys: [{ at: 0 }, { at: 0.3, rotate: -8 }, { at: 0.44, rotate: 14 }, { at: 1 }] },
    { bone: 'legBack', keys: [{ at: 0 }, { at: 0.3, rotate: 8 }, { at: 0.44, rotate: -14 }, { at: 1 }] },
    flash(0.46)
];

/** Down into a crouch, up clear of the ground, and down on top of the foe. */
const pounce: Track[] = [
    { bone: 'body', keys: [{ at: 0 }, { at: 0.24, y: 1.4, scaleY: 0.88, scaleX: 1.06 }, { at: 0.42, y: -4.6, scaleY: 1.1, scaleX: 0.96 },
        { at: 0.54, y: 1, scaleY: 0.9, scaleX: 1.1 }, { at: 0.7, y: 0.2 }, { at: 1 }] },
    { bone: 'shadow', keys: [{ at: 0 }, { at: 0.24, scaleX: 1.08 }, { at: 0.42, scaleX: 0.7, scaleY: 0.7 }, { at: 0.54, scaleX: 1.12 }, { at: 1 }] },
    { bone: 'legFront', keys: [{ at: 0 }, { at: 0.24, rotate: 10 }, { at: 0.42, rotate: -28 }, { at: 0.54, rotate: 6 }, { at: 1 }] },
    { bone: 'legBack', keys: [{ at: 0 }, { at: 0.24, rotate: -10 }, { at: 0.42, rotate: 28 }, { at: 0.54, rotate: -6 }, { at: 1 }] },
    { bone: 'head', keys: [{ at: 0 }, { at: 0.42, y: -0.6, rotate: -4 }, { at: 0.54, y: 1.2, scaleX: 1.1, scaleY: 1.1 }, { at: 1 }] },
    flash(0.55)
];

/** Three quick jabs of the beak. */
const peck: Track[] = [
    { bone: 'head', keys: [{ at: 0 }, { at: 0.14, y: -1.2, rotate: -6 }, { at: 0.24, y: 2.2, rotate: 4 }, { at: 0.34, y: -0.8 },
        { at: 0.44, y: 2.2, rotate: -3 }, { at: 0.54, y: -0.8 }, { at: 0.64, y: 2.2, rotate: 3 }, { at: 0.8 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.24, y: 0.4 }, { at: 0.34 }, { at: 0.44, y: 0.4 }, { at: 0.54 }, { at: 0.64, y: 0.4 }, { at: 1 }] },
    flash(0.25, 0.45, 0.65)
];

/** Reared back, and the spittle flung out towards the foe, growing as it comes. */
const spit: Track[] = [
    { bone: 'head', keys: [{ at: 0 }, { at: 0.34, y: -1.4, rotate: -8, scaleY: 1.06 }, { at: 0.46, y: 1.4, scaleX: 1.08, scaleY: 0.94 }, { at: 0.62, y: 0.8 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.34, y: -0.6 }, { at: 0.46, y: 0.5 }, { at: 1 }] },
    {
        bone: 'arrow',
        keys: [{ at: 0, opacity: 0 }, { at: 0.45, opacity: 0, scaleX: 0.5, scaleY: 0.5 }, { at: 0.48, opacity: 1, scaleX: 0.8, scaleY: 0.8 },
            { at: 0.7, y: 9, scaleX: 2.2, scaleY: 2.2, opacity: 0.9 }, { at: 0.76, y: 10, scaleX: 2.4, scaleY: 2.4, opacity: 0 }, { at: 1, opacity: 0 }]
    },
    flash(0.72)
];

/** A tail (or a tongue, or a strip of cloth) swung back and whipped across. */
const lash: Track[] = [
    { bone: 'cape', keys: [{ at: 0 }, { at: 0.3, rotate: -34 }, { at: 0.44, rotate: 46 }, { at: 0.6, rotate: 36 }, { at: 0.8, rotate: -6 }, { at: 1 }] },
    { bone: 'body', keys: [{ at: 0 }, { at: 0.3, rotate: 4 }, { at: 0.44, rotate: -5 }, { at: 0.6, rotate: -3 }, { at: 1 }] },
    { bone: 'armFront', keys: [{ at: 0 }, { at: 0.3, rotate: -20 }, { at: 0.44, rotate: 30 }, { at: 1 }] },
    flash(0.46)
];

const MELEE: Record<Melee, Track[]> = { swing, shoot, punch, bite, slam, sting, pinch, gore, pounce, peck, spit, lash };
const MELEE_MS: Record<Melee, number> = {
    swing: 1300, shoot: 1500, punch: 1000, bite: 1000, slam: 1300,
    sting: 1200, pinch: 1100, gore: 1200, pounce: 1300, peck: 1100, spit: 1300, lash: 1200
};

const melee = (style: Melee): SpriteAnimation => ({
    duration: MELEE_MS[style],
    tracks: [
        ...MELEE[style],
        { bone: 'shadow', keys: [{ at: 0 }, { at: 0.5, scaleX: 1.05 }, { at: 1 }] },
        BLINK
    ]
});

/** Both hands up, the magic gathering and breaking outward in a ring. */
const cast = (glows: boolean): SpriteAnimation => ({
    duration: 1700,
    tracks: [
        { bone: 'armFront', keys: [{ at: 0 }, { at: 0.35, rotate: 120 }, { at: 0.6, rotate: 130 }, { at: 1 }] },
        { bone: 'armBack', keys: [{ at: 0 }, { at: 0.35, rotate: -120 }, { at: 0.6, rotate: -130 }, { at: 1 }] },
        { bone: 'body', keys: [{ at: 0 }, { at: 0.35, y: -0.6 }, { at: 0.6, y: -0.9 }, { at: 1 }] },
        { bone: 'head', keys: [{ at: 0 }, { at: 0.35, y: -0.2 }, { at: 0.6, y: -0.3 }, { at: 1 }] },
        { bone: 'hem', keys: [{ at: 0 }, { at: 0.6, skewX: -2 }, { at: 1 }] },
        { bone: 'cape', keys: [{ at: 0 }, { at: 0.6, skewX: 6 }, { at: 1 }] },
        { bone: 'hairBack', keys: [{ at: 0 }, { at: 0.6, rotate: -3 }, { at: 1 }] },
        {
            bone: 'glow',
            keys: [
                { at: 0, opacity: glows ? 0.55 : 0 },
                { at: 0.45, opacity: 1, scaleX: 1.8, scaleY: 1.8 },
                { at: 0.65, opacity: 0.9, scaleX: 2.2, scaleY: 2.2 },
                { at: 1, opacity: glows ? 0.55 : 0 }
            ]
        },
        ...sparks(850),
        {
            bone: 'burst',
            keys: [{ at: 0, opacity: 0 }, { at: 0.5, opacity: 0, scaleX: 0.3, scaleY: 0.3 },
                { at: 0.56, opacity: 1, scaleX: 0.6, scaleY: 0.6 }, { at: 0.9, opacity: 0, scaleX: 2, scaleY: 2 }, { at: 1, opacity: 0 }]
        },
        { bone: 'shadow', keys: [{ at: 0 }, { at: 0.6, scaleX: 0.9 }, { at: 1 }] },
        BLINK
    ]
});

/** Down on one knee, both hands at work, and something coming of it. */
const skill = (glows: boolean): SpriteAnimation => ({
    duration: 1800,
    tracks: [
        { bone: 'body', keys: [{ at: 0 }, { at: 0.15, y: 1.4, scaleY: 0.93 }, { at: 0.85, y: 1.4, scaleY: 0.93 }, { at: 1 }] },
        { bone: 'head', keys: [{ at: 0 }, { at: 0.15, y: 0.8, rotate: -4 }, { at: 0.85, y: 0.8, rotate: -4 }, { at: 1 }] },
        {
            bone: 'armFront',
            keys: [{ at: 0 }, { at: 0.2, rotate: -35 }, { at: 0.3, rotate: -20 }, { at: 0.4, rotate: -35 },
                { at: 0.5, rotate: -20 }, { at: 0.6, rotate: -35 }, { at: 0.7, rotate: -22 }, { at: 0.85, rotate: -30 }, { at: 1 }]
        },
        {
            bone: 'armBack',
            keys: [{ at: 0 }, { at: 0.2, rotate: 30 }, { at: 0.35, rotate: 18 }, { at: 0.5, rotate: 30 },
                { at: 0.65, rotate: 18 }, { at: 0.85, rotate: 26 }, { at: 1 }]
        },
        { bone: 'legFront', keys: [{ at: 0 }, { at: 0.15, rotate: -10 }, { at: 0.85, rotate: -10 }, { at: 1 }] },
        { bone: 'legBack', keys: [{ at: 0 }, { at: 0.15, rotate: 8 }, { at: 0.85, rotate: 8 }, { at: 1 }] },
        {
            bone: 'mark',
            keys: [{ at: 0, opacity: 0 }, { at: 0.3, opacity: 0, scaleX: 0.5, scaleY: 0.5 },
                { at: 0.45, opacity: 1, y: -1.5, scaleX: 1, scaleY: 1 }, { at: 0.7, opacity: 1, y: -2.6 },
                { at: 0.82, opacity: 0, y: -3.2 }, { at: 1, opacity: 0 }]
        },
        ...(glows ? [{
            bone: 'glow' as const,
            keys: [{ at: 0, opacity: 0.55 }, { at: 0.5, opacity: 0.8 }, { at: 1, opacity: 0.55 }]
        }] : []),
        BLINK
    ]
});

/**
 * Walking away: the front walk, with the legs' swing smaller (it is towards and away from the eye,
 * so it reads as a shuffle of the feet) and the hair and cloak swaying over the back.
 */
const walkAway = (glows: boolean): SpriteAnimation => {
    const toward = travel(glows);
    return {
        duration: toward.duration,
        tracks: toward.tracks
            .filter(track => track.bone !== 'eyes')
            .map(track => (track.bone === 'legFront' || track.bone === 'legBack'
                ? { ...track, keys: track.keys.map(key => ({ ...key, rotate: (key.rotate ?? 0) * 0.6 })) }
                : track))
    };
};

/**
 * Walking in profile, facing left: the legs stride forward and back from the hip, the near arm
 * swings against the near leg, the body leans a touch into the walk and bobs twice a stride, and
 * hair and cloak trail behind. Turning a hanging limb clockwise carries it forward (to the left).
 */
const walkSide = (glows: boolean): SpriteAnimation => ({
    duration: WALK_STEP_MS * 2,
    tracks: [
        { bone: 'body', keys: [{ at: 0, rotate: -2 }, { at: 0.25, y: -0.8, rotate: -2 }, { at: 0.5, rotate: -2 }, { at: 0.75, y: -0.8, rotate: -2 }, { at: 1, rotate: -2 }] },
        { bone: 'shadow', keys: [{ at: 0 }, { at: 0.25, scaleX: 0.9 }, { at: 0.5 }, { at: 0.75, scaleX: 0.9 }, { at: 1 }] },
        { bone: 'legFront', keys: [{ at: 0, rotate: 24 }, { at: 0.5, rotate: -24 }, { at: 1, rotate: 24 }] },
        { bone: 'legBack', keys: [{ at: 0, rotate: -24 }, { at: 0.5, rotate: 24 }, { at: 1, rotate: -24 }] },
        { bone: 'armFront', keys: [{ at: 0, rotate: -22 }, { at: 0.5, rotate: 22 }, { at: 1, rotate: -22 }] },
        { bone: 'armBack', keys: [{ at: 0, rotate: 22 }, { at: 0.5, rotate: -22 }, { at: 1, rotate: 22 }] },
        { bone: 'hem', keys: [{ at: 0, skewX: 4 }, { at: 0.5, skewX: 1 }, { at: 1, skewX: 4 }] },
        { bone: 'cape', keys: [{ at: 0, skewX: 10 }, { at: 0.5, skewX: 14 }, { at: 1, skewX: 10 }] },
        { bone: 'head', keys: [{ at: 0 }, { at: 0.25, y: 0.15 }, { at: 0.5 }, { at: 0.75, y: 0.15 }, { at: 1 }] },
        { bone: 'hairBack', keys: [{ at: 0, rotate: -4 }, { at: 0.5, rotate: -7 }, { at: 1, rotate: -4 }] },
        ...(glows ? [
            {
                bone: 'glow' as const,
                keys: [{ at: 0, opacity: 0.6 }, { at: 0.5, opacity: 0.9, scaleX: 1.15, scaleY: 1.15 }, { at: 1, opacity: 0.6 }]
            },
            ...sparks(900)
        ] : []),
        BLINK
    ]
});

/**
 * Riding, in profile facing left: in the **saddle**, legs down the horse's flank and both
 * hands out to the reins; on a **deck**, standing, a hand loose at the side. Held, not cycled —
 * the bob of the walk is the horse's or the swell's, which the rider is carried by
 * (`MountedFigure`), so all the rider does is breathe and blink.
 */
export const rideFor = (seat: 'saddle' | 'deck', glows: boolean): SpriteAnimation => {
    const hold = (rotate: number) => [{ at: 0, rotate }, { at: 1, rotate }];
    return {
        duration: 2600,
        tracks: [
            ...(seat === 'saddle' ? [
                { bone: 'legFront' as const, keys: hold(16) },
                { bone: 'legBack' as const, keys: hold(10) },
                { bone: 'armFront' as const, keys: [{ at: 0, rotate: 28 }, { at: 0.5, rotate: 31 }, { at: 1, rotate: 28 }] },
                { bone: 'armBack' as const, keys: hold(24) }
            ] : [
                { bone: 'armFront' as const, keys: [{ at: 0, rotate: -4 }, { at: 0.5, rotate: 4 }, { at: 1, rotate: -4 }] }
            ]),
            { bone: 'head', keys: [{ at: 0 }, { at: 0.5, rotate: -1.5 }, { at: 1 }] },
            { bone: 'hairBack', keys: [{ at: 0, rotate: -3 }, { at: 0.5, rotate: -5 }, { at: 1, rotate: -3 }] },
            { bone: 'cape', keys: [{ at: 0, skewX: 6 }, { at: 0.5, skewX: 9 }, { at: 1, skewX: 6 }] },
            ...(glows ? [{
                bone: 'glow' as const,
                keys: [{ at: 0, opacity: 0.55 }, { at: 0.5, opacity: 0.85 }, { at: 1, opacity: 0.55 }]
            }] : []),
            BLINK
        ]
    };
};

/** No hands to raise: the head thrown up, the magic gathering at the mouth and breaking outward. */
const roar = (glows: boolean): SpriteAnimation => ({
    duration: 1700,
    tracks: [
        { bone: 'head', keys: [{ at: 0 }, { at: 0.35, y: -1, rotate: -8 }, { at: 0.6, y: -1.2, rotate: -9 }, { at: 1 }] },
        { bone: 'body', keys: [{ at: 0 }, { at: 0.35, y: -0.8 }, { at: 0.6, y: -1 }, { at: 1 }] },
        {
            bone: 'glow',
            keys: [
                { at: 0, opacity: glows ? 0.55 : 0 },
                { at: 0.45, opacity: 1, scaleX: 1.8, scaleY: 1.8 },
                { at: 0.65, opacity: 0.9, scaleX: 2.2, scaleY: 2.2 },
                { at: 1, opacity: glows ? 0.55 : 0 }
            ]
        },
        ...sparks(850),
        {
            bone: 'burst',
            keys: [{ at: 0, opacity: 0 }, { at: 0.5, opacity: 0, scaleX: 0.3, scaleY: 0.3 },
                { at: 0.56, opacity: 1, scaleX: 0.6, scaleY: 0.6 }, { at: 0.9, opacity: 0, scaleX: 2, scaleY: 2 }, { at: 1, opacity: 0 }]
        },
        { bone: 'shadow', keys: [{ at: 0 }, { at: 0.6, scaleX: 0.9 }, { at: 1 }] },
        BLINK
    ]
});

/**
 * Hovering: the body rides a slow swell clear of the ground and the shadow under it shrinks as it
 * rises, in place of a step's bob. Laid over an animation's other tracks, so a wraith drifting
 * along still sways its rags and a wisp still pulses.
 */
const hovering = (animation: SpriteAnimation, lean = 0): SpriteAnimation => ({
    ...animation,
    tracks: [
        ...animation.tracks.filter(track => track.bone !== 'body' && track.bone !== 'shadow'
            && track.bone !== 'legFront' && track.bone !== 'legBack'),
        {
            bone: 'body', duration: 2400,
            keys: [{ at: 0, y: 0, rotate: lean }, { at: 0.5, y: -1.3, rotate: lean }, { at: 1, y: 0, rotate: lean }]
        },
        {
            bone: 'shadow', duration: 2400,
            keys: [{ at: 0 }, { at: 0.5, scaleX: 0.84, scaleY: 0.84 }, { at: 1 }]
        }
    ]
});

/**
 * Swelling with the magic, and letting it go in a ring. Something carried clear of the ground
 * stays clear of it (`lift`): the swell is the body's own track, so it cannot be laid over a
 * hover's the way a roar is.
 */
const pulse = (glows: boolean, lift = 0): SpriteAnimation => ({
    duration: 1700,
    tracks: [
        { bone: 'body', keys: [{ at: 0, y: -lift }, { at: 0.3, y: -lift, scaleX: 1.12, scaleY: 1.12 }, { at: 0.46, y: -lift, scaleX: 0.92, scaleY: 0.92 },
            { at: 0.6, y: -lift, scaleX: 1.1, scaleY: 1.1 }, { at: 1, y: -lift }] },
        { bone: 'glow', keys: [{ at: 0, opacity: glows ? 0.55 : 0 }, { at: 0.3, opacity: 1, scaleX: 2, scaleY: 2 },
            { at: 0.6, opacity: 0.9, scaleX: 2.6, scaleY: 2.6 }, { at: 1, opacity: glows ? 0.55 : 0 }] },
        ...sparks(700),
        { bone: 'burst', keys: [{ at: 0, opacity: 0 }, { at: 0.44, opacity: 0, scaleX: 0.3, scaleY: 0.3 },
            { at: 0.5, opacity: 1, scaleX: 0.8, scaleY: 0.8 }, { at: 0.88, opacity: 0, scaleX: 2.4, scaleY: 2.4 }, { at: 1, opacity: 0 }] },
        BLINK
    ]
});

/** Up on the hind legs, forelegs pawing, and down with the ground ringing. */
const rear = (glows: boolean): SpriteAnimation => ({
    duration: 1700,
    tracks: [
        { bone: 'body', keys: [{ at: 0 }, { at: 0.32, y: -2.6, scaleY: 1.1 }, { at: 0.46, y: -2.8, scaleY: 1.1 }, { at: 0.56, y: 1, scaleY: 0.9 }, { at: 0.72 }, { at: 1 }] },
        { bone: 'legFront', keys: [{ at: 0 }, { at: 0.32, rotate: -26 }, { at: 0.4, rotate: -10 }, { at: 0.46, rotate: -26 }, { at: 0.56, rotate: 4 }, { at: 1 }] },
        { bone: 'legBack', keys: [{ at: 0 }, { at: 0.32, rotate: 26 }, { at: 0.4, rotate: 10 }, { at: 0.46, rotate: 26 }, { at: 0.56, rotate: -4 }, { at: 1 }] },
        { bone: 'head', keys: [{ at: 0 }, { at: 0.32, y: -1, rotate: -6 }, { at: 0.56, y: 0.6 }, { at: 1 }] },
        { bone: 'shadow', keys: [{ at: 0 }, { at: 0.32, scaleX: 0.8 }, { at: 0.56, scaleX: 1.2 }, { at: 1 }] },
        { bone: 'glow', keys: [{ at: 0, opacity: glows ? 0.55 : 0 }, { at: 0.4, opacity: 1, scaleX: 1.8, scaleY: 1.8 }, { at: 0.7, opacity: 0.6 }, { at: 1, opacity: glows ? 0.55 : 0 }] },
        ...sparks(850),
        { bone: 'burst', keys: [{ at: 0, opacity: 0 }, { at: 0.54, opacity: 0, scaleX: 0.4, scaleY: 0.4 },
            { at: 0.58, opacity: 1, scaleX: 0.9, scaleY: 0.9 }, { at: 0.92, opacity: 0, scaleX: 2.4, scaleY: 2.4 }, { at: 1, opacity: 0 }] },
        BLINK
    ]
});

/* ---- Gaits ------------------------------------------------------------------------------------ */

const STEP = WALK_STEP_MS * 2;
const wave = (bone: Track['bone'], key: 'rotate' | 'skewX' | 'x' | 'y' | 'scaleX', size: number, duration?: number, delay?: number): Track => ({
    bone, duration, delay, keys: [{ at: 0, [key]: key === 'scaleX' ? 1 : -size }, { at: 0.5, [key]: key === 'scaleX' ? 1 + size : size }, { at: 1, [key]: key === 'scaleX' ? 1 : -size }]
});
/** Shadow shrinking twice a stride, under something clear of the ground. */
const riding = (lift: number, lean = 0, length = STEP): Track[] => [
    { bone: 'body', duration: length, keys: [{ at: 0, y: -lift * 0.4, rotate: lean }, { at: 0.5, y: -lift, rotate: lean }, { at: 1, y: -lift * 0.4, rotate: lean }] },
    { bone: 'shadow', duration: length, keys: [{ at: 0, scaleX: 0.92 }, { at: 0.5, scaleX: 0.8, scaleY: 0.8 }, { at: 1, scaleX: 0.92 }] }
];

/** A bounce per cell: down, up clear of the ground with the legs tucked, and down again. */
const hop = (lean = 0): Track[] => [
    { bone: 'body', keys: [{ at: 0, y: 0, scaleY: 0.92, rotate: lean }, { at: 0.08, scaleY: 1.06, rotate: lean }, { at: 0.25, y: -3.4, rotate: lean },
        { at: 0.42, y: 0, scaleY: 1.02, rotate: lean }, { at: 0.5, scaleY: 0.92, rotate: lean }, { at: 0.58, scaleY: 1.06, rotate: lean },
        { at: 0.75, y: -3.4, rotate: lean }, { at: 0.92, y: 0, scaleY: 1.02, rotate: lean }, { at: 1, scaleY: 0.92, rotate: lean }] },
    { bone: 'shadow', keys: [{ at: 0 }, { at: 0.25, scaleX: 0.7, scaleY: 0.7 }, { at: 0.5 }, { at: 0.75, scaleX: 0.7, scaleY: 0.7 }, { at: 1 }] },
    { bone: 'legFront', keys: [{ at: 0 }, { at: 0.25, rotate: -16 }, { at: 0.5 }, { at: 0.75, rotate: -16 }, { at: 1 }] },
    { bone: 'legBack', keys: [{ at: 0 }, { at: 0.25, rotate: 16 }, { at: 0.5 }, { at: 0.75, rotate: 16 }, { at: 1 }] },
    { bone: 'cape', keys: [{ at: 0 }, { at: 0.25, rotate: -8 }, { at: 0.5 }, { at: 0.75, rotate: -8 }, { at: 1 }] },
    { bone: 'hairBack', keys: [{ at: 0 }, { at: 0.25, y: 1 }, { at: 0.5 }, { at: 0.75, y: 1 }, { at: 1 }] }
];

/** Stretching and bunching, twice a stride, the head swaying and the tail trailing. */
const slither = (side: boolean): Track[] => [
    { bone: 'body', keys: [{ at: 0 }, { at: 0.25, scaleX: side ? 1.08 : 1.05, scaleY: 0.94, skewX: side ? -5 : 0 }, { at: 0.5 },
        { at: 0.75, scaleX: side ? 1.08 : 1.05, scaleY: 0.94, skewX: side ? -5 : 0 }, { at: 1 }] },
    wave('head', 'rotate', side ? 3 : 5),
    wave('cape', 'skewX', 9),
    wave('hem', 'skewX', 5),
    wave('armFront', 'rotate', 10), wave('armBack', 'rotate', 10, undefined, -STEP / 2),
    wave('legFront', 'rotate', 6, undefined, -STEP / 4), wave('legBack', 'rotate', 6, undefined, -STEP * 3 / 4),
    { bone: 'shadow', keys: [{ at: 0 }, { at: 0.25, scaleX: 1.06 }, { at: 0.5 }, { at: 0.75, scaleX: 1.06 }, { at: 1 }] }
];

/** Quick, small steps, four to a stride, and the body jittering over them. */
const scuttle = (side: boolean): Track[] => [
    { bone: 'body', duration: STEP / 4, keys: [{ at: 0 }, { at: 0.5, y: -0.4, x: side ? -0.2 : 0 }, { at: 1 }] },
    wave('legFront', 'rotate', side ? 14 : 9, STEP / 2), wave('legBack', 'rotate', side ? 14 : 9, STEP / 2, -STEP / 4),
    wave('armFront', 'rotate', 7, STEP / 2, -STEP / 8), wave('armBack', 'rotate', 7, STEP / 2, -STEP * 3 / 8),
    wave('head', 'rotate', 1.5, STEP / 2),
    wave('cape', 'rotate', 3, STEP / 2),
    { bone: 'shadow', duration: STEP / 4, keys: [{ at: 0 }, { at: 0.5, scaleX: 0.96 }, { at: 1 }] }
];

/** The whole body swaying, tail beating and fins sculling, carried clear of the ground. */
const swim = (side: boolean, length = STEP): Track[] => [
    { bone: 'body', duration: length, keys: [{ at: 0, y: -1.2, rotate: side ? -3 : -3 }, { at: 0.5, y: -2.2, rotate: side ? 1 : 3 }, { at: 1, y: -1.2, rotate: -3 }] },
    { bone: 'shadow', duration: length, keys: [{ at: 0, scaleX: 0.86 }, { at: 0.5, scaleX: 0.78, scaleY: 0.8 }, { at: 1, scaleX: 0.86 }] },
    wave('cape', side ? 'skewX' : 'rotate', side ? 12 : 10, length),
    wave('armFront', 'rotate', 12, length, -length / 4), wave('armBack', 'rotate', 12, length, -length * 3 / 4),
    wave('legFront', 'rotate', 8, length, -length / 3), wave('legBack', 'rotate', 8, length, -length * 2 / 3),
    wave('hairBack', 'rotate', 4, length),
    wave('head', 'rotate', 2, length, -length / 2),
    wave('hem', 'skewX', 6, length)
];

/** Wings beating hard, over and over, carried clear of the ground. */
const flap = (lean: number, length = 340): Track[] => [
    ...riding(2.2, lean, STEP),
    { bone: 'armFront', duration: length, keys: [{ at: 0, rotate: -30 }, { at: 0.5, rotate: 40 }, { at: 1, rotate: -30 }] },
    { bone: 'armBack', duration: length, keys: [{ at: 0, rotate: 30 }, { at: 0.5, rotate: -40 }, { at: 1, rotate: 30 }] },
    { bone: 'cape', duration: length, keys: [{ at: 0, scaleX: 1.12, y: -0.6 }, { at: 0.5, scaleX: 0.62, y: 0.8 }, { at: 1, scaleX: 1.12, y: -0.6 }] },
    { bone: 'legFront', keys: [{ at: 0, rotate: 8 }, { at: 0.5, rotate: 14 }, { at: 1, rotate: 8 }] },
    { bone: 'legBack', keys: [{ at: 0, rotate: -8 }, { at: 0.5, rotate: -14 }, { at: 1, rotate: -8 }] },
    wave('hairBack', 'rotate', 3)
];

/** A heavy roll from foot to foot. */
const lumber = (side: boolean): Track[] => [
    { bone: 'body', keys: [{ at: 0, rotate: side ? -1 : -2.6 }, { at: 0.25, y: -1.1, rotate: side ? -3 : 0 }, { at: 0.5, rotate: side ? -1 : 2.6 },
        { at: 0.75, y: -1.1, rotate: side ? -3 : 0 }, { at: 1, rotate: side ? -1 : -2.6 }] },
    { bone: 'legFront', keys: [{ at: 0, rotate: side ? 18 : 10 }, { at: 0.5, rotate: side ? -18 : -10 }, { at: 1, rotate: side ? 18 : 10 }] },
    { bone: 'legBack', keys: [{ at: 0, rotate: side ? -18 : -10 }, { at: 0.5, rotate: side ? 18 : 10 }, { at: 1, rotate: side ? -18 : -10 }] },
    { bone: 'armFront', keys: [{ at: 0, rotate: side ? -16 : -8 }, { at: 0.5, rotate: side ? 16 : 8 }, { at: 1, rotate: side ? -16 : -8 }] },
    { bone: 'armBack', keys: [{ at: 0, rotate: side ? 16 : -8 }, { at: 0.5, rotate: side ? -16 : 8 }, { at: 1, rotate: side ? 16 : -8 }] },
    { bone: 'head', keys: [{ at: 0, rotate: 2.4 }, { at: 0.5, rotate: -2.4 }, { at: 1, rotate: 2.4 }] },
    wave('cape', 'skewX', 4),
    { bone: 'shadow', keys: [{ at: 0 }, { at: 0.25, scaleX: 0.94 }, { at: 0.5 }, { at: 0.75, scaleX: 0.94 }, { at: 1 }] }
];

/** Crouched low, legs reaching long, the head held level on the quarry. */
const prowl = (side: boolean): Track[] => [
    { bone: 'body', keys: [{ at: 0, y: 0.9, scaleY: 0.95 }, { at: 0.25, y: 0.6, scaleY: 0.95 }, { at: 0.5, y: 0.9, scaleY: 0.95 },
        { at: 0.75, y: 0.6, scaleY: 0.95 }, { at: 1, y: 0.9, scaleY: 0.95 }] },
    { bone: 'legFront', keys: [{ at: 0, rotate: side ? 28 : 16 }, { at: 0.5, rotate: side ? -28 : -16 }, { at: 1, rotate: side ? 28 : 16 }] },
    { bone: 'legBack', keys: [{ at: 0, rotate: side ? -28 : -16 }, { at: 0.5, rotate: side ? 28 : 16 }, { at: 1, rotate: side ? -28 : -16 }] },
    { bone: 'armFront', keys: [{ at: 0, rotate: side ? -26 : -12 }, { at: 0.5, rotate: side ? 26 : 12 }, { at: 1, rotate: side ? -26 : -12 }] },
    { bone: 'armBack', keys: [{ at: 0, rotate: side ? 26 : -12 }, { at: 0.5, rotate: side ? -26 : 12 }, { at: 1, rotate: side ? 26 : -12 }] },
    { bone: 'head', keys: [{ at: 0, y: 0.5 }, { at: 1, y: 0.5 }] },
    { bone: 'cape', duration: STEP * 2, keys: [{ at: 0, rotate: -8 }, { at: 0.5, rotate: 10 }, { at: 1, rotate: -8 }] },
    { bone: 'shadow', keys: [{ at: 0, scaleX: 1.04 }, { at: 1, scaleX: 1.04 }] }
];

/** One way of getting about, seen from the front, from behind or in profile. */
const gaitTracks = (gait: Gait, view: 'front' | 'back' | 'side'): Track[] => {
    const side = view === 'side';
    switch (gait) {
        case 'hop': return hop(side ? -4 : 0);
        case 'slither': return slither(side);
        case 'scuttle': return scuttle(side);
        case 'swim': return swim(side);
        case 'flap': return flap(side ? -8 : 0);
        case 'lumber': return lumber(side);
        case 'prowl': return prowl(side);
        default: return [];
    }
};

/** Glow and sparks travelling with something whose magic shows. */
const travelling = (glows: boolean): Track[] => glows ? [
    { bone: 'glow', keys: [{ at: 0, opacity: 0.6 }, { at: 0.5, opacity: 0.9, scaleX: 1.15, scaleY: 1.15 }, { at: 1, opacity: 0.6 }] },
    ...sparks(900)
] : [];

const gaitWalk = (gait: Gait, view: 'front' | 'back' | 'side', glows: boolean): SpriteAnimation => ({
    duration: STEP,
    tracks: [...gaitTracks(gait, view), ...travelling(glows), ...(view === 'back' ? [] : [BLINK])]
});

/**
 * Standing about, in a way of its own: a flier keeps beating its wings, a swimmer keeps swaying,
 * a scuttler twitches, a slitherer breathes along its length, a prowler waits low with its tail
 * going. The rest stand as anybody does.
 */
const gaitIdle = (gait: Gait, glows: boolean): SpriteAnimation => {
    const still = idle(glows);
    const keep = (bones: Track['bone'][]) => still.tracks.filter(track => !bones.includes(track.bone));
    switch (gait) {
        case 'flap': return { ...still, tracks: [...keep(['body', 'shadow', 'armFront', 'armBack', 'cape']), ...flap(0, 520).map(track =>
            track.bone === 'body' || track.bone === 'shadow' ? { ...track, duration: 2400 } : track)] };
        case 'swim': return { ...still, tracks: [...keep(['body', 'shadow', 'cape', 'armFront', 'armBack', 'hairBack', 'head', 'hem']), ...swim(false, 2400)] };
        case 'scuttle': return { ...still, tracks: [...keep(['head']), { bone: 'head', duration: 1300, keys: [{ at: 0 }, { at: 0.1, rotate: -4 }, { at: 0.2 }, { at: 0.6 }, { at: 0.7, rotate: 4 }, { at: 0.8 }, { at: 1 }] },
            { bone: 'armFront', duration: 2000, keys: [{ at: 0 }, { at: 0.4, rotate: 10 }, { at: 0.5 }, { at: 1 }] },
            { bone: 'armBack', duration: 2000, delay: -700, keys: [{ at: 0 }, { at: 0.4, rotate: -10 }, { at: 0.5 }, { at: 1 }] }] };
        case 'slither': return { ...still, tracks: [...keep(['body', 'cape']),
            { bone: 'body', keys: [{ at: 0 }, { at: 0.5, scaleX: 1.04, scaleY: 0.97 }, { at: 1 }] }, wave('cape', 'skewX', 6, 2600)] };
        case 'prowl': return { ...still, tracks: [...keep(['body', 'cape']),
            { bone: 'body', keys: [{ at: 0, y: 0.6, scaleY: 0.96 }, { at: 0.5, y: 0.3, scaleY: 0.97 }, { at: 1, y: 0.6, scaleY: 0.96 }] },
            { bone: 'cape', duration: 1800, keys: [{ at: 0, rotate: -10 }, { at: 0.5, rotate: 12 }, { at: 1, rotate: -10 }] }] };
        case 'lumber': return { ...still, tracks: [...keep(['body']),
            { bone: 'body', duration: 3200, keys: [{ at: 0, rotate: -1.2 }, { at: 0.5, y: -0.4, rotate: 1.2 }, { at: 1, rotate: -1.2 }] }] };
        default: return still;
    }
};

/** Whether a gait carries the body clear of the ground on its own, as hovering does. */
const airborne = (gait?: Gait): boolean => gait === 'swim' || gait === 'flap';

/** The two walks that are not seen from the front — drifts, for something that hovers. */
export const walksFor = (glows: boolean, motion: Motion = {}): Record<'back' | 'side', SpriteAnimation> => {
    if (motion.gait && motion.gait !== 'walk') {
        return { back: gaitWalk(motion.gait, 'back', glows), side: gaitWalk(motion.gait, 'side', glows) };
    }
    return {
        back: motion.hover ? hovering(walkAway(glows)) : walkAway(glows),
        side: motion.hover ? hovering(walkSide(glows), -6) : walkSide(glows)
    };
};

/** A blow, carried clear of the ground by a swimmer or a flier, or by anything that hovers. */
const aloft = (animation: SpriteAnimation, motion: Motion): SpriteAnimation =>
    motion.hover || airborne(motion.gait) ? hovering(animation) : animation;

/** Every animation for a body that fights this way, with or without magic showing at rest. */
export const animationsFor = (
    style: Melee,
    glows: boolean,
    motion: Motion = {}
): Record<SpriteAnimationName, SpriteAnimation> => {
    const gait = motion.gait && motion.gait !== 'walk' ? motion.gait : undefined;
    const clear = motion.hover || airborne(gait);
    const spell = motion.cast === 'roar' ? roar(glows) : motion.cast === 'pulse' ? pulse(glows, clear ? 1.4 : 0)
        : motion.cast === 'rear' ? rear(glows) : cast(glows);
    /* A pulse and a rear move the body themselves; a hover laid over them would undo it. */
    const ownsBody = motion.cast === 'pulse' || motion.cast === 'rear';
    return {
        idle: gait ? (motion.hover && !airborne(gait) ? hovering(gaitIdle(gait, glows)) : gaitIdle(gait, glows))
            : motion.hover ? hovering(idle(glows)) : idle(glows),
        travel: gait ? gaitWalk(gait, 'front', glows) : motion.hover ? hovering(travel(glows)) : travel(glows),
        melee: gait ? aloft(melee(style), motion) : melee(style),
        cast: gait && !ownsBody ? aloft(spell, motion) : spell,
        skill: skill(glows)
    };
};
