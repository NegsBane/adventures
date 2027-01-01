/**
 * A character drawn as an animated figure rather than a face in a circle.
 *
 * A figure is two looks laid together: the **class** draws the body — arms, legs, whatever is in
 * the hands — and owns every animation (idle, travel, melee, casting, skill use); the **race**
 * draws the head, and says how tall and broad the figure stands. The clothes on that body — and
 * the helm, the boots, the gloves — are whatever is in the slots that show (`data/Outfits.ts`). Both come
 * female and male: a woman's robe and a man's are cut differently, as are their faces and hair.
 *
 * ## A rig, not frames
 *
 * Each part hangs off a **bone**, and an animation moves bones — a tilt of the head, a lift of the
 * arm — rather than redrawing the figure frame by frame. The parts are flat SVG on a 32×40 board,
 * the same flat style as the map's tiles and the avatars, and the movement is CSS keyframes on
 * groups, so it is smooth at any size and costs nothing to run. See `utils/Rig.ts`.
 */

/** What a figure can be seen doing. */
export type SpriteAnimationName = 'idle' | 'travel' | 'melee' | 'cast' | 'skill';

export type SpriteSex = 'female' | 'male';

/**
 * Which way a figure faces: towards the player (moving down the map), away (moving up), or in
 * profile (moving left or right, diagonals included). The right profile is the left one mirrored.
 */
export type Facing = 'front' | 'back' | 'left' | 'right';

/** The three drawings every figure has; `Facing` picks one and whether to mirror it. */
export type View = 'front' | 'back' | 'side';

/**
 * The bones. A bone moves with its parent: the head with the body, the weapon with the hand that
 * holds it. See `Rig.BONES` for the skeleton.
 */
export type BoneId =
    | 'shadow' | 'body' | 'legBack' | 'legFront' | 'hem' | 'cape'
    | 'head' | 'eyes' | 'hairBack'
    | 'armBack' | 'offhand' | 'armFront' | 'held'
    | 'glow' | 'sparkleA' | 'sparkleB'
    | 'slash' | 'arrow' | 'burst' | 'mark';

export interface Bone {
    parent?: BoneId;
    /** The point it turns and grows about, on the 32×40 board. */
    pivot: [number, number];
}

/**
 * The parts, back to front (`Rig.LAYERS`), and the bone each hangs from. A part is the race's or
 * the class's to draw; one that neither draws is left out.
 */
export type LayerId =
    | 'shadow' | 'cape' | 'hairBack' | 'legBack' | 'legFront' | 'armBack' | 'robe' | 'torso'
    | 'head' | 'eyes' | 'headgear' | 'offhand' | 'armFront' | 'glow' | 'held'
    | 'sparkleA' | 'sparkleB' | 'slash' | 'arrow' | 'burst' | 'mark';

/** One moment of a bone's movement. Anything left out is at rest. */
export interface Keyframe {
    /** How far through the animation, 0 to 1. */
    at: number;
    x?: number;
    y?: number;
    /** Degrees, clockwise. */
    rotate?: number;
    scaleX?: number;
    scaleY?: number;
    /** Degrees: the lean of a hem as the figure sways. */
    skewX?: number;
    opacity?: number;
}

/** How one bone moves through an animation. */
export interface Track {
    bone: BoneId;
    keys: Keyframe[];
    /** Its own length, for something on another rhythm — a blink. The animation's when absent. */
    duration?: number;
    /** Started this far in, in milliseconds: negative to begin part-way, so two sparks alternate. */
    delay?: number;
    easing?: string;
}

export interface SpriteAnimation {
    /** One cycle, in milliseconds. */
    duration: number;
    tracks: Track[];
}

/** A class's half of a figure, for one sex: the body and how it moves. */
export interface ClassLook {
    id: string;
    name: string;
    /** SVG fragments on the 32×40 board, by part, for each view. */
    parts: Record<View, Partial<Record<LayerId, string>>>;
    /** Everything it does, seen from the front. */
    animations: Record<SpriteAnimationName, SpriteAnimation>;
    /** Walking away from the player, and walking in profile — travel, seen from behind and the side. */
    walks: Record<'back' | 'side', SpriteAnimation>;
    /**
     * Where this body's moving parts turn, where it differs from the skeleton's: a glow sits at
     * the tip of a staff, or the head of a mace, rather than over a palm.
     */
    pivots: Record<View, Partial<Record<BoneId, [number, number]>>>;
    /** Whether its magic shows at rest — a sorcerer's orb glows while she stands; a sword does not. */
    glowsAtRest: boolean;
}

/** A race's half of a figure: a head, either way, and how the figure stands. */
export interface RaceLook {
    id: string;
    name: string;
    heads: Record<SpriteSex, Record<View, Partial<Record<LayerId, string>>>>;
    /** Height and breadth against a human's, scaled from the feet. */
    build: { height: number; width: number };
    /** Their skin, where it is their own: the hands belong to the body, and have to match the face (`Likeness.ts`). */
    skin?: string;
}
