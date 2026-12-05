/**
 * Bodies no other file draws, for the monsters of the old stories and the monstrous animals
 * (`Monsters.ts`): a scorpion and a crab, an ant, a beetle, a mantis and a hornet, a centipede, a
 * worm that rears out of the sand, a slug and a snail, a jellyfish, the fishes — a shark, a
 * catfish, an angler, a ghost whale's bones, a dolphin, a ray, a makara — and the household
 * spooks of Japan: an umbrella, a lantern, a flying head, a sea-monk and a strip of cloth.
 *
 * Hung on a figure's bones as everything in `Creatures.ts` and `Oddities.ts` is, so the same
 * animations drive them; each picks the blow, the gait and the cast that suit it
 * (`Animations.ts`): the scorpion stings and scuttles, the crab pinches, the fish swim, the
 * umbrella hops on its one leg, the lantern swells with light and spits fire.
 */

import { ClassLook, View } from '../types';
import { BONE, DARK, effects, eye, look, mirrorX, Parts, Pivots, shadow } from './Creatures';
import { spark } from './Bodies';
import { Gait, Melee, Motion } from './Animations';
import { tint } from '../utils/Tint';

/** A jointed leg, from the body out to a knee and down to a foot. */
const leg = (from: [number, number], knee: [number, number], foot: [number, number], colour: string, w = 1) =>
    `<path d="M${from[0]} ${from[1]} L${knee[0]} ${knee[1]} L${foot[0]} ${foot[1]}" stroke="${colour}" stroke-width="${w}"
           fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;

/** The same legs on the other side. */
const flipLeg = (from: [number, number], knee: [number, number], foot: [number, number], colour: string, w = 1) =>
    leg([32 - from[0], from[1]], [32 - knee[0], knee[1]], [32 - foot[0], foot[1]], colour, w);

/** A row of teeth along a line, pointing down from it (or up, with `up`). */
const teeth = (x0: number, x1: number, y: number, n: number, size = 0.9, up = false): string => {
    const step = (x1 - x0) / n;
    const d = Array.from({ length: n }, (_, i) => {
        const x = x0 + i * step;
        return `M${x} ${y} L${x + step / 2} ${up ? y - size : y + size} L${x + step} ${y} Z`;
    }).join(' ');
    return `<path d="${d}" fill="${BONE}"/>`;
};

interface Built {
    views: Record<View, Parts>;
    pivots: Record<View, Pivots>;
    melee: Melee;
    motion: Motion;
    glows?: boolean;
}

/* ==== A scorpion ================================================================================= */

export interface Scorpion {
    kind: 'scorpion';
    coat: string;
    eyes: string;
    sting?: string;
    magic?: string;
}

const scorpion = (s: Scorpion): Built => {
    const c = s.coat;
    const dark = tint(c, -0.25);
    const sting = s.sting ?? tint(c, -0.45);
    const magic = s.magic ?? '#c8ff60';
    const segs = (pts: Array<[number, number, number]>) => pts.map(([x, y, r], i) =>
        `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.86}" fill="${i % 2 ? dark : c}"/>`).join('');
    const legsLeft: Array<[[number, number], [number, number], [number, number]]> = [
        [[12, 29.4], [8.4, 27.6], [5.4, 37.6]], [[12, 30.4], [7.6, 29.6], [3.6, 37]], [[12.4, 31.2], [8.2, 31.6], [4, 35.6]], [[13, 32], [9.6, 33.4], [6.4, 38]]
    ];
    const pincer = (x: number, y: number, colour: string) => `
        <ellipse cx="${x}" cy="${y}" rx="1.9" ry="2.4" fill="${colour}"/>
        <path d="M${x - 1.2} ${y - 1.8} Q${x - 2.2} ${y - 4.6} ${x - 1.2} ${y - 5.8} Q${x - 0.6} ${y - 3.8} ${x} ${y - 2.2} Z
                 M${x + 1.2} ${y - 1.8} Q${x + 2.2} ${y - 4.6} ${x + 1.2} ${y - 5.6} Q${x + 1} ${y - 3.8} ${x + 0.4} ${y - 2.2} Z" fill="${colour}"/>`;
    const fx = effects(magic, [16, 28.6], [16, 28], true);
    const sfx = effects(magic, [4, 28.4], [16, 29], true);
    const carapace = `<ellipse cx="16" cy="30" rx="6.4" ry="3.8" fill="${c}"/>
        <path d="M10.6 29 Q16 27 21.4 29 M10.2 31 Q16 29.4 21.8 31" stroke="${dark}" stroke-width="0.5" fill="none"/>`;
    const frontTail = `${segs([[16, 26.4, 2.4], [16, 22.8, 2.2], [16.6, 19.4, 2], [17.6, 16.4, 1.8], [17.8, 13.4, 1.6]])}
        <path d="M18.2 12.2 Q15.6 10.6 14.6 14.2 Q15.8 12.8 17.8 13.6 Z" fill="${sting}"/>`;
    return {
        views: {
            front: {
                shadow: shadow(16, 12),
                cape: frontTail,
                legFront: legsLeft.map(([a, b, f]) => leg(a, b, f, dark)).join(''),
                legBack: legsLeft.map(([a, b, f]) => flipLeg(a, b, f, dark)).join(''),
                torso: carapace,
                head: `<ellipse cx="16" cy="32.6" rx="3.4" ry="1.8" fill="${dark}"/>
                       <path d="M14.6 33.6 L14.2 35 L15.4 34.2 Z M17.4 33.6 L17.8 35 L16.6 34.2 Z" fill="${DARK}"/>`,
                eyes: `<circle cx="15.2" cy="31.8" r="0.45" fill="${s.eyes}"/><circle cx="16.8" cy="31.8" r="0.45" fill="${s.eyes}"/>
                       <circle cx="13.6" cy="32.4" r="0.3" fill="${s.eyes}"/><circle cx="18.4" cy="32.4" r="0.3" fill="${s.eyes}"/>`,
                armFront: `<path d="M11.4 30.4 L7.6 28.8 L5.8 26" stroke="${c}" stroke-width="1.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>${pincer(5.4, 24.6, c)}`,
                armBack: `<path d="M20.6 30.4 L24.4 28.8 L26.2 26" stroke="${c}" stroke-width="1.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>${pincer(26.6, 24.6, c)}`,
                ...fx.parts
            },
            side: {
                shadow: shadow(16, 13),
                cape: `${segs([[24.6, 29.4, 2.2], [26.6, 26.4, 2], [27.4, 22.8, 1.9], [26.6, 19.4, 1.7], [24.4, 17, 1.6]])}
                       <path d="M23.4 16.2 Q20.4 15.4 19.8 18.6 Q21.4 17 23 18 Z" fill="${sting}"/>`,
                legBack: [14, 16.4, 18.8, 21.2].map(x => leg([x, 31], [x - 2, 29.4], [x - 3, 38], tint(dark, -0.15))).join(''),
                legFront: [13.4, 15.8, 18.2, 20.6].map(x => leg([x, 31.6], [x - 2.4, 30.4], [x - 2.6, 38], dark)).join(''),
                armBack: `<path d="M10.4 30 L7.4 28.4 L5 27.6" stroke="${dark}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
                          <ellipse cx="3.8" cy="27.4" rx="2" ry="1.4" fill="${dark}"/><path d="M2.4 26.6 L0 25.6 L2 27.4 Z M2.4 28 L0.2 28.8 L2.2 27.4 Z" fill="${dark}"/>`,
                torso: `<ellipse cx="16.4" cy="31" rx="8.4" ry="3" fill="${c}"/>
                        <path d="M12 29 Q13 31 12 33 M15 28.6 Q16 31 15 33.4 M18 28.6 Q19 31 18 33.4 M21 29 Q22 31 21 33" stroke="${dark}" stroke-width="0.45" fill="none"/>`,
                head: `<ellipse cx="9" cy="31.4" rx="2.2" ry="1.8" fill="${dark}"/>`,
                eyes: `<circle cx="8.6" cy="30.4" r="0.45" fill="${s.eyes}"/>`,
                armFront: `<path d="M9.4 31 L6.6 30.2 L4.6 29.4" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
                           <ellipse cx="3.4" cy="29.2" rx="2.2" ry="1.6" fill="${c}"/><path d="M1.8 28.4 L-1 27.4 L1.4 29 Z M1.8 30 L-0.8 30.8 L1.6 29.4 Z" fill="${c}"/>`,
                ...sfx.parts
            },
            back: {
                shadow: shadow(16, 12),
                legFront: legsLeft.map(([a, b, f]) => leg(a, b, f, dark)).join(''),
                legBack: legsLeft.map(([a, b, f]) => flipLeg(a, b, f, dark)).join(''),
                armFront: `<path d="M11.4 30.4 L7.6 28.8 L5.8 26" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>${pincer(5.4, 24.6, c)}`,
                armBack: `<path d="M20.6 30.4 L24.4 28.8 L26.2 26" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>${pincer(26.6, 24.6, c)}`,
                torso: carapace,
                cape: frontTail
            }
        },
        pivots: {
            front: { cape: [16, 27.6], legFront: [12.4, 30.4], legBack: [19.6, 30.4], armFront: [11.4, 30.4], armBack: [20.6, 30.4], head: [16, 31], ...fx.pivots },
            back: { cape: [16, 27.6], legFront: [12.4, 30.4], legBack: [19.6, 30.4], armFront: [11.4, 30.4], armBack: [20.6, 30.4] },
            side: { cape: [23, 29.6], legFront: [16, 31.6], legBack: [16, 31], armFront: [9.4, 31], armBack: [10.4, 30], head: [9, 31], ...sfx.pivots }
        },
        melee: 'sting', motion: { gait: 'scuttle', cast: 'roar' }
    };
};

/* ==== A crab ===================================================================================== */

export interface Crab {
    kind: 'crab';
    coat: string;
    eyes: string;
    /** The heikegani's: a scowling warrior's face on the shell. */
    face?: boolean;
    /** A spiny edge to the shell. */
    spikes?: boolean;
    /** Claws half as big again: Karkinos's. */
    bigClaws?: boolean;
    magic?: string;
}

const crab = (k: Crab): Built => {
    const c = k.coat;
    const dark = tint(c, -0.28);
    const light = tint(c, 0.25);
    const magic = k.magic ?? '#9ad7ff';
    const s = k.bigClaws ? 1.3 : 1;
    const claw = (x: number, y: number, flip: boolean) => {
        const g = `<ellipse cx="0" cy="0" rx="2.8" ry="2.2" fill="${c}"/>
            <path d="M-1.8 -1.4 Q-3.4 -5 -0.4 -5.8 Q-1 -3.4 0.6 -1.8 Z" fill="${c}"/>
            <path d="M1.6 -1.6 Q3 -4.2 1.8 -5.6 Q3.8 -4.8 3.2 -1.2 Z" fill="${dark}"/>
            <ellipse cx="-0.6" cy="0.4" rx="1.2" ry="0.7" fill="${light}" opacity="0.6"/>`;
        return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${g}</g>`;
    };
    const spikes = k.spikes
        ? `<path d="${Array.from({ length: 8 }, (_, i) => { const x = 8.6 + i * 2; return `M${x} 23.6 L${x + 1} ${21.6 - Math.sin((i / 7) * Math.PI) * 1.2} L${x + 2} 23.4`; }).join(' ')}" fill="${dark}"/>` : '';
    const shell = `${spikes}<path d="M7 28 Q7 21.6 16 21.6 Q25 21.6 25 28 Q16 32.6 7 28 Z" fill="${c}"/>
        <path d="M9 27 Q16 24 23 27" stroke="${dark}" stroke-width="0.5" fill="none"/>`;
    const face = k.face ? `
        <path d="M10.6 24.2 L14.6 25.8 M21.4 24.2 L17.4 25.8" stroke="${DARK}" stroke-width="0.9" stroke-linecap="round"/>
        <ellipse cx="13" cy="26.4" rx="1.3" ry="0.7" fill="${dark}"/><ellipse cx="19" cy="26.4" rx="1.3" ry="0.7" fill="${dark}"/>
        <path d="M16 25.4 L15.2 28 L16.8 28" stroke="${dark}" stroke-width="0.5" fill="none"/>
        <path d="M12.4 29.6 Q16 27.6 19.6 29.6 M12.6 28.6 Q14 29.6 16 28.8 Q18 29.6 19.4 28.6" stroke="${DARK}" stroke-width="0.6" fill="none"/>` : '';
    const legsLeft: Array<[[number, number], [number, number], [number, number]]> = [
        [[9.4, 28], [5.4, 26.4], [3.4, 37.4]], [[10, 29], [5.6, 29], [4.6, 38]], [[11, 29.8], [7.4, 31], [6.8, 38.2]]
    ];
    const stalks = `<path d="M13.4 22.6 L12.8 18.8 M18.6 22.6 L19.2 18.8" stroke="${c}" stroke-width="0.9" stroke-linecap="round"/>`;
    const fx = effects(magic, [16, 28.4], [16, 27], true);
    const sfx = effects(magic, [6.4, 26], [16, 27], true);
    return {
        views: {
            front: {
                shadow: shadow(16, 12),
                hairBack: stalks,
                legFront: legsLeft.map(([a, b, f]) => leg(a, b, f, dark, 1.1)).join(''),
                legBack: legsLeft.map(([a, b, f]) => flipLeg(a, b, f, dark, 1.1)).join(''),
                torso: `${shell}${face}`,
                head: `<path d="M14.6 29.6 L15 31 L15.6 29.8 M17.4 29.6 L17 31 L16.4 29.8" stroke="${dark}" stroke-width="0.5" fill="none"/>`,
                eyes: `${eye(12.8, 18.4, k.eyes, 0.8, true)}${eye(19.2, 18.4, k.eyes, 0.8, true)}`,
                armFront: `<path d="M9.4 26.4 L6.4 23.6" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>${claw(5.4, 21.4, false)}`,
                armBack: `<path d="M22.6 26.4 L25.6 23.6" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>${claw(26.6, 21.4, true)}`,
                ...fx.parts
            },
            side: {
                shadow: shadow(16, 10),
                hairBack: `<path d="M11 23.4 L10.4 19.6" stroke="${c}" stroke-width="0.9" stroke-linecap="round"/>`,
                legBack: [14, 17, 20].map(x => leg([x, 29], [x + 2.6, 27.6], [x + 3.4, 38], tint(dark, -0.15), 1.1)).join(''),
                torso: `<path d="M8 28.4 Q8.4 22 16.4 21.8 Q24 22.2 24.4 28.4 Q16 31.6 8 28.4 Z" fill="${c}"/>${k.spikes
                    ? `<path d="M9.4 24 L10.4 21.4 L11.6 23 L12.8 20.8 L14 22.4 L15.4 20.6 L16.6 22.2 L18 20.6 L19.2 22.4 L20.6 21 L21.6 23" fill="${dark}"/>` : ''}`,
                legFront: [11, 14, 17].map(x => leg([x, 29.6], [x - 2.6, 28.4], [x - 3.4, 38], dark, 1.1)).join(''),
                eyes: eye(10.4, 19.2, k.eyes, 0.75, true),
                head: k.face ? `<path d="M9.4 25.6 L12 26.6 M9.6 28.4 Q11 27.6 12.6 28.4" stroke="${DARK}" stroke-width="0.6"/>` : undefined,
                armFront: `<path d="M9.6 26.6 L6.6 24.6" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>${claw(5.4, 22.6, false)}`,
                ...sfx.parts
            },
            back: {
                shadow: shadow(16, 12),
                hairBack: stalks,
                legFront: legsLeft.map(([a, b, f]) => leg(a, b, f, dark, 1.1)).join(''),
                legBack: legsLeft.map(([a, b, f]) => flipLeg(a, b, f, dark, 1.1)).join(''),
                armFront: `<path d="M9.4 26.4 L6.4 23.6" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>${claw(5.4, 21.4, false)}`,
                armBack: `<path d="M22.6 26.4 L25.6 23.6" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>${claw(26.6, 21.4, true)}`,
                torso: shell
            }
        },
        pivots: {
            front: { armFront: [9.4, 26.4], armBack: [22.6, 26.4], legFront: [10, 29], legBack: [22, 29], hairBack: [16, 22], head: [16, 29], ...fx.pivots },
            back: { armFront: [9.4, 26.4], armBack: [22.6, 26.4], legFront: [10, 29], legBack: [22, 29], hairBack: [16, 22] },
            side: { armFront: [9.6, 26.6], legFront: [14, 29.6], legBack: [17, 29], hairBack: [11, 23], head: [10, 27], ...sfx.pivots }
        },
        melee: 'pinch', motion: { gait: 'scuttle', cast: 'roar' }
    };
};

/* ==== Insects ==================================================================================== */

export interface Insect {
    kind: 'insect';
    /** An ant, a stag beetle, a mantis, a hornet. */
    form: 'ant' | 'beetle' | 'mantis' | 'hornet';
    coat: string;
    light?: string;
    eyes: string;
    /** A hornet's bands. */
    stripes?: string;
    magic?: string;
}

const insect = (n: Insect): Built => {
    const c = n.coat;
    const dark = tint(c, -0.28);
    const light = n.light ?? tint(c, 0.3);
    const magic = n.magic ?? '#c8ff60';
    const antennae = (x: number, y: number, side: boolean) => side
        ? `<path d="M${x} ${y} Q${x - 1.6} ${y - 4} ${x - 4.6} ${y - 4.6}" stroke="${dark}" stroke-width="0.45" fill="none"/>`
        : `<path d="M${x - 1.4} ${y} Q${x - 4} ${y - 4} ${x - 6.6} ${y - 4.6} M${x + 1.4} ${y} Q${x + 4} ${y - 4} ${x + 6.6} ${y - 4.6}" stroke="${dark}" stroke-width="0.45" fill="none"/>`;

    switch (n.form) {
        case 'ant': {
            const fx = effects(magic, [16, 33.4], [16, 27], true);
            const sfx = effects(magic, [5.4, 30.6], [16, 28], true);
            const head = `<ellipse cx="16" cy="29.6" rx="3.8" ry="3.2" fill="${c}"/>
                <path d="M13.6 31.6 Q12.4 34.2 14.6 34.6 Q14.4 33.4 15.2 32.4 Z M18.4 31.6 Q19.6 34.2 17.4 34.6 Q17.6 33.4 16.8 32.4 Z" fill="${dark}"/>
                ${antennae(16, 27, false)}`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 11),
                        robe: `<ellipse cx="16" cy="23.6" rx="5.4" ry="5" fill="${dark}"/><path d="M11.4 22.4 Q16 20.6 20.6 22.4" stroke="${c}" stroke-width="0.4" fill="none"/>`,
                        legFront: `${leg([14, 27.6], [9.6, 25.6], [7, 37.6], dark)}${leg([14, 28.4], [9, 29.6], [8.4, 38], dark)}`,
                        legBack: `${flipLeg([14, 27.6], [9.6, 25.6], [7, 37.6], dark)}${flipLeg([14, 28.4], [9, 29.6], [8.4, 38], dark)}`,
                        torso: `<ellipse cx="16" cy="27.4" rx="3" ry="2.4" fill="${c}"/>`,
                        head, eyes: `${eye(14.2, 29, n.eyes, 0.7, true)}${eye(17.8, 29, n.eyes, 0.7, true)}`,
                        armFront: leg([13.6, 29.2], [10.4, 31.4], [11, 38], dark),
                        armBack: flipLeg([13.6, 29.2], [10.4, 31.4], [11, 38], dark),
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(17, 12),
                        legBack: [15.4, 17, 18.6].map(x => leg([x, 29], [x + 2.4, 27], [x + 3.6, 38], tint(dark, -0.15))).join(''),
                        robe: `<ellipse cx="24.6" cy="27" rx="5" ry="4" fill="${dark}"/><circle cx="20" cy="28.4" r="0.9" fill="${c}"/>`,
                        torso: `<ellipse cx="16.8" cy="28.6" rx="3.4" ry="2.2" fill="${c}"/>`,
                        legFront: [15, 16.8, 18.4].map(x => leg([x, 29.6], [x - 2.4, 28], [x - 3.4, 38], dark)).join(''),
                        head: `<ellipse cx="10.4" cy="28.2" rx="3.4" ry="2.8" fill="${c}"/>
                               <path d="M7.4 29 Q4.6 30 5 31.6 Q6.4 30.4 7.8 30.6 Z" fill="${dark}"/>${antennae(10, 25.8, true)}`,
                        eyes: eye(9.4, 27.4, n.eyes, 0.65, true),
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 11),
                        legFront: `${leg([14, 27.6], [9.6, 25.6], [7, 37.6], dark)}${leg([14, 28.4], [9, 29.6], [8.4, 38], dark)}`,
                        legBack: `${flipLeg([14, 27.6], [9.6, 25.6], [7, 37.6], dark)}${flipLeg([14, 28.4], [9, 29.6], [8.4, 38], dark)}`,
                        torso: `<ellipse cx="16" cy="27.4" rx="3" ry="2.4" fill="${c}"/>`,
                        head: `<ellipse cx="16" cy="29.6" rx="3.8" ry="3.2" fill="${c}"/>${antennae(16, 27, false)}`,
                        robe: `<ellipse cx="16" cy="25" rx="5.8" ry="5.2" fill="${dark}"/>`
                    }
                },
                pivots: {
                    front: { legFront: [14, 28], legBack: [18, 28], armFront: [13.6, 29.2], armBack: [18.4, 29.2], head: [16, 28], ...fx.pivots },
                    back: { legFront: [14, 28], legBack: [18, 28] },
                    side: { legFront: [17, 29.6], legBack: [17, 29], head: [12, 28], ...sfx.pivots }
                },
                melee: 'bite', motion: { gait: 'scuttle', cast: 'roar' }
            };
        }
        case 'beetle': {
            const fx = effects(magic, [16, 30.4], [16, 26], true);
            const sfx = effects(magic, [3, 27], [17, 27], true);
            const shell = `<path d="M8.4 30 Q8.4 19.6 16 19.6 Q23.6 19.6 23.6 30 Q16 33 8.4 30 Z" fill="${c}"/>
                <path d="M16 20 L16 32.4" stroke="${dark}" stroke-width="0.6"/>
                <path d="M10.6 23 Q12 21.4 14 21.6" stroke="${light}" stroke-width="0.7" fill="none" opacity="0.7"/>`;
            const jaws = `<path d="M14.4 31 Q10 31.4 7.6 27.4 Q9.2 28.6 10.6 28.8 L10 27.2 L11.6 28.8 Q13 29.6 14.6 30 Z" fill="${light}"/>
                <path d="${mirrorX('M14.4 31 Q10 31.4 7.6 27.4 Q9.2 28.6 10.6 28.8 L10 27.2 L11.6 28.8 Q13 29.6 14.6 30 Z')}" fill="${light}"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 11),
                        legFront: `${leg([10.6, 28], [6.6, 27], [5, 37.6], dark)}${leg([11, 30], [7, 31.6], [6.6, 38], dark)}`,
                        legBack: `${flipLeg([10.6, 28], [6.6, 27], [5, 37.6], dark)}${flipLeg([11, 30], [7, 31.6], [6.6, 38], dark)}`,
                        torso: shell,
                        head: `<ellipse cx="16" cy="31" rx="3.6" ry="2.4" fill="${dark}"/>${jaws}${antennae(16, 29.4, false)}`,
                        eyes: `${eye(14, 30.6, n.eyes, 0.55, true)}${eye(18, 30.6, n.eyes, 0.55, true)}`,
                        armFront: leg([12.4, 31], [9.6, 33.4], [10.4, 38], dark),
                        armBack: flipLeg([12.4, 31], [9.6, 33.4], [10.4, 38], dark),
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(17, 12),
                        legBack: [15, 18, 21].map(x => leg([x, 30], [x + 2, 28.4], [x + 3.4, 38], tint(dark, -0.15))).join(''),
                        torso: `<path d="M10 30.6 Q11 21.6 19.6 21.6 Q28 22 28.4 30.6 Z" fill="${c}"/>
                                <path d="M13 24 Q16 22.4 19 22.8" stroke="${light}" stroke-width="0.7" fill="none" opacity="0.7"/>`,
                        legFront: [13, 16, 19].map(x => leg([x, 30.4], [x - 2.4, 29], [x - 3.2, 38], dark)).join(''),
                        head: `<ellipse cx="8.8" cy="29.6" rx="2.6" ry="2.2" fill="${dark}"/>
                               <path d="M7.4 29.6 Q3 29 1.4 25.4 Q3.6 27 5 27.2 L4.6 25.6 L6 27.4 Q7 28.2 7.8 28.6 Z" fill="${dark}"/>${antennae(8.4, 27.6, true)}`,
                        eyes: eye(8, 28.8, n.eyes, 0.5, true),
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 11),
                        legFront: `${leg([10.6, 28], [6.6, 27], [5, 37.6], dark)}${leg([11, 30], [7, 31.6], [6.6, 38], dark)}`,
                        legBack: `${flipLeg([10.6, 28], [6.6, 27], [5, 37.6], dark)}${flipLeg([11, 30], [7, 31.6], [6.6, 38], dark)}`,
                        torso: shell
                    }
                },
                pivots: {
                    front: { legFront: [11, 29], legBack: [21, 29], armFront: [12.4, 31], armBack: [19.6, 31], head: [16, 29], ...fx.pivots },
                    back: { legFront: [11, 29], legBack: [21, 29] },
                    side: { legFront: [16, 30.4], legBack: [18, 30], head: [10, 29], ...sfx.pivots }
                },
                melee: 'gore', motion: { gait: 'scuttle', cast: 'roar' }
            };
        }
        case 'mantis': {
            const fx = effects(magic, [16, 15.6], [16, 22], true);
            const sfx = effects(magic, [6.6, 14], [16, 22], true);
            const spikes = (d: string) => `<path d="${d}" stroke="${light}" stroke-width="0.35"/>`;
            const raptor = `<path d="M14.8 17.4 L11 22.6 L12.6 17.4" stroke="${c}" stroke-width="1.3" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
                ${spikes('M11.6 21.2 L10.6 21 M12 20.2 L11 19.8 M12.6 19 L11.8 18.6')}`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 9),
                        cape: `<path d="M12.6 18 Q14.6 30 16 35 Q17.4 30 19.4 18 Z" fill="${light}" opacity="0.55"/>`,
                        robe: `<ellipse cx="16" cy="29.4" rx="3.4" ry="5.4" fill="${dark}"/>`,
                        legFront: `${leg([15, 26], [10.6, 24.6], [8.4, 37.8], dark, 0.8)}${leg([15.2, 27.4], [11, 30], [10.6, 38], dark, 0.8)}`,
                        legBack: `${flipLeg([15, 26], [10.6, 24.6], [8.4, 37.8], dark, 0.8)}${flipLeg([15.2, 27.4], [11, 30], [10.6, 38], dark, 0.8)}`,
                        torso: `<path d="M14.6 28 L15 16 L17 16 L17.4 28 Z" fill="${c}"/>`,
                        head: `<path d="M11.6 11.4 Q16 9.4 20.4 11.4 L16 16.8 Z" fill="${c}"/>
                               <path d="M14.6 10.6 Q12 5 9 3.4 M17.4 10.6 Q20 5 23 3.4" stroke="${dark}" stroke-width="0.4" fill="none"/>
                               <path d="M15.2 15.4 L16 16.6 L16.8 15.4" stroke="${dark}" stroke-width="0.4" fill="none"/>`,
                        eyes: `${eye(12.4, 11.6, n.eyes, 1.2, true)}${eye(19.6, 11.6, n.eyes, 1.2, true)}`,
                        armFront: raptor,
                        armBack: `<g transform="translate(32 0) scale(-1 1)">${raptor}</g>`,
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(17, 11),
                        cape: `<path d="M16 24.6 Q22 22.4 29 25.6 Q22 26.4 16 26.4 Z" fill="${light}" opacity="0.6"/>`,
                        robe: `<path d="M16.4 26.4 Q23 24.6 29.6 27.6 Q23 30.6 16.4 29 Z" fill="${dark}"/>`,
                        legBack: `${leg([17, 27.6], [20, 24.6], [23, 38], tint(dark, -0.15), 0.8)}${leg([16.4, 28], [14.6, 26], [12.6, 38], tint(dark, -0.15), 0.8)}`,
                        legFront: `${leg([17.4, 28], [21.4, 26.4], [24.4, 38], dark, 0.8)}${leg([16.8, 28.4], [14.4, 27.4], [14, 38], dark, 0.8)}`,
                        torso: `<path d="M16 28.4 L11.4 15.6 L13.4 15 L18.2 27.6 Z" fill="${c}"/>`,
                        head: `<path d="M13.4 11.6 L8.4 12.6 L11.2 16 Z" fill="${c}"/>
                               <path d="M10.6 11.8 Q8 6 4.6 4.4" stroke="${dark}" stroke-width="0.4" fill="none"/>`,
                        eyes: eye(11.6, 12.4, n.eyes, 1.1, true),
                        armFront: `<path d="M12.4 17.4 L7.6 20.6 L10.4 16.2" stroke="${c}" stroke-width="1.3" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
                                   ${spikes('M8.4 19.4 L7.6 18.8 M9.2 18.4 L8.4 17.8')}`,
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 9),
                        legFront: `${leg([15, 26], [10.6, 24.6], [8.4, 37.8], dark, 0.8)}${leg([15.2, 27.4], [11, 30], [10.6, 38], dark, 0.8)}`,
                        legBack: `${flipLeg([15, 26], [10.6, 24.6], [8.4, 37.8], dark, 0.8)}${flipLeg([15.2, 27.4], [11, 30], [10.6, 38], dark, 0.8)}`,
                        robe: `<ellipse cx="16" cy="29.4" rx="3.4" ry="5.4" fill="${dark}"/>`,
                        torso: `<path d="M14.6 28 L15 16 L17 16 L17.4 28 Z" fill="${c}"/>`,
                        armFront: raptor, armBack: `<g transform="translate(32 0) scale(-1 1)">${raptor}</g>`,
                        cape: `<path d="M12.6 17 Q14.6 30 16 35 Q17.4 30 19.4 17 Z" fill="${light}" opacity="0.7"/>`,
                        head: `<path d="M11.6 11.4 Q16 9.4 20.4 11.4 L16 16.8 Z" fill="${c}"/>`
                    }
                },
                pivots: {
                    front: { armFront: [14.8, 17.4], armBack: [17.2, 17.4], legFront: [15, 26.6], legBack: [17, 26.6], head: [16, 16], cape: [16, 18], ...fx.pivots },
                    back: { armFront: [14.8, 17.4], armBack: [17.2, 17.4], legFront: [15, 26.6], legBack: [17, 26.6], head: [16, 16] },
                    side: { armFront: [12.4, 17.4], legFront: [17, 28], legBack: [17, 27.6], head: [12, 15], cape: [16, 25], ...sfx.pivots }
                },
                melee: 'pinch', motion: { gait: 'prowl', cast: 'roar' }
            };
        }
        case 'hornet': {
            const band = n.stripes ?? DARK;
            const fx = effects(magic, [16, 34.6], [16, 24], true);
            const sfx = effects(magic, [26.4, 27], [16, 23], true);
            const wing = (cx: number, cy: number, angle: number) => `<g transform="rotate(${angle} ${cx} ${cy})">
                <ellipse cx="${cx}" cy="${cy - 4.4}" rx="2" ry="4.8" fill="#ffffff" opacity="0.55"/>
                <path d="M${cx} ${cy} L${cx} ${cy - 8.4}" stroke="${dark}" stroke-width="0.25" opacity="0.6"/></g>`;
            const abdomen = `<path d="M12.6 24 Q12.2 30 16 34.4 Q19.8 30 19.4 24 Q16 22.6 12.6 24 Z" fill="${c}"/>
                <path d="M12.8 26.4 Q16 27.6 19.2 26.4 L19 28 Q16 29.2 13 28 Z M13.6 30.2 Q16 31.4 18.4 30.2 L17.8 31.8 Q16 32.8 14.2 31.8 Z" fill="${band}"/>
                <path d="M15.5 34 L16 36.6 L16.5 34 Z" fill="${DARK}"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 6, 1.4),
                        cape: abdomen,
                        legFront: `${leg([14.6, 23], [12.6, 26.4], [13, 30], dark, 0.6)}${leg([15, 23.4], [14, 27.4], [14.6, 30.6], dark, 0.6)}`,
                        legBack: `${flipLeg([14.6, 23], [12.6, 26.4], [13, 30], dark, 0.6)}${flipLeg([15, 23.4], [14, 27.4], [14.6, 30.6], dark, 0.6)}`,
                        torso: `<ellipse cx="16" cy="21.2" rx="3.6" ry="3.2" fill="${band}"/><ellipse cx="16" cy="20.6" rx="2.6" ry="2" fill="${c}" opacity="0.5"/>`,
                        head: `<ellipse cx="16" cy="15.6" rx="3.6" ry="3.2" fill="${light}"/>
                               <path d="M14.8 18.2 L14.4 19.6 L15.6 18.8 Z M17.2 18.2 L17.6 19.6 L16.4 18.8 Z" fill="${DARK}"/>${antennae(16, 13, false)}`,
                        eyes: `<ellipse cx="13.6" cy="15" rx="1.3" ry="1.9" fill="${n.eyes}"/><ellipse cx="18.4" cy="15" rx="1.3" ry="1.9" fill="${n.eyes}"/>`,
                        armFront: wing(13.4, 19.6, -38),
                        armBack: wing(18.6, 19.6, 38),
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 7, 1.4),
                        cape: `<path d="M15.6 22.4 Q22 20.6 26.2 26.4 Q22 28.2 16.4 25.6 Z" fill="${c}"/>
                               <path d="M19 21.8 Q19.6 24.4 19 26.4 M22 22.6 Q22.6 25 22 27 " stroke="${band}" stroke-width="1.1" fill="none"/>
                               <path d="M26 26 L28.4 27.4 L25.8 27 Z" fill="${DARK}"/>`,
                        armBack: wing(15.4, 20, 26),
                        legBack: leg([14.4, 22.6], [16, 26], [15.4, 29.6], tint(dark, -0.15), 0.6),
                        torso: `<ellipse cx="13.6" cy="21" rx="3.4" ry="3" fill="${band}"/>`,
                        legFront: leg([13.6, 23], [12.4, 26.6], [13.4, 30], dark, 0.6),
                        head: `<ellipse cx="9" cy="18.6" rx="2.8" ry="3" fill="${light}"/>${antennae(8.4, 16, true)}`,
                        eyes: `<ellipse cx="8.4" cy="18" rx="1.1" ry="1.7" fill="${n.eyes}"/>`,
                        armFront: wing(14, 19.6, 14),
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 6, 1.4),
                        legFront: `${leg([14.6, 23], [12.6, 26.4], [13, 30], dark, 0.6)}`,
                        legBack: `${flipLeg([14.6, 23], [12.6, 26.4], [13, 30], dark, 0.6)}`,
                        torso: `<ellipse cx="16" cy="21.2" rx="3.6" ry="3.2" fill="${band}"/>`,
                        cape: abdomen,
                        head: `<ellipse cx="16" cy="15.6" rx="3.4" ry="3" fill="${light}"/>${antennae(16, 13, false)}`,
                        armFront: wing(13.4, 19.6, -38),
                        armBack: wing(18.6, 19.6, 38)
                    }
                },
                pivots: {
                    front: { armFront: [13.4, 19.6], armBack: [18.6, 19.6], cape: [16, 23.6], legFront: [14.8, 23], legBack: [17.2, 23], head: [16, 18], ...fx.pivots },
                    back: { armFront: [13.4, 19.6], armBack: [18.6, 19.6], cape: [16, 23.6], legFront: [14.8, 23], legBack: [17.2, 23] },
                    side: { armFront: [14, 19.6], armBack: [15.4, 20], cape: [16, 23.4], legFront: [13.6, 23], legBack: [14.4, 22.6], head: [10, 19], ...sfx.pivots }
                },
                melee: 'sting', motion: { gait: 'flap', cast: 'roar' }
            };
        }
    }
};

/* ==== A centipede ================================================================================ */

export interface Centipede {
    kind: 'centipede';
    coat: string;
    head: string;
    legs: string;
    eyes: string;
    magic?: string;
}

const centipede = (p: Centipede): Built => {
    const c = p.coat;
    const dark = tint(c, -0.25);
    const magic = p.magic ?? '#c8ff60';
    /* Reared up towards you, from the head down to the ground, each segment with its pair of legs and on a bone of its own. */
    const rings: Array<{ x: number; y: number; w: number; layer: 'torso' | 'armFront' | 'armBack' | 'legFront' | 'legBack' | 'robe' }> = [
        { x: 16, y: 17.4, w: 4.6, layer: 'torso' }, { x: 15.4, y: 20.8, w: 5, layer: 'armFront' }, { x: 16.4, y: 24.2, w: 5.4, layer: 'armBack' },
        { x: 15.6, y: 27.6, w: 5.8, layer: 'legFront' }, { x: 16.4, y: 31, w: 6.2, layer: 'legBack' }, { x: 16, y: 34.4, w: 6.6, layer: 'robe' }
    ];
    const ring = (x: number, y: number, w: number, i: number) => `
        <path d="M${x - w} ${y} L${x - w - 3} ${y + 1.6} L${x - w - 3.4} ${y + 3} M${x + w} ${y} L${x + w + 3} ${y + 1.6} L${x + w + 3.4} ${y + 3}"
              stroke="${p.legs}" stroke-width="0.7" fill="none" stroke-linecap="round"/>
        <ellipse cx="${x}" cy="${y}" rx="${w}" ry="2" fill="${i % 2 ? dark : c}"/>
        <path d="M${x - w + 1} ${y - 0.6} Q${x} ${y - 1.6} ${x + w - 1} ${y - 0.6}" stroke="${tint(c, 0.25)}" stroke-width="0.35" fill="none"/>`;
    const front: Parts = { shadow: shadow(16, 11) };
    rings.forEach((r, i) => { front[r.layer] = `${front[r.layer] ?? ''}${ring(r.x, r.y, r.w, i)}`; });
    const frontHead = `<path d="M13.6 10.6 Q10 4 6 3 M18.4 10.6 Q22 4 26 3" stroke="${p.legs}" stroke-width="0.5" fill="none"/>
        <ellipse cx="16" cy="13" rx="4.4" ry="3.4" fill="${p.head}"/>
        <path d="M12.6 15 Q11.4 18 13.8 18.6 Q13.4 16.8 14.6 16 Z M19.4 15 Q20.6 18 18.2 18.6 Q18.6 16.8 17.4 16 Z" fill="${DARK}"/>`;
    const fx = effects(magic, [16, 17], [16, 25], true);
    /* In profile, a long wave of segments along the ground, the head lifted at the front. */
    const side: Parts = { shadow: shadow(17, 14) };
    const layers: Array<'legFront' | 'legBack' | 'torso' | 'robe' | 'armFront' | 'armBack'> = ['legFront', 'torso', 'legBack', 'robe', 'armFront', 'armBack'];
    for (let i = 9; i >= 0; i--) {
        const x = 9 + i * 2.3;
        const y = 31.6 + Math.sin(i * 0.9) * 1.2 - (i === 0 ? 2.4 : i === 1 ? 1 : 0);
        const seg = `<path d="M${x} ${y} L${x - 1} ${y + 3} L${x - 1.6} 38 M${x + 0.6} ${y} L${x + 1.6} ${y + 3} L${x + 2} 38" stroke="${p.legs}" stroke-width="0.6" fill="none"/>
            <ellipse cx="${x}" cy="${y}" rx="1.8" ry="2" fill="${i % 2 ? dark : c}"/>`;
        const layer = layers[i % layers.length];
        side[layer] = `${side[layer] ?? ''}${seg}`;
    }
    const sideHead = `<path d="M6 25.4 Q3.6 20 0.6 19.4" stroke="${p.legs}" stroke-width="0.5" fill="none"/>
        <ellipse cx="6.4" cy="27.6" rx="2.8" ry="2.4" fill="${p.head}"/>
        <path d="M4.2 28.6 Q2.4 30.4 4 31.4 Q4.4 30 5.6 29.6 Z" fill="${DARK}"/>`;
    const sfx = effects(magic, [3.6, 29.6], [16, 30], true);
    const back: Parts = { ...front, shadow: shadow(16, 11) };
    return {
        views: {
            front: { ...front, head: frontHead, eyes: `${eye(14.2, 12.4, p.eyes, 0.6, true)}${eye(17.8, 12.4, p.eyes, 0.6, true)}`, ...fx.parts },
            side: { ...side, head: sideHead, eyes: eye(5.6, 26.8, p.eyes, 0.55, true), ...sfx.parts },
            back: { ...back, head: `<ellipse cx="16" cy="13" rx="4.4" ry="3.4" fill="${p.head}"/>` }
        },
        pivots: {
            front: { armFront: [15.4, 20.8], armBack: [16.4, 24.2], legFront: [15.6, 27.6], legBack: [16.4, 31], hem: [16, 34.4], head: [16, 16], ...fx.pivots },
            back: { armFront: [15.4, 20.8], armBack: [16.4, 24.2], legFront: [15.6, 27.6], legBack: [16.4, 31], hem: [16, 34.4], head: [16, 16] },
            side: { legFront: [9, 30], legBack: [13.6, 32], armFront: [18.2, 32], armBack: [20.5, 33], hem: [15.9, 32], head: [8, 28], ...sfx.pivots }
        },
        melee: 'bite', motion: { gait: 'scuttle', cast: 'roar' }
    };
};

/* ==== A worm that rears out of the ground ======================================================== */

export interface Worm {
    kind: 'worm';
    colour: string;
    /** The ground it breaks out of. */
    soil: string;
    eyes?: string;
    /** The Lambton Worm's: holes down either side. */
    gills?: boolean;
    magic?: string;
    melee?: Melee;
}

const worm = (w: Worm): Built => {
    const c = w.colour;
    const dark = tint(c, -0.25);
    const magic = w.magic ?? '#c8ff60';
    const maw = (x: number, y: number, r: number) => {
        const fangs = Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            const ox = x + Math.cos(a) * r * 0.78; const oy = y + Math.sin(a) * r * 0.78;
            const ix = x + Math.cos(a) * r * 0.38; const iy = y + Math.sin(a) * r * 0.38;
            const px = -Math.sin(a) * 0.5; const py = Math.cos(a) * 0.5;
            return `M${ox + px} ${oy + py} L${ix} ${iy} L${ox - px} ${oy - py} Z`;
        }).join(' ');
        return `<circle cx="${x}" cy="${y}" r="${r}" fill="${dark}"/><circle cx="${x}" cy="${y}" r="${r * 0.8}" fill="#3a1414"/>
            <path d="${fangs}" fill="${BONE}"/>`;
    };
    const gills = (side: boolean) => w.gills
        ? (side ? [[19.8, 30], [18.6, 26], [16.4, 22.4], [13.6, 19.6]] : [[11.8, 32], [11.6, 28], [12, 24], [12.8, 20], [20.2, 32], [20.4, 28], [20, 24], [19.2, 20]])
            .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="0.5" ry="0.8" fill="#2a1414"/>`).join('') : '';
    const body = `<path d="M10.4 37.4 Q9.8 28 11.8 20 Q13.4 14 16 13.4 Q18.6 14 20.2 20 Q22.2 28 21.6 37.4 Z" fill="${c}"/>
        <path d="M10.8 33.6 Q16 35 21.2 33.6 M10.8 29.6 Q16 31 21.2 29.6 M11.2 25.6 Q16 27 20.8 25.6 M12 21.6 Q16 23 20 21.6" stroke="${dark}" stroke-width="0.5" fill="none"/>${gills(false)}`;
    const soil = (cx: number, rx: number) => `<ellipse cx="${cx}" cy="37.6" rx="${rx}" ry="1.8" fill="${w.soil}"/>
        <circle cx="${cx - rx + 1.6}" cy="36.6" r="1" fill="${tint(w.soil, -0.15)}"/><circle cx="${cx + rx - 2}" cy="36.8" r="1.2" fill="${tint(w.soil, 0.1)}"/>`;
    const fx = effects(magic, [16, 14], [16, 24], true);
    const sfx = effects(magic, [7.6, 17], [16, 24], true);
    return {
        views: {
            front: {
                shadow: shadow(16, 10),
                torso: body,
                robe: soil(16, 9.4),
                head: maw(16, 13.6, 4.4),
                eyes: w.eyes ? `${eye(11.4, 11.6, w.eyes, 0.6, true)}${eye(20.6, 11.6, w.eyes, 0.6, true)}` : undefined,
                ...fx.parts
            },
            side: {
                shadow: shadow(18, 10),
                torso: `<path d="M22 37.6 Q21 26 17 19.6 Q13.6 14.6 9 15.6" stroke="${c}" stroke-width="6.6" fill="none" stroke-linecap="round"/>
                        <path d="M22 37.6 Q21 26 17 19.6 Q13.6 14.6 9 15.6" stroke="${dark}" stroke-width="6.6" fill="none" stroke-dasharray="0.45 3" opacity="0.8"/>${gills(true)}`,
                robe: soil(20, 8),
                head: `<g transform="rotate(-60 8 17)">${maw(8, 17, 3.6)}</g>`,
                eyes: w.eyes ? eye(10.6, 13, w.eyes, 0.55, true) : undefined,
                ...sfx.parts
            },
            back: {
                shadow: shadow(16, 10),
                torso: `<path d="M10.4 37.4 Q9.8 28 11.8 20 Q13.4 12 16 11.4 Q18.6 12 20.2 20 Q22.2 28 21.6 37.4 Z" fill="${c}"/>
                        <path d="M10.8 33.6 Q16 35 21.2 33.6 M10.8 29.6 Q16 31 21.2 29.6 M11.2 25.6 Q16 27 20.8 25.6 M12 21.6 Q16 23 20 21.6 M13 17.4 Q16 18.6 19 17.4" stroke="${dark}" stroke-width="0.5" fill="none"/>`,
                robe: soil(16, 9.4)
            }
        },
        pivots: {
            front: { head: [16, 20], hem: [16, 37], ...fx.pivots },
            back: { hem: [16, 37] },
            side: { head: [12, 19], hem: [20, 37], ...sfx.pivots }
        },
        melee: w.melee ?? 'bite', motion: { gait: 'slither', cast: 'roar' }
    };
};

/* ==== A slug, a snail ============================================================================ */

export interface Slug {
    kind: 'slug';
    colour: string;
    eyes: string;
    /** A snail's shell, in this colour; none for a slug or a leech. */
    shell?: string;
    /** Hairy tentacles from under the shell, Lou Carcolh's. */
    tentacles?: string;
    /** A leech's round sucking mouth, rather than eyes on stalks. */
    sucker?: boolean;
    magic?: string;
}

const slug = (g: Slug): Built => {
    const c = g.colour;
    const dark = tint(c, -0.25);
    const light = tint(c, 0.3);
    const magic = g.magic ?? '#c8ff60';
    const spiral = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${g.shell}"/>
        <path d="M${cx} ${cy} Q${cx} ${cy - r * 0.3} ${cx + r * 0.3} ${cy - r * 0.2} Q${cx + r * 0.55} ${cy + r * 0.05} ${cx + r * 0.3} ${cy + r * 0.35}
                 Q${cx} ${cy + r * 0.6} ${cx - r * 0.35} ${cy + r * 0.3} Q${cx - r * 0.65} ${cy - r * 0.1} ${cx - r * 0.3} ${cy - r * 0.55}
                 Q${cx + r * 0.2} ${cy - r * 0.85} ${cx + r * 0.65} ${cy - r * 0.45} Q${cx + r * 0.95} ${cy + r * 0.05} ${cx + r * 0.65} ${cy + r * 0.6}"
              stroke="${tint(g.shell ?? c, -0.35)}" stroke-width="0.7" fill="none"/>`;
    const hairy = (d: string) => g.tentacles ? `<path d="${d}" stroke="${g.tentacles}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <path d="${d}" stroke="${tint(g.tentacles, 0.3)}" stroke-width="2.4" fill="none" stroke-dasharray="0.2 0.9" opacity="0.7"/>` : '';
    const rings = g.sucker ? `<path d="M9.6 34 Q16 32.4 22.4 34 M10.4 30.6 Q16 29 21.6 30.6 M12 27.2 Q16 26 20 27.2" stroke="${dark}" stroke-width="0.45" fill="none"/>` : '';
    const foot = `<path d="M7.6 37.6 Q7 30 10.6 27 Q13 25 16 25 Q19 25 21.4 27 Q25 30 24.4 37.6 Z" fill="${c}"/>
        <path d="M10 29.6 Q12 27.4 14.4 27" stroke="${light}" stroke-width="0.8" fill="none" opacity="0.6"/>${rings}`;
    const headFront = g.sucker
        ? `<path d="M12 31 Q11.4 22.6 16 21.4 Q20.6 22.6 20 31 Z" fill="${c}"/>
           <circle cx="16" cy="24.4" r="2.6" fill="${dark}"/><circle cx="16" cy="24.4" r="1.7" fill="#3a1414"/>
           <path d="M16 23 L16 25.8 M14.8 25.2 L17.2 23.6 M14.8 23.6 L17.2 25.2" stroke="${BONE}" stroke-width="0.4"/>`
        : `<path d="M12 31 Q11.4 23 16 21.6 Q20.6 23 20 31 Z" fill="${c}"/>
           <path d="M14.2 22.6 L12.6 16.6 M17.8 22.6 L19.4 16.6" stroke="${c}" stroke-width="0.9" stroke-linecap="round"/>
           <path d="M14.4 26.6 Q16 27.6 17.6 26.6" stroke="${dark}" stroke-width="0.5" fill="none"/>`;
    const fx = effects(magic, [16, 26], [16, 28], !g.tentacles);
    const sfx = effects(magic, [4.6, 28], [16, 30], !g.tentacles);
    const sideBody = g.sucker
        ? `<path d="M3 37.6 Q4 29.6 14 29 Q25 29 29.6 37.6 Z" fill="${c}"/>
           <path d="M8 31.4 Q8.8 34.4 8 37.4 M12 30 Q12.8 33.6 12 37.4 M16.4 29.6 Q17.2 33.6 16.4 37.6 M21 30 Q21.8 33.6 21 37.6 M25 32 Q25.6 34.6 25 37.6" stroke="${dark}" stroke-width="0.45" fill="none"/>`
        : `<path d="M4 37.6 Q4 33 8 32 L26 32.6 Q29.6 34 29.6 37.6 Z" fill="${c}"/>`;
    const sideHead = g.sucker
        ? `<circle cx="4.4" cy="33" r="2" fill="${dark}"/><circle cx="4.4" cy="33" r="1.2" fill="#3a1414"/>`
        : `<path d="M4.6 37 Q3.6 30 7 27.6 Q10 26.4 11 30 L11 34 Z" fill="${c}"/>
           <path d="M6.4 28 L4.2 22.6 M7.8 27.6 L7 22.2" stroke="${c}" stroke-width="0.8" stroke-linecap="round"/>`;
    return {
        views: {
            front: {
                shadow: shadow(16, 10),
                cape: g.shell ? spiral(16, 21.6, 7.4) : undefined,
                torso: foot,
                head: headFront,
                eyes: g.sucker ? undefined : `${eye(12.6, 16.4, g.eyes, 0.75, true)}${eye(19.4, 16.4, g.eyes, 0.75, true)}`,
                armFront: hairy('M10 30 Q4 28 3 22 Q2.6 19 4.4 17.6') || undefined,
                armBack: hairy('M22 30 Q28 28 29 22 Q29.4 19 27.6 17.6') || undefined,
                legFront: hairy('M10 34 Q4.4 35 1.6 31 Q1 29.4 2 28.4') || undefined,
                legBack: hairy('M22 34 Q27.6 35 30.4 31 Q31 29.4 30 28.4') || undefined,
                ...fx.parts
            },
            side: {
                shadow: shadow(17, 13),
                cape: g.shell ? spiral(18.4, 26.4, 6.6) : undefined,
                torso: sideBody,
                head: sideHead,
                eyes: g.sucker ? undefined : `${eye(4.2, 22.4, g.eyes, 0.65, true)}${eye(7, 22, g.eyes, 0.65, true)}`,
                armFront: hairy('M12 31 Q7 30 5.6 25 Q5.4 23 6.6 22') || undefined,
                legFront: hairy('M22 33 Q27 34 30.4 29.6') || undefined,
                ...sfx.parts
            },
            back: {
                shadow: shadow(16, 10),
                torso: foot,
                head: `<path d="M12 31 Q11.4 22.6 16 21.4 Q20.6 22.6 20 31 Z" fill="${c}"/>
                       <path d="M13.6 24.4 Q16 23.2 18.4 24.4" stroke="${dark}" stroke-width="0.45" fill="none"/>`,
                cape: g.shell ? spiral(16, 22.4, 7.6) : undefined,
                armFront: hairy('M10 30 Q4 28 3 22 Q2.6 19 4.4 17.6') || undefined,
                armBack: hairy('M22 30 Q28 28 29 22 Q29.4 19 27.6 17.6') || undefined
            }
        },
        pivots: {
            front: { head: [16, 30], cape: [16, 27], armFront: [10, 30], armBack: [22, 30], legFront: [10, 34], legBack: [22, 34], ...fx.pivots },
            back: { cape: [16, 27], armFront: [10, 30], armBack: [22, 30] },
            side: { head: [8, 33], cape: [18, 30], armFront: [12, 31], legFront: [22, 33], ...sfx.pivots }
        },
        melee: g.tentacles ? 'slam' : 'bite', motion: { gait: 'slither', cast: 'roar' }
    };
};

/* ==== A jellyfish ================================================================================ */

export interface Jelly {
    kind: 'jelly';
    colour: string;
    magic?: string;
}

const jelly = (j: Jelly): Built => {
    const c = j.colour;
    const light = tint(c, 0.35);
    const magic = j.magic ?? light;
    const bell = (rx: number) => `<path d="M${16 - rx} 18.6 Q${16 - rx} 7 16 7 Q${16 + rx} 7 ${16 + rx} 18.6 Q${16 + rx * 0.7} 17.2 ${16 + rx * 0.5} 19.4
            Q${16 + rx * 0.3} 17.6 16 19.6 Q${16 - rx * 0.3} 17.6 ${16 - rx * 0.5} 19.4 Q${16 - rx * 0.7} 17.2 ${16 - rx} 18.6 Z" fill="${c}" opacity="0.85"/>
        <ellipse cx="16" cy="13.4" rx="${rx * 0.6}" ry="4" fill="${light}" opacity="0.55"/>
        <path d="M${16 - rx * 0.6} 12 Q16 9.6 ${16 + rx * 0.6} 12" stroke="#ffffff" stroke-width="0.6" fill="none" opacity="0.6"/>`;
    const tendril = (d: string) => `<path d="${d}" stroke="${c}" stroke-width="0.6" fill="none" opacity="0.85" stroke-linecap="round"/>`;
    const frills = `<path d="M14 19 Q12.6 25 14.6 30 Q13 33 14.4 35.6 M18 19 Q19.4 25 17.4 30 Q19 33 17.6 35.6" stroke="${light}" stroke-width="1.6" fill="none" opacity="0.8"/>`;
    const fx = effects(magic, [16, 13.4], [16, 15], false);
    const parts = (rx: number): Parts => ({
        shadow: shadow(16, 6, 1.4),
        robe: frills,
        armFront: tendril(`M${16 - rx * 0.85} 18.6 Q${15 - rx} 24 ${17 - rx} 28 Q${18.6 - rx} 32 ${16.6 - rx} 36`),
        legFront: tendril(`M${16 - rx * 0.5} 19.2 Q${15.4 - rx * 0.6} 26 ${17 - rx * 0.6} 30 Q${18 - rx * 0.6} 34 ${16.6 - rx * 0.6} 37.4`),
        armBack: tendril(`M${16 + rx * 0.85} 18.6 Q${17 + rx} 24 ${15 + rx} 28 Q${13.4 + rx} 32 ${15.4 + rx} 36`),
        legBack: tendril(`M${16 + rx * 0.5} 19.2 Q${16.6 + rx * 0.6} 26 ${15 + rx * 0.6} 30 Q${14 + rx * 0.6} 34 ${15.4 + rx * 0.6} 37.4`),
        torso: bell(rx),
        ...fx.parts,
        glow: `<circle cx="16" cy="13.4" r="5" fill="${magic}" opacity="0.4"/>`
    });
    const pivots: Pivots = { armFront: [8, 18.6], armBack: [24, 18.6], legFront: [12, 19.2], legBack: [20, 19.2], hem: [16, 19], ...fx.pivots };
    return {
        views: { front: parts(8.6), side: parts(6.6), back: parts(8.6) },
        pivots: { front: pivots, back: pivots, side: pivots },
        melee: 'slam', motion: { gait: 'swim', cast: 'pulse' }, glows: true
    };
};

/* ==== Fish ======================================================================================= */

export interface Fish {
    kind: 'fish';
    form: 'shark' | 'catfish' | 'angler' | 'whale' | 'dolphin' | 'ray' | 'makara';
    colour: string;
    belly?: string;
    eyes: string;
    fins?: string;
    /** An angler's light, a makara's trunk: their colour. */
    lure?: string;
    magic?: string;
}

const fish = (f: Fish): Built => {
    const c = f.colour;
    const dark = tint(c, -0.25);
    const belly = f.belly ?? tint(c, 0.35);
    const fin = f.fins ?? dark;
    const magic = f.magic ?? '#9ad7ff';
    const mouthDark = '#3a1414';
    const swim: Motion = { gait: 'swim', cast: 'roar' };
    switch (f.form) {
        case 'shark': {
            const fx = effects(magic, [16, 24], [16, 21], true);
            const sfx = effects(magic, [5, 23], [16, 21], true);
            const body = `<path d="M9.6 20 Q9.6 13 16 12.6 Q22.4 13 22.4 20 Q22 27 16 28.6 Q10 27 9.6 20 Z" fill="${c}"/>
                <path d="M10.6 22 Q16 30 21.4 22 Q16 25.4 10.6 22 Z" fill="${belly}"/>
                <path d="M10.4 18 L11 20.4 M11 17.6 L11.6 20 M21.6 18 L21 20.4 M21 17.6 L20.4 20" stroke="${dark}" stroke-width="0.4"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 8, 1.4),
                        cape: `<path d="M14.6 27 L12.4 33.6 L16 31.4 L19.6 33.6 L17.4 27 Z" fill="${fin}"/>`,
                        hairBack: `<path d="M14.8 13.4 L16 6.4 L17.2 13.4 Z" fill="${fin}"/>`,
                        torso: body,
                        head: `<path d="M11.6 22.6 Q16 27 20.4 22.6 Q16 24.8 11.6 22.6 Z" fill="${mouthDark}"/>${teeth(12.4, 19.6, 22.9, 8, 0.9)}`,
                        eyes: `${eye(11.8, 18.4, f.eyes, 0.7)}${eye(20.2, 18.4, f.eyes, 0.7)}`,
                        armFront: `<path d="M10.4 22 L3.6 27.4 L10.8 24.6 Z" fill="${fin}"/>`,
                        armBack: `<path d="M21.6 22 L28.4 27.4 L21.2 24.6 Z" fill="${fin}"/>`,
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 11, 1.4),
                        cape: `<path d="M26 21.4 L31.6 14.4 L29.6 21.6 L31.4 28.6 Z" fill="${fin}"/>`,
                        hairBack: `<path d="M14 16.8 L17.6 10.2 L19.4 17 Z" fill="${fin}"/>`,
                        torso: `<path d="M2 22 Q6 16.4 16 16.4 Q24 16.6 27 21.4 Q24 25.4 16 26 Q7 26 2 22 Z" fill="${c}"/>
                                <path d="M3 22.6 Q8 25.8 16 25.8 Q22 25.6 25.4 23 Q16 23.6 3 22.6 Z" fill="${belly}"/>
                                <path d="M10 19.6 L9.6 22.4 M11 19.4 L10.6 22.2 M12 19.4 L11.6 22.2" stroke="${dark}" stroke-width="0.4"/>`,
                        head: `<path d="M3 22.4 Q5.6 24.2 8.6 23.2 Q5.6 23.2 3 22.4 Z" fill="${mouthDark}"/>${teeth(3.6, 8, 22.9, 5, 0.7)}`,
                        eyes: eye(6.4, 20.4, f.eyes, 0.6),
                        armFront: `<path d="M10.6 23.6 L8.4 29.6 L13.4 24.6 Z" fill="${fin}"/>`,
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 8, 1.4),
                        torso: `<path d="M9.6 20 Q9.6 13 16 12.6 Q22.4 13 22.4 20 Q22 27 16 28.6 Q10 27 9.6 20 Z" fill="${c}"/>`,
                        cape: `<path d="M14.6 25 L11 34.6 L16 32 L21 34.6 L17.4 25 Z" fill="${fin}"/>`,
                        head: `<path d="M14.8 13.4 L16 6.4 L17.2 13.4 Z" fill="${fin}"/>`,
                        armFront: `<path d="M10.4 22 L3.6 27.4 L10.8 24.6 Z" fill="${fin}"/>`,
                        armBack: `<path d="M21.6 22 L28.4 27.4 L21.2 24.6 Z" fill="${fin}"/>`
                    }
                },
                pivots: {
                    front: { cape: [16, 27], hairBack: [16, 13], armFront: [10.4, 22.6], armBack: [21.6, 22.6], head: [16, 20], ...fx.pivots },
                    back: { cape: [16, 25], armFront: [10.4, 22.6], armBack: [21.6, 22.6] },
                    side: { cape: [26, 21.4], hairBack: [16, 17], armFront: [11, 24], head: [8, 21], ...sfx.pivots }
                },
                melee: 'bite', motion: swim
            };
        }
        case 'catfish': {
            const fx = effects(magic, [16, 23.6], [16, 21], true);
            const sfx = effects(magic, [3, 22.6], [16, 21], true);
            const whisker = (d: string) => `<path d="${d}" stroke="${fin}" stroke-width="0.7" fill="none" stroke-linecap="round"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 9, 1.4),
                        cape: `<path d="M13.4 27 Q12 33 16 32.4 Q20 33 18.6 27 Z" fill="${dark}"/>`,
                        hairBack: `<path d="M13.6 15 Q16 10.6 18.4 15 Z" fill="${dark}"/>`,
                        torso: `<path d="M7.6 21 Q7.4 14.6 16 14 Q24.6 14.6 24.4 21 Q24 27.4 16 28.4 Q8 27.4 7.6 21 Z" fill="${c}"/>
                                <path d="M9.4 23.4 Q16 30 22.6 23.4 Q16 26.4 9.4 23.4 Z" fill="${belly}"/>
                                <circle cx="11" cy="20.4" r="0.5" fill="${dark}"/><circle cx="21.4" cy="19.6" r="0.6" fill="${dark}"/><circle cx="18" cy="16.6" r="0.4" fill="${dark}"/>`,
                        head: `<path d="M9.6 22.4 Q16 26.6 22.4 22.4 Q16 24 9.6 22.4 Z" fill="${mouthDark}"/>`,
                        eyes: `${eye(11.4, 17.6, f.eyes, 0.55)}${eye(20.6, 17.6, f.eyes, 0.55)}`,
                        armFront: whisker('M10 22.4 Q4 22 2.4 28 Q2 31 3.4 32.6 M11.6 23.6 Q8 26 8.4 30.4'),
                        armBack: whisker('M22 22.4 Q28 22 29.6 28 Q30 31 28.6 32.6 M20.4 23.6 Q24 26 23.6 30.4'),
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 11, 1.4),
                        cape: `<path d="M26 21 Q31.6 16.6 31 21.4 Q31.6 26 26 22.6 Z" fill="${dark}"/>`,
                        hairBack: `<path d="M12 16.6 Q15 12.4 18 16.8 Z" fill="${dark}"/>`,
                        torso: `<path d="M2.4 22 Q3 16.6 12 16.4 Q22 16.6 27 21 Q22 25.6 12 26 Q3 25.6 2.4 22 Z" fill="${c}"/>
                                <path d="M3.4 23 Q8 26 18 25.4 Q12 24 3.4 23 Z" fill="${belly}"/>`,
                        head: `<path d="M2.4 22 Q4.6 23.6 7.4 23 Q4.6 22.6 2.4 22 Z" fill="${mouthDark}"/>`,
                        eyes: eye(6.6, 19.6, f.eyes, 0.5),
                        armFront: whisker('M3 22.6 Q-1 24 -1.6 29 M3.6 23.4 Q1.6 26 2 29.6'),
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 9, 1.4),
                        torso: `<path d="M7.6 21 Q7.4 14.6 16 14 Q24.6 14.6 24.4 21 Q24 27.4 16 28.4 Q8 27.4 7.6 21 Z" fill="${c}"/>`,
                        cape: `<path d="M13.4 25 Q11 34 16 33.4 Q21 34 18.6 25 Z" fill="${dark}"/>`,
                        head: `<path d="M13.6 15 Q16 10.6 18.4 15 Z" fill="${dark}"/>`
                    }
                },
                pivots: {
                    front: { cape: [16, 27], armFront: [10, 22.4], armBack: [22, 22.4], hairBack: [16, 15], head: [16, 21], ...fx.pivots },
                    back: { cape: [16, 25] },
                    side: { cape: [26, 21.4], armFront: [3, 22.6], hairBack: [15, 17], head: [5, 21], ...sfx.pivots }
                },
                melee: 'slam', motion: { ...swim, cast: 'rear' }
            };
        }
        case 'angler': {
            const lure = f.lure ?? '#e0ff9a';
            const fx = effects(magic, [16, 26], [16, 23], true);
            const sfx = effects(magic, [7, 24], [14, 23], true);
            const lit = (x: number, y: number) => ({
                glow: `<circle cx="${x}" cy="${y}" r="2.6" fill="${lure}" opacity="0.45"/>`,
                sparkleA: spark(x - 1.4, y - 1.6, 0.6, '#ffffff'),
                sparkleB: spark(x + 1.2, y - 2, 0.5, '#ffffff')
            });
            const needle = (x0: number, x1: number, y: number, n: number, up: boolean) => teeth(x0, x1, y, n, 1.8, up);
            return {
                views: {
                    front: {
                        shadow: shadow(16, 8, 1.4),
                        cape: `<path d="M14 29 L12.4 34 L16 32.4 L19.6 34 L18 29 Z" fill="${dark}"/>`,
                        torso: `<circle cx="16" cy="23" r="7.4" fill="${c}"/><circle cx="12.4" cy="19.6" r="0.5" fill="${dark}"/><circle cx="20.6" cy="20.6" r="0.6" fill="${dark}"/>`,
                        head: `<path d="M9.6 23.6 Q16 31.6 22.4 23.6 Q16 26.6 9.6 23.6 Z" fill="${mouthDark}"/>
                               ${needle(10.6, 21.4, 24.4, 7, false)}${needle(11.6, 20.4, 28.4, 5, true)}
                               <path d="M16 16 Q14.6 9 18.6 7.6" stroke="${dark}" stroke-width="0.6" fill="none"/>
                               <circle cx="19" cy="8" r="1.3" fill="${lure}"/>`,
                        eyes: `${eye(12.2, 19.8, f.eyes, 0.6)}${eye(19.8, 19.8, f.eyes, 0.6)}`,
                        armFront: `<path d="M9.2 24 L5.4 26.6 L9.6 26 Z" fill="${dark}"/>`,
                        armBack: `<path d="M22.8 24 L26.6 26.6 L22.4 26 Z" fill="${dark}"/>`,
                        ...fx.parts, ...lit(19, 8)
                    },
                    side: {
                        shadow: shadow(15, 9, 1.4),
                        cape: `<path d="M20.6 23 L27 18.6 L26 23 L27 27.4 Z" fill="${dark}"/>`,
                        torso: `<circle cx="14" cy="23" r="7" fill="${c}"/>`,
                        head: `<path d="M7 21 Q5.4 26 9.4 28.8 Q8 25 9.6 22.4 Z" fill="${mouthDark}"/>
                               <path d="M7.4 22.2 L5.6 22.8 M7 23.8 L5.2 24.2 M7.2 25.6 L5.6 26.4 M8 27.2 L6.6 28.4" stroke="${BONE}" stroke-width="0.4"/>
                               <path d="M10.4 16.8 Q8 10 3.4 11.6" stroke="${dark}" stroke-width="0.6" fill="none"/><circle cx="3" cy="12.4" r="1.3" fill="${lure}"/>`,
                        eyes: eye(10, 19.6, f.eyes, 0.55),
                        armFront: `<path d="M13 25 L10 28.6 L14.6 27 Z" fill="${dark}"/>`,
                        ...sfx.parts, ...lit(3, 12.4)
                    },
                    back: {
                        shadow: shadow(16, 8, 1.4),
                        torso: `<circle cx="16" cy="23" r="7.4" fill="${c}"/>`,
                        cape: `<path d="M14 27 L11.6 34 L16 32 L20.4 34 L18 27 Z" fill="${dark}"/>`,
                        head: `<path d="M16 16 Q14.6 9 18.6 7.6" stroke="${dark}" stroke-width="0.6" fill="none"/>`,
                        ...lit(13, 8)
                    }
                },
                pivots: {
                    front: { cape: [16, 29], armFront: [9.4, 25], armBack: [22.6, 25], head: [16, 22], ...fx.pivots, glow: [19, 8], sparkleA: [17.6, 6.4], sparkleB: [20.2, 6] },
                    back: { cape: [16, 27], glow: [13, 8] },
                    side: { cape: [20.6, 23], armFront: [13, 25], head: [9, 22], ...sfx.pivots, glow: [3, 12.4], sparkleA: [1.6, 10.8], sparkleB: [4.2, 10.4] }
                },
                melee: 'bite', motion: swim, glows: true
            };
        }
        case 'whale': {
            /* A whale's bones, picked clean and swimming still: the skull, the ribs, the flukes, a cold light in the sockets. */
            const fx = effects(magic, [16, 24], [16, 22], false);
            const sfx = effects(magic, [5, 21], [16, 22], false);
            const bone = (d: string, w = 0.9) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
            const socket = (x: number, y: number) => `<ellipse cx="${x}" cy="${y}" rx="1.9" ry="1.6" fill="#1a1a24"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 9, 1.4),
                        cape: bone('M16 27 L16 33 M16 33 L11.4 35.6 M16 33 L20.6 35.6', 1.2),
                        robe: bone('M10 27 Q16 31 22 27 M10.6 29.4 Q16 33.2 21.4 29.4 M11.6 31.6 Q16 35 20.4 31.6'),
                        torso: `<path d="M8 20 Q8 13.6 16 13 Q24 13.6 24 20 L22.4 25.6 Q16 28 9.6 25.6 Z" fill="${c}" opacity="0.92"/>
                                <path d="M10.4 23.6 Q16 26.4 21.6 23.6" stroke="${dark}" stroke-width="0.5" fill="none"/>
                                <path d="M15.2 15.6 L16 14.4 L16.8 15.6 Z" fill="#1a1a24"/>${socket(11.6, 18.8)}${socket(20.4, 18.8)}`,
                        head: `${teeth(11.4, 20.6, 24.4, 9, 0.7)}`,
                        eyes: `${eye(11.6, 18.8, f.eyes, 0.7, true)}${eye(20.4, 18.8, f.eyes, 0.7, true)}`,
                        armFront: bone('M9.4 24 L4.6 27 M4.6 27 L2.6 25.6 M4.6 27 L3 28.6 M4.6 27 L4.6 30'),
                        armBack: bone('M22.6 24 L27.4 27 M27.4 27 L29.4 25.6 M27.4 27 L29 28.6 M27.4 27 L27.4 30'),
                        ...fx.parts,
                        glow: `<circle cx="16" cy="19" r="8" fill="${magic}" opacity="0.18"/>`
                    },
                    side: {
                        shadow: shadow(16, 12, 1.4),
                        cape: bone('M28.4 21.6 L31.6 17.4 M28.4 21.6 L31.6 25.6', 1.3),
                        robe: bone('M16.4 20.4 Q15.6 24 17 27 M19.4 20.6 Q18.6 24 20 26.6 M22.4 20.8 Q21.8 23.6 23 25.6 M25.2 21 Q24.8 23 25.6 24.4'),
                        torso: `<path d="M1.6 20 Q4 15.6 12 16 L15 18 L15 23 Q8 25 1.6 22.6 Z" fill="${c}" opacity="0.92"/>
                                <path d="M2 21.6 Q8 23 14.6 21.6" stroke="${dark}" stroke-width="0.5" fill="none"/>${socket(9, 18.6)}
                                ${bone('M15 19.6 L28.4 21.6', 1.4)}<path d="M17 19.2 L17.4 18 M20 19.6 L20.4 18.4 M23 20 L23.4 18.8 M26 20.6 L26.4 19.4" stroke="${c}" stroke-width="0.7"/>`,
                        head: teeth(2.4, 12, 21.8, 9, 0.6),
                        eyes: eye(9, 18.6, f.eyes, 0.65, true),
                        armFront: bone('M10 22.6 L7.4 27 M7.4 27 L5.6 27.6 M7.4 27 L6.6 29'),
                        ...sfx.parts,
                        glow: `<circle cx="10" cy="19" r="7" fill="${magic}" opacity="0.18"/>`
                    },
                    back: {
                        shadow: shadow(16, 9, 1.4),
                        torso: `<path d="M8 20 Q8 13.6 16 13 Q24 13.6 24 20 L22.4 25.6 Q16 28 9.6 25.6 Z" fill="${c}" opacity="0.92"/>`,
                        cape: bone('M16 25 L16 33 M16 33 L11.4 35.6 M16 33 L20.6 35.6', 1.2),
                        robe: bone('M10 27 Q16 31 22 27 M10.6 29.4 Q16 33.2 21.4 29.4'),
                        armFront: bone('M9.4 24 L4.6 27'), armBack: bone('M22.6 24 L27.4 27'),
                        glow: `<circle cx="16" cy="19" r="8" fill="${magic}" opacity="0.18"/>`
                    }
                },
                pivots: {
                    front: { cape: [16, 27], hem: [16, 27], armFront: [9.4, 24], armBack: [22.6, 24], head: [16, 22], ...fx.pivots, glow: [16, 19] },
                    back: { cape: [16, 25], hem: [16, 27], armFront: [9.4, 24], armBack: [22.6, 24], glow: [16, 19] },
                    side: { cape: [28.4, 21.6], hem: [20, 20], armFront: [10, 22.6], head: [8, 21], ...sfx.pivots, glow: [10, 19] }
                },
                melee: 'slam', motion: { gait: 'swim', cast: 'pulse' }, glows: true
            };
        }
        case 'dolphin': {
            const fx = effects(magic, [16, 23.4], [16, 21], true);
            const sfx = effects(magic, [1.6, 22.2], [16, 21], true);
            return {
                views: {
                    front: {
                        shadow: shadow(16, 8, 1.4),
                        cape: `<path d="M13 27 L10.4 31 L16 29.6 L21.6 31 L19 27 Z" fill="${dark}"/>`,
                        hairBack: `<path d="M15 13.6 Q16.6 8.4 18.8 8 Q17.4 10.6 17.2 13.6 Z" fill="${dark}"/>`,
                        torso: `<path d="M9.6 21 Q9.6 13.6 16 13 Q22.4 13.6 22.4 21 Q22 27.4 16 28.4 Q10 27.4 9.6 21 Z" fill="${c}"/>
                                <path d="M11 23 Q16 29 21 23 Q16 25.4 11 23 Z" fill="${belly}"/>
                                <path d="M12 15.6 Q16 13.6 20 15.6" stroke="${tint(c, 0.2)}" stroke-width="0.8" fill="none"/>`,
                        head: `<ellipse cx="16" cy="22.6" rx="2.6" ry="1.8" fill="${belly}"/>
                               <path d="M12.4 21.6 Q16 25.4 19.6 21.6" stroke="${dark}" stroke-width="0.45" fill="none"/><circle cx="16" cy="14.8" r="0.5" fill="${dark}"/>`,
                        eyes: `${eye(12.2, 18.6, f.eyes, 0.6)}${eye(19.8, 18.6, f.eyes, 0.6)}`,
                        armFront: `<path d="M10.6 22.6 Q6.4 24 5 27.6 Q8.6 26.6 11 24.6 Z" fill="${dark}"/>`,
                        armBack: `<path d="M21.4 22.6 Q25.6 24 27 27.6 Q23.4 26.6 21 24.6 Z" fill="${dark}"/>`,
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 11, 1.4),
                        cape: `<path d="M27 21 L31.4 17.6 L30 21.4 L31.4 24.8 Z" fill="${dark}"/>`,
                        hairBack: `<path d="M14.4 17 Q16 11.6 19.6 11 Q17.6 13.6 18 17 Z" fill="${dark}"/>`,
                        torso: `<path d="M5 22 Q7.6 16.4 16 16.6 Q24 17 28 21 Q24 25 16 25.6 Q8 25.6 5 22 Z" fill="${c}"/>
                                <path d="M6 23 Q12 25.6 22 24.6 Q12 23.6 6 23 Z" fill="${belly}"/>`,
                        head: `<path d="M5.6 21 L1 22.2 L5.6 23.6 Z" fill="${c}"/><path d="M1.4 22.4 Q4 23.2 6.6 22.6" stroke="${dark}" stroke-width="0.4" fill="none"/>`,
                        eyes: eye(7.8, 20.6, f.eyes, 0.55),
                        armFront: `<path d="M10.4 23.6 Q9 27 10.4 28.6 Q12 26 13.4 24.4 Z" fill="${dark}"/>`,
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 8, 1.4),
                        torso: `<path d="M9.6 21 Q9.6 13.6 16 13 Q22.4 13.6 22.4 21 Q22 27.4 16 28.4 Q10 27.4 9.6 21 Z" fill="${c}"/>`,
                        cape: `<path d="M13 26 L9.6 31.6 L16 30 L22.4 31.6 L19 26 Z" fill="${dark}"/>`,
                        head: `<path d="M15 13.6 Q16.6 8.4 18.8 8 Q17.4 10.6 17.2 13.6 Z" fill="${dark}"/>`,
                        armFront: `<path d="M10.6 22.6 Q6.4 24 5 27.6 Q8.6 26.6 11 24.6 Z" fill="${dark}"/>`,
                        armBack: `<path d="M21.4 22.6 Q25.6 24 27 27.6 Q23.4 26.6 21 24.6 Z" fill="${dark}"/>`
                    }
                },
                pivots: {
                    front: { cape: [16, 27], hairBack: [16, 14], armFront: [10.6, 23], armBack: [21.4, 23], head: [16, 21], ...fx.pivots },
                    back: { cape: [16, 26], armFront: [10.6, 23], armBack: [21.4, 23] },
                    side: { cape: [27, 21], hairBack: [17, 17], armFront: [11, 24], head: [6, 22], ...sfx.pivots }
                },
                melee: 'slam', motion: swim
            };
        }
        case 'ray': {
            /* A flat hide with eyes on top and hooked claws at its edges: a cuero, rising off the lakebed. */
            const fx = effects(magic, [16, 26], [16, 26], true);
            const sfx = effects(magic, [4, 25.4], [16, 26], true);
            const hooks = (x: number, flip: boolean) => `<path d="M${x} 27.6 Q${x + (flip ? 1.4 : -1.4)} 28.6 ${x + (flip ? 0.6 : -0.6)} 29.8" stroke="${BONE}" stroke-width="0.5" fill="none"/>
                <path d="M${x + (flip ? -1.4 : 1.4)} 28.6 Q${x} 29.4 ${x + (flip ? -0.6 : 0.6)} 30.6" stroke="${BONE}" stroke-width="0.5" fill="none"/>`;
            const hair = `<path d="M11 24 L10.6 23.2 M13 23.2 L12.8 22.4 M19 23.2 L19.2 22.4 M21 24 L21.4 23.2 M16 22.8 L16 22" stroke="${dark}" stroke-width="0.35"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 12, 1.4),
                        cape: `<path d="M16 23 Q16.6 16 19.6 12" stroke="${dark}" stroke-width="0.9" fill="none" stroke-linecap="round"/>`,
                        torso: `<ellipse cx="16" cy="26" rx="6" ry="4" fill="${c}"/>${hair}`,
                        head: `<path d="M14.4 28.6 Q16 29.4 17.6 28.6" stroke="${mouthDark}" stroke-width="0.6" fill="none"/>`,
                        eyes: `${eye(13.6, 24, f.eyes, 0.75)}${eye(18.4, 24, f.eyes, 0.75)}`,
                        armFront: `<path d="M10.6 23.4 Q4 22.6 1 27.6 Q5 29.6 10.6 29 Z" fill="${c}"/>${hooks(1.6, false)}`,
                        armBack: `<path d="M21.4 23.4 Q28 22.6 31 27.6 Q27 29.6 21.4 29 Z" fill="${c}"/>${hooks(30.4, true)}`,
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 12, 1.4),
                        cape: `<path d="M25.6 25.8 Q30 26.4 32 30.4" stroke="${dark}" stroke-width="0.9" fill="none" stroke-linecap="round"/>`,
                        torso: `<path d="M2 25.6 Q10 22.6 18 23.4 Q24 24.4 26 26 Q18 27.6 2 25.6 Z" fill="${c}"/>`,
                        head: `<path d="M2.6 26 Q4.4 26.8 6 26.4" stroke="${mouthDark}" stroke-width="0.5" fill="none"/>`,
                        eyes: eye(8.4, 23.2, f.eyes, 0.6),
                        armFront: `<path d="M6 24.4 Q12 19.6 20 22.6 Q14 23.6 6 24.4 Z" fill="${dark}"/>${hooks(6.4, false)}`,
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 12, 1.4),
                        torso: `<ellipse cx="16" cy="26" rx="6" ry="4" fill="${c}"/>${hair}`,
                        armFront: `<path d="M10.6 23.4 Q4 22.6 1 27.6 Q5 29.6 10.6 29 Z" fill="${c}"/>`,
                        armBack: `<path d="M21.4 23.4 Q28 22.6 31 27.6 Q27 29.6 21.4 29 Z" fill="${c}"/>`,
                        cape: `<path d="M16 28 Q16.6 33 19.6 36.4" stroke="${dark}" stroke-width="0.9" fill="none" stroke-linecap="round"/>`
                    }
                },
                pivots: {
                    front: { cape: [16, 23], armFront: [10.6, 26], armBack: [21.4, 26], head: [16, 27], ...fx.pivots },
                    back: { cape: [16, 28], armFront: [10.6, 26], armBack: [21.4, 26] },
                    side: { cape: [25.6, 25.8], armFront: [10, 24], head: [4, 26], ...sfx.pivots }
                },
                melee: 'lash', motion: swim
            };
        }
        case 'makara': {
            /* A crocodile's jaws, an elephant's trunk curled up from them, a fish's scaled body and a tail curled over. */
            const trunk = f.lure ?? c;
            const fx = effects(magic, [16, 26], [16, 22], true);
            const sfx = effects(magic, [2, 22.6], [16, 22], true);
            const scales = `<path d="M11 18.6 q1 1 2 0 q1 1 2 0 q1 1 2 0 q1 1 2 0 q1 1 2 0 M10.4 21 q1 1 2 0 q1 1 2 0 M19.6 21 q1 1 2 0" stroke="${dark}" stroke-width="0.4" fill="none"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 9, 1.4),
                        cape: `<path d="M18.6 27 Q24 30 25.6 24 Q26.6 20.4 24.4 19.2" stroke="${c}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
                               <path d="M24.4 19.2 L22.4 16.6 L25 18 L26.4 15.6 L25.8 19.4 Z" fill="${fin}"/>`,
                        torso: `<path d="M9 22 Q9 15 16 14.6 Q23 15 23 22 Q22.6 28 16 29 Q9.4 28 9 22 Z" fill="${c}"/>${scales}`,
                        head: `<path d="M12 21 Q16 19.6 20 21 L19 27 Q16 28.4 13 27 Z" fill="${belly}"/>
                               <path d="M12.6 24.4 Q16 25.6 19.4 24.4" stroke="${mouthDark}" stroke-width="0.6" fill="none"/>${teeth(13, 19, 24.6, 6, 0.6)}
                               <path d="M16 20.4 Q15 14 17.6 11 Q20 9.6 20.6 12 Q19.4 11.6 18.6 12.8 Q17.4 15 18 20.4 Z" fill="${trunk}"/>`,
                        eyes: `${eye(12.4, 17.6, f.eyes, 0.7, true)}${eye(19.6, 17.6, f.eyes, 0.7, true)}`,
                        armFront: `<path d="M9.6 22 Q4 19 2.6 24 Q5 23.6 5.4 26 Q7.4 24.4 9.6 25.6 Z" fill="${fin}"/>`,
                        armBack: `<path d="M22.4 22 Q28 19 29.4 24 Q27 23.6 26.6 26 Q24.6 24.4 22.4 25.6 Z" fill="${fin}"/>`,
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 12, 1.4),
                        cape: `<path d="M25 22 Q30 22 30.4 17 Q30.6 14.4 28.6 13.6" stroke="${c}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
                               <path d="M28.6 13.6 L26 12.6 L28.4 12 L28 9.8 L29.8 12.6 Z" fill="${fin}"/>`,
                        torso: `<path d="M8 22 Q10 16.6 17 16.6 Q24 17 26 22 Q24 26 17 26.4 Q10 26.4 8 22 Z" fill="${c}"/>
                                <path d="M12 19.6 q1 1 2 0 q1 1 2 0 q1 1 2 0 q1 1 2 0 M13 22.4 q1 1 2 0 q1 1 2 0 q1 1 2 0" stroke="${dark}" stroke-width="0.4" fill="none"/>`,
                        head: `<path d="M1 21.4 L9 19.6 L9.4 24.4 L1.6 23.6 Z" fill="${belly}"/>
                               <path d="M1.4 22.6 L8.8 22.2" stroke="${mouthDark}" stroke-width="0.5"/>${teeth(1.8, 8, 22.4, 5, 0.5)}
                               <path d="M3 20.8 Q1.6 16 4 13.6 Q6.6 12.4 7 15 Q5.4 14.2 5 16 Q4.6 18.2 5.4 20.4 Z" fill="${trunk}"/>`,
                        eyes: eye(8.4, 19.4, f.eyes, 0.6, true),
                        armFront: `<path d="M12.6 23.6 Q10 28 12 29.4 Q13.4 27 15 25 Z" fill="${fin}"/>`,
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 9, 1.4),
                        torso: `<path d="M9 22 Q9 15 16 14.6 Q23 15 23 22 Q22.6 28 16 29 Q9.4 28 9 22 Z" fill="${c}"/>${scales}`,
                        cape: `<path d="M16 27 Q16 33 20 33.4 Q22.6 33.4 22.4 31" stroke="${c}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
                        armFront: `<path d="M9.6 22 Q4 19 2.6 24 Q5 23.6 5.4 26 Q7.4 24.4 9.6 25.6 Z" fill="${fin}"/>`,
                        armBack: `<path d="M22.4 22 Q28 19 29.4 24 Q27 23.6 26.6 26 Q24.6 24.4 22.4 25.6 Z" fill="${fin}"/>`
                    }
                },
                pivots: {
                    front: { cape: [18.6, 27], armFront: [9.6, 23.6], armBack: [22.4, 23.6], head: [16, 21], ...fx.pivots },
                    back: { cape: [16, 27], armFront: [9.6, 23.6], armBack: [22.4, 23.6] },
                    side: { cape: [25, 22], armFront: [13, 24], head: [8, 22], ...sfx.pivots }
                },
                melee: 'bite', motion: swim
            };
        }
    }
};

/* ==== The household spooks ======================================================================= */

export interface Spook {
    kind: 'spook';
    /**
     * An old umbrella on one leg (a kasa-obake), a torn paper lantern (a chōchin-obake), a head
     * that flies loose of its body at night (a nukekubi), a sea-monk's great dome (an umibōzu),
     * or a strip of cotton that flies at faces (an ittan-momen).
     */
    form: 'umbrella' | 'lantern' | 'head' | 'monk' | 'cloth';
    colour: string;
    trim?: string;
    eyes: string;
    /** A head's hair; the sea about a monk. */
    hair?: string;
    magic?: string;
}

const spook = (k: Spook): Built => {
    const c = k.colour;
    const dark = tint(c, -0.25);
    const trim = k.trim ?? dark;
    const magic = k.magic ?? '#ffb070';
    const tongue = '#c84a5a';
    const bigEye = (x: number, y: number, rx: number, ry: number) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#ffffff"/>
        <circle cx="${x}" cy="${y + ry * 0.1}" r="${Math.min(rx, ry) * 0.55}" fill="${k.eyes}"/><circle cx="${x}" cy="${y + ry * 0.1}" r="${Math.min(rx, ry) * 0.25}" fill="${DARK}"/>`;
    switch (k.form) {
        case 'umbrella': {
            const fx = effects(magic, [16, 22], [16, 16], true);
            const canopy = `<path d="M4.6 20 Q6 10.6 16 7.4 Q26 10.6 27.4 20 Q24.8 18.4 22.2 20.4 Q19.4 18.4 16 20.6 Q12.6 18.4 9.8 20.4 Q7.2 18.4 4.6 20 Z" fill="${c}"/>
                <path d="M16 7.4 L4.6 20 M16 7.4 L9.8 20.4 M16 7.4 L16 20.6 M16 7.4 L22.2 20.4 M16 7.4 L27.4 20" stroke="${trim}" stroke-width="0.4"/>
                <path d="M7 15.6 L9.4 17 L8 18.2 Z M23 14 L21.6 16 L24 16.4 Z" fill="${tint(c, -0.4)}" opacity="0.7"/>
                <path d="M15.4 7.8 L16 4.4 L16.6 7.8 Z" fill="${trim}"/>`;
            const pole = `<path d="M16 20.6 L16 33.6 Q16 35 14.6 34.8" stroke="#6a4a2a" stroke-width="1.2" fill="none" stroke-linecap="round"/>
                <rect x="12.6" y="35.4" width="6.8" height="1.2" rx="0.3" fill="#8a6a3e"/><path d="M13.6 36.6 L13.6 37.8 M18.4 36.6 L18.4 37.8" stroke="#5a3a1e" stroke-width="0.8"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 5),
                        cape: `<path d="M14.8 19.8 Q14 26 16.6 28.6 Q18.4 26.6 17.4 19.8 Z" fill="${tongue}"/>`,
                        legFront: pole,
                        torso: canopy,
                        eyes: bigEye(16, 14, 2.4, 2),
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 5),
                        cape: `<path d="M12 19 Q8 24 5 23.4 Q7.6 21.6 10.4 18.6 Z" fill="${tongue}"/>`,
                        legFront: pole,
                        torso: `<path d="M5 19.6 Q8 9 18 8 Q26 11 27 19.6 Q16 17.6 5 19.6 Z" fill="${c}"/>
                                <path d="M18 8 L5 19.6 M18 8 L12 18.6 M18 8 L19.6 18.4 M18 8 L27 19.6" stroke="${trim}" stroke-width="0.4"/>
                                <path d="M17.4 8.4 L19.4 5 L18.8 8.6 Z" fill="${trim}"/>`,
                        eyes: bigEye(11.6, 14.4, 1.6, 2),
                        ...fx.parts
                    },
                    back: { shadow: shadow(16, 5), legFront: pole, torso: canopy }
                },
                pivots: {
                    front: { cape: [16, 19.8], legFront: [16, 21], ...fx.pivots },
                    back: { legFront: [16, 21] },
                    side: { cape: [12, 19], legFront: [16, 21], ...fx.pivots }
                },
                melee: 'lash', motion: { gait: 'hop', cast: 'roar' }
            };
        }
        case 'lantern': {
            const fx = effects(magic, [16, 24.4], [16, 21], false);
            const sfx = effects(magic, [10.4, 24], [16, 21], false);
            const body = (w: number) => `<path d="M${16 - w * 0.7} 12.6 Q${16 - w * 1.06} 21 ${16 - w * 0.7} 29.4 L${16 + w * 0.7} 29.4 Q${16 + w * 1.06} 21 ${16 + w * 0.7} 12.6 Z" fill="${c}"/>
                <path d="M${16 - w * 0.86} 15.4 L${16 + w * 0.86} 15.4 M${16 - w} 18.4 L${16 + w} 18.4 M${16 - w} 21.4 L${16 + w} 21.4 M${16 - w} 24.4 L${16 + w} 24.4 M${16 - w * 0.9} 27.2 L${16 + w * 0.9} 27.2"
                      stroke="${trim}" stroke-width="0.35"/>
                <rect x="${16 - w * 0.8}" y="11" width="${w * 1.6}" height="2" rx="0.4" fill="${DARK}"/><rect x="${16 - w * 0.8}" y="29" width="${w * 1.6}" height="2" rx="0.4" fill="${DARK}"/>
                <path d="M${16 - w * 0.4} 11 Q16 7 ${16 + w * 0.4} 11" stroke="${DARK}" stroke-width="0.6" fill="none"/>`;
            const light = { glow: `<circle cx="16" cy="21" r="7" fill="${magic}" opacity="0.35"/>` };
            return {
                views: {
                    front: {
                        shadow: shadow(16, 5, 1.2),
                        torso: body(6),
                        head: `<path d="M10.6 22 Q16 27.6 21.6 21.6 Q16 24.6 10.6 22 Z" fill="#3a1414"/>
                               <path d="M14.6 24.6 Q13.6 30 16 33 Q17.6 30.4 17.2 24.8 Z" fill="${tongue}"/>`,
                        eyes: bigEye(16.6, 17.2, 2, 2.4),
                        ...fx.parts, ...light
                    },
                    side: {
                        shadow: shadow(16, 4.6, 1.2),
                        torso: body(4.8),
                        head: `<path d="M11 21.6 Q13.6 25.6 17 23 Q14 23.6 11 21.6 Z" fill="#3a1414"/>
                               <path d="M11.6 23 Q9 27 9.6 30 Q11.4 27 12.6 23.6 Z" fill="${tongue}"/>`,
                        eyes: bigEye(13.4, 17.2, 1.4, 2.2),
                        ...sfx.parts, ...light
                    },
                    back: { shadow: shadow(16, 5, 1.2), torso: body(6), ...light }
                },
                pivots: {
                    front: { head: [16, 23], ...fx.pivots, glow: [16, 21] },
                    back: { glow: [16, 21] },
                    side: { head: [12, 23], ...sfx.pivots, glow: [16, 21] }
                },
                melee: 'spit', motion: { hover: true, cast: 'pulse' }, glows: true
            };
        }
        case 'head': {
            const hair = k.hair ?? '#141418';
            const fx = effects(magic, [16, 20.4], [16, 18], true);
            const sfx = effects(magic, [12, 19.6], [16, 18], true);
            return {
                views: {
                    front: {
                        shadow: shadow(16, 4.6, 1.2),
                        cape: `<path d="M11 14 Q8 22 10 32 Q12 27 13 33.4 Q14 26 16 31.6 Q18 26 19 33.4 Q20 27 22 32 Q24 22 21 14 Z" fill="${hair}"/>`,
                        torso: `<path d="M14.4 21.8 L17.6 21.8 L17 23.4 L16.4 22.8 L15.8 23.6 L15 22.8 Z" fill="#8a2a2a"/>`,
                        head: `<ellipse cx="16" cy="17" rx="4.6" ry="5.2" fill="${c}"/>
                               <path d="M11.2 15.4 Q11 10.6 16 10.6 Q21 10.6 20.8 15.4 Q19 12.8 16 13 Q13 12.8 11.2 15.4 Z" fill="${hair}"/>
                               <path d="M14.2 19.4 Q16 22.2 17.8 19.4 Q16 20.4 14.2 19.4 Z" fill="#3a1414"/>
                               <path d="M14.6 19.6 L15 20.8 L15.4 19.8 Z M16.6 19.8 L17 20.8 L17.4 19.6 Z" fill="${BONE}"/>`,
                        eyes: `${eye(14.2, 16.4, k.eyes, 0.7, true)}${eye(17.8, 16.4, k.eyes, 0.7, true)}`,
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 4.6, 1.2),
                        cape: `<path d="M14 11.4 Q22 10 28.4 18 Q24.4 17.6 26.4 22.4 Q22.4 19 22.4 24.4 Q19.4 19.6 18 21 Z" fill="${hair}"/>`,
                        head: `<path d="M18 13 Q13.6 11.2 12.4 15 L11.6 17 L12.6 17.4 L12.4 19.6 Q13 22 16 22 L18.6 21 Q19.6 16 18 13 Z" fill="${c}"/>
                               <path d="M12.4 14.6 Q13 10.6 17.6 10.8 Q20 11.6 19.6 15 Q17 12.6 12.4 14.6 Z" fill="${hair}"/>
                               <path d="M12.4 19.2 Q13.6 20.6 15 20" stroke="#3a1414" stroke-width="0.6" fill="none"/>`,
                        eyes: eye(13.6, 16.2, k.eyes, 0.6, true),
                        ...sfx.parts
                    },
                    back: {
                        shadow: shadow(16, 4.6, 1.2),
                        head: `<ellipse cx="16" cy="16.6" rx="4.8" ry="5.4" fill="${hair}"/>`,
                        cape: `<path d="M11 14 Q8 22 10 32 Q12 27 13 33.4 Q14 26 16 31.6 Q18 26 19 33.4 Q20 27 22 32 Q24 22 21 14 Z" fill="${hair}"/>`
                    }
                },
                pivots: {
                    front: { cape: [16, 14], head: [16, 21], ...fx.pivots },
                    back: { cape: [16, 14], head: [16, 21] },
                    side: { cape: [18, 13], head: [16, 21], ...sfx.pivots }
                },
                melee: 'bite', motion: { hover: true, cast: 'roar' }
            };
        }
        case 'monk': {
            const sea = k.hair ?? '#3a6a8a';
            const fx = effects(magic, [16, 26], [16, 22], false);
            const waves = `<path d="M1 36.4 Q4 34 7 36.4 Q10 34 13 36.4 Q16 34 19 36.4 Q22 34 25 36.4 Q28 34 31 36.4 L31 38.8 L1 38.8 Z" fill="${sea}" opacity="0.85"/>
                <path d="M3 35.8 Q4 35 5 35.8 M15 35.8 Q16 35 17 35.8 M27 35.8 Q28 35 29 35.8" stroke="#ffffff" stroke-width="0.4" fill="none" opacity="0.7"/>`;
            const dome = (rx: number) => `<path d="M${16 - rx} 36.4 Q${16 - rx * 1.06} 18 ${16 - rx * 0.6} 11 Q16 4 ${16 + rx * 0.6} 11 Q${16 + rx * 1.06} 18 ${16 + rx} 36.4 Z" fill="${c}"/>
                <path d="M${16 - rx * 0.5} 12.6 Q${16 - rx * 0.2} 9 ${16 + rx * 0.1} 8.6" stroke="${tint(c, 0.25)}" stroke-width="1" fill="none" opacity="0.6"/>`;
            const arm = `<path d="M7.6 29 Q2 25 3.2 18.6 Q4.6 22.6 8 23.6 Z" fill="${c}"/>`;
            return {
                views: {
                    front: {
                        shadow: waves,
                        torso: dome(10.6),
                        head: `<path d="M13.4 27 Q16 28.4 18.6 27" stroke="${dark}" stroke-width="0.6" fill="none"/>`,
                        eyes: `${eye(12.2, 19, k.eyes, 1.9, true)}${eye(19.8, 19, k.eyes, 1.9, true)}`,
                        armFront: arm, armBack: `<path d="${mirrorX('M7.6 29 Q2 25 3.2 18.6 Q4.6 22.6 8 23.6 Z')}" fill="${c}"/>`,
                        ...fx.parts
                    },
                    side: {
                        shadow: waves,
                        torso: dome(9),
                        eyes: eye(10.6, 19, k.eyes, 1.7, true),
                        armFront: arm,
                        ...fx.parts
                    },
                    back: {
                        shadow: waves,
                        torso: dome(10.6),
                        armFront: arm, armBack: `<path d="${mirrorX('M7.6 29 Q2 25 3.2 18.6 Q4.6 22.6 8 23.6 Z')}" fill="${c}"/>`
                    }
                },
                pivots: {
                    front: { armFront: [7.6, 28], armBack: [24.4, 28], head: [16, 26], shadow: [16, 37], ...fx.pivots },
                    back: { armFront: [7.6, 28], armBack: [24.4, 28], shadow: [16, 37] },
                    side: { armFront: [7.6, 28], shadow: [16, 37], ...fx.pivots }
                },
                melee: 'slam', motion: { gait: 'swim', cast: 'rear' }
            };
        }
        case 'cloth': {
            const fx = effects(magic, [16, 12], [16, 22], true);
            const top = `<path d="M12 8 Q16 6.4 20 8 L19.6 14 Q16 15 12.4 14 Z" fill="${c}"/>
                <path d="M12.6 9.6 Q16 8.6 19.4 9.6" stroke="${trim}" stroke-width="0.3" fill="none"/>`;
            const middle = `<path d="M12.4 14 Q10 18 12.8 22 Q15.6 26 13.4 30 L18.6 30 Q20.6 26 17.8 22 Q15 18 19.6 14 Z" fill="${c}"/>
                <path d="M12 18 Q13 18.6 14 18 M17.4 25 Q18.4 25.6 19.4 25" stroke="${trim}" stroke-width="0.3" fill="none"/>`;
            const bottom = `<path d="M13.4 30 Q11 33 13.6 36.6 L18.4 36.6 Q20.8 33 18.6 30 Z" fill="${c}"/>`;
            const tail = `<path d="M18.6 30 Q24 31 28.6 27.6 Q25.4 33 18.4 34 Z" fill="${tint(c, -0.08)}"/>`;
            return {
                views: {
                    front: {
                        shadow: shadow(16, 4, 1),
                        cape: tail, robe: bottom, torso: middle, head: top,
                        eyes: `<path d="M13.8 10.8 Q14.6 10.2 15.2 10.8 M16.8 10.8 Q17.4 10.2 18.2 10.8" stroke="${k.eyes}" stroke-width="0.6" fill="none"/>
                               <circle cx="14.5" cy="11.2" r="0.4" fill="${k.eyes}"/><circle cx="17.5" cy="11.2" r="0.4" fill="${k.eyes}"/>`,
                        ...fx.parts
                    },
                    side: {
                        shadow: shadow(16, 4, 1),
                        cape: tail, robe: bottom, torso: middle, head: top,
                        eyes: `<circle cx="13.4" cy="11.2" r="0.45" fill="${k.eyes}"/>`,
                        ...fx.parts
                    },
                    back: { shadow: shadow(16, 4, 1), cape: tail, robe: bottom, torso: middle, head: top }
                },
                pivots: {
                    front: { cape: [18.6, 30], hem: [16, 30], head: [16, 14], ...fx.pivots },
                    back: { cape: [18.6, 30], hem: [16, 30], head: [16, 14] },
                    side: { cape: [18.6, 30], hem: [16, 30], head: [16, 14], ...fx.pivots }
                },
                melee: 'lash', motion: { gait: 'flap', cast: 'roar' }
            };
        }
    }
};

/* ==== Any of them ================================================================================ */

export type BestiaryBody = Scorpion | Crab | Insect | Centipede | Worm | Slug | Jelly | Fish | Spook;

/** Overrides any of them can take: a blow, a way of moving, a cast of its own. */
export interface Manner {
    melee?: Melee;
    gait?: Gait;
    cast?: Motion['cast'];
}

const BUILDERS: { [K in BestiaryBody['kind']]: (body: Extract<BestiaryBody, { kind: K }>) => Built } = {
    scorpion, crab, insect, centipede, worm, slug, jelly, fish, spook
};

/** A body from this file, as a look for the rig. */
export const bestiaryLook = (id: string, name: string, body: BestiaryBody, manner: Manner = {}): ClassLook => {
    const built = (BUILDERS[body.kind] as (b: BestiaryBody) => Built)(body);
    return look({
        id, name,
        views: built.views,
        pivots: built.pivots,
        melee: manner.melee ?? built.melee,
        motion: { ...built.motion, ...(manner.gait ? { gait: manner.gait } : {}), ...(manner.cast ? { cast: manner.cast } : {}) },
        glows: built.glows
    });
};
