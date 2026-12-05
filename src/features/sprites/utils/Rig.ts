/**
 * Turning a figure's looks and an animation into something to draw.
 *
 * Pure, so it can be tested without a browser: `assemble` says which parts are drawn, in what
 * order, inside which bones; `animationCss` writes the keyframes that move the bones.
 *
 * ## Why a part is wrapped in its whole chain of bones
 *
 * Nesting the SVG by bone would fix the drawing order to the skeleton's, and the order a figure
 * is drawn in is not its skeleton: long hair hangs from the head but is drawn behind the body,
 * and the head is drawn in front of it. So each part is wrapped in one group per bone from the
 * root down to its own — hair in body › head › hairBack — and every group for the same bone runs
 * the same animation. They start together and keep the same time, so they move as one.
 */

import {
    Bone, BoneId, ClassLook, Facing, Keyframe, LayerId, RaceLook, SpriteAnimation, SpriteSex, View
} from '../types';

/** The board a figure is drawn on. */
export const SPRITE_WIDTH = 32;
export const SPRITE_HEIGHT = 40;

/** Where the feet stand on the board: the bottom of the shadow. */
export const FEET: [number, number] = [16, 38.6];

/** The skeleton. Pivots are on the 32×40 board; a class can move some (`ClassLook.pivots`). */
export const BONES: Record<BoneId, Bone> = {
    shadow: { pivot: [16, 38.3] },
    body: { pivot: [16, 37] },
    legBack: { parent: 'body', pivot: [18.8, 27] },
    legFront: { parent: 'body', pivot: [13.2, 27] },
    hem: { parent: 'body', pivot: [16, 25] },
    cape: { parent: 'body', pivot: [16, 20] },
    head: { parent: 'body', pivot: [16, 19] },
    eyes: { parent: 'head', pivot: [16, 12.8] },
    hairBack: { parent: 'head', pivot: [16, 10] },
    armBack: { parent: 'body', pivot: [21, 20.6] },
    offhand: { parent: 'armBack', pivot: [23.2, 29.2] },
    armFront: { parent: 'body', pivot: [11, 20.6] },
    held: { parent: 'armFront', pivot: [8.6, 26.8] },
    glow: { parent: 'held', pivot: [8.6, 23.2] },
    sparkleA: { parent: 'held', pivot: [7.3, 21] },
    sparkleB: { parent: 'held', pivot: [10.1, 20.4] },
    slash: { pivot: [7, 22] },
    arrow: { pivot: [4.6, 19.9] },
    burst: { pivot: [16, 22] },
    mark: { pivot: [16, 24.5] }
};

/** Effects that are not there until an animation brings them in. */
const UNSEEN_AT_REST: BoneId[] = ['slash', 'arrow', 'burst', 'mark'];
const MAGIC: BoneId[] = ['glow', 'sparkleA', 'sparkleB'];

/** The parts, back to front, and the bone each hangs from. */
export const LAYERS: Array<{ layer: LayerId; bone: BoneId }> = [
    { layer: 'shadow', bone: 'shadow' },
    { layer: 'cape', bone: 'cape' },
    { layer: 'hairBack', bone: 'hairBack' },
    { layer: 'legBack', bone: 'legBack' },
    { layer: 'legFront', bone: 'legFront' },
    { layer: 'armBack', bone: 'armBack' },
    { layer: 'robe', bone: 'hem' },
    { layer: 'torso', bone: 'body' },
    { layer: 'head', bone: 'head' },
    { layer: 'eyes', bone: 'eyes' },
    { layer: 'headgear', bone: 'head' },
    { layer: 'offhand', bone: 'offhand' },
    { layer: 'armFront', bone: 'armFront' },
    { layer: 'glow', bone: 'glow' },
    { layer: 'held', bone: 'held' },
    { layer: 'sparkleA', bone: 'sparkleA' },
    { layer: 'sparkleB', bone: 'sparkleB' },
    { layer: 'slash', bone: 'slash' },
    { layer: 'arrow', bone: 'arrow' },
    { layer: 'burst', bone: 'burst' },
    { layer: 'mark', bone: 'mark' }
];

/**
 * From behind, the order changes where depth does. A shield held in front is behind the body now,
 * and long hair and a cloak hang over the back rather than behind it. No eyes.
 */
const BACK_ORDER: LayerId[] = [
    'shadow', 'offhand', 'legBack', 'legFront', 'robe', 'torso', 'armBack', 'armFront', 'cape',
    'head', 'hairBack', 'headgear', 'glow', 'held', 'sparkleA', 'sparkleB',
    'slash', 'arrow', 'burst', 'mark'
];

/**
 * In profile (facing left), the far arm and leg are behind the body and the near ones in front;
 * a shield on the far arm shows at the front of the body, under the near arm.
 */
const SIDE_ORDER: LayerId[] = [
    'shadow', 'cape', 'hairBack', 'armBack', 'legBack', 'legFront', 'robe', 'torso', 'offhand',
    'head', 'eyes', 'headgear', 'armFront', 'glow', 'held', 'sparkleA', 'sparkleB',
    'slash', 'arrow', 'burst', 'mark'
];

const boneOf = new Map(LAYERS.map(one => [one.layer, one.bone]));

/** The parts in the order a view draws them. */
export const layersFor = (view: View): Array<{ layer: LayerId; bone: BoneId }> => view === 'front'
    ? LAYERS
    : (view === 'back' ? BACK_ORDER : SIDE_ORDER).map(layer => ({ layer, bone: boneOf.get(layer)! }));

/**
 * Where the moving parts turn in profile: the arms hang at the side of a narrow body and the legs
 * stand one behind the other, so they swing forward and back.
 */
export const SIDE_PIVOTS: Partial<Record<BoneId, [number, number]>> = {
    armFront: [16.4, 20.6],
    armBack: [17.4, 20.6],
    legFront: [15.2, 27],
    legBack: [16.8, 27],
    held: [15.6, 28],
    offhand: [12.4, 27],
    hairBack: [18.6, 11]
};

/**
 * Which drawing a facing uses, and whether it is mirrored. The back view is drawn as though seen
 * from the front and then mirrored, so the hand that holds the sword is on the right from behind;
 * the right profile is the left one turned round.
 */
export const viewOf = (facing: Facing): { view: View; mirrored: boolean } => {
    switch (facing) {
        case 'back': return { view: 'back', mirrored: true };
        case 'left': return { view: 'side', mirrored: false };
        case 'right': return { view: 'side', mirrored: true };
        default: return { view: 'front', mirrored: false };
    }
};

/** Which way a step of (dx, dy) faces: any sideways part is a profile, otherwise up or down. */
export const facingFor = (dx: number, dy: number): Facing =>
    dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'back' : 'front';

/** A bone and every bone above it, root first. */
export const chainOf = (bone: BoneId): BoneId[] => {
    const chain: BoneId[] = [];
    let at: BoneId | undefined = bone;
    while (at) {
        chain.unshift(at);
        at = BONES[at].parent;
    }
    return chain;
};

export interface DrawnPart {
    layer: LayerId;
    /** Root first. */
    bones: BoneId[];
    svg: string;
}

/**
 * What is drawn, back to front. The race's head and the class's body together; where both draw
 * the same part, the race's wins, since it is the more particular of the two.
 */
export const assemble = (race: RaceLook, sex: SpriteSex, look: ClassLook, view: View = 'front'): DrawnPart[] => {
    const head = race.heads[sex][view];
    const body = look.parts[view];
    return layersFor(view).flatMap(({ layer, bone }) => {
        const svg = head[layer] ?? body[layer];
        return svg ? [{ layer, bones: chainOf(bone), svg }] : [];
    });
};

const round = (value: number): number => Math.round(value * 1000) / 1000;

/** One keyframe as a CSS declaration block. */
const frameCss = (key: Keyframe): string => {
    const transform = `translate(${round(key.x ?? 0)}px, ${round(key.y ?? 0)}px)`
        + ` rotate(${round(key.rotate ?? 0)}deg)`
        + ` scale(${round(key.scaleX ?? 1)}, ${round(key.scaleY ?? 1)})`
        + ` skewX(${round(key.skewX ?? 0)}deg)`;
    return `transform: ${transform};${key.opacity === undefined ? '' : ` opacity: ${round(key.opacity)};`}`;
};

/** A class name safe to put in CSS, from whatever the caller has (a React id has colons). */
export const scopeOf = (raw: string): string => `sprite-${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;

/**
 * The CSS that moves one figure: a keyframes block per moving bone, and the rule that puts it on
 * every group for that bone inside `scope`. Every bone gets its pivot, moving or not. Effects an
 * animation does not bring in stay unseen; so does magic, for a body whose magic does not show
 * at rest.
 *
 * `clock` keeps a looping animation in time with the clock rather than starting it afresh: each
 * track begins as far through its cycle as the clock is. A figure on the map is drawn anew each
 * time it steps into another cell, and started from the top every time, a walk held at a steady
 * pace never got past the first quarter of a stride — it looked as though it stood still.
 */
export const animationCss = (
    scope: string,
    animation: SpriteAnimation | undefined,
    options: { pivots?: Partial<Record<BoneId, [number, number]>>; glowsAtRest?: boolean; clock?: number } = {}
): string => {
    const rules: string[] = [];
    (Object.keys(BONES) as BoneId[]).forEach(bone => {
        const [px, py] = options.pivots?.[bone] ?? BONES[bone].pivot;
        rules.push(`.${scope} .bone-${bone} { transform-box: view-box; transform-origin: ${px}px ${py}px; }`);
    });
    const unseen = [...UNSEEN_AT_REST, ...(options.glowsAtRest === false ? MAGIC : [])];
    rules.push(`${unseen.map(bone => `.${scope} .bone-${bone}`).join(', ')} { opacity: 0; }`);

    animation?.tracks.forEach(track => {
        const name = `${scope}-${track.bone}`;
        const frames = [...track.keys].sort((a, b) => a.at - b.at)
            .map(key => `${round(key.at * 100)}% { ${frameCss(key)} }`)
            .join(' ');
        rules.push(`@keyframes ${name} { ${frames} }`);
        const length = track.duration ?? animation.duration;
        const delay = (track.delay ?? 0) - (options.clock === undefined ? 0 : options.clock % length);
        rules.push(`.${scope} .bone-${track.bone} { animation: ${name} ${length}ms`
            + ` ${track.easing ?? 'ease-in-out'} ${round(delay)}ms infinite; }`);
    });

    /* Somebody who has asked for less movement gets the figure at rest. */
    rules.push(`@media (prefers-reduced-motion: reduce) { .${scope} [class^="bone-"] { animation: none; } }`);
    return rules.join('\n');
};
