/**
 * The monsters that are not people — on four legs, on eight, on none — as bodies for the rig.
 *
 * Drawn on a figure's 32×40 board and hung on a figure's bones (`Rig.BONES`), so every animation
 * a figure has drives them too, and they stand, walk every way, fight and cast as a party member
 * does. The bones mean something different on a beast:
 *
 * - **Four legs.** From the front, `legFront` and `legBack` are the forelegs and the hind legs
 *   peek out under the body; in profile, the forelegs are the arms and the hind legs the legs, so
 *   the walk's opposed swings step them in diagonal pairs, as a dog walks. `cape` is the tail.
 * - **Eight legs.** A fan of four on each leg bone; the walk sets them scuttling.
 * - **None.** A wisp, a beholder, an elemental hover (`Animations.Motion`) and bob over their shadow.
 * - **Many.** A swarm is a dozen rats, bats, beetles or crows, each hung on a different bone, so
 *   the same animations that sway a figure jostle them every which way.
 *
 * A creature fights with what it has — a bite, a slam — and with no hands to lift casts with a
 * roar (`Animations.ts`). Each look is built once and kept.
 */

import { BoneId, ClassLook, LayerId, View } from '../types';
import { animationsFor, walksFor, Gait, Melee, Motion } from './Animations';
import { spark } from './Bodies';
import { tint } from '../utils/Tint';

export type Parts = Partial<Record<LayerId, string>>;
export type Pivots = Partial<Record<BoneId, [number, number]>>;

/** What every creature look is made from. */
export interface Drawing {
    id: string;
    name: string;
    views: Record<View, Parts>;
    pivots: Record<View, Pivots>;
    melee: Melee;
    motion: Motion;
    /** Whether its magic shows standing — a wisp's light does. */
    glows?: boolean;
}

export const look = (d: Drawing): ClassLook => ({
    id: d.id,
    name: d.name,
    parts: d.views,
    pivots: d.pivots,
    glowsAtRest: d.glows ?? false,
    animations: animationsFor(d.melee, d.glows ?? false, d.motion),
    walks: walksFor(d.glows ?? false, d.motion)
});

export const DARK = '#1a1414';
export const BONE = '#f4ecd8';

/** A pair of eyes, or one, with a pupil and a glint unless they glow. */
export const eye = (x: number, y: number, colour: string, r = 0.9, glowing = false): string => glowing
    ? `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" fill="${colour}"/>`
    : `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r}" fill="${colour}"/>
       <circle cx="${x}" cy="${y}" r="${r * 0.5}" fill="${DARK}"/>
       <circle cx="${x + r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.25}" fill="#ffffff"/>`;

/**
 * The effects a creature makes, about the place they come from: its magic gathering at the mouth
 * (or its heart), a bite closing there, a burst from the middle of its body.
 */
export const effects = (magic: string, mouth: [number, number], centre: [number, number], biting: boolean): { parts: Parts; pivots: Pivots } => {
    const [mx, my] = mouth;
    const slash = biting
        ? `<path d="M${mx - 5.4} ${my - 1.6} Q${mx} ${my - 7} ${mx + 5.4} ${my - 1.6} Q${mx} ${my - 4.4} ${mx - 5.4} ${my - 1.6} Z" fill="#ffffff" opacity="0.9"/>
           <path d="M${mx - 5.4} ${my + 1.6} Q${mx} ${my + 7} ${mx + 5.4} ${my + 1.6} Q${mx} ${my + 4.4} ${mx - 5.4} ${my + 1.6} Z" fill="#ffffff" opacity="0.9"/>
           <path d="M${mx - 5.4} ${my - 1.6} Q${mx} ${my - 7} ${mx + 5.4} ${my - 1.6} M${mx - 5.4} ${my + 1.6} Q${mx} ${my + 7} ${mx + 5.4} ${my + 1.6}"
                 stroke="${magic}" stroke-width="0.6" fill="none"/>`
        : `${spark(mx, my, 3.4, '#ffffff')}${spark(mx, my, 1.6, magic)}`;
    return {
        parts: {
            glow: `<circle cx="${mx}" cy="${my}" r="3.2" fill="${magic}" opacity="0.45"/>`,
            sparkleA: spark(mx - 1.4, my - 2.2, 0.75),
            sparkleB: spark(mx + 1.5, my - 2.8, 0.6),
            slash,
            burst: `<circle cx="${centre[0]}" cy="${centre[1]}" r="6" fill="none" stroke="${magic}" stroke-width="1.2"/>
                    <circle cx="${centre[0]}" cy="${centre[1]}" r="4.2" fill="${magic}" opacity="0.18"/>`,
            /* What a spitter flings (`Animations.spit`): a glob, unseen until it is thrown. */
            arrow: `<circle cx="${mx}" cy="${my + 0.4}" r="1.1" fill="${magic}" opacity="0.9"/>
                    <circle cx="${mx - 0.8}" cy="${my - 0.6}" r="0.5" fill="${magic}" opacity="0.7"/>
                    <circle cx="${mx + 0.3}" cy="${my + 0.1}" r="0.4" fill="#ffffff" opacity="0.8"/>`
        },
        pivots: {
            glow: mouth, sparkleA: [mx - 1.4, my - 2.2], sparkleB: [mx + 1.5, my - 2.8], slash: mouth, burst: centre, arrow: mouth
        }
    };
};

/** A path turned left for right about the middle of the board. */
export const mirrorX = (d: string): string =>
    d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${32 - Number(x)} ${y}`);

/** A shadow on the ground, narrower in profile for a narrow thing. */
export const shadow = (cx: number, rx: number, ry = 1.8) =>
    `<ellipse cx="${cx}" cy="38.3" rx="${rx}" ry="${ry}" fill="#000000" opacity="0.28"/>`;

/* ==== Four legs ================================================================================ */

export type BeastHead = 'wolf' | 'bear' | 'boar' | 'rat' | 'cat' | 'owl' | 'lion' | 'eagle' | 'lizard' | 'toad' | 'bug' | 'centaur' | 'horse'
    | 'croc' | 'stag' | 'elephant' | 'rhino' | 'fox' | 'ape' | 'tortoise' | 'hare' | 'seal' | 'man';
export type BeastTail = 'bushy' | 'thin' | 'stub' | 'tuft' | 'lizard' | 'spiked' | 'feathers' | 'none'
    | 'hand' | 'serpent' | 'sting' | 'flipper';

/**
 * Markings over the coat: a tiger's **stripes**, a leopard's **spots**, a dragon's **scales**, a
 * skunk's white **blaze** down the back, a dark **dorsal** stripe along the spine, a raccoon-dog's
 * **mask** across the eyes, and a mammoth's **shag** hanging under it.
 */
export type Pattern = 'stripes' | 'spots' | 'scales' | 'blaze' | 'dorsal' | 'mask' | 'shag';

/** A person's face on a beast's body — a lamassu's, a sphinx's. */
export interface HumanFace {
    skin: string;
    hair: string;
    beard?: string;
    /** A lamassu's horned crown, or a pharaoh's striped headcloth. */
    headdress: 'horned' | 'nemes';
    headdressColour: string;
}

export interface Beast {
    coat: string;
    /** The belly, the muzzle, an owl's face. */
    light?: string;
    eyes: string;
    head: BeastHead;
    tail: BeastTail;
    horns?: string;
    mane?: string;
    wings?: string;
    /** A displacer beast's two whips from the shoulders. */
    tentacles?: string;
    /** A hydra's or a zmey's other heads, or Cerberus's: lizard, wolf, cat and lion heads. Five draws Tiamat's five (lizard only). */
    heads?: number;
    /** Spines down the back. */
    spines?: string;
    magic?: string;
    glowingEyes?: boolean;
    /** Short in the leg and broad: a toad, a bear. */
    squat?: boolean;
    /** Markings over the coat, in a colour of their own. */
    pattern?: { kind: Pattern; colour: string };
    /** More than one tail, fanned out behind: a nekomata's two, a kitsune's nine. */
    tails?: number;
    /** A shell over the back: a tortoise's dome. */
    shell?: string;
    /** Things growing on the shell — the zaratan carries a small wood about on its back. */
    growth?: string;
    /** A porcupine's quills, raised along the back. */
    quills?: string;
    /** One horn, a unicorn's or a karkadann's, in this colour. */
    horn?: string;
    /** Small antlers on a head that has none of its own — a jackalope's. */
    antlers?: string;
    /** Long fangs down past the jaw — a sabre-tooth's. */
    sabres?: boolean;
    /** Tusks, an elephant's or a bunyip's, in this colour. */
    tusks?: string;
    /** A tapir's short trunk rather than an elephant's long one. */
    shortTrunk?: boolean;
    /** The head carried high on a long neck: a sauropod's, a serpopard's. */
    longNeck?: boolean;
    /** Haunches lower than the shoulders, a hyena's slope. */
    slope?: boolean;
    /** With the `man` head: whose face, and what it wears. */
    human?: HumanFace;
    /** How it fights, travels and casts, where not as a beast does: a bite, a walk and a roar. */
    melee?: Melee;
    gait?: Gait;
    cast?: Motion['cast'];
    hover?: boolean;
    /** Whether its magic shows standing. */
    glows?: boolean;
}

interface HeadDrawing {
    front: { head: string; eyes: string; mouth: [number, number] };
    side: { head: string; eyes: string; mouth: [number, number] };
    back: string;
}

/** Each kind of head, from the front (centred near 16, 15), in profile (to the left) and behind. */
const beastHead = (b: Beast): HeadDrawing => {
    const coat = b.coat;
    const shade = tint(coat, -0.2);
    const light = b.light ?? tint(coat, 0.3);
    const e = (x: number, y: number, r = 0.9) => eye(x, y, b.eyes, r, b.glowingEyes);
    const nose = (x: number, y: number, rx = 1.2) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.7}" fill="${DARK}"/>`;
    const horns = b.horns ? {
        front: `<path d="M12 10.4 Q9.6 6.6 11 3.4 Q11.6 6.6 13.8 9.2 Z M20 10.4 Q22.4 6.6 21 3.4 Q20.4 6.6 18.2 9.2 Z" fill="${b.horns}"/>`,
        side: `<path d="M11.8 10.2 Q14.6 6 18.4 5.6 Q15.2 7.6 13.4 11.4 Z" fill="${b.horns}"/>`
    } : { front: '', side: '' };
    const neck = `<path d="M9 16.6 L14.6 13.6 L15.8 24.4 L8.6 24 Z" fill="${coat}"/>`;
    switch (b.head) {
        case 'wolf': case 'cat': case 'lion': {
            const cat = b.head !== 'wolf';
            const ears = cat
                ? `<path d="M10.8 12 L10.6 7.6 L14 10.2 Z M21.2 12 L21.4 7.6 L18 10.2 Z" fill="${coat}"/>
                   <path d="M11.4 11 L11.3 8.8 L13 10.2 Z M20.6 11 L20.7 8.8 L19 10.2 Z" fill="${shade}"/>`
                : `<path d="M10.6 12.6 L9.6 6.4 L13.8 10.4 Z M21.4 12.6 L22.4 6.4 L18.2 10.4 Z" fill="${coat}"/>
                   <path d="M11.2 11.6 L10.6 8.4 L12.8 10.6 Z M20.8 11.6 L21.4 8.4 L19.2 10.6 Z" fill="${shade}"/>`;
            const face = cat
                ? `<path d="M10.2 13.6 Q10.2 9.6 16 9.6 Q21.8 9.6 21.8 13.6 Q21.8 18.6 16 19.6 Q10.2 18.6 10.2 13.6 Z" fill="${coat}"/>
                   <ellipse cx="16" cy="17" rx="3" ry="2.2" fill="${light}"/>
                   ${nose(16, 15.8, 0.9)}
                   <path d="M16 16.4 L16 17.4 M14.6 18 Q16 18.8 17.4 18 M12.8 16.6 L9.6 16 M12.8 17.4 L9.8 17.8 M19.2 16.6 L22.4 16 M19.2 17.4 L22.2 17.8"
                         stroke="${DARK}" stroke-width="0.35" fill="none"/>`
                : `<path d="M10 13 Q10 9.4 16 9.4 Q22 9.4 22 13 Q22.4 17 19 19.4 L16 22.4 L13 19.4 Q9.6 17 10 13 Z" fill="${coat}"/>
                   <path d="M13.4 16.4 Q16 15.4 18.6 16.4 L17.6 20.6 Q16 22 14.4 20.6 Z" fill="${light}"/>
                   ${nose(16, 17.2)}
                   <path d="M16 18 L16 19.2 M14.8 19.8 Q16 20.6 17.2 19.8" stroke="${DARK}" stroke-width="0.45" fill="none"/>`;
            const sideFace = cat
                ? `<path d="M10.4 12 L11.4 7.6 L13.8 11.2 Z" fill="${coat}"/>
                   <path d="M14.4 14 Q14 10 9.6 10.2 Q6.6 10.6 5.8 13.6 L4.4 15.4 Q4.2 17 5.6 17.6 L9.4 18.6 Q13.4 18.8 14.6 16.6 Z" fill="${coat}"/>
                   <path d="M4.6 16.4 L9.2 18 L9.6 16.6 Z" fill="${light}"/>${nose(4.6, 14.8, 0.6)}`
                : `<path d="M10.4 12 L11.6 6.4 L13.8 11.2 Z" fill="${coat}"/>
                   <path d="M14 13.6 Q13.6 10.2 9.8 10.4 Q7 10.8 6.4 13.4 L2.2 15.6 Q1.6 17.4 3 18 L8.6 18.6 Q12.6 19 14.6 16.8 Z" fill="${coat}"/>
                   <path d="M3 18 L8.6 18.6 L9 17.2 L3.4 16.8 Z" fill="${light}"/>${nose(2.4, 15.8, 0.75)}`;
            const backHead = `${cat ? `<path d="M10.8 12 L10.6 7.6 L14 10.2 Z M21.2 12 L21.4 7.6 L18 10.2 Z" fill="${shade}"/>`
                : `<path d="M10.6 12.6 L9.6 6.4 L13.8 10.4 Z M21.4 12.6 L22.4 6.4 L18.2 10.4 Z" fill="${shade}"/>`}
                <path d="M10.4 15 Q10.4 9.6 16 9.6 Q21.6 9.6 21.6 15 Q19 18.4 16 18.4 Q13 18.4 10.4 15 Z" fill="${coat}"/>${horns.front}`;

            /*
             * More than one head — Cerberus's three — drawn as the hydra's are: a smaller head on a
             * neck either side and the middle one in front, each with its own eyes.
             */
            const many = Math.max(1, b.heads ?? 1);
            if (many > 1) {
                const at = (dx: number, dy: number, s: number, cx: number, cy: number, drawing: string) =>
                    `<g transform="translate(${dx} ${dy}) translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})">${drawing}</g>`;
                const frontOne = `${ears}${face}${horns.front}${e(13.6, 13.6)}${e(18.4, 13.6)}`;
                const sideOne = `${sideFace}${horns.side}${e(8.2, 13.2, 0.8)}`;
                const necks = `<path d="M9 23 Q7 18 9 13 M23 23 Q25 18 23 13" stroke="${coat}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
                return {
                    front: {
                        head: `${necks}${at(-7, -2, 0.7, 16, 15, frontOne)}${at(7, -2, 0.7, 16, 15, frontOne)}${at(0, 0, 0.88, 16, 15, frontOne)}`,
                        eyes: '', mouth: [16, 18.6]
                    },
                    side: {
                        head: `<path d="M15 24 Q9 18 11 11 M15 24 Q14 16 18 10" stroke="${coat}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
                            ${at(3, -6, 0.68, 9, 14, sideOne)}${at(9, -8, 0.62, 9, 14, sideOne)}${neck}${at(0, 0, 0.9, 9, 14, sideOne)}`,
                        eyes: '', mouth: cat ? [5, 17] : [3.4, 17.4]
                    },
                    back: `${necks}${at(-7, -2, 0.7, 16, 15, backHead)}${at(7, -2, 0.7, 16, 15, backHead)}${backHead}`
                };
            }

            return {
                front: { head: `${ears}${face}${horns.front}`, eyes: `${e(13.6, 13.6)}${e(18.4, 13.6)}`, mouth: [16, 19] },
                side: { head: `${neck}${sideFace}${horns.side}`, eyes: e(8.2, 13.2, 0.8), mouth: cat ? [5, 17] : [3.4, 17.4] },
                back: backHead
            };
        }
        case 'horse': {
            /*
             * A long face, ears up and a forelock, for a kelpie and anything else that comes as a
             * horse. In profile the muzzle runs well out ahead of the eye; the mane, in the beast's
             * `mane` colour or a shade of its coat, runs down the back of the neck.
             */
            const mane = b.mane ?? shade;
            const ears = `<path d="M12.4 9.4 L11.8 5.2 L14 8.4 Z M19.6 9.4 L20.2 5.2 L18 8.4 Z" fill="${coat}"/>`;
            return {
                front: {
                    head: `${ears}<path d="M12 10.6 Q12 7.8 16 7.8 Q20 7.8 20 10.6 L18.8 20.4 Q16 22.2 13.2 20.4 Z" fill="${coat}"/>
                        <path d="M13.4 17.4 Q16 16.4 18.6 17.4 L18.4 20.4 Q16 21.8 13.6 20.4 Z" fill="${light}"/>
                        ${nose(14.8, 19.6, 0.55)}${nose(17.2, 19.6, 0.55)}
                        <path d="M14 8 Q16 6.2 18 8 L17 11.2 L16 9.8 L15 11.2 Z" fill="${mane}"/>${horns.front}`,
                    eyes: `${e(13.6, 12.6, 0.8)}${e(18.4, 12.6, 0.8)}`, mouth: [16, 20.4]
                },
                side: {
                    head: `${neck}<path d="M12.6 9.6 L12.6 5.2 L14.6 9 Z" fill="${coat}"/>
                        <path d="M14.6 12.6 Q14 9.2 10.6 9.4 Q8.4 9.8 7.4 11.6 L2.6 15.6 Q1.6 17.6 3 18.4 L8 18.8 Q13.4 18.6 14.6 15.6 Z" fill="${coat}"/>
                        <path d="M3 18.4 L8 18.8 L8.2 17.4 L3.2 17.2 Z" fill="${light}"/>${nose(2.8, 16.4, 0.6)}
                        <path d="M13.6 9.4 Q16.6 12 15.6 20.6 L13.8 20 Q14.8 14 12.4 10.4 Z" fill="${mane}"/>${horns.side}`,
                    eyes: e(8.8, 12.4, 0.75), mouth: [3.2, 17.6]
                },
                back: `${ears}<path d="M12.2 15 Q12 8.6 16 8.6 Q20 8.6 19.8 15 Q16 17.6 12.2 15 Z" fill="${coat}"/>
                    <path d="M15 8.6 L17 8.6 L16.8 17 L15.2 17 Z" fill="${mane}"/>${horns.front}`
            };
        }
        case 'bear': case 'owl': {
            const owl = b.head === 'owl';
            const ears = owl
                ? `<path d="M10.6 11 L10 6.4 L13 9.4 Z M21.4 11 L22 6.4 L19 9.4 Z" fill="${shade}"/>`
                : `<circle cx="11" cy="10" r="2" fill="${coat}"/><circle cx="21" cy="10" r="2" fill="${coat}"/>
                   <circle cx="11" cy="10" r="1" fill="${shade}"/><circle cx="21" cy="10" r="1" fill="${shade}"/>`;
            const face = owl
                ? `<circle cx="16" cy="14.4" r="6.4" fill="${coat}"/>
                   <ellipse cx="13.6" cy="14" rx="2.8" ry="3" fill="${light}"/><ellipse cx="18.4" cy="14" rx="2.8" ry="3" fill="${light}"/>
                   <path d="M14.8 15.6 L16 19.4 L17.2 15.6 Z" fill="#d4a72c"/>`
                : `<circle cx="16" cy="14.6" r="6.4" fill="${coat}"/>
                   <ellipse cx="16" cy="17.4" rx="3.2" ry="2.4" fill="${light}"/>${nose(16, 16.4)}
                   <path d="M14.8 18.6 Q16 19.4 17.2 18.6" stroke="${DARK}" stroke-width="0.45" fill="none"/>`;
            const sideFace = owl
                ? `<path d="M11.4 10.4 L11.6 6 L14 9.8 Z" fill="${shade}"/>
                   <circle cx="10.4" cy="14" r="5.6" fill="${coat}"/><ellipse cx="7.6" cy="14" rx="2.4" ry="3.2" fill="${light}"/>
                   <path d="M5.4 14.6 L3 16 Q3.6 17.8 5.6 17.4 Z" fill="#d4a72c"/>`
                : `<circle cx="12.6" cy="10.4" r="1.8" fill="${coat}"/>
                   <circle cx="10.4" cy="14.2" r="5.4" fill="${coat}"/>
                   <path d="M6 13.4 L3 15 Q2.8 17.4 4.6 17.8 L8.6 18 Z" fill="${light}"/>${nose(3.4, 15.2, 0.75)}`;
            return {
                front: { head: `${ears}${face}${horns.front}`, eyes: owl ? `${e(13.6, 13.8, 1.3)}${e(18.4, 13.8, 1.3)}` : `${e(13.6, 13.2, 0.75)}${e(18.4, 13.2, 0.75)}`, mouth: [16, 18.6] },
                side: { head: `${neck}${sideFace}`, eyes: owl ? e(7.6, 13.6, 1.1) : e(8.4, 12.8, 0.7), mouth: [4, 17] },
                back: `${ears}<circle cx="16" cy="14.4" r="6" fill="${coat}"/>`
            };
        }
        case 'boar': case 'rat': {
            const boar = b.head === 'boar';
            const ears = boar
                ? `<path d="M10.8 11.6 L9.4 7.4 L13.2 9.8 Z M21.2 11.6 L22.6 7.4 L18.8 9.8 Z" fill="${shade}"/>`
                : `<circle cx="10.6" cy="9.8" r="2.6" fill="${coat}"/><circle cx="21.4" cy="9.8" r="2.6" fill="${coat}"/>
                   <circle cx="10.6" cy="9.8" r="1.5" fill="#e8a0a0"/><circle cx="21.4" cy="9.8" r="1.5" fill="#e8a0a0"/>`;
            const face = boar
                ? `<path d="M10.4 12.6 Q10.6 9.4 16 9.4 Q21.4 9.4 21.6 12.6 L20 18.6 Q16 20.6 12 18.6 Z" fill="${coat}"/>
                   <ellipse cx="16" cy="18" rx="3" ry="2.2" fill="${light}"/>
                   <ellipse cx="15" cy="18" rx="0.5" ry="0.7" fill="${DARK}"/><ellipse cx="17" cy="18" rx="0.5" ry="0.7" fill="${DARK}"/>
                   <path d="M12.8 18.6 Q11.6 17 12 15.4 Q12.8 17 13.8 17.6 Z M19.2 18.6 Q20.4 17 20 15.4 Q19.2 17 18.2 17.6 Z" fill="${BONE}"/>
                   <path d="M14 9.4 L15 7.2 L16 9 L17 7.2 L18 9.4" fill="${shade}"/>`
                : `<path d="M11 12.6 Q11 9.6 16 9.6 Q21 9.6 21 12.6 Q20 17 16 20 Q12 17 11 12.6 Z" fill="${coat}"/>
                   ${nose(16, 19.2, 0.7)}
                   <path d="M14.6 17.4 L10.6 16.6 M14.6 18.2 L10.8 18.8 M17.4 17.4 L21.4 16.6 M17.4 18.2 L21.2 18.8" stroke="${DARK}" stroke-width="0.3"/>
                   <path d="M15.4 19.8 L15.6 20.8 L16 20 L16.4 20.8 L16.6 19.8" fill="${BONE}"/>`;
            const sideFace = boar
                ? `<path d="M12 10.6 L13.4 7 L14.6 11 Z" fill="${shade}"/>
                   <path d="M14.4 12.6 Q13 9.8 9.6 10.4 L3 14 Q2.4 16.6 3.4 17.8 L9.4 18.8 Q13.6 18.6 14.6 16 Z" fill="${coat}"/>
                   <ellipse cx="2.9" cy="15.9" rx="0.8" ry="1.6" fill="${light}"/>
                   <path d="M5.6 17.6 Q4.4 15.6 5.4 14 Q5.6 16.2 6.8 17 Z" fill="${BONE}"/>`
                : `<circle cx="13" cy="10" r="2.4" fill="${coat}"/><circle cx="13" cy="10" r="1.3" fill="#e8a0a0"/>
                   <path d="M14.4 12.6 Q13.4 10.2 10 10.8 L3.4 15.4 Q3.4 16.8 4.8 17 L10 18 Q13.6 17.6 14.6 15.4 Z" fill="${coat}"/>
                   ${nose(3.4, 15.6, 0.5)}<path d="M5.4 15.6 L2.6 14.6 M5.4 16.2 L2.8 16.8" stroke="${DARK}" stroke-width="0.3"/>`;
            return {
                front: { head: `${ears}${face}${horns.front}`, eyes: `${e(13.6, 13.2, 0.7)}${e(18.4, 13.2, 0.7)}`, mouth: [16, 18.8] },
                side: { head: `${neck}${sideFace}`, eyes: e(8.6, 12.8, 0.65), mouth: [3.6, 16.8] },
                back: `${ears}<path d="M10.8 15 Q10.6 9.6 16 9.6 Q21.4 9.6 21.2 15 Q16 18.4 10.8 15 Z" fill="${coat}"/>`
            };
        }
        case 'eagle': {
            const beak = '#e0b030';
            return {
                front: {
                    head: `<path d="M10.4 13 Q10.4 8.6 16 8.6 Q21.6 8.6 21.6 13 Q21.4 17.4 16 18.4 Q10.6 17.4 10.4 13 Z" fill="${light}"/>
                        <path d="M14.4 14.6 L16 20.6 L17.6 14.6 Q16 13.6 14.4 14.6 Z" fill="${beak}"/>
                        <path d="M10.6 11 L8.6 9 L11.2 9.6 M21.4 11 L23.4 9 L20.8 9.6" stroke="${light}" stroke-width="1"/>`,
                    eyes: `${e(13.4, 12.6, 0.85)}${e(18.6, 12.6, 0.85)}`, mouth: [16, 18]
                },
                side: {
                    head: `<path d="M9 16.6 L14.6 13.6 L15.8 24.4 L8.6 24 Z" fill="${light}"/>
                        <circle cx="10.6" cy="13" r="5" fill="${light}"/>
                        <path d="M6 12.4 L2.4 14 Q2.2 16.6 4 16.4 L6.8 15.4 Z" fill="${beak}"/>
                        <path d="M14.6 10.6 L18 9 L15.6 12.2" fill="${light}"/>`,
                    eyes: e(8.4, 12, 0.8), mouth: [3.6, 15]
                },
                back: `<path d="M10.6 14.6 Q10.4 8.8 16 8.8 Q21.6 8.8 21.4 14.6 Q16 18 10.6 14.6 Z" fill="${light}"/>`
            };
        }
        case 'lizard': {
            const many = Math.max(1, b.heads ?? 1);
            const frontHead = (dx: number, dy: number, s: number) => `<g transform="translate(${dx} ${dy}) translate(16 15) scale(${s}) translate(-16 -15)">
                <path d="M10.6 12 Q10.6 8.6 16 8.6 Q21.4 8.6 21.4 12 L20.4 18.6 Q16 20.8 11.6 18.6 Z" fill="${coat}"/>
                <path d="M12.6 16.6 Q16 15.6 19.4 16.6 L18.8 19.2 Q16 20.6 13.2 19.2 Z" fill="${light}"/>
                <circle cx="14.8" cy="17" r="0.4" fill="${DARK}"/><circle cx="17.2" cy="17" r="0.4" fill="${DARK}"/>
                <path d="M13 18.6 L13.6 19.6 L14.2 18.8 L14.8 19.8 L15.4 19 M16.6 19 L17.2 19.8 L17.8 18.8 L18.4 19.6 L19 18.6" stroke="${BONE}" stroke-width="0.35" fill="none"/>
                ${horns.front}${eye(13.6, 12.8, b.eyes, 0.85, true)}${eye(18.4, 12.8, b.eyes, 0.85, true)}
                <path d="M13.6 12.2 L13.6 13.4 M18.4 12.2 L18.4 13.4" stroke="${DARK}" stroke-width="0.35"/></g>`;
            const sideHead = (dx: number, dy: number, s: number) => `<g transform="translate(${dx} ${dy}) translate(9 14) scale(${s}) translate(-9 -14)">
                <path d="M14.4 12.6 Q13.6 9.6 9.8 9.8 L2.4 13 Q1.4 15.6 2.6 16.8 L9.4 18 Q13.6 18 14.6 15.8 Z" fill="${coat}"/>
                <path d="M2.6 16.8 L9.4 18 L9.8 16.6 L2.8 15.6 Z" fill="${light}"/>
                <path d="M3 15.8 L3.6 16.8 L4.2 15.9 L4.8 17 L5.4 16" stroke="${BONE}" stroke-width="0.35" fill="none"/>
                ${horns.side}${eye(8, 12.4, b.eyes, 0.8, true)}</g>`;
            /* Five heads — Tiamat's — fan out on two more necks beyond the hydra's three. */
            const five = many >= 5;
            const necks = many > 1
                ? `<path d="M8 22 Q6 16 9 12 M24 22 Q26 16 23 12${five ? ' M10 23 Q4 20 2 15 M22 23 Q28 20 30 15' : ''}" stroke="${coat}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`
                : '';
            return {
                front: {
                    head: many > 1
                        ? `${necks}${five ? `${frontHead(-13, 0, 0.6)}${frontHead(13, 0, 0.6)}` : ''}${frontHead(-7, -3, 0.7)}${frontHead(7, -3, 0.7)}${frontHead(0, 0, 0.85)}`
                        : frontHead(0, 0, 1),
                    eyes: '', mouth: [16, 18.6]
                },
                side: {
                    head: many > 1
                        ? `<path d="M15 24 Q8 18 10 10 M15 24 Q14 16 18 9${five ? ' M15 24 Q20 16 24 10 M15 24 Q6 22 4 17' : ''}" stroke="${coat}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
                           ${five ? `${sideHead(14, -9, 0.6)}${sideHead(-3, 2, 0.6)}` : ''}${sideHead(2, -6, 0.7)}${sideHead(8, -8, 0.65)}${neck}${sideHead(0, 0, 0.9)}`
                        : `${neck}${sideHead(0, 0, 1)}`,
                    eyes: '', mouth: [3, 16.4]
                },
                back: `${many > 1 ? necks : ''}<path d="M10.8 15 Q10.6 9 16 9 Q21.4 9 21.2 15 Q16 18.6 10.8 15 Z" fill="${coat}"/>${horns.front}
                    ${b.spines ? `<path d="M16 9.4 L15 11 L16 11.6 L15 13.2 L16 13.8 L15 15.4 L16 16.6 L17 15.4 L16 13.8 L17 13.2 L16 11.6 L17 11 Z" fill="${b.spines}"/>` : ''}`
            };
        }
        case 'toad': return {
            front: {
                head: `<path d="M8.6 17.6 Q8.4 11.4 16 11.4 Q23.6 11.4 23.4 17.6 Q16 21.4 8.6 17.6 Z" fill="${coat}"/>
                    <circle cx="12" cy="11.6" r="2.4" fill="${coat}"/><circle cx="20" cy="11.6" r="2.4" fill="${coat}"/>
                    <path d="M9.6 17.6 Q16 20.4 22.4 17.6" stroke="${DARK}" stroke-width="0.6" fill="none"/>
                    <path d="M11 15.4 Q12.4 16 13.4 15.2 M18.6 15.2 Q19.6 16 21 15.4" stroke="${shade}" stroke-width="0.5" fill="none"/>`,
                eyes: `${eye(12, 11.4, b.eyes, 1.3)}${eye(20, 11.4, b.eyes, 1.3)}`, mouth: [16, 18.6]
            },
            side: {
                head: `<path d="M14.6 13 Q12 11 8 12 Q3.6 13.4 3.4 16.6 Q4.6 19.6 9 19.6 L15 20 Z" fill="${coat}"/>
                    <circle cx="9.4" cy="12.2" r="2.4" fill="${coat}"/>
                    <path d="M4 17.4 Q8 18.8 12.4 18" stroke="${DARK}" stroke-width="0.6" fill="none"/>`,
                eyes: eye(9.2, 11.8, b.eyes, 1.2), mouth: [5, 18]
            },
            back: `<path d="M9 17.6 Q8.8 11.8 16 11.8 Q23.2 11.8 23 17.6 Q16 20.4 9 17.6 Z" fill="${coat}"/>
                <circle cx="12" cy="11.8" r="2.3" fill="${coat}"/><circle cx="20" cy="11.8" r="2.3" fill="${coat}"/>`
        };
        case 'bug': return {
            front: {
                head: `<path d="M12.6 10.6 Q10 6 8.4 4.4 M19.4 10.6 Q22 6 23.6 4.4" stroke="${shade}" stroke-width="0.6" fill="none"/>
                    <ellipse cx="16" cy="14.6" rx="5.6" ry="4.6" fill="${coat}"/>
                    <path d="M12.4 17.6 Q10.4 20.6 13.4 21.6 Q12.6 19.6 14.2 18.4 Z M19.6 17.6 Q21.6 20.6 18.6 21.6 Q19.4 19.6 17.8 18.4 Z" fill="${DARK}"/>
                    <path d="M11 13 Q16 11 21 13" stroke="${shade}" stroke-width="0.5" fill="none"/>`,
                eyes: `${eye(13.4, 13.6, b.eyes, 1.1, true)}${eye(18.6, 13.6, b.eyes, 1.1, true)}`, mouth: [16, 19.4]
            },
            side: {
                head: `<path d="M10 11 Q7 6 4.4 4.4" stroke="${shade}" stroke-width="0.6" fill="none"/>
                    ${neck}<ellipse cx="9.4" cy="14.6" rx="5" ry="4.2" fill="${coat}"/>
                    <path d="M5 16.6 Q2.4 18.2 3.6 20 Q4.4 18.6 6.2 18.2 Z" fill="${DARK}"/>`,
                eyes: eye(8, 13.4, b.eyes, 1, true), mouth: [4, 18]
            },
            back: `<path d="M12.6 10.6 Q10 6 8.4 4.4 M19.4 10.6 Q22 6 23.6 4.4" stroke="${shade}" stroke-width="0.6" fill="none"/>
                <ellipse cx="16" cy="14.6" rx="5.4" ry="4.4" fill="${coat}"/>`
        };
        case 'centaur': {
            const skin = '#d9a877';
            const hair = '#4a3020';
            return {
                front: {
                    head: `<path d="M12.2 22 L12.6 14.6 Q16 13 19.4 14.6 L19.8 22 Z" fill="#6b4423"/>
                        <path d="M12.6 15 L10.6 21.4 L12 21.8 L13.4 16.6 Z M19.4 15 L21.4 21.4 L20 21.8 L18.6 16.6 Z" fill="${skin}"/>
                        <rect x="14.8" y="11.4" width="2.4" height="3" fill="${skin}"/>
                        <circle cx="16" cy="8.4" r="4.2" fill="${skin}"/>
                        <path d="M11.8 8.4 Q12 3.8 16 3.8 Q20 3.8 20.2 8.4 Q18.4 6.4 16 6.6 Q13.6 6.4 11.8 8.4 Z" fill="${hair}"/>
                        <path d="M13.2 10 Q16 14.6 18.8 10 Q16 11.6 13.2 10 Z" fill="${hair}"/>
                        <path d="M21.4 21.6 L22.4 4.6" stroke="#7a5230" stroke-width="0.8"/><path d="M22.4 2.6 L23.2 5 L21.6 5 Z" fill="#cfd6dc"/>`,
                    eyes: `${eye(14.6, 8.4, '#2a1b10', 0.55)}${eye(17.4, 8.4, '#2a1b10', 0.55)}`, mouth: [16, 10.6]
                },
                side: {
                    head: `<path d="M7.6 23.6 L8.4 14.6 Q10.6 13.4 12.6 14.6 L13 23.6 Z" fill="#6b4423"/>
                        <path d="M9.6 15 L6.6 20.6 L7.8 21.2 L10.8 16.6 Z" fill="${skin}"/>
                        <rect x="9.4" y="11.4" width="2.2" height="3" fill="${skin}"/>
                        <circle cx="10.4" cy="8.4" r="4" fill="${skin}"/>
                        <path d="M8 6.6 Q9.4 4 12.4 4.4 Q14.8 5.6 14.2 9.4 Q13 7.4 10.4 6.8 Z" fill="${hair}"/>
                        <path d="M6.6 21 L5 4.6" stroke="#7a5230" stroke-width="0.8"/><path d="M5 2.6 L5.8 5 L4.2 5 Z" fill="#cfd6dc"/>`,
                    eyes: eye(8, 8.2, '#2a1b10', 0.5), mouth: [7, 10]
                },
                back: `<path d="M12.2 22 L12.6 14.6 Q16 13 19.4 14.6 L19.8 22 Z" fill="#6b4423"/>
                    <circle cx="16" cy="8.4" r="4.2" fill="${hair}"/>`
            };
        }
        case 'croc': {
            /* A long, flat, toothed jaw, the eyes up on ridges, the nostrils at the tip. */
            const ridge = (x: number, y: number) => `<ellipse cx="${x}" cy="${y}" rx="1.8" ry="1.3" fill="${shade}"/>`;
            return {
                front: {
                    head: `<path d="M9.4 15 Q9.4 10.6 16 10.6 Q22.6 10.6 22.6 15 L21.4 20.4 Q16 22.2 10.6 20.4 Z" fill="${coat}"/>
                        <path d="M11.6 19.6 Q16 21.4 20.4 19.6 L20 18.2 Q16 19.6 12 18.2 Z" fill="${light}"/>
                        <path d="M11.8 18.3 L12.4 19.3 L13 18.6 L13.6 19.6 L14.2 18.9 L14.8 19.9 L15.4 19.1 L16 20 L16.6 19.1 L17.2 19.9 L17.8 18.9 L18.4 19.6 L19 18.6 L19.6 19.3 L20.2 18.3"
                              stroke="${BONE}" stroke-width="0.4" fill="none"/>
                        <circle cx="14.8" cy="20.6" r="0.35" fill="${DARK}"/><circle cx="17.2" cy="20.6" r="0.35" fill="${DARK}"/>
                        ${ridge(12.6, 11.6)}${ridge(19.4, 11.6)}
                        <path d="M13 14.6 L14 15.4 L15 14.6 M17 14.6 L18 15.4 L19 14.6" stroke="${shade}" stroke-width="0.4" fill="none"/>`,
                    eyes: `${eye(12.6, 11.3, b.eyes, 0.75, true)}${eye(19.4, 11.3, b.eyes, 0.75, true)}
                        <path d="M12.6 10.8 L12.6 11.8 M19.4 10.8 L19.4 11.8" stroke="${DARK}" stroke-width="0.3"/>`,
                    mouth: [16, 20]
                },
                side: {
                    head: `${neck}<path d="M14.8 12.6 Q14 10 10.6 10.2 L1 13.4 Q0 15.4 1.2 16.6 L10.4 17.8 Q14 17.6 14.8 15.6 Z" fill="${coat}"/>
                        <path d="M1.2 16.6 L10.4 17.8 L10.6 16.6 L1.4 15.6 Z" fill="${light}"/>
                        <path d="M1.6 15.4 L2.2 16.2 L2.8 15.5 L3.4 16.3 L4 15.6 L4.6 16.4 L5.2 15.7 L5.8 16.5 L6.4 15.8 L7 16.5 L7.6 15.9" stroke="${BONE}" stroke-width="0.4" fill="none"/>
                        ${ridge(10.2, 10.6)}<circle cx="1.4" cy="13.5" r="0.55" fill="${shade}"/>`,
                    eyes: eye(10.2, 10.3, b.eyes, 0.7, true), mouth: [2.4, 15.8]
                },
                back: `<path d="M10 16 Q9.8 10.6 16 10.6 Q22.2 10.6 22 16 Q16 19 10 16 Z" fill="${coat}"/>${ridge(12.6, 11.6)}${ridge(19.4, 11.6)}
                    <path d="M14.4 13 L16 12 L17.6 13 M14.4 15 L16 14 L17.6 15" stroke="${shade}" stroke-width="0.5" fill="none"/>`
            };
        }
        case 'stag': {
            /* A deer's long face, its ears out to the sides, and antlers in the `horns` colour. */
            const antler = b.horns ?? '#c8b48a';
            const tines = 'M13.6 9 Q12.4 5.6 9 3.6 M11.6 6.2 Q10 6.4 8.6 7.4 M12.6 7.6 Q11.6 4.6 12.8 2.4 M10.2 4.6 Q9.6 2.6 10.6 1.4';
            const antlers = `<path d="${tines} ${mirrorX(tines)}" stroke="${antler}" stroke-width="0.9" fill="none" stroke-linecap="round"/>`;
            const ears = `<path d="M12.4 11 L7.6 9.4 Q8.4 12.2 12.4 12.4 Z M19.6 11 L24.4 9.4 Q23.6 12.2 19.6 12.4 Z" fill="${coat}"/>
                <path d="M11.8 11.2 L9 10.2 Q9.6 11.8 11.8 11.8 Z M20.2 11.2 L23 10.2 Q22.4 11.8 20.2 11.8 Z" fill="${shade}"/>`;
            return {
                front: {
                    head: `${antlers}${ears}<path d="M12.2 11.4 Q12.4 8.4 16 8.4 Q19.6 8.4 19.8 11.4 L18.2 19.6 Q16 21.2 13.8 19.6 Z" fill="${coat}"/>
                        <path d="M14 17 Q16 16.2 18 17 L17.6 19.8 Q16 21 14.4 19.8 Z" fill="${light}"/>${nose(16, 19.6, 0.8)}`,
                    eyes: `${e(13.8, 12.6, 0.75)}${e(18.2, 12.6, 0.75)}`, mouth: [16, 20]
                },
                side: {
                    head: `${neck}<path d="M12 9.4 Q12.6 5.4 16.2 3 M13 6.8 Q11.6 5.6 11.2 4 M14.6 4.6 Q14.4 2.6 15.4 1.2 M15 3.8 Q17.4 3.6 18.6 2.4"
                              stroke="${antler}" stroke-width="0.9" fill="none" stroke-linecap="round"/>
                        <path d="M14.6 12.4 Q13.8 9.6 10.6 9.8 Q8.2 10.2 7.2 12 L2.8 15.4 Q2.2 17.2 3.6 17.8 L8.4 18.2 Q13 18.2 14.6 15.8 Z" fill="${coat}"/>
                        <path d="M12.8 10.2 L17.4 8.4 Q16.4 11 13.6 11.6 Z" fill="${coat}"/>
                        <path d="M3.6 17.8 L8.4 18.2 L8.6 16.8 L3.4 16.4 Z" fill="${light}"/>${nose(2.8, 15.8, 0.6)}`,
                    eyes: e(9.6, 12.2, 0.7), mouth: [3, 17]
                },
                back: `${antlers}${ears}<path d="M12.2 15 Q12 8.6 16 8.6 Q20 8.6 19.8 15 Q16 17.6 12.2 15 Z" fill="${coat}"/>`
            };
        }
        case 'elephant': {
            /* Ears like sails and a trunk — an elephant's to the knees, or a tapir's short one — and tusks. */
            const short = b.shortTrunk ?? false;
            const tusk = b.tusks ?? (short ? null : BONE);
            const earR = short ? [2.6, 2.8] : [4.2, 5.2];
            return {
                front: {
                    head: `<ellipse cx="${short ? 11 : 9.2}" cy="13.6" rx="${earR[0]}" ry="${earR[1]}" fill="${shade}"/>
                        <ellipse cx="${short ? 21 : 22.8}" cy="13.6" rx="${earR[0]}" ry="${earR[1]}" fill="${shade}"/>
                        <path d="M10.6 13 Q10.6 7.6 16 7.6 Q21.4 7.6 21.4 13 Q21.2 17 18.4 18.4 L13.6 18.4 Q10.8 17 10.6 13 Z" fill="${coat}"/>
                        ${short
                            ? `<path d="M14.6 16 Q14.4 19 15 20.6 Q16 21.4 17 20.6 Q17.6 19 17.4 16 Z" fill="${coat}"/>`
                            : `<path d="M14.4 16 Q14 21.4 14.6 25.4 Q15.2 27 16.6 26.4 Q16 24 16.4 21 Q17.8 18 17.6 16 Z" fill="${coat}"/>
                               <path d="M14.6 19 L17 19 M14.6 21 L16.6 21 M14.8 23 L16.4 23" stroke="${shade}" stroke-width="0.35"/>`}
                        ${tusk ? `<path d="M13.8 17.4 Q10.4 20.6 11.4 24.8 Q12.2 21.6 14.8 18.8 Z M18.2 17.4 Q21.6 20.6 20.6 24.8 Q19.8 21.6 17.2 18.8 Z" fill="${tusk}"/>` : ''}`,
                    eyes: `${e(13.4, 12.6, 0.6)}${e(18.6, 12.6, 0.6)}`, mouth: [16, short ? 20.4 : 24.4]
                },
                side: {
                    head: `${neck}<circle cx="11" cy="12.6" r="5.6" fill="${coat}"/>
                        <path d="M12.6 9.4 Q${short ? '15.6 9.6 15.2 13.4 Q14.4 15.4 12.8 14.6' : '18.4 9 17.4 15.6 Q15.6 18.4 12.8 16.6'} Z" fill="${shade}"/>
                        ${short
                            ? `<path d="M6.6 13.4 Q4.2 14.8 3.6 17.2 Q4.4 18.4 5.4 17.6 Q6.8 16.4 8.6 16.4 Z" fill="${coat}"/>`
                            : `<path d="M6.6 13.6 Q3.4 16 3.2 22 Q3.4 24.4 5 24 Q4.8 20 7.4 17.4 Q9 16.6 9.4 15.6 Z" fill="${coat}"/>`}
                        ${tusk ? `<path d="M8 16.2 Q5 18.6 3 16.4 Q5.6 17 7.6 15.2 Z" fill="${tusk}"/>` : ''}`,
                    eyes: e(8.6, 11.6, 0.55), mouth: short ? [4.4, 17.6] : [4.2, 23.6]
                },
                back: `<ellipse cx="${short ? 11 : 9.2}" cy="13.6" rx="${earR[0]}" ry="${earR[1]}" fill="${shade}"/>
                    <ellipse cx="${short ? 21 : 22.8}" cy="13.6" rx="${earR[0]}" ry="${earR[1]}" fill="${shade}"/>
                    <circle cx="16" cy="12.6" r="5.6" fill="${coat}"/>`
            };
        }
        case 'rhino': {
            /* A broad, folded head and a great horn up from the nose — in `horn`'s colour. */
            const horn = b.horn ?? '#d8ccb0';
            return {
                front: {
                    head: `<path d="M11.2 10.6 L9.8 6.8 L12.8 9.2 Z M20.8 10.6 L22.2 6.8 L19.2 9.2 Z" fill="${coat}"/>
                        <path d="M10.4 12.4 Q10.6 8.8 16 8.8 Q21.4 8.8 21.6 12.4 L20.6 18.6 Q16 21 11.4 18.6 Z" fill="${coat}"/>
                        <path d="M11 15 Q12.4 16 12 17.6 M21 15 Q19.6 16 20 17.6" stroke="${shade}" stroke-width="0.5" fill="none"/>
                        <path d="M14.2 18.4 Q14.8 12.4 16 7.6 Q17.2 12.4 17.8 18.4 Z" fill="${horn}"/>
                        <path d="M15 15 Q16 14.4 17 15 M15.2 12.4 Q16 11.9 16.8 12.4" stroke="${tint(horn, -0.25)}" stroke-width="0.35" fill="none"/>
                        <circle cx="14.6" cy="19.4" r="0.4" fill="${DARK}"/><circle cx="17.4" cy="19.4" r="0.4" fill="${DARK}"/>`,
                    eyes: `${e(12.4, 13, 0.6)}${e(19.6, 13, 0.6)}`, mouth: [16, 20]
                },
                side: {
                    head: `${neck}<path d="M14.6 12.4 Q13.6 9.6 10 9.8 L3.6 12.8 Q2.2 15.8 3.6 17.6 L9.8 18.6 Q13.8 18.4 14.6 15.8 Z" fill="${coat}"/>
                        <path d="M3.2 13.4 Q1.6 9.2 2.8 5 Q4.6 9 6.6 12.4 Z" fill="${horn}"/><path d="M7.4 11.4 L7.8 8.6 L9.2 11 Z" fill="${horn}"/>
                        <path d="M12.6 10 L13.6 6.4 L14.8 10.4 Z" fill="${coat}"/>
                        <path d="M10.6 13.4 Q11.6 15 10.8 17" stroke="${shade}" stroke-width="0.5" fill="none"/>`,
                    eyes: e(9.4, 12.6, 0.55), mouth: [3.4, 16.8]
                },
                back: `<path d="M11.2 10.6 L9.8 6.8 L12.8 9.2 Z M20.8 10.6 L22.2 6.8 L19.2 9.2 Z" fill="${coat}"/>
                    <path d="M10.8 15.4 Q10.6 9 16 9 Q21.4 9 21.2 15.4 Q16 18.6 10.8 15.4 Z" fill="${coat}"/>`
            };
        }
        case 'fox': {
            /* Tall ears, a narrow muzzle and white cheeks. */
            const ears = `<path d="M10.8 12 L9.4 4.6 L14.2 9.6 Z M21.2 12 L22.6 4.6 L17.8 9.6 Z" fill="${coat}"/>
                <path d="M11.4 11 L10.6 6.6 L13.2 9.6 Z M20.6 11 L21.4 6.6 L18.8 9.6 Z" fill="${shade}"/>`;
            return {
                front: {
                    head: `${ears}<path d="M10 12.8 Q10 9.6 16 9.6 Q22 9.6 22 12.8 Q21.8 15.4 18.6 17.8 L16 21 L13.4 17.8 Q10.2 15.4 10 12.8 Z" fill="${coat}"/>
                        <path d="M10.2 13.4 Q12.4 17.4 16 21 Q14.8 16.2 10.2 13.4 Z M21.8 13.4 Q19.6 17.4 16 21 Q17.2 16.2 21.8 13.4 Z" fill="${light}"/>
                        ${nose(16, 20.3, 0.7)}`,
                    eyes: `${e(13.6, 13.2, 0.7)}${e(18.4, 13.2, 0.7)}`, mouth: [16, 20.6]
                },
                side: {
                    head: `${neck}<path d="M10.4 11.4 L11 4.6 L13.8 10.6 Z" fill="${coat}"/>
                        <path d="M14.4 13.4 Q14 10 10 10.2 Q7.4 10.6 6.6 12.6 L1.4 15.6 Q1.2 17 2.6 17.2 L8.4 18.2 Q12.8 18.6 14.6 16.4 Z" fill="${coat}"/>
                        <path d="M2.6 17.2 L8.4 18.2 Q10 16.4 8.6 15.6 L2 15.8 Z" fill="${light}"/>${nose(1.6, 15.8, 0.55)}`,
                    eyes: e(8.6, 12.8, 0.65), mouth: [2.4, 16.6]
                },
                back: `${ears}<path d="M10.2 15 Q10 9.6 16 9.6 Q22 9.6 21.8 15 Q16 18.6 10.2 15 Z" fill="${coat}"/>`
            };
        }
        case 'ape': {
            /* A dark-furred head round a bare, lighter face, under a heavy brow. */
            const face = b.light ?? tint(coat, 0.35);
            return {
                front: {
                    head: `<circle cx="9.8" cy="14" r="1.6" fill="${face}"/><circle cx="22.2" cy="14" r="1.6" fill="${face}"/>
                        <circle cx="16" cy="13.8" r="6.2" fill="${coat}"/><path d="M12 9.4 Q16 5.4 20 9.4 Q16 8 12 9.4 Z" fill="${shade}"/>
                        <path d="M11.6 12.6 Q11.8 10.4 16 10.4 Q20.2 10.4 20.4 12.6 Q20.8 18.6 16 19.6 Q11.2 18.6 11.6 12.6 Z" fill="${face}"/>
                        <path d="M11.4 11.6 Q16 9.6 20.6 11.6 L20.4 12.8 Q16 11.2 11.6 12.8 Z" fill="${shade}"/>
                        <ellipse cx="15.2" cy="15.4" rx="0.5" ry="0.35" fill="${DARK}"/><ellipse cx="16.8" cy="15.4" rx="0.5" ry="0.35" fill="${DARK}"/>
                        <path d="M13.8 17.6 Q16 18.6 18.2 17.6" stroke="${DARK}" stroke-width="0.5" fill="none"/>`,
                    eyes: `${e(14, 13.4, 0.6)}${e(18, 13.4, 0.6)}`, mouth: [16, 18.6]
                },
                side: {
                    head: `${neck}<circle cx="11" cy="13.4" r="5.6" fill="${coat}"/>
                        <path d="M8.6 10.8 Q5.6 11 5.4 14 Q4 16 5.2 18 L9.6 18.8 Q8.6 15 9.4 11 Z" fill="${face}"/>
                        <path d="M5.6 11.2 L10 10.4 L10 11.6 L5.8 12.4 Z" fill="${shade}"/><circle cx="12.6" cy="13.8" r="1.4" fill="${face}"/>`,
                    eyes: e(7.4, 12.8, 0.55), mouth: [5, 17]
                },
                back: `<circle cx="9.8" cy="14" r="1.6" fill="${face}"/><circle cx="22.2" cy="14" r="1.6" fill="${face}"/><circle cx="16" cy="13.8" r="6.2" fill="${coat}"/>`
            };
        }
        case 'tortoise': return {
            /* A small beaked head on a wrinkled neck, put out from under the shell. */
            front: {
                head: `<path d="M13.6 22 L13.8 17 L18.2 17 L18.4 22 Z" fill="${coat}"/>
                    <path d="M14 19.4 Q16 20.2 18 19.4 M14 21 Q16 21.8 18 21" stroke="${shade}" stroke-width="0.4" fill="none"/>
                    <ellipse cx="16" cy="16.2" rx="3.8" ry="3.4" fill="${coat}"/>
                    <path d="M14 18.2 Q16 20.4 18 18.2 Q16 18.8 14 18.2 Z" fill="${shade}"/>`,
                eyes: `${e(14.4, 15.4, 0.6)}${e(17.6, 15.4, 0.6)}`, mouth: [16, 18.6]
            },
            side: {
                head: `<path d="M12 21 Q9 17.6 6.4 16.4 Q3.2 15.6 2.6 17.8 Q3 20 6 20.2 Q9 20.4 11.4 23 Z" fill="${coat}"/>
                    <path d="M2.6 17.8 Q3.6 19.4 5.4 19 Q4 18.6 2.6 17.8 Z" fill="${shade}"/>
                    <path d="M8 18 Q8.6 19.4 8.2 20.6 M9.6 18.8 Q10.2 20 9.8 21.4" stroke="${shade}" stroke-width="0.4" fill="none"/>`,
                eyes: e(5, 17, 0.55), mouth: [3.2, 18.6]
            },
            back: `<ellipse cx="16" cy="16.6" rx="3.4" ry="3" fill="${coat}"/>`
        };
        case 'hare': {
            /* Long ears up, a split lip and buck teeth. */
            const inner = '#e8a8a8';
            const ears = `<path d="M12.8 10.6 Q10.6 2.4 12.6 0.8 Q14.6 2.4 14.8 10.2 Z M19.2 10.6 Q21.4 2.4 19.4 0.8 Q17.4 2.4 17.2 10.2 Z" fill="${coat}"/>
                <path d="M13.2 9.6 Q12 3.6 12.8 2.2 Q14 3.6 14.2 9.4 Z M18.8 9.6 Q20 3.6 19.2 2.2 Q18 3.6 17.8 9.4 Z" fill="${inner}"/>`;
            return {
                front: {
                    head: `${ears}<ellipse cx="16" cy="14.6" rx="5.2" ry="5.2" fill="${coat}"/><ellipse cx="16" cy="17" rx="3" ry="2" fill="${light}"/>
                        <path d="M15.3 15.8 L16.7 15.8 L16 16.6 Z" fill="${inner}"/>
                        <rect x="15.3" y="17.6" width="1.4" height="1.2" fill="${BONE}"/><path d="M16 17.6 L16 18.8" stroke="${shade}" stroke-width="0.25"/>
                        <path d="M14.4 16.6 L11.4 16 M14.4 17.2 L11.6 17.8 M17.6 16.6 L20.6 16 M17.6 17.2 L20.4 17.8" stroke="${DARK}" stroke-width="0.25"/>`,
                    eyes: `${e(13.6, 13.6, 0.8)}${e(18.4, 13.6, 0.8)}`, mouth: [16, 18]
                },
                side: {
                    head: `${neck}<path d="M12.4 11 Q12 3 16.6 1 Q16.8 6 13.8 11.6 Z" fill="${coat}"/><path d="M13 10 Q13 4.6 15.6 2.6 Q15.4 6.4 13.8 10.4 Z" fill="${inner}"/>
                        <path d="M14.4 13 Q13.6 10.2 10.2 10.4 Q6.6 10.8 6 14 L4.4 15.6 Q4.4 17.2 6 17.4 L10 18.2 Q13.6 17.8 14.6 15.6 Z" fill="${coat}"/>
                        <circle cx="4.6" cy="15.4" r="0.45" fill="${inner}"/>`,
                    eyes: e(8.6, 13, 0.75), mouth: [5, 16.8]
                },
                back: `${ears}<ellipse cx="16" cy="14.6" rx="5.2" ry="5.2" fill="${coat}"/>`
            };
        }
        case 'seal': {
            /* A round, earless head, whiskered, with big dark eyes — and a bunyip's tusks. */
            const tusk = b.tusks;
            return {
                front: {
                    head: `<ellipse cx="16" cy="14.4" rx="6.2" ry="5.8" fill="${coat}"/><ellipse cx="16" cy="17.2" rx="3.6" ry="2.6" fill="${light}"/>
                        <ellipse cx="16" cy="16" rx="1" ry="0.7" fill="${DARK}"/>
                        <path d="M14 17.2 L10.4 16.4 M14 17.8 L10.6 18.6 M18 17.2 L21.6 16.4 M18 17.8 L21.4 18.6" stroke="${tint(light, 0.3)}" stroke-width="0.3"/>
                        ${tusk ? `<path d="M14.2 18.6 L13.8 22.8 L15 19 Z M17.8 18.6 L18.2 22.8 L17 19 Z" fill="${tusk}"/>` : ''}`,
                    eyes: `${e(13.4, 13, 1)}${e(18.6, 13, 1)}`, mouth: [16, 19]
                },
                side: {
                    head: `${neck}<path d="M14.6 12.6 Q13.4 9.4 9.8 9.8 Q6 10.4 5 13.2 L3.6 15.2 Q3.4 17.6 5.6 18 L10 18.6 Q13.8 18 14.6 15.6 Z" fill="${coat}"/>
                        <ellipse cx="5.2" cy="16.4" rx="2" ry="1.6" fill="${light}"/><circle cx="3.8" cy="15" r="0.5" fill="${DARK}"/>
                        <path d="M5 16.6 L1.6 16 M5 17.2 L1.8 18" stroke="${tint(light, 0.3)}" stroke-width="0.3"/>
                        ${tusk ? `<path d="M5.6 17.6 L5.2 21.6 L6.6 17.8 Z" fill="${tusk}"/>` : ''}`,
                    eyes: e(8.4, 12.6, 0.9), mouth: [4.4, 17.4]
                },
                back: `<ellipse cx="16" cy="14.4" rx="6.2" ry="5.8" fill="${coat}"/>`
            };
        }
        case 'man': {
            /* A person's face, and what crowns it: a lamassu's horned cap and curled beard, a sphinx's headcloth. */
            const h = b.human ?? { skin: '#d9a877', hair: '#2a1a10', headdress: 'horned', headdressColour: '#d4a72c' };
            const hc = h.headdressColour;
            const line = tint(hc, -0.38);
            const nemes = h.headdress === 'nemes';
            const personEye = (x: number, y: number) => `<ellipse cx="${x}" cy="${y}" rx="0.75" ry="0.55" fill="#ffffff"/>
                <circle cx="${x}" cy="${y}" r="0.4" fill="${b.eyes}"/>${nemes ? `<path d="M${x - 0.9} ${y - 0.5} L${x + 1.2} ${y - 0.4}" stroke="${DARK}" stroke-width="0.3"/>` : ''}`;
            const flapStripes = 'M9.6 14 L12.2 14 M9.2 16.4 L12.1 16.4 M8.9 18.6 L12 18.6';
            const beard = h.beard ? `<path d="M12.4 15 Q16 17.6 19.6 15 L19.2 22.4 Q16 23.8 12.8 22.4 Z" fill="${h.beard}"/>
                <path d="M13 17.6 L19 17.6 M13.1 19.4 L18.9 19.4 M13.2 21.2 L18.8 21.2" stroke="${tint(h.beard, -0.3)}" stroke-width="0.5"/>` : '';
            return {
                front: {
                    head: `${nemes ? `<path d="M10.4 10.6 Q10.4 5.4 16 5.4 Q21.6 5.4 21.6 10.6 L23.4 20.4 L20 19.4 L19.6 12 L12.4 12 L12 19.4 L8.6 20.4 Z" fill="${hc}"/>
                            <path d="${flapStripes} ${mirrorX(flapStripes)}" stroke="${line}" stroke-width="0.7"/>` : ''}
                        <ellipse cx="16" cy="13" rx="4" ry="4.8" fill="${h.skin}"/>
                        ${nemes ? '' : `<path d="M11.8 12 Q11.6 8.6 13 8 M20.2 12 Q20.4 8.6 19 8" stroke="${h.hair}" stroke-width="1.6" fill="none"/>`}
                        <path d="M16 12.6 L15.4 14.8 L16.6 14.8" stroke="${tint(h.skin, -0.25)}" stroke-width="0.4" fill="none"/>
                        ${beard || `<path d="M15 16.2 Q16 16.7 17 16.2" stroke="#8a4a3a" stroke-width="0.4" fill="none"/>`}
                        ${nemes
                            ? `<path d="M11.4 9.6 Q16 8.4 20.6 9.6" stroke="${line}" stroke-width="0.8" fill="none"/><circle cx="16" cy="8.5" r="0.6" fill="${line}"/>`
                            : `<path d="M11.6 9.4 L12 3.8 Q16 2.6 20 3.8 L20.4 9.4 Q16 8.4 11.6 9.4 Z" fill="${hc}"/>
                               <path d="M12 8.6 Q9.4 7 10.2 4.4 M20 8.6 Q22.6 7 21.8 4.4 M12 6.4 Q9.8 5 10.8 2.8 M20 6.4 Q22.2 5 21.2 2.8" stroke="${line}" stroke-width="0.6" fill="none"/>
                               <path d="M11.8 8.6 Q16 7.6 20.2 8.6" stroke="${line}" stroke-width="0.6" fill="none"/>`}
                        ${personEye(14.4, 12.4)}${personEye(17.6, 12.4)}`,
                    eyes: '', mouth: [16, 16.4]
                },
                side: {
                    head: `${neck}${nemes ? `<path d="M12.4 6.6 Q17.4 5 18.6 9.6 L19.6 20 L15.6 19.4 L15 12.4 Z" fill="${hc}"/>
                            <path d="M15.4 13 L18.8 12.6 M15.6 15.4 L19.2 15 M15.8 17.8 L19.4 17.4" stroke="${line}" stroke-width="0.7"/>` : ''}
                        <rect x="10.4" y="15" width="3" height="3.6" fill="${h.skin}"/>
                        <path d="M14.2 8.6 Q9.4 7.8 9 11 L8 13 L9 13.4 L8.8 15 Q9.2 17.4 12.4 17.6 L14.6 16.6 Q15.6 12 14.2 8.6 Z" fill="${h.skin}"/>
                        ${h.beard ? `<path d="M9 15 L8.6 22 Q11 23.2 13.4 21.8 L13.6 16.4 Q11 17.4 9 15 Z" fill="${h.beard}"/>
                            <path d="M8.8 17.6 L13.4 17.6 M8.7 19.6 L13.4 19.6" stroke="${tint(h.beard, -0.3)}" stroke-width="0.5"/>` : ''}
                        ${nemes
                            ? `<path d="M9.4 9.4 Q12 7 15 7.8" stroke="${line}" stroke-width="0.8" fill="none"/>`
                            : `<path d="M9.6 9.4 L10 3.8 Q13 2.8 15.8 3.8 L15.6 9 Q12.6 8.2 9.6 9.4 Z" fill="${hc}"/>
                               <path d="M10.2 8.4 Q7.6 7.4 8.6 4.6 M10.2 6 Q8 5.2 9 3" stroke="${line}" stroke-width="0.6" fill="none"/>`}
                        <ellipse cx="10" cy="11.4" rx="0.6" ry="0.45" fill="#ffffff"/><circle cx="9.8" cy="11.4" r="0.3" fill="${b.eyes}"/>`,
                    eyes: '', mouth: [8.6, 14.6]
                },
                back: nemes
                    ? `<path d="M10.4 15 Q10.2 5.4 16 5.4 Q21.8 5.4 21.6 15 L22.4 19.6 L9.6 19.6 Z" fill="${hc}"/>
                       <path d="M12 8 L12 19 M14 6 L14 19 M16 5.6 L16 19 M18 6 L18 19 M20 8 L20 19" stroke="${line}" stroke-width="0.6"/>`
                    : `<ellipse cx="16" cy="12.6" rx="4.4" ry="5" fill="${h.hair}"/>
                       <path d="M11.6 9.4 L12 3.8 Q16 2.6 20 3.8 L20.4 9.4 Q16 8.4 11.6 9.4 Z" fill="${hc}"/>`
            };
        }
    }
};

const TAILS: Record<Exclude<BeastTail, 'none'>, { front: (c: string) => string; side: (c: string) => string; back: (c: string) => string }> = {
    bushy: {
        front: c => `<path d="M21 26 Q27.6 22 27 15 Q25 19.6 21.6 22.6 Z" fill="${c}"/>`,
        side: c => `<path d="M26 23 Q31.6 23.4 31 31 Q29 26.6 25.4 25.6 Z" fill="${c}"/>`,
        back: c => `<path d="M14.6 23 Q14 29 16 32.6 Q18 29 17.4 23 Z" fill="${c}"/>`
    },
    thin: {
        front: c => `<path d="M21 28 Q28 27 28.6 20" stroke="${c}" stroke-width="1" fill="none" stroke-linecap="round"/>`,
        side: c => `<path d="M26.4 25 Q31.4 27 30.6 33.6" stroke="${c}" stroke-width="1" fill="none" stroke-linecap="round"/>`,
        back: c => `<path d="M16 24 Q16.6 30 19.6 35" stroke="${c}" stroke-width="1" fill="none" stroke-linecap="round"/>`
    },
    stub: {
        front: () => '',
        side: c => `<ellipse cx="27" cy="23.4" rx="1.4" ry="1" fill="${c}"/>`,
        back: c => `<circle cx="16" cy="22.6" r="1.4" fill="${c}"/>`
    },
    tuft: {
        front: c => `<path d="M21 27 Q27 25 27.6 19" stroke="${c}" stroke-width="0.9" fill="none"/><ellipse cx="27.6" cy="18.4" rx="1.2" ry="1.8" fill="${tint(c, -0.3)}"/>`,
        side: c => `<path d="M26.4 24 Q31 25 30.4 31" stroke="${c}" stroke-width="0.9" fill="none"/><ellipse cx="30.4" cy="31.8" rx="1.2" ry="1.8" fill="${tint(c, -0.3)}"/>`,
        back: c => `<path d="M16 24 Q16.4 29 18 32" stroke="${c}" stroke-width="0.9" fill="none"/><ellipse cx="18.2" cy="32.8" rx="1.2" ry="1.8" fill="${tint(c, -0.3)}"/>`
    },
    lizard: {
        front: c => `<path d="M20.6 30 Q27.6 31 28.6 36.6 Q25.6 33.6 20.4 33 Z" fill="${c}"/>`,
        side: c => `<path d="M26 22.4 Q32.4 26 31.6 35.4 Q29.6 29 25.6 27 Z" fill="${c}"/>`,
        back: c => `<path d="M14.4 26 Q14.6 33 16 37.6 Q17.4 33 17.6 26 Z" fill="${c}"/>`
    },
    spiked: {
        front: c => `<path d="M20.6 28 Q27.6 26 27.6 18" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
            <path d="M26.2 18.4 L27.6 14.6 L29 18.4 Z" fill="${tint(c, -0.3)}"/>`,
        side: c => `<path d="M26 23 Q31 22 30.4 14.4" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
            <path d="M29 14.8 L30.4 11 L31.8 14.8 Z" fill="${tint(c, -0.3)}"/>`,
        back: c => `<path d="M16 24 Q16 18 18 13.6" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
            <path d="M16.8 14 L18.4 10.4 L19.6 14.4 Z" fill="${tint(c, -0.3)}"/>`
    },
    feathers: {
        front: c => `<path d="M20.6 27 L27.6 22.6 L26.6 25.6 L29 26 L22 29 Z" fill="${c}"/>`,
        side: c => `<path d="M26 22.6 L31.6 20.4 L30.4 23.4 L32 25 L26 26 Z" fill="${c}"/>`,
        back: c => `<path d="M14.6 23 L13.4 30.6 L16 29.2 L18.6 30.6 L17.4 23 Z" fill="${c}"/>`
    },
    /* An ahuizotl's: a long tail ending in a grasping hand. */
    hand: {
        front: c => `<path d="M21 28 Q27.6 27 27.6 19.6" stroke="${c}" stroke-width="1" fill="none" stroke-linecap="round"/>
            <path d="M26.4 19.8 L25.6 17 M27.2 19.4 L27 16.2 M28 19.4 L28.4 16.4 M28.6 20 L29.6 17.6 M26.6 20.6 L25 20" stroke="${c}" stroke-width="0.7" stroke-linecap="round"/>
            <ellipse cx="27.6" cy="20" rx="1.3" ry="1" fill="${c}"/>`,
        side: c => `<path d="M26.4 24.6 Q31.6 25 31 18" stroke="${c}" stroke-width="1" fill="none" stroke-linecap="round"/>
            <path d="M30.2 18.4 L29.4 15.6 M31 18 L30.8 14.8 M31.8 18.2 L32.4 15.4 M29.8 19 L28.6 18" stroke="${c}" stroke-width="0.7" stroke-linecap="round"/>
            <ellipse cx="31" cy="18.4" rx="1.2" ry="1" fill="${c}"/>`,
        back: c => `<path d="M16 24 Q16.6 30 20 33.6" stroke="${c}" stroke-width="1" fill="none" stroke-linecap="round"/>
            <ellipse cx="20.4" cy="34" rx="1.3" ry="1" fill="${c}"/>`
    },
    /* A nue's: the tail is a snake, with a head of its own. */
    serpent: {
        front: c => `<path d="M20.6 28 Q27 28 26.6 22 Q26.4 18.6 28.6 17" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
            <ellipse cx="29" cy="16.6" rx="1.6" ry="1.1" fill="${c}"/><circle cx="29.4" cy="16.2" r="0.3" fill="#e8d040"/>
            <path d="M30.4 16.8 L31.4 17.2 M30.4 16.8 L31.4 16.4" stroke="#c03030" stroke-width="0.25"/>`,
        side: c => `<path d="M26 24 Q31 24 30.4 19 Q30.2 16 28.4 15.6" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
            <ellipse cx="27.8" cy="15.4" rx="1.6" ry="1.1" fill="${c}"/><circle cx="27.4" cy="15" r="0.3" fill="#e8d040"/>
            <path d="M26.3 15.6 L25.3 16 M26.3 15.6 L25.3 15.2" stroke="#c03030" stroke-width="0.25"/>`,
        back: c => `<path d="M16 24 Q16.4 30 19.6 31.6 Q22 32.6 22.4 35" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
            <ellipse cx="22.6" cy="35.4" rx="1.4" ry="1.1" fill="${c}"/>`
    },
    /* A mušḫuššu's scorpion's sting. */
    sting: {
        front: c => `${[[21.4, 28], [23.6, 26.6], [25.4, 24.4], [26.4, 21.6], [26.4, 18.8]].map(([x, y], i) =>
            `<ellipse cx="${x}" cy="${y}" rx="${1.5 - i * 0.12}" ry="1.2" fill="${i % 2 ? tint(c, -0.15) : c}"/>`).join('')}
            <path d="M26.6 17.8 Q26 15 23.6 15.4 Q25.4 16 25.4 18 Z" fill="${tint(c, -0.4)}"/>`,
        side: c => `${[[26.4, 24.4], [28.4, 22.6], [29.6, 20], [29.4, 17.4], [27.8, 15.4]].map(([x, y], i) =>
            `<ellipse cx="${x}" cy="${y}" rx="${1.5 - i * 0.12}" ry="1.2" fill="${i % 2 ? tint(c, -0.15) : c}"/>`).join('')}
            <path d="M26.8 14.8 Q24.6 14 23.6 16.4 Q25.2 15.4 26.6 16.2 Z" fill="${tint(c, -0.4)}"/>`,
        back: c => `${[[16, 24], [16, 21.6], [16.4, 19.2], [17.4, 17]].map(([x, y], i) =>
            `<ellipse cx="${x}" cy="${y}" rx="${1.5 - i * 0.12}" ry="1.2" fill="${i % 2 ? tint(c, -0.15) : c}"/>`).join('')}
            <path d="M18 16.4 Q19.4 14 17.6 13 Q18 14.6 16.8 16 Z" fill="${tint(c, -0.4)}"/>`
    },
    /* A bunyip's: a flat fluke, a seal's. */
    flipper: {
        front: c => `<path d="M20.4 30.6 Q24.6 33 25.6 36.6 Q23.6 35.4 22.6 36.8 Q22.6 33.6 20 32.6 Z" fill="${c}"/>`,
        side: c => `<path d="M26 25 Q29.6 26.6 30 30 L32 32.6 Q29.6 32.4 28.6 33.6 Q28.4 30 25.4 27.4 Z" fill="${c}"/>`,
        back: c => `<path d="M14.6 27 Q13.4 33 11.4 35.6 Q14 35 16 37 Q18 35 20.6 35.6 Q18.6 33 17.4 27 Z" fill="${c}"/>`
    }
};

/** Markings over the torso, from each side. */
const markings = (kind: Pattern, colour: string, view: View): string => {
    const stroke = (d: string, w = 0.9) => `<path d="${d}" stroke="${colour}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
    const dots = (pts: Array<[number, number]>, r = 0.65) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${colour}"/>`).join('');
    const arcs = (rows: Array<[number, number, number]>) => rows.map(([x0, y, n]) =>
        Array.from({ length: n }, (_, i) => `M${x0 + i * 1.8} ${y} q0.9 1 1.8 0`).join(' ')).join(' ');
    switch (kind) {
        case 'stripes': return view === 'side'
            ? stroke('M12 20.4 Q13 23 12.4 26 M15.4 19.8 Q16.4 23 15.6 26.6 M19 19.8 Q20 23 19.4 26.8 M22.6 20.2 Q23.6 23 23 26.4 M25.6 21.4 Q26.2 23.4 25.8 25.6')
            : view === 'back'
                ? stroke('M10.4 21 L16 23 L21.6 21 M9.6 24.6 L16 26.6 L22.4 24.6 M10.2 28 L16 29.8 L21.8 28')
                : stroke('M10 22 Q12 24 11 27 M13 20.6 Q14.4 23 13.6 25 M19 20.6 Q17.6 23 18.4 25 M22 22 Q20 24 21 27');
        case 'spots': return view === 'side'
            ? dots([[11, 22], [14, 21], [17.4, 22], [21, 21.4], [24, 23], [13, 25.6], [19, 25.4], [23, 26.4], [16, 27]])
            : dots([[11, 23], [13.6, 21], [19, 21.4], [21, 24], [12.4, 27.6], [20, 28], [16, 22.4], [16, 29]]);
        case 'scales': return `<path d="${view === 'side'
            ? arcs([[9.6, 21, 9], [10.4, 23.4, 9], [9.6, 25.8, 9]])
            : arcs([[11, 21.4, 6], [10, 24, 7], [11, 26.6, 6]])}" stroke="${colour}" stroke-width="0.4" fill="none"/>`;
        case 'blaze': return view === 'side'
            ? `<path d="M8 20.6 Q17.6 17.4 27 21 Q17.6 19.4 8 22.4 Z" fill="${colour}"/>`
            : `<path d="M14.6 19.6 L17.4 19.6 L16.8 ${view === 'back' ? 31 : 27} L15.2 ${view === 'back' ? 31 : 27} Z" fill="${colour}"/>`;
        case 'dorsal': return view === 'side'
            ? `<path d="M8.4 20.4 Q17.6 18 27 21 Q17.6 20.6 8.4 22.6 Z" fill="${colour}"/>`
            : view === 'back' ? `<path d="M15.2 19.6 L16.8 19.6 L16.6 31 L15.4 31 Z" fill="${colour}"/>` : '';
        case 'shag': return view === 'side'
            ? `<path d="M7.6 26 L8.6 30.6 L9.8 27.6 L11 31.4 L12.2 28 L13.4 31.6 L14.6 28.2 L15.8 31.8 L17 28.4 L18.2 31.8 L19.4 28.2 L20.6 31.6 L21.8 28 L23 31.2 L24.2 27.6 L25.4 30.4 L26.6 26.6 Z" fill="${colour}"/>`
            : `<path d="M8.4 26.4 L9.4 31.4 L10.6 28 L11.8 32 L13 28.6 L14.2 32.4 L15.4 28.8 L16.6 32.4 L17.8 28.6 L19 32 L20.2 28 L21.4 31.6 L22.6 27.6 L23.6 26.4 Z" fill="${colour}"/>`;
        default: return '';
    }
};

/** Markings that cross the face: a raccoon-dog's mask, a skunk's blaze, a dark crown. */
const faceMarkings = (kind: Pattern, colour: string, view: View): string => {
    switch (kind) {
        case 'mask': return view === 'side'
            ? `<path d="M6.6 11.8 L12.4 11.4 L12.6 14.4 L6 14.6 Z" fill="${colour}"/>`
            : view === 'front'
                ? `<path d="M10.2 12.4 Q13.6 11.4 16 13 Q18.4 11.4 21.8 12.4 L21.4 15 Q18.6 14.2 16 15.6 Q13.4 14.2 10.6 15 Z" fill="${colour}"/>` : '';
        case 'blaze': return view === 'side'
            ? `<path d="M8 10.4 Q11 9.6 14 10.8 L13.6 11.8 Q11 10.8 8.2 11.6 Z" fill="${colour}"/>`
            : `<path d="M15.2 9.8 L16.8 9.8 L16.4 15.4 L15.6 15.4 Z" fill="${colour}"/>`;
        case 'dorsal': return view === 'side' ? '' : `<path d="M15.4 9.6 L16.6 9.6 L16.4 13 L15.6 13 Z" fill="${colour}"/>`;
        case 'shag': return view === 'side'
            ? `<path d="M7.6 8.4 Q11 5.4 14.6 8.8 L13.2 9.4 L12.6 8 L11.6 9.4 L10.8 7.8 L9.8 9.2 L9 7.8 Z" fill="${colour}"/>`
            : `<path d="M11.6 9 Q16 4.4 20.4 9 L19.2 9.6 L18.4 7.8 L17.4 9.4 L16.4 7.4 L15.6 9.4 L14.6 7.6 L13.6 9.4 L12.8 7.8 Z" fill="${colour}"/>`;
        default: return '';
    }
};

/** Several bushy tails fanned out behind, a nekomata's two or a kitsune's nine, each white at the tip. */
const tailFan = (count: number, coat: string, tip: string, view: View): string => {
    const one = `<path d="M15.4 0 Q12.6 -6 15.2 -11.6 Q16 -12.6 16.8 -11.6 Q19.4 -6 16.6 0 Z" fill="${coat}"/>
        <path d="M15.2 -10.2 Q16 -12.6 16.8 -10.2 Q16 -9.2 15.2 -10.2 Z" fill="${tip}"/>
        <path d="M16 -1 Q15.4 -5 16 -9" stroke="${tint(coat, -0.15)}" stroke-width="0.35" fill="none"/>`;
    /* Fanned behind the haunches, from behind and in front; swept up and back in profile. */
    const spread = view === 'side' ? Math.min(70, 18 * (count - 1)) : Math.min(150, Math.max(70, 19 * (count - 1)));
    const [x, y, base] = view === 'side' ? [25, 25.6, 46] : [16, 29.4, 0];
    return Array.from({ length: count }, (_, i) => {
        const angle = base + (count === 1 ? 0 : -spread / 2 + (spread * i) / (count - 1));
        return `<g transform="translate(${x - 16} ${y}) rotate(${angle} 16 0)">${one}</g>`;
    }).join('');
};

/** Quills, raised along the back. */
const quillsFor = (colour: string, view: View): string => {
    const lines: string[] = [];
    if (view === 'side') {
        for (let i = 0; i < 9; i++) {
            const x = 10 + i * 2;
            lines.push(`M${x} 21 L${x + 3.4} ${15.4 - Math.sin((i / 8) * Math.PI) * 2}`);
        }
    } else {
        for (let i = 0; i < 9; i++) {
            const angle = -80 + i * 20;
            const rad = (angle * Math.PI) / 180;
            lines.push(`M${16 + Math.sin(rad) * 5} ${25 - Math.cos(rad) * 4.4} L${16 + Math.sin(rad) * 10.4} ${25 - Math.cos(rad) * 9.2}`);
        }
    }
    return `<path d="${lines.join(' ')}" stroke="${colour}" stroke-width="0.7" stroke-linecap="round"/>
        <path d="${lines.join(' ')}" stroke="#f4ecd8" stroke-width="0.7" stroke-dasharray="0 3.4 1.6" stroke-linecap="round"/>`;
};

/** A dome of shell over the back, plated, and whatever grows on it. */
const shellFor = (colour: string, growth: string | undefined, view: View): string => {
    const edge = tint(colour, -0.3);
    const dome = view === 'side'
        ? `<path d="M6.6 27 Q7.6 15.4 18 15.2 Q28.4 15.6 29 27 Q18 29.4 6.6 27 Z" fill="${colour}"/>
           <path d="M10 25.6 L12.6 19.6 L18 17.4 L23.6 19.6 L26 25.6 M12.6 19.6 L18 21.6 L23.6 19.6 M18 21.6 L18 27.8 M10 25.6 L18 27.8 L26 25.6"
                 stroke="${edge}" stroke-width="0.5" fill="none"/>`
        : `<path d="M6.6 28 Q6.6 17 16 17 Q25.4 17 25.4 28 Q16 30.4 6.6 28 Z" fill="${colour}"/>
           <path d="M9.6 27 L11.2 21 L16 19 L20.8 21 L22.4 27 M11.2 21 L16 23 L20.8 21 M16 23 L16 29.4 M9.6 27 L16 29.4 L22.4 27"
                 stroke="${edge}" stroke-width="0.5" fill="none"/>`;
    const tree = (x: number, y: number, s: number) => `<path d="M${x} ${y} L${x} ${y - 3 * s}" stroke="#5a3a1e" stroke-width="${0.7 * s}"/>
        <circle cx="${x}" cy="${y - 3.6 * s}" r="${1.8 * s}" fill="${growth}"/><circle cx="${x - 1 * s}" cy="${y - 3 * s}" r="${1.1 * s}" fill="${tint(growth ?? '#4a7a2a', 0.15)}"/>`;
    const grown = growth
        ? (view === 'side' ? `${tree(14, 16.6, 0.9)}${tree(20.4, 15.8, 1.2)}${tree(25, 18, 0.7)}` : `${tree(12.4, 18.4, 0.8)}${tree(17, 17.4, 1.1)}${tree(21, 18.8, 0.7)}`)
        : '';
    return `${dome}${grown}`;
};

/** The single horn on the brow, for every head but a rhino's, which carries its own. */
const singleHorn = (colour: string, view: View): string => view === 'side'
    ? `<path d="M11.8 10.4 L8.4 3.4 L13 9.6 Z" fill="${colour}"/><path d="M10 6.6 L11.4 6.4 M9.2 5 L10.4 4.8" stroke="${tint(colour, -0.3)}" stroke-width="0.3"/>`
    : `<path d="M15.2 9.8 L16 2.8 L16.8 9.8 Z" fill="${colour}"/><path d="M15.4 8 L16.6 7.4 M15.6 6 L16.5 5.4 M15.8 4.4 L16.3 4" stroke="${tint(colour, -0.3)}" stroke-width="0.3"/>`;

/** A sabre-tooth's fangs, down past the jaw. */
const sabresFor = (view: View, mouth: [number, number]): string => view === 'side'
    ? `<path d="M${mouth[0] + 1.4} ${mouth[1] - 0.4} L${mouth[0] + 1.8} ${mouth[1] + 4.2} L${mouth[0] + 2.6} ${mouth[1] - 0.2} Z" fill="${BONE}"/>`
    : `<path d="M14.2 ${mouth[1] - 1.2} L14.8 ${mouth[1] + 3.6} L15.4 ${mouth[1] - 1} Z M17.8 ${mouth[1] - 1.2} L17.2 ${mouth[1] + 3.6} L16.6 ${mouth[1] - 1} Z" fill="${BONE}"/>`;

/** Wings, spread behind from the front and from behind, raised over the back in profile. */
export const beastWings = (c: string, view: View): string => {
    const edge = tint(c, -0.3);
    const wing = (d: string) => `<path d="${d}" fill="${c}"/><path d="${d}" fill="none" stroke="${edge}" stroke-width="0.4"/>`;
    if (view === 'side') return wing('M18 20 Q22 6 30.6 7.6 Q28.6 11 28.8 12.6 Q30.6 14 28 16.4 Q28.8 19 25 20.4 Q24 23 20 23.4 Z');
    const left = 'M12 21.4 Q5 8.6 0.6 11.6 Q2.6 14.6 2 16 Q4 17 3.2 19.6 Q5.6 20 6 22.6 Q9 22.4 12 24 Z';
    const right = left.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${32 - Number(x)} ${y}`);
    return wing(left) + wing(right);
};

const legRect = (x: number, top: number, colour: string, paw: string, width = 3) => `
    <rect x="${x - width / 2}" y="${top}" width="${width}" height="${37.6 - top}" rx="${width / 2}" fill="${colour}"/>
    <ellipse cx="${x}" cy="37.8" rx="${width / 2 + 0.5}" ry="0.9" fill="${paw}"/>`;

export const beastLook = (id: string, name: string, b: Beast): ClassLook => {
    const coat = b.coat;
    const shade = tint(coat, -0.2);
    const light = b.light ?? tint(coat, 0.3);
    const paw = tint(coat, -0.35);
    const raw = beastHead(b);
    const top = b.squat ? 31 : 26.4;
    /* A hyena's slope: the hind legs shorter than the fore. */
    const hindTop = b.slope ? top + 2.6 : top;
    const magic = b.magic ?? '#ffb070';
    const tail = b.tail === 'none' || (b.tails ?? 1) > 1 ? null : TAILS[b.tail];
    const fan = (b.tails ?? 1) > 1 ? (view: View) => tailFan(b.tails!, coat, light, view) : null;
    const pattern = b.pattern;
    const tentacles = b.tentacles ? {
        front: `<path d="M12 22 Q4 18 3.4 10.6 M20 22 Q28 18 28.6 10.6" stroke="${b.tentacles}" stroke-width="1.1" fill="none" stroke-linecap="round"/>
                <ellipse cx="3.4" cy="10" rx="1.2" ry="1.8" fill="${b.tentacles}"/><ellipse cx="28.6" cy="10" rx="1.2" ry="1.8" fill="${b.tentacles}"/>`,
        side: `<path d="M18 21 Q20 10 27 8.6 M20 22 Q25 14 30 15" stroke="${b.tentacles}" stroke-width="1.1" fill="none" stroke-linecap="round"/>
               <ellipse cx="27.4" cy="8.4" rx="1.6" ry="1.1" fill="${b.tentacles}"/><ellipse cx="30.4" cy="15" rx="1.6" ry="1.1" fill="${b.tentacles}"/>`
    } : null;
    const spines = b.spines
        ? { side: `<path d="M12 20 L13.6 17.4 L15 20 L16.6 17.2 L18 20 L19.6 17.4 L21 20 L22.6 17.8 L24 20.4 Z" fill="${b.spines}"/>` }
        : null;

    /*
     * What crowns and marks the head, laid over it: a single horn, a sabre-tooth's fangs, a mask or
     * a blaze. Then, for a long neck, the whole head lifted up on it, mouth and all.
     */
    const dressHead = (view: View, svg: string, mouth: [number, number]): string => {
        const marks = pattern ? faceMarkings(pattern.kind, pattern.colour, view) : '';
        const horn = b.horn && b.head !== 'rhino' ? singleHorn(b.horn, view) : '';
        const fangs = b.sabres && view !== 'back' ? sabresFor(view, mouth) : '';
        const tines = 'M12.4 9.6 Q10.6 6.4 8.4 5.4 M10.8 7.4 Q9.6 6 9.8 4.4';
        const antlers = !b.antlers ? '' : `<path d="${view === 'side' ? 'M11.6 10.6 Q10.4 7 12.4 4.6 M11.2 8 Q9.4 7.4 8.6 6' : `${tines} ${mirrorX(tines)}`}"
            stroke="${b.antlers}" stroke-width="0.8" fill="none" stroke-linecap="round"/>`;
        return `${antlers}${svg}${marks}${horn}${fangs}`;
    };
    const lift = b.longNeck ? { front: [0, -7.4] as const, side: [-1.2, -8.4] as const } : null;
    const lifted = (view: 'front' | 'side' | 'back', svg: string): string => {
        if (!lift || !svg) return svg;
        const [dx, dy] = view === 'side' ? lift.side : lift.front;
        return `<g transform="translate(${dx} ${dy})">${svg}</g>`;
    };
    const neckUp = lift ? {
        front: `<path d="M13.4 23 Q13.6 14 14.4 8 L17.6 8 Q18.4 14 18.6 23 Z" fill="${coat}"/>
                <path d="M15 22 Q15 15 15.6 9" stroke="${light}" stroke-width="1" fill="none" opacity="0.7"/>`,
        side: `<path d="M9 23 Q6.4 14 7.8 6.6 L12.6 6.2 Q11.6 13.6 15.8 22.6 Z" fill="${coat}"/>
               <path d="M9.4 21.6 Q7.6 14 8.6 7.4" stroke="${light}" stroke-width="1" fill="none" opacity="0.7"/>`,
        back: `<path d="M13.4 23 Q13.6 14 14.4 8 L17.6 8 Q18.4 14 18.6 23 Z" fill="${coat}"/>`
    } : null;
    const shift = (view: 'front' | 'side', at: [number, number]): [number, number] => {
        if (!lift) return at;
        const [dx, dy] = view === 'side' ? lift.side : lift.front;
        return [at[0] + dx, at[1] + dy];
    };
    const head = {
        front: {
            head: `${neckUp?.front ?? ''}${lifted('front', dressHead('front', raw.front.head, raw.front.mouth))}`,
            eyes: lifted('front', raw.front.eyes),
            mouth: shift('front', raw.front.mouth)
        },
        side: {
            head: `${neckUp?.side ?? ''}${lifted('side', dressHead('side', raw.side.head, raw.side.mouth))}`,
            eyes: lifted('side', raw.side.eyes),
            mouth: shift('side', raw.side.mouth)
        },
        back: `${neckUp?.back ?? ''}${lifted('back', dressHead('back', raw.back, raw.front.mouth))}`
    };

    /* What lies over the torso: markings, then quills, then a shell over everything. */
    const over = (view: View): string =>
        `${pattern ? markings(pattern.kind, pattern.colour, view) : ''}${b.quills ? quillsFor(b.quills, view) : ''}${b.shell ? shellFor(b.shell, b.growth, view) : ''}`;

    /* A lion's ruff round the head. A horse's mane is drawn with its head (`beastHead`), down the neck. */
    const ruff = b.head === 'horse' ? undefined : b.mane;
    const frontFx = effects(magic, head.front.mouth, [16, 25], true);
    const sideFx = effects(magic, head.side.mouth, [17, 25], true);
    const front: Parts = {
        shadow: shadow(16, 9.4),
        cape: `${tail ? tail.front(coat) : ''}${fan ? fan('front') : ''}${b.wings ? beastWings(b.wings, 'front') : ''}${tentacles ? tentacles.front : ''}`,
        hairBack: ruff ? lifted('front', `<circle cx="16" cy="15" r="9" fill="${ruff}"/><circle cx="16" cy="15" r="9" fill="none" stroke="${tint(ruff, -0.25)}" stroke-width="0.6" stroke-dasharray="1.4 1"/>`) : undefined,
        robe: `<ellipse cx="16" cy="27" rx="8.4" ry="5.6" fill="${shade}"/>
               ${legRect(10.2, 30, shade, paw, 2.8)}${legRect(21.8, 30, shade, paw, 2.8)}`,
        legFront: legRect(12.6, top, coat, paw),
        legBack: legRect(19.4, top, coat, paw),
        torso: `<ellipse cx="16" cy="25.4" rx="7.2" ry="6" fill="${coat}"/>
                <ellipse cx="16" cy="27.4" rx="4.2" ry="3.6" fill="${light}" opacity="0.8"/>${over('front')}`,
        head: head.front.head,
        eyes: head.front.eyes,
        ...frontFx.parts
    };
    const side: Parts = {
        shadow: shadow(17, 12),
        cape: `${tail ? tail.side(coat) : ''}${fan ? fan('side') : ''}${b.wings ? beastWings(b.wings, 'side') : ''}${tentacles ? tentacles.side : ''}`,
        hairBack: ruff ? lifted('side', `<path d="M7 9.6 Q14 6 17.6 13.6 Q17.6 21 13 24 Q6.4 22 5.6 16 Z" fill="${ruff}"/>`) : undefined,
        armBack: legRect(11.6, top, shade, paw),
        legBack: legRect(24.6, hindTop, shade, paw),
        legFront: legRect(23, hindTop, coat, paw),
        torso: `<g${b.slope ? ' transform="rotate(-7 17.6 25.4)"' : ''}><ellipse cx="17.6" cy="25.4" rx="10.4" ry="5.8" fill="${coat}"/>
                <path d="M9 26.4 Q17.6 33.4 26.4 26.4 Q25.6 30.6 17.6 31.2 Q9.6 30.6 9 26.4 Z" fill="${light}" opacity="0.7"/>
                ${spines ? spines.side : ''}${over('side')}</g>`,
        head: head.side.head,
        eyes: head.side.eyes,
        armFront: legRect(10, top, coat, paw),
        ...sideFx.parts
    };
    const back: Parts = {
        shadow: shadow(16, 9.4),
        legBack: legRect(12.6, hindTop, coat, paw),
        legFront: legRect(19.4, hindTop, coat, paw),
        torso: `<ellipse cx="16" cy="25.4" rx="7.8" ry="6.4" fill="${coat}"/>
                ${b.spines ? `<path d="M16 19.4 L15 21 L16 21.6 L15 23.2 L16 23.8 L15 25.4 L16 26 L17 25.4 L16 23.8 L17 23.2 L16 21.6 L17 21 Z" fill="${b.spines}"/>` : ''}${over('back')}`,
        cape: `${tail ? tail.back(coat) : ''}${fan ? fan('back') : ''}${b.wings ? beastWings(b.wings, 'back') : ''}`,
        head: head.back,
        ...frontFx.parts
    };
    /* Wings beating from the middle of the back, not from the root of the tail. */
    const capeAt: [number, number] = b.gait === 'flap' ? [16, 21] : [21, 26];
    const frontPivots: Pivots = {
        legFront: [12.6, top + 0.6], legBack: [19.4, top + 0.6], head: [16, 21], cape: capeAt, hairBack: shift('front', [16, 15]),
        ...frontFx.pivots
    };
    return look({
        id,
        name,
        views: { front, side, back },
        pivots: {
            front: frontPivots,
            back: { legFront: [12.6, hindTop + 0.6], legBack: [19.4, hindTop + 0.6], head: [16, 18], cape: b.gait === 'flap' ? [16, 21] : [16, 23] },
            side: {
                armFront: [10, top + 0.6], armBack: [11.6, top + 0.6], legFront: [23, hindTop + 0.6], legBack: [24.6, hindTop + 0.6],
                head: [11, 22], cape: b.gait === 'flap' ? [20, 21] : [26, 24], hairBack: shift('side', [12, 16]), ...sideFx.pivots
            }
        },
        melee: b.melee ?? 'bite',
        motion: { cast: b.cast ?? 'roar', gait: b.gait, hover: b.hover },
        glows: b.glows ?? false
    });
};
