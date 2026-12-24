/**
 * The rest of the creatures that are not people (`Creatures.ts` has the four-legged): spiders and
 * a crawling hand, things that hover, swarms, serpents and the deep's tentacled things, birds,
 * a mound of moss and a walking tree. Hung on a figure's bones in the same way, so the same
 * animations stand, walk, fight and cast with them.
 */

import { ClassLook, View } from '../types';
import { BONE, DARK, beastWings, effects, eye, look, Parts, Pivots, shadow } from './Creatures';
import { Gait, Melee, Motion } from './Animations';
import { spark } from './Bodies';
import { tint } from '../utils/Tint';

const mirrorX = (d: string): string =>
    d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${32 - Number(x)} ${y}`);

/* ==== Eight legs, or five fingers ================================================================ */

export interface Crawler {
    coat: string;
    eyes: string;
    /** A spider's marking on its back. */
    mark?: string;
    /** A severed hand walking on its fingers, rather than a spider. */
    hand?: boolean;
    /** A tiger's stripes over the abdomen — the tsuchigumo's. */
    stripes?: string;
    /** A demon's face, horned and fanged, in this skin, where a spider's eyes would be. */
    face?: string;
}

export const crawlerLook = (id: string, name: string, c: Crawler): ClassLook => {
    const coat = c.coat;
    const shade = tint(coat, -0.25);
    const leg = (from: [number, number], knee: [number, number], foot: [number, number], colour: string, w = 1.2) =>
        `<path d="M${from[0]} ${from[1]} L${knee[0]} ${knee[1]} L${foot[0]} ${foot[1]}" stroke="${colour}" stroke-width="${w}"
               fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (c.hand) {
        /* Fingers for legs: two on each side and the thumb out in front, the wrist trailing behind. */
        const finger = (x: number, knee: number, colour: string) => leg([16, 30], [x, knee], [x + (x < 16 ? -1.6 : 1.6), 37.8], colour, 1.6);
        const fx = effects('#9a7ac8', [16, 33], [16, 32], false);
        const front: Parts = {
            shadow: shadow(16, 7),
            robe: `<path d="M13.6 28 L18.4 28 L17.8 23 L14.2 23 Z" fill="${shade}"/><ellipse cx="16" cy="22.8" rx="2" ry="0.8" fill="#7a2a2a"/>`,
            legFront: `${finger(11.4, 30.6, coat)}${finger(13.4, 31.4, coat)}`,
            legBack: `${finger(20.6, 30.6, coat)}${finger(18.6, 31.4, coat)}`,
            torso: `<ellipse cx="16" cy="30.4" rx="4.4" ry="3" fill="${coat}"/>
                    <path d="M13.2 30 Q16 31.2 18.8 30" stroke="${shade}" stroke-width="0.4" fill="none"/>`,
            armFront: leg([14.4, 31.6], [14, 34.4], [15.2, 36.6], coat, 1.5),
            ...fx.parts
        };
        const side: Parts = {
            shadow: shadow(16, 8),
            robe: `<path d="M19.6 28.4 L24.6 27.6 L24.4 31.4 L19.8 32 Z" fill="${shade}"/><ellipse cx="24.6" cy="29.6" rx="0.8" ry="2" fill="#7a2a2a"/>`,
            legBack: `${leg([15, 30.6], [11.6, 28.4], [9.6, 37.8], shade, 1.5)}${leg([17, 30.6], [15.4, 28.6], [14.6, 37.8], shade, 1.5)}`,
            legFront: `${leg([15, 31], [12.4, 29], [10.6, 37.8], coat, 1.6)}${leg([17, 31], [16.4, 29.4], [16.4, 37.8], coat, 1.6)}`,
            torso: `<ellipse cx="17" cy="30.8" rx="4.6" ry="2.6" fill="${coat}"/>`,
            armFront: leg([14, 32], [10.6, 33.4], [8.4, 36.4], coat, 1.5),
            ...fx.parts
        };
        return look({
            id, name, views: { front, side, back: { ...front, armFront: undefined } },
            pivots: {
                front: { legFront: [16, 30], legBack: [16, 30], armFront: [14.4, 31.6], ...fx.pivots },
                back: { legFront: [16, 30], legBack: [16, 30] },
                side: { legFront: [16, 31], legBack: [16, 30.6], armFront: [14, 32], ...fx.pivots }
            },
            melee: 'bite', motion: { cast: 'roar' }
        });
    }

    const leftFan: Array<[number, number, number, number]> = [[9, 21.6, 4.6, 37.8], [7.6, 24.2, 2.4, 36.8], [7, 27.4, 1.4, 34.6], [8, 30.4, 3, 38.2]];
    const fan = (from: [number, number], legs: Array<[number, number, number, number]>, colour: string) =>
        legs.map(([kx, ky, fx, fy]) => leg(from, [kx, ky], [fx, fy], colour)).join('');
    const right = leftFan.map(([kx, ky, fx, fy]) => [32 - kx, ky, 32 - fx, fy] as [number, number, number, number]);
    const mark = c.mark ? `<path d="M16 17.6 L14.4 20.4 L16 21.4 L17.6 20.4 Z M16 21.4 L14.4 22.4 L16 25 L17.6 22.4 Z" fill="${c.mark}"/>` : '';
    const stripes = c.stripes ? {
        front: `<path d="M10 18.6 Q16 16.6 22 18.6 M9.2 21.4 Q16 19.4 22.8 21.4 M9.8 24.2 Q16 22.4 22.2 24.2" stroke="${c.stripes}" stroke-width="1" fill="none"/>`,
        side: `<path d="M18.6 18.4 Q17.6 23 18.6 27.6 M21.6 17.4 Q20.6 23 21.6 28.6 M24.8 17.6 Q23.8 23 24.8 28.4 M27.6 19 Q27 23 27.6 27" stroke="${c.stripes}" stroke-width="1" fill="none"/>`
    } : null;
    const eyes = (pts: Array<[number, number, number]>) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.eyes}"/>`).join('');
    const fx = effects('#b8ffb0', [16, 30.6], [16, 25], true);
    const sfx = effects('#b8ffb0', [7.4, 29], [16, 25], true);
    /* A demon's face on the front of the body: horns, a scowl, eyes that burn, fangs. */
    const face = c.face ? {
        front: `<ellipse cx="16" cy="27.4" rx="3.8" ry="3.2" fill="${c.face}"/>
                <path d="M13.4 25.4 L12.2 22.4 L14.6 24.8 Z M18.6 25.4 L19.8 22.4 L17.4 24.8 Z" fill="${BONE}"/>
                <path d="M13.4 26 L15.4 26.8 M18.6 26 L16.6 26.8" stroke="${DARK}" stroke-width="0.5"/>
                <path d="M14 29 Q16 30.4 18 29 Q16 29.6 14 29 Z" fill="#3a1a1a"/>
                <path d="M14.6 29.2 L14.9 30.4 L15.2 29.4 Z M17.4 29.2 L17.1 30.4 L16.8 29.4 Z" fill="${BONE}"/>`,
        eyes: `${eye(14.6, 27.2, c.eyes, 0.55, true)}${eye(17.4, 27.2, c.eyes, 0.55, true)}`,
        side: `<ellipse cx="11.6" cy="26.6" rx="2.8" ry="3" fill="${c.face}"/><path d="M11.6 24.4 L11 21.6 L12.8 24 Z" fill="${BONE}"/>
               <path d="M8.8 27.8 Q10 28.8 11.4 28.4" stroke="#3a1a1a" stroke-width="0.6" fill="none"/>`,
        sideEyes: eye(10, 26, c.eyes, 0.5, true)
    } : null;

    const front: Parts = {
        shadow: shadow(16, 12),
        robe: `<ellipse cx="16" cy="21" rx="7.2" ry="6.2" fill="${coat}"/>${mark}${stripes ? stripes.front : ''}`,
        legFront: fan([13, 27.6], leftFan, coat),
        legBack: fan([19, 27.6], right, coat),
        torso: `<ellipse cx="16" cy="27.6" rx="4.8" ry="3.8" fill="${shade}"/>`,
        head: face ? face.front : `<path d="M14.2 29.4 Q13.6 31.6 15 32 Q14.8 30.6 15.6 30 Z M17.8 29.4 Q18.4 31.6 17 32 Q17.2 30.6 16.4 30 Z" fill="${DARK}"/>`,
        eyes: face ? face.eyes : eyes([[14.4, 26.8, 0.55], [17.6, 26.8, 0.55], [15.2, 25.7, 0.42], [16.8, 25.7, 0.42], [13.4, 25.8, 0.3], [18.6, 25.8, 0.3]]),
        ...fx.parts
    };
    const nearFan: Array<[number, number, number, number]> = [[8, 20.6, 3.6, 37.6], [11, 20, 8.6, 38], [15.4, 20.4, 15.4, 38], [18.4, 21.4, 21.4, 38]];
    const side: Parts = {
        shadow: shadow(16, 13),
        legBack: fan([14, 26.6], nearFan.map(([kx, ky, fx, fy]) => [kx + 1.6, ky - 0.6, fx + 1.4, fy] as [number, number, number, number]), shade),
        robe: `<ellipse cx="22.4" cy="23" rx="7.2" ry="5.8" fill="${coat}"/>
               ${c.mark ? `<path d="M22.4 18.6 L20.8 21.4 L22.4 22.4 L24 21.4 Z" fill="${c.mark}"/>` : ''}${stripes ? stripes.side : ''}`,
        torso: `<ellipse cx="12.6" cy="27" rx="5.2" ry="3.6" fill="${shade}"/>`,
        legFront: fan([12.6, 27.4], nearFan, coat),
        head: face ? face.side : `<path d="M8.4 28.4 Q6 30 6.8 31.6 Q7.6 30.4 9.2 30 Z" fill="${DARK}"/>`,
        eyes: face ? face.sideEyes : eyes([[9.4, 25.6, 0.5], [10.8, 25, 0.42], [8.6, 26.6, 0.35]]),
        ...sfx.parts
    };
    const back: Parts = {
        shadow: shadow(16, 12),
        legFront: fan([13, 27.6], leftFan, coat),
        legBack: fan([19, 27.6], right, coat),
        torso: `<ellipse cx="16" cy="27.6" rx="4.8" ry="3.8" fill="${shade}"/>`,
        robe: `<ellipse cx="16" cy="22.4" rx="7.8" ry="7" fill="${coat}"/>${mark}${stripes ? stripes.front : ''}`
    };
    return look({
        id, name, views: { front, side, back },
        pivots: {
            front: { legFront: [13, 27.6], legBack: [19, 27.6], head: [16, 28], hem: [16, 24], ...fx.pivots },
            back: { legFront: [13, 27.6], legBack: [19, 27.6], hem: [16, 24] },
            side: { legFront: [12.6, 27.4], legBack: [14, 26.6], head: [10, 28], hem: [20, 24], ...sfx.pivots }
        },
        melee: 'bite', motion: { cast: 'roar' }
    });
};

/* ==== Things that hover ========================================================================== */

export type FloaterKind = 'wisp' | 'bell' | 'flame' | 'wave' | 'cloud';

export interface Floater {
    kind: FloaterKind;
    colour: string;
    eyes: string;
    magic?: string;
}

/** The body of an elemental, by element: a flame, a breaking wave, a whirl of air. */
const elementalBody = (kind: 'flame' | 'wave' | 'cloud', colour: string): { body: string; arm: string } => {
    const light = tint(colour, 0.35);
    const dark = tint(colour, -0.25);
    switch (kind) {
        case 'flame': return {
            body: `<path d="M16 34.4 Q9.4 31 9.6 24 Q9.8 18 12.6 14 Q12.6 17.6 14.4 18.6 Q13.6 12 17.4 7.4 Q17 12.4 19.6 15 Q22.6 17.6 22.4 24 Q22.2 31 16 34.4 Z" fill="${colour}"/>
                   <path d="M16 32 Q12.4 29 12.8 24.6 Q13.4 21 15.2 19.6 Q15.4 22.6 17 23 Q16.8 20 18.6 18.6 Q20 22 19.4 26 Q18.8 30 16 32 Z" fill="${light}"/>`,
            arm: `<path d="M0 0 Q-3.6 3.6 -2.6 8 Q-1.6 6.4 -0.6 7.4 Q-1.4 4 1.4 1 Z" fill="${colour}"/>`
        };
        case 'wave': return {
            body: `<path d="M16 34.4 Q9 32 9.4 24.6 Q9.6 17 14.4 13.4 Q19 10.4 22.6 13 Q19.4 13 18.6 15.6 Q22.8 17.4 22.6 24.6 Q22.4 32 16 34.4 Z" fill="${colour}"/>
                   <path d="M12 26 Q14 24.4 16 26 Q18 27.6 20 26 M11.6 29.6 Q13.6 28 15.6 29.6 Q17.6 31.2 19.6 29.6" stroke="${light}" stroke-width="0.6" fill="none"/>
                   <path d="M14.4 13.4 Q19 10.4 22.6 13 Q19.4 13 18.6 15.6 Q16.6 14 14.4 13.4 Z" fill="#ffffff" opacity="0.6"/>`,
            arm: `<path d="M0 0 Q-3 3.6 -2.2 8 Q-0.6 7.2 0 8.4 Q-0.2 4.4 1.6 1.4 Z" fill="${colour}"/>`
        };
        case 'cloud': return {
            body: `<path d="M16 34.4 Q12.4 32.6 13.4 29.6 Q9 28.4 10 24.6 Q8.4 20.8 12 19 Q12 14.6 16.4 14.6 Q20.6 14.6 21 18.8 Q24.4 20.4 22.6 24.4 Q24 28.6 19.4 29.6 Q19.6 32.6 16 34.4 Z" fill="${colour}"/>
                   <path d="M13 22 Q16 19.4 19.4 22 Q17 24 15 22.8 M12.6 27 Q16 25 19.6 27.4" stroke="${dark}" stroke-width="0.6" fill="none"/>`,
            arm: `<path d="M0 0 Q-3.4 2.4 -3 6.6 Q-1.6 5.2 -0.4 6.4 Q-1.2 3 1.4 1 Z" fill="${colour}" opacity="0.9"/>`
        };
    }
};

export const floaterLook = (id: string, name: string, f: Floater): ClassLook => {
    const magic = f.magic ?? tint(f.colour, 0.4);
    const views: Record<View, Parts> = { front: {}, back: {}, side: {} };
    const pivots: Record<View, Pivots> = { front: {}, back: {}, side: {} };
    const ground = { shadow: shadow(16, 6.4, 1.4) };
    const melee = 'slam';
    let glows = false;

    if (f.kind === 'wisp') {
        glows = true;
        const fx = effects(magic, [16, 22], [16, 22], false);
        const body: Parts = {
            ...ground,
            torso: `<circle cx="16" cy="22" r="3.2" fill="#ffffff"/><circle cx="16" cy="22" r="2.2" fill="${f.colour}" opacity="0.6"/>`,
            ...fx.parts,
            glow: `<circle cx="16" cy="22" r="6.4" fill="${f.colour}" opacity="0.35"/>`,
            sparkleA: spark(13.4, 18.8, 0.8, '#ffffff'),
            sparkleB: spark(18.6, 18.2, 0.7, '#ffffff')
        };
        views.front = { ...body, eyes: `${eye(15, 21.6, DARK, 0.4)}${eye(17, 21.6, DARK, 0.4)}` };
        views.back = body;
        views.side = { ...body, eyes: eye(14.6, 21.6, DARK, 0.4) };
        const p: Pivots = { ...fx.pivots, glow: [16, 22], sparkleA: [13.4, 18.8], sparkleB: [18.6, 18.2] };
        pivots.front = p; pivots.back = p; pivots.side = p;
    } else if (f.kind === 'bell') {
        /* A bell with no tower: its clapper is the head, so it swings when the bell strikes or tolls. */
        const dark = tint(f.colour, -0.3);
        const light = tint(f.colour, 0.3);
        const shell = `<path d="M13.6 8.6 Q13.6 5.4 16 5.4 Q18.4 5.4 18.4 8.6" stroke="${dark}" stroke-width="1.4" fill="none"/>
                       <path d="M12.6 10.4 Q16 7.2 19.4 10.4 Q21.8 13.4 22 19.6 Q22.4 25 25.2 28.4 L6.8 28.4 Q9.6 25 10 19.6 Q10.2 13.4 12.6 10.4 Z" fill="${f.colour}"/>
                       <path d="M19.4 10.4 Q21.8 13.4 22 19.6 Q22.4 25 25.2 28.4 L20.8 28.4 Q19.2 20 17.6 9 Z" fill="${dark}" opacity="0.45"/>
                       <path d="M11 13.6 Q16 15 21 13.6 M8.8 25.8 Q16 27.6 23.2 25.8" stroke="${light}" stroke-width="0.7" fill="none"/>
                       <ellipse cx="16" cy="28.4" rx="9.2" ry="1.6" fill="${dark}"/>`;
        const clapper = `<path d="M16 28.2 L16 31.6" stroke="${DARK}" stroke-width="1"/><circle cx="16" cy="32.4" r="1.7" fill="${tint(dark, -0.3)}"/>`;
        const crack = (x: number) => `<path d="M${x} 28 L${x - 1.2} 24.6 L${x + 0.6} 22.4 L${x - 0.6} 19.6" stroke="${DARK}" stroke-width="0.7" fill="none"/>`;
        /* The writing round its waist, which is lit from inside. */
        const runes = (xs: number[]) => `<path d="${xs.map((x, i) => i % 2
            ? `M${x} 16.8 L${x} 19.8 M${x - 0.8} 18 L${x + 0.8} 17.2`
            : `M${x - 0.7} 16.8 L${x + 0.7} 18.2 L${x - 0.7} 19.8`).join(' ')}" stroke="${f.eyes}" stroke-width="0.6" fill="none"/>`;
        const fx = effects(magic, [16, 30], [16, 21], false);
        views.front = { ...ground, torso: `${shell}${crack(19.4)}`, head: clapper, eyes: runes([12.2, 14.6, 17, 19.4]), ...fx.parts };
        views.back = { ...ground, torso: shell, head: clapper, ...fx.parts };
        views.side = { ...ground, torso: `${shell}${crack(13)}`, head: clapper, eyes: runes([11.6, 13.8, 16]), ...fx.parts };
        const p: Pivots = { head: [16, 28.2], ...fx.pivots };
        pivots.front = p; pivots.back = p; pivots.side = p;
    } else {
        const { body, arm } = elementalBody(f.kind, f.colour);
        const at = (x: number, y: number, flip: boolean, svg: string) =>
            `<g transform="translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}">${svg}</g>`;
        const fx = effects(magic, [16, 19], [16, 24], false);
        const face = `${eye(14, 18.6, f.eyes, 0.8, true)}${eye(18, 18.6, f.eyes, 0.8, true)}`;
        views.front = {
            ...ground, torso: body, eyes: face,
            armFront: at(10.6, 21, false, arm), armBack: at(21.4, 21, true, arm),
            ...fx.parts
        };
        views.back = { ...ground, torso: body, armFront: at(10.6, 21, false, arm), armBack: at(21.4, 21, true, arm), ...fx.parts };
        views.side = {
            ...ground, armBack: at(18.4, 21, true, arm), torso: body, eyes: eye(13.2, 18.6, f.eyes, 0.8, true),
            armFront: at(14.6, 21.4, false, arm), ...fx.parts
        };
        pivots.front = { armFront: [10.6, 21], armBack: [21.4, 21], ...fx.pivots };
        pivots.back = { armFront: [10.6, 21], armBack: [21.4, 21] };
        pivots.side = { armFront: [14.6, 21.4], armBack: [18.4, 21], ...fx.pivots };
    }
    return look({ id, name, views, pivots, melee, motion: { hover: true, cast: f.kind === 'bell' || f.kind === 'wisp' ? 'roar' : 'arms' }, glows });
};

/* ==== Swarms ===================================================================================== */

export type Critter = 'rat' | 'bat' | 'bug' | 'crow' | 'fish' | 'snake' | 'weasel' | 'firefly';

/** One of the many, small, at (x, y): facing the player, or in profile facing left. */
const critter = (kind: Critter, x: number, y: number, colour: string, eyes: string, side: boolean): string => {
    const dark = tint(colour, -0.3);
    switch (kind) {
        case 'rat': return side
            ? `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="1.4" fill="${colour}"/><path d="M${x - 2} ${y - 0.4} L${x - 3.4} ${y + 0.4} L${x - 1.6} ${y + 0.8} Z" fill="${colour}"/>
               <circle cx="${x - 1.2}" cy="${y - 1.2}" r="0.7" fill="${dark}"/><path d="M${x + 2.2} ${y + 0.4} Q${x + 3.8} ${y + 0.4} ${x + 4.4} ${y + 1.6}" stroke="#d8a0a0" stroke-width="0.35" fill="none"/>
               <circle cx="${x - 2.2}" cy="${y - 0.2}" r="0.25" fill="${eyes}"/>`
            : `<ellipse cx="${x}" cy="${y}" rx="1.8" ry="1.6" fill="${colour}"/><circle cx="${x - 1.2}" cy="${y - 1.4}" r="0.7" fill="${dark}"/><circle cx="${x + 1.2}" cy="${y - 1.4}" r="0.7" fill="${dark}"/>
               <circle cx="${x - 0.5}" cy="${y - 0.2}" r="0.25" fill="${eyes}"/><circle cx="${x + 0.5}" cy="${y - 0.2}" r="0.25" fill="${eyes}"/>
               <path d="M${x} ${y + 1.4} Q${x + 1.8} ${y + 2.4} ${x + 2.6} ${y + 1.6}" stroke="#d8a0a0" stroke-width="0.35" fill="none"/>`;
        case 'bat': return `<path d="M${x} ${y} L${x - 3.4} ${y - 1.6} L${x - 2.6} ${y + 0.4} L${x - 1.6} ${y - 0.2} Z M${x} ${y} L${x + 3.4} ${y - 1.6} L${x + 2.6} ${y + 0.4} L${x + 1.6} ${y - 0.2} Z" fill="${colour}"/>
            <ellipse cx="${x}" cy="${y}" rx="0.9" ry="1.2" fill="${dark}"/>
            ${side ? `<circle cx="${x - 0.4}" cy="${y - 0.4}" r="0.22" fill="${eyes}"/>` : `<circle cx="${x - 0.35}" cy="${y - 0.4}" r="0.2" fill="${eyes}"/><circle cx="${x + 0.35}" cy="${y - 0.4}" r="0.2" fill="${eyes}"/>`}`;
        case 'bug': return `<path d="M${x - 1.6} ${y - 0.6} L${x - 2.6} ${y - 1.4} M${x - 1.6} ${y + 0.6} L${x - 2.6} ${y + 1.4} M${x + 1.6} ${y - 0.6} L${x + 2.6} ${y - 1.4} M${x + 1.6} ${y + 0.6} L${x + 2.6} ${y + 1.4}"
                  stroke="${dark}" stroke-width="0.35"/>
            <ellipse cx="${x}" cy="${y}" rx="1.4" ry="1.1" fill="${colour}"/><path d="M${x} ${y - 1.1} L${x} ${y + 1.1}" stroke="${dark}" stroke-width="0.3"/>
            <ellipse cx="${x - 0.9}" cy="${y - 0.6}" rx="1.2" ry="0.5" fill="#ffffff" opacity="0.4"/>`;
        case 'crow': return side
            ? `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1.4" fill="${colour}"/><circle cx="${x - 1.8}" cy="${y - 1}" r="0.9" fill="${colour}"/>
               <path d="M${x - 2.6} ${y - 1} L${x - 3.8} ${y - 0.6} L${x - 2.6} ${y - 0.4} Z" fill="#d4a72c"/>
               <path d="M${x - 0.6} ${y - 0.6} L${x + 1.6} ${y - 3.2} L${x + 1.4} ${y}" fill="${dark}"/><circle cx="${x - 2}" cy="${y - 1.2}" r="0.2" fill="${eyes}"/>`
            : `<path d="M${x} ${y} L${x - 3.6} ${y - 1} L${x - 1.4} ${y + 0.8} Z M${x} ${y} L${x + 3.6} ${y - 1} L${x + 1.4} ${y + 0.8} Z" fill="${dark}"/>
               <ellipse cx="${x}" cy="${y}" rx="1.1" ry="1.5" fill="${colour}"/><path d="M${x - 0.3} ${y - 0.4} L${x} ${y + 0.4} L${x + 0.3} ${y - 0.4} Z" fill="#d4a72c"/>`;
        /* A piranha: deep-bodied, red-bellied, all teeth. */
        case 'fish': return side
            ? `<path d="M${x - 2.4} ${y} Q${x - 1} ${y - 2} ${x + 1.4} ${y - 0.6} L${x + 2.8} ${y - 1.6} L${x + 2.6} ${y + 1.4} L${x + 1.4} ${y + 0.6} Q${x - 1} ${y + 2} ${x - 2.4} ${y} Z" fill="${colour}"/>
               <path d="M${x - 2} ${y + 0.4} Q${x - 0.6} ${y + 1.6} ${x + 1} ${y + 0.6} Q${x - 0.6} ${y + 0.8} ${x - 2} ${y + 0.4} Z" fill="#c8402a"/>
               <path d="M${x - 2.4} ${y} L${x - 1.6} ${y + 0.3} L${x - 1.4} ${y - 0.1}" stroke="#ffffff" stroke-width="0.25" fill="none"/>
               <circle cx="${x - 1.2}" cy="${y - 0.4}" r="0.3" fill="${eyes}"/>`
            : `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="1.9" fill="${colour}"/><path d="M${x - 0.9} ${y + 0.4} Q${x} ${y + 2} ${x + 0.9} ${y + 0.4} Z" fill="#c8402a"/>
               <path d="M${x - 0.7} ${y + 0.7} L${x - 0.3} ${y + 1.2} L${x} ${y + 0.8} L${x + 0.3} ${y + 1.2} L${x + 0.7} ${y + 0.7}" stroke="#ffffff" stroke-width="0.25" fill="none"/>
               <circle cx="${x - 0.7}" cy="${y - 0.5}" r="0.28" fill="${eyes}"/><circle cx="${x + 0.7}" cy="${y - 0.5}" r="0.28" fill="${eyes}"/>`;
        /* A viper, in a loose S, its head up. */
        case 'snake': return side
            ? `<path d="M${x + 3} ${y + 1} Q${x + 1.4} ${y - 0.6} ${x} ${y + 0.6} Q${x - 1.4} ${y + 1.8} ${x - 1.8} ${y - 0.6}" stroke="${colour}" stroke-width="0.9" fill="none" stroke-linecap="round"/>
               <ellipse cx="${x - 2.2}" cy="${y - 1}" rx="0.9" ry="0.6" fill="${dark}"/><circle cx="${x - 2.5}" cy="${y - 1.1}" r="0.2" fill="${eyes}"/>`
            : `<path d="M${x - 2.4} ${y + 1.2} Q${x - 1} ${y - 0.4} ${x} ${y + 0.8} Q${x + 1} ${y + 2} ${x + 1.6} ${y - 0.4} L${x + 1.4} ${y - 1.4}" stroke="${colour}" stroke-width="0.9" fill="none" stroke-linecap="round"/>
               <path d="M${x + 0.6} ${y - 1.4} L${x + 1.4} ${y - 2.6} L${x + 2.2} ${y - 1.4} Q${x + 1.4} ${y - 0.8} ${x + 0.6} ${y - 1.4} Z" fill="${dark}"/>
               <circle cx="${x + 1.1}" cy="${y - 1.7}" r="0.18" fill="${eyes}"/><circle cx="${x + 1.7}" cy="${y - 1.7}" r="0.18" fill="${eyes}"/>`;
        /* A kamaitachi: a long weasel with a sickle for a forepaw. */
        case 'weasel': return `<path d="M${x - 2.6} ${y} Q${x} ${y - 1.6} ${x + 2.6} ${y}" stroke="${colour}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
            <circle cx="${side ? x - 2.8 : x - 2.6}" cy="${y - 0.4}" r="0.9" fill="${colour}"/>
            <path d="M${x - 3.2} ${y - 1.2} L${x - 3.4} ${y - 2} L${x - 2.6} ${y - 1.3} Z" fill="${colour}"/>
            <path d="M${x + 2.6} ${y} Q${x + 4} ${y - 1} ${x + 4.2} ${y - 2.6}" stroke="${dark}" stroke-width="0.6" fill="none" stroke-linecap="round"/>
            <path d="M${x - 1.4} ${y + 0.4} Q${x - 2.6} ${y + 2.6} ${x - 0.4} ${y + 2.8}" stroke="#d8dce0" stroke-width="0.5" fill="none"/>
            <circle cx="${x - 3}" cy="${y - 0.6}" r="0.2" fill="${eyes}"/>`;
        /* A firefly — an adze's shape — its tail alight. */
        case 'firefly': return `<circle cx="${x}" cy="${y + 0.8}" r="2" fill="${eyes}" opacity="0.3"/>
            <ellipse cx="${x}" cy="${y + 0.8}" rx="0.9" ry="1.1" fill="${eyes}"/>
            <ellipse cx="${x}" cy="${y - 0.6}" rx="0.7" ry="0.8" fill="${colour}"/>
            <path d="M${x} ${y - 0.6} L${x - 2} ${y - 1.8} L${x - 0.6} ${y} Z M${x} ${y - 0.6} L${x + 2} ${y - 1.8} L${x + 0.6} ${y} Z" fill="#ffffff" opacity="0.5"/>`;
    }
};

export interface Swarm {
    critter: Critter;
    colour: string;
    eyes: string;
    /** A whirlwind they ride in, in this colour — the kamaitachi's. */
    whirl?: string;
    gait?: Gait;
    melee?: Melee;
    glows?: boolean;
}

/** Where the many are, each on a different bone so they jostle as it moves. */
const SPOTS: Array<{ x: number; y: number; layer: 'legFront' | 'legBack' | 'torso' | 'armFront' | 'armBack' | 'head' | 'hairBack' | 'cape' | 'robe' }> = [
    { x: 9.6, y: 34.6, layer: 'legFront' }, { x: 22.4, y: 35, layer: 'legBack' }, { x: 16, y: 31, layer: 'torso' },
    { x: 19.6, y: 28.4, layer: 'torso' }, { x: 11.4, y: 27, layer: 'armFront' }, { x: 21.6, y: 23.4, layer: 'armBack' },
    { x: 15.4, y: 21.6, layer: 'head' }, { x: 9.6, y: 19.6, layer: 'hairBack' }, { x: 23, y: 17.6, layer: 'cape' },
    { x: 14.4, y: 36.4, layer: 'robe' }, { x: 17.8, y: 15.6, layer: 'head' }
];

export const swarmLook = (id: string, name: string, s: Swarm): ClassLook => {
    const flies = s.critter !== 'rat' && s.critter !== 'snake';
    const lift = flies ? -3 : 0;
    /* A firefly's light shows from behind too; anything else's eyes do not. */
    const alight = s.critter === 'firefly';
    const whirl = s.whirl ? `<path d="M6 36 Q16 39 26 36 M7.4 31 Q16 34.4 24.6 31 M9.6 25.6 Q16 28.6 22.4 25.6 M11.6 20.4 Q16 22.8 20.4 20.4 M13.4 15.6 Q16 17.4 18.6 15.6"
        stroke="${s.whirl}" stroke-width="0.7" fill="none" opacity="0.55" stroke-linecap="round"/>` : '';
    const build = (side: boolean, withEyes: boolean): Parts => {
        const parts: Parts = { shadow: shadow(16, 10, 1.6) };
        if (whirl) parts.robe = whirl;
        SPOTS.forEach((spot, index) => {
            const x = side ? spot.x + (index % 2 ? 1 : -1) : spot.x;
            const y = spot.y + (flies ? lift - (index % 3) : 0);
            const one = critter(s.critter, x, y, index % 3 === 0 ? tint(s.colour, 0.12) : s.colour, withEyes || alight ? s.eyes : s.colour, side);
            parts[spot.layer] = `${parts[spot.layer] ?? ''}${one}`;
        });
        return parts;
    };
    const fx = effects(alight ? s.eyes : '#ffb070', [16, 26], [16, 26], true);
    return look({
        id, name,
        views: { front: { ...build(false, true), ...fx.parts }, back: build(false, false), side: { ...build(true, true), ...fx.parts } },
        pivots: { front: fx.pivots, back: {}, side: fx.pivots },
        melee: s.melee ?? 'bite', motion: { hover: flies && !s.gait, cast: 'roar', gait: s.gait }, glows: s.glows
    });
};

/* ==== Serpents and the deep ====================================================================== */

export interface Serpent {
    kind: 'serpent' | 'kraken' | 'bloom';
    colour: string;
    belly?: string;
    eyes: string;
    /** A cobra's hood, spread behind the head, in this colour — the naga's. */
    hood?: string;
    /** Wings, the bakunawa's. */
    wings?: string;
    /** An elephant's trunk and tusks on a serpent's head — the grootslang's — in the tusks' colour. */
    tusks?: string;
    /** Long whiskers from the snout, a dragon's of the east. */
    whiskers?: string;
    bigEyes?: boolean;
    magic?: string;
    glows?: boolean;
    melee?: Melee;
    gait?: Gait;
    cast?: Motion['cast'];
}

export const serpentLook = (id: string, name: string, s: Serpent): ClassLook => {
    const c = s.colour;
    const dark = tint(c, -0.25);
    const belly = s.belly ?? tint(c, 0.35);
    const fin = tint(c, -0.1);
    if (s.kind === 'serpent') {
        const magic = s.magic ?? '#9ad7ff';
        const fx = effects(magic, [16, 16.6], [16, 26], true);
        const sfx = effects(magic, [5, 13.4], [17, 26], true);
        const eyeR = s.bigEyes ? 1.5 : 0.9;
        const coils = `<ellipse cx="16" cy="35" rx="11" ry="3.4" fill="${c}"/><ellipse cx="16" cy="31.6" rx="8.6" ry="3" fill="${dark}"/>
                       <ellipse cx="16" cy="31" rx="8" ry="2.6" fill="${c}"/>`;
        /* The grootslang has an elephant's ears where the others have fins. */
        const sides = s.tusks
            ? `<ellipse cx="8.6" cy="12.4" rx="2.6" ry="3.4" fill="${dark}"/><ellipse cx="23.4" cy="12.4" rx="2.6" ry="3.4" fill="${dark}"/>`
            : `<path d="M10 11.4 L6.4 9 L8 12.4 L6 14.6 L10.4 14.4 Z M22 11.4 L25.6 9 L24 12.4 L26 14.6 L21.6 14.4 Z" fill="${fin}"/>`;
        const hood = s.hood ? {
            front: `<path d="M9 20 Q6 12.4 9.6 8.4 Q16 5.2 22.4 8.4 Q26 12.4 23 20 Q16 22.4 9 20 Z" fill="${s.hood}"/>
                    <path d="M11.4 15 Q12.6 12.4 14 15 Q12.6 17 11.4 15 Z M20.6 15 Q19.4 12.4 18 15 Q19.4 17 20.6 15 Z" fill="${tint(s.hood, 0.35)}"/>`,
            side: `<path d="M12.4 9.6 Q17.6 11.6 17 20 L13.6 20 Q13.6 13.6 11.4 11 Z" fill="${s.hood}"/>`,
            back: `<path d="M9 20 Q6 12.4 9.6 8.4 Q16 5.2 22.4 8.4 Q26 12.4 23 20 Q16 22.4 9 20 Z" fill="${s.hood}"/>
                   <path d="M12.4 13 Q16 10.4 19.6 13 M12 16.4 Q16 13.8 20 16.4" stroke="${tint(s.hood, -0.3)}" stroke-width="0.7" fill="none"/>`
        } : null;
        const trunk = s.tusks ? {
            front: `<path d="M14.8 16.4 Q14.4 21 15.2 24 Q16 25 16.8 24 Q17.6 21 17.2 16.4 Z" fill="${c}"/>
                    <path d="M13.4 16.6 Q11 19 11.8 21.6 Q12.4 19.4 14.4 17.6 Z M18.6 16.6 Q21 19 20.2 21.6 Q19.6 19.4 17.6 17.6 Z" fill="${s.tusks}"/>`,
            side: `<path d="M3.4 14.4 Q1.2 17 1.6 21 Q2.4 22 3 21 Q2.8 18 4.6 15.8 Z" fill="${c}"/>
                   <path d="M5 16.4 Q2.6 18.6 1.2 17 Q3.4 17.2 4.8 15.6 Z" fill="${s.tusks}"/>
                   <ellipse cx="12.4" cy="12.4" rx="2.4" ry="3.2" fill="${dark}"/>`
        } : null;
        const whiskers = s.whiskers ? {
            front: `<path d="M12.6 16 Q6 16.6 3.6 22 M19.4 16 Q26 16.6 28.4 22 M13 15 Q8 13.6 5.6 16 M19 15 Q24 13.6 26.4 16"
                          stroke="${s.whiskers}" stroke-width="0.6" fill="none" stroke-linecap="round"/>`,
            side: `<path d="M3.4 15.6 Q-0.6 17.6 -1.4 22 M4 14.8 Q0.6 13.4 -1 15.4" stroke="${s.whiskers}" stroke-width="0.6" fill="none" stroke-linecap="round"/>`
        } : null;
        const mouth = s.tusks ? [16, 23] as [number, number] : [16, 16.6] as [number, number];
        const tfx = s.tusks ? effects(magic, mouth, [16, 26], true) : fx;
        return look({
            id, name,
            views: {
                front: {
                    shadow: shadow(16, 12), robe: coils,
                    cape: `<path d="M25 33 Q30 28 28.6 22 Q27.6 26 24 29 Z" fill="${c}"/>${s.wings ? beastWings(s.wings, 'front') : ''}`,
                    hairBack: hood?.front,
                    torso: `<path d="M12.6 31 Q11.6 22 14 16 L18 16 Q20.4 22 19.4 31 Z" fill="${c}"/><path d="M14.6 30.6 Q14 23 15.2 17 L16.8 17 Q18 23 17.4 30.6 Z" fill="${belly}"/>`,
                    head: `${sides}
                           <path d="M10.4 12 Q10.4 7.6 16 7.6 Q21.6 7.6 21.6 12 L20.4 17.2 Q16 19 11.6 17.2 Z" fill="${c}"/>
                           <path d="M12.6 15.8 Q16 17.6 19.4 15.8 Q16 16.6 12.6 15.8 Z" fill="#3a1a1a"/>${trunk ? trunk.front : ''}${whiskers ? whiskers.front : ''}`,
                    eyes: `${eye(13.4, 11.6, s.eyes, eyeR, true)}${eye(18.6, 11.6, s.eyes, eyeR, true)}`,
                    ...tfx.parts
                },
                back: {
                    shadow: shadow(16, 12), robe: coils,
                    cape: s.wings ? beastWings(s.wings, 'back') : undefined,
                    torso: `<path d="M12.6 31 Q11.6 22 14 16 L18 16 Q20.4 22 19.4 31 Z" fill="${c}"/>
                            <path d="M16 15 L15 18 L16 19 L15 22 L16 23 L15 26 L16 27 L17 26 L16 23 L17 22 L16 19 L17 18 Z" fill="${fin}"/>`,
                    head: `${hood ? hood.back : ''}<path d="M10.6 13 Q10.4 7.8 16 7.8 Q21.6 7.8 21.4 13 Q16 16 10.6 13 Z" fill="${c}"/>`,
                    ...(s.glows ? { glow: tfx.parts.glow } : {})
                },
                side: {
                    shadow: shadow(17, 13),
                    cape: s.wings ? beastWings(s.wings, 'side') : undefined,
                    hairBack: hood?.side,
                    robe: `<ellipse cx="18" cy="35" rx="12" ry="3.4" fill="${c}"/><path d="M26 33 Q31.6 29 30.6 23 Q29 27 25 30 Z" fill="${c}"/>`,
                    torso: `<path d="M20.4 33 Q22 24 16 18 Q12.6 15 10.6 16.4 L12 19 Q16 19.6 17 24 Q17.6 28.6 15.6 33 Z" fill="${c}"/>
                            <path d="M15.6 33 Q17.6 28.6 17 24 L15.2 24.4 Q15.6 28.6 14 32.6 Z" fill="${belly}"/>
                            <path d="M19.4 22 L22.4 20.6 L21 23.6 L23.6 23.6 L20.8 26 Z" fill="${fin}"/>`,
                    head: `<path d="M14.6 12.4 Q13.4 9.4 9.6 9.8 L2.6 12.4 Q1.6 15 2.8 16.4 L9.4 17.8 Q13.8 17.8 14.8 15.6 Z" fill="${c}"/>
                           <path d="M3.2 15 Q6.6 16.4 10 16" stroke="#3a1a1a" stroke-width="0.6" fill="none"/>
                           ${s.tusks ? '' : `<path d="M12.4 10.6 L17.2 8 L15.6 11.2 L18 12.6 L13.6 13.4 Z" fill="${fin}"/>`}${trunk ? trunk.side : ''}${whiskers ? whiskers.side : ''}`,
                    eyes: eye(8, 12.4, s.eyes, s.bigEyes ? 1.3 : 0.85, true),
                    ...sfx.parts
                }
            },
            pivots: {
                front: { head: [16, 17], hairBack: [16, 17], cape: s.wings ? [16, 21] : [25, 32], ...tfx.pivots },
                back: { head: [16, 16], cape: [16, 21] },
                side: { head: [12, 17], hairBack: [12, 17], cape: [20, 21], ...sfx.pivots }
            },
            melee: s.melee ?? 'bite', motion: { cast: s.cast ?? 'roar', gait: s.gait }, glows: s.glows
        });
    }

    /* A kraken's mantle over a nest of arms; or a deep-sea flower, open over roots that reach as the arms do. */
    const kraken = s.kind === 'kraken';
    const tentacle = (from: [number, number], via: [number, number], to: [number, number], w = 1.8) =>
        `<path d="M${from[0]} ${from[1]} Q${via[0]} ${via[1]} ${to[0]} ${to[1]}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>
         <path d="M${from[0]} ${from[1]} Q${via[0]} ${via[1]} ${to[0]} ${to[1]}" stroke="${belly}" stroke-width="0.5" stroke-dasharray="0.6 1" fill="none"/>`;
    const fx = effects('#b8ffb0', [16, 26], [16, 22], true);
    const sfx = effects('#b8ffb0', [8, 24], [16, 22], true);
    const mantle = kraken
        ? `<path d="M9 24 Q8 8 16 6 Q24 8 23 24 Q16 27 9 24 Z" fill="${c}"/><path d="M12 10 Q16 8 20 10" stroke="${dark}" stroke-width="0.6" fill="none"/>`
        : `<path d="M12 27 Q13.4 20 16 17 Q18.6 20 20 27 Q16 29 12 27 Z" fill="${dark}"/>
           ${[0, 45, 90, 135, 180, 225, 270, 315].map((turn, i) =>
            `<ellipse cx="16" cy="8.4" rx="3.3" ry="5.4" fill="${i % 2 ? c : tint(c, 0.15)}" transform="rotate(${turn} 16 15)"/>`).join('')}
           <circle cx="16" cy="15" r="3.6" fill="${belly}"/>`;
    /* The lights at its heart, a ring of them, where another creature would have a face. */
    const stamens = (x: number, wide: number) => [[0, -2], [1.9, -0.6], [1.2, 1.6], [-1.2, 1.6], [-1.9, -0.6]]
        .map(([dx, dy]) => `<circle cx="${x + dx * wide}" cy="${15 + dy}" r="0.6" fill="${s.eyes}"/>`).join('');
    const lookEyes = kraken
        ? `${eye(12.8, 20, s.eyes, 1.4)}${eye(19.2, 20, s.eyes, 1.4)}`
        : stamens(16, 1);
    return look({
        id, name,
        views: {
            front: {
                shadow: shadow(16, 12),
                cape: `${tentacle([11, 23], [4, 18], [5, 9])}${tentacle([21, 23], [28, 18], [27, 9])}`,
                robe: `${tentacle([12, 25], [8, 33], [3, 36])}${tentacle([20, 25], [24, 33], [29, 36])}`,
                legFront: tentacle([14, 25], [12, 31], [10, 38], 2),
                legBack: tentacle([18, 25], [20, 31], [22, 38], 2),
                torso: mantle, eyes: lookEyes,
                armFront: tentacle([11.6, 24], [6, 26], [5.6, 32]),
                armBack: tentacle([20.4, 24], [26, 26], [26.4, 32]),
                ...fx.parts
            },
            back: {
                shadow: shadow(16, 12),
                robe: `${tentacle([12, 25], [8, 33], [3, 36])}${tentacle([20, 25], [24, 33], [29, 36])}`,
                legFront: tentacle([14, 25], [12, 31], [10, 38], 2),
                legBack: tentacle([18, 25], [20, 31], [22, 38], 2),
                torso: mantle,
                cape: `${tentacle([11, 23], [4, 18], [5, 9])}${tentacle([21, 23], [28, 18], [27, 9])}`
            },
            side: {
                shadow: shadow(17, 12),
                cape: tentacle([20, 22], [28, 16], [27, 7]),
                legBack: tentacle([17, 25], [20, 31], [23, 38], 2),
                legFront: tentacle([14, 25], [12, 31], [9, 38], 2),
                torso: kraken
                    ? `<path d="M10 24 Q8.6 8 17 6 Q25 9 22.4 24 Q16 27 10 24 Z" fill="${c}"/>`
                    : `<path d="M13 27 Q13 20 15 17 L19 17 Q20.6 21 21 27 Q17 29 13 27 Z" fill="${dark}"/>
                       <path d="M18 20 Q10 20 5 9 Q10 9 13 13 Q12 7 14 3 Q18 7 18 12 Q22 7 26 7 Q26 16 18 20 Z" fill="${c}"/>
                       <path d="M17 19 Q11 17 8 11 Q13 12 15 15 Q15 10 16 7 Q18 11 17.6 15 Z" fill="${tint(c, 0.15)}"/>`,
                eyes: kraken ? eye(11.6, 19.6, s.eyes, 1.3) : stamens(12.4, 0.6),
                armFront: tentacle([11, 24], [6, 27], [4.6, 33]),
                ...sfx.parts
            }
        },
        pivots: {
            front: { legFront: [14, 25], legBack: [18, 25], armFront: [11.6, 24], armBack: [20.4, 24], cape: [16, 23], ...fx.pivots },
            back: { legFront: [14, 25], legBack: [18, 25], cape: [16, 23] },
            side: { legFront: [14, 25], legBack: [17, 25], armFront: [11, 24], cape: [20, 22], ...sfx.pivots }
        },
        melee: 'slam', motion: { cast: 'roar' }
    });
};

/* ==== Birds ====================================================================================== */

/**
 * A bird's head: a plain **bird**'s beak, a **raven**'s long dark one, an **owl**'s face disc and
 * tufts, a **bat**'s ears and nose-leaf, a **rooster**'s comb and wattle, a **lion**'s maned face
 * (the anzû's), or a **pterosaur**'s long beak and crest.
 */
export type BirdHead = 'bird' | 'raven' | 'owl' | 'bat' | 'rooster' | 'lion' | 'pterosaur';

export interface Bird {
    coat: string;
    light?: string;
    eyes: string;
    /** A stitchwing's needle, in place of a beak. */
    proboscis?: boolean;
    /** Bat's wings rather than feathered ones. */
    batWings?: boolean;
    hover?: boolean;
    head?: BirdHead;
    /** A terror bird's great hooked beak. */
    hookBeak?: boolean;
    /** Two heads side by side, the gandaberunda's. */
    heads?: number;
    /** A comb, a crest: its colour. */
    crest?: string;
    /** Long-legged and small-winged, running rather than flying. */
    flightless?: boolean;
    /** A cockatrice's: a serpent's tail for a bird's. */
    serpentTail?: boolean;
    glowingEyes?: boolean;
    magic?: string;
    glows?: boolean;
    melee?: Melee;
    gait?: Gait;
    cast?: Motion['cast'];
}

interface BirdFace { head: string; eyes: string; mouth: [number, number] }

const birdFace = (b: Bird, view: 'front' | 'side'): BirdFace => {
    const c = b.coat;
    const dark = tint(c, -0.25);
    const light = b.light ?? tint(c, 0.3);
    const crest = b.crest ?? '#c8302a';
    const kind = b.head ?? 'bird';
    const beak = b.proboscis ? '#3a1a1a' : kind === 'raven' ? '#2a2a30' : '#e0b030';
    const e = (x: number, y: number, r: number) => eye(x, y, b.eyes, r, b.glowingEyes);
    if (view === 'front') {
        switch (kind) {
            case 'owl': return {
                head: `<path d="M11.6 10.6 L10.6 6.4 L13.6 9.2 Z M20.4 10.6 L21.4 6.4 L18.4 9.2 Z" fill="${dark}"/>
                    <circle cx="16" cy="13.6" r="4.8" fill="${c}"/>
                    <ellipse cx="14.2" cy="13.4" rx="2.2" ry="2.4" fill="${light}"/><ellipse cx="17.8" cy="13.4" rx="2.2" ry="2.4" fill="${light}"/>
                    <path d="M15.2 15 L16 17.4 L16.8 15 Z" fill="${beak}"/>`,
                eyes: `${e(14.2, 13.3, 1.1)}${e(17.8, 13.3, 1.1)}`, mouth: [16, 16.6]
            };
            case 'bat': return {
                head: `<path d="M12.6 11.4 L10.6 4.6 L14.6 9.6 Z M19.4 11.4 L21.4 4.6 L17.4 9.6 Z" fill="${c}"/>
                    <path d="M12.6 10.6 L11.4 6.6 L13.8 9.6 Z M19.4 10.6 L20.6 6.6 L18.2 9.6 Z" fill="#c88a8a"/>
                    <circle cx="16" cy="13.8" r="4.4" fill="${c}"/>
                    <path d="M14.8 14.6 L16 12.8 L17.2 14.6 Q16 16 14.8 14.6 Z" fill="${dark}"/>
                    <path d="M14.8 16.6 L15.2 18 L15.6 16.6 Z M16.4 16.6 L16.8 18 L17.2 16.6 Z" fill="${BONE}"/>`,
                eyes: `${e(14.2, 12.8, 0.55)}${e(17.8, 12.8, 0.55)}`, mouth: [16, 17]
            };
            case 'rooster': return {
                head: `<path d="M13.4 10 Q13.6 7 14.8 8.4 Q15.4 6 16.4 8 Q17.4 6.2 17.8 8.6 Q19 7.6 18.6 10.2 Z" fill="${crest}"/>
                    <circle cx="16" cy="13.6" r="4.4" fill="${c}"/>
                    <path d="M14.6 14.8 L16 17.6 L17.4 14.8 Q16 14.2 14.6 14.8 Z" fill="${beak}"/>
                    <path d="M15 17 Q14.6 20 16 20.2 Q17.4 20 17 17 Z" fill="${crest}"/>`,
                eyes: `${e(14.3, 13, 0.7)}${e(17.7, 13, 0.7)}`, mouth: [16, 17]
            };
            case 'lion': return {
                head: `<circle cx="16" cy="14" r="6.6" fill="${dark}"/>
                    <circle cx="16" cy="14" r="6.6" fill="none" stroke="${tint(dark, -0.2)}" stroke-width="0.6" stroke-dasharray="1.4 1"/>
                    <path d="M11.2 13.6 Q11.2 9.6 16 9.6 Q20.8 9.6 20.8 13.6 Q20.8 18.4 16 19.2 Q11.2 18.4 11.2 13.6 Z" fill="${c}"/>
                    <ellipse cx="16" cy="16.8" rx="2.6" ry="1.9" fill="${light}"/><ellipse cx="16" cy="15.8" rx="0.8" ry="0.55" fill="${DARK}"/>
                    <path d="M14.8 17.8 Q16 18.6 17.2 17.8" stroke="${DARK}" stroke-width="0.35" fill="none"/>`,
                eyes: `${e(14, 13.4, 0.65)}${e(18, 13.4, 0.65)}`, mouth: [16, 18]
            };
            case 'pterosaur': return {
                head: `<path d="M14.8 10.4 L15.4 1.8 L18.6 9.6 Z" fill="${crest}"/>
                    <ellipse cx="16" cy="12.6" rx="3.6" ry="3.8" fill="${c}"/>
                    <path d="M14.8 14.4 L16 24.2 L17.2 14.4 Q16 13.8 14.8 14.4 Z" fill="${tint(c, 0.25)}"/>
                    <path d="M16 15 L16 23" stroke="${dark}" stroke-width="0.3"/>`,
                eyes: `${e(14.4, 12, 0.6)}${e(17.6, 12, 0.6)}`, mouth: [16, 22]
            };
            default: return {
                head: `<circle cx="16" cy="13.6" r="4.6" fill="${c}"/>
                    ${b.proboscis ? `<path d="M15.6 15.6 L16 23 L16.4 15.6 Z" fill="${beak}"/>`
                        : b.hookBeak ? `<path d="M13.6 14.4 Q16 12.6 18.4 14.4 L17.6 20.2 Q16.6 22.4 15.4 20.8 L14.4 17 Z" fill="${beak}"/>
                            <path d="M15.4 20.8 Q16.4 22.4 17.6 20.2 Q16.6 21 15.4 20.8 Z" fill="${tint(beak, -0.35)}"/>`
                        : kind === 'raven' ? `<path d="M14.6 14.6 L16 20.6 L17.4 14.6 Q16 13.8 14.6 14.6 Z" fill="${beak}"/>`
                        : `<path d="M14.4 15 L16 19 L17.6 15 Q16 14.2 14.4 15 Z" fill="${beak}"/>`}
                    ${b.crest ? `<path d="M14.4 9.6 L13.6 6 L15.4 8.4 L16 5.2 L16.6 8.4 L18.4 6 L17.6 9.6 Z" fill="${crest}"/>` : ''}`,
                eyes: `${e(14.2, 13, 0.75)}${e(17.8, 13, 0.75)}`, mouth: [16, b.hookBeak ? 19.6 : 16.6]
            };
        }
    }
    switch (kind) {
        case 'owl': return {
            head: `<path d="M12 11 L12.4 6.4 L14.6 10.2 Z" fill="${dark}"/><circle cx="10.6" cy="14.6" r="4.6" fill="${c}"/>
                <ellipse cx="8" cy="14.4" rx="2.2" ry="3" fill="${light}"/><path d="M6 15 L4 16.2 Q4.6 17.6 6.2 17.2 Z" fill="${beak}"/>`,
            eyes: e(7.8, 14, 0.95), mouth: [4.8, 16.4]
        };
        case 'bat': return {
            head: `<path d="M10.6 11.6 L12.4 5.6 L14 11.6 Z" fill="${c}"/><path d="M11.4 11 L12.4 7.4 L13.2 11 Z" fill="#c88a8a"/>
                <circle cx="10.6" cy="14.8" r="4.2" fill="${c}"/>
                <path d="M6.6 14.4 L4.6 15.4 L6.6 16.6 Z" fill="${dark}"/><path d="M6.6 16.6 L7 18 L7.4 16.6 Z" fill="${BONE}"/>`,
            eyes: e(8.6, 13.8, 0.5), mouth: [5.4, 16.4]
        };
        case 'rooster': return {
            head: `<path d="M8 11 Q8.6 8.6 9.6 10 Q10.4 7.8 11.4 9.8 Q12.4 8.2 13 10.6 Z" fill="${crest}"/>
                <circle cx="10.4" cy="15" r="4.2" fill="${c}"/>
                <path d="M6.6 14 L3.6 15.4 Q4 16.8 6.6 16.2 Z" fill="${beak}"/>
                <path d="M6.6 16.6 Q6 19 7.4 18.8 Q8 18 7.4 16.6 Z" fill="${crest}"/>`,
            eyes: e(8.6, 14.2, 0.65), mouth: [4.4, 15.4]
        };
        case 'lion': return {
            head: `<circle cx="11.2" cy="14.6" r="5.8" fill="${dark}"/>
                <path d="M14 13.6 Q13.6 10.4 10 10.6 Q7.4 11 6.6 13.4 L4.6 15.4 Q4.4 17 5.8 17.6 L9.4 18.6 Q13.4 18.8 14.4 16.4 Z" fill="${c}"/>
                <path d="M4.8 16.4 L9 18 L9.4 16.6 Z" fill="${light}"/><ellipse cx="4.8" cy="15" rx="0.6" ry="0.45" fill="${DARK}"/>`,
            eyes: e(8.4, 13.4, 0.6), mouth: [5.2, 17]
        };
        case 'pterosaur': return {
            head: `<path d="M12.4 12.6 L21.4 7.6 L14.4 14.8 Z" fill="${crest}"/>
                <ellipse cx="10.6" cy="14.6" rx="3.8" ry="3.4" fill="${c}"/>
                <path d="M7.4 13.8 L-2.6 16.4 L7.6 16.8 Z" fill="${tint(c, 0.25)}"/>
                <path d="M7.4 15.4 L-1.6 16.2" stroke="${dark}" stroke-width="0.3"/>`,
            eyes: e(9.6, 13.8, 0.55), mouth: [-1, 16.2]
        };
        default: return {
            head: `<circle cx="10.4" cy="15" r="4.4" fill="${c}"/>
                ${b.proboscis ? `<path d="M6.4 15.4 L0.4 18.6 L6.6 16.4 Z" fill="${beak}"/>`
                    : b.hookBeak ? `<path d="M7 12.8 Q2 12.4 0.8 16.4 Q1.8 15.4 2.6 16.8 L7 17.6 Z" fill="${beak}"/>
                        <path d="M0.8 16.4 Q1.4 17.6 2.6 16.8 Q1.8 16.4 0.8 16.4 Z" fill="${tint(beak, -0.35)}"/>`
                    : kind === 'raven' ? `<path d="M6.6 14 L0.8 15.8 L6.6 16.8 Z" fill="${beak}"/>`
                    : `<path d="M6.6 14 L3 15.6 Q3.4 17.4 6.6 16.4 Z" fill="${beak}"/>`}
                ${b.crest ? `<path d="M11 11 L13.6 7.6 L13.4 10 L16 8.6 L14.4 11.8 Z" fill="${crest}"/>` : ''}`,
            eyes: e(8.6, 14.2, 0.7), mouth: b.hookBeak ? [2, 16.4] : [4.6, 15]
        };
    }
};

export const birdLook = (id: string, name: string, b: Bird): ClassLook => {
    const c = b.coat;
    const dark = tint(c, -0.25);
    const light = b.light ?? tint(c, 0.3);
    const magic = b.magic ?? '#fff2b0';
    const wing = b.batWings
        ? 'M11.4 19.4 Q4.6 16 1.4 20.6 Q3.6 21.6 3.4 23.6 Q5.4 23 6 25.4 Q8.4 24 11.4 25.4 Z'
        : 'M11.4 19.4 Q4 18.4 1.6 25.6 Q3.6 25 4 26.6 Q5.6 25.6 6.4 27.4 Q8 26 9.2 27.6 Q10.4 25.6 11.6 25.8 Z';
    /* A runner's wings are stubs, and its legs long. */
    const stub = 'M11.6 20.6 Q8 20.6 7.4 24.6 Q9.2 24 9.6 25.4 Q10.6 24 11.8 24.6 Z';
    const legTop = b.flightless ? 25.6 : 30;
    const raise = b.flightless ? -3.4 : 0;
    const up = (svg: string) => (raise ? `<g transform="translate(0 ${raise})">${svg}</g>` : svg);
    const talon = (x: number) => `<path d="M${x} ${legTop} L${x} 37.2 M${x} 37.2 L${x - 1.4} 38.2 M${x} 37.2 L${x + 1.4} 38.2 M${x} 37.2 L${x} 38.4"
        stroke="#c8a040" stroke-width="${b.flightless ? 0.9 : 0.7}" stroke-linecap="round"/>`;
    const featherLines = b.batWings ? '' : `<path d="M4 23.6 L9.4 21.4 M5.4 25 L10 22.8" stroke="${dark}" stroke-width="0.4"/>`;

    /* Two heads, side by side on their own necks, or one. */
    const two = (b.heads ?? 1) > 1;
    const at = (dx: number, dy: number, s: number, cx: number, cy: number, svg: string) =>
        `<g transform="translate(${dx} ${dy}) translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})">${svg}</g>`;
    const ff = birdFace(b, 'front');
    const sf = birdFace(b, 'side');
    const frontHead = two
        ? `<path d="M14 20 Q12 17 12.4 13 M18 20 Q20 17 19.6 13" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
           ${at(-3.8, 0.4, 0.8, 16, 14, ff.head + ff.eyes)}${at(3.8, 0.4, 0.8, 16, 14, ff.head + ff.eyes)}`
        : ff.head;
    const sideHead = two
        ? `<path d="M13 21 Q13 17 14.2 13.4" stroke="${dark}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
           ${at(3.4, -2.6, 0.8, 10.4, 15, sf.head + sf.eyes)}${sf.head}`
        : sf.head;
    const frontMouth: [number, number] = [ff.mouth[0], ff.mouth[1] + raise];
    const sideMouth: [number, number] = [sf.mouth[0], sf.mouth[1] + raise];
    const fx = effects(magic, frontMouth, [16, 24], true);
    const sfx = effects(magic, sideMouth, [17, 24], true);

    const serpent = b.serpentTail ? {
        front: `<path d="M17.6 28.6 Q24.4 31.4 25.4 26.4 Q26 22.6 28.6 22.8" stroke="${dark}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
                <ellipse cx="29" cy="22.8" rx="1.5" ry="1" fill="${dark}"/><circle cx="29.4" cy="22.4" r="0.3" fill="#e8d040"/>`,
        side: `<path d="M21.4 26.4 Q28 30 30 26.4 Q31.2 23.4 29.6 21.6" stroke="${dark}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
               <ellipse cx="29.2" cy="21" rx="1.5" ry="1" fill="${dark}"/><circle cx="28.8" cy="20.6" r="0.3" fill="#e8d040"/>`,
        back: `<path d="M16 28 Q16.6 33 20.6 34.6 Q23 35.4 23.6 33" stroke="${dark}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    } : null;

    return look({
        id, name,
        views: {
            front: {
                shadow: shadow(16, 6.6),
                cape: serpent ? serpent.front : up(`<path d="M13.6 28 L12 35 L16 33.4 L20 35 L18.4 28 Z" fill="${dark}"/>`),
                legFront: talon(14.2), legBack: talon(17.8),
                torso: up(`<ellipse cx="16" cy="24" rx="${b.flightless ? 5 : 5.6}" ry="7" fill="${c}"/><ellipse cx="16" cy="25.6" rx="3.4" ry="4.8" fill="${light}"/>`),
                head: up(frontHead),
                eyes: two ? '' : up(ff.eyes),
                armFront: up(`<path d="${b.flightless ? stub : wing}" fill="${dark}"/>${b.flightless ? '' : featherLines}`),
                armBack: up(`<path d="${mirrorX(b.flightless ? stub : wing)}" fill="${dark}"/>${featherLines && !b.flightless ? mirrorX(featherLines) : ''}`),
                ...fx.parts
            },
            back: {
                shadow: shadow(16, 6.6),
                legFront: talon(14.2), legBack: talon(17.8),
                torso: up(`<ellipse cx="16" cy="24" rx="5.8" ry="7.2" fill="${c}"/>`),
                armFront: up(`<path d="${b.flightless ? stub : wing}" fill="${dark}"/>`), armBack: up(`<path d="${mirrorX(b.flightless ? stub : wing)}" fill="${dark}"/>`),
                cape: serpent ? serpent.back : up(`<path d="M13.6 28 L12 35.6 L16 34 L20 35.6 L18.4 28 Z" fill="${dark}"/>`),
                head: up(two
                    ? `<circle cx="12.6" cy="14" r="3.8" fill="${c}"/><circle cx="19.4" cy="14" r="3.8" fill="${c}"/>`
                    : `<circle cx="16" cy="13.6" r="4.6" fill="${c}"/>${b.head === 'bat' ? `<path d="M12.6 11.4 L10.6 4.6 L14.6 9.6 Z M19.4 11.4 L21.4 4.6 L17.4 9.6 Z" fill="${c}"/>` : ''}`)
            },
            side: {
                shadow: shadow(16, 8),
                cape: serpent ? serpent.side : up(`<path d="M21 26 L29 30.4 L27.4 27.4 L29.6 25.6 Z" fill="${dark}"/>`),
                armBack: up(b.flightless ? '' : `<path d="M14 21 Q22 14 27.6 18 Q25 19.6 24.6 21.4 Q22.6 23 20 23.6 Z" fill="${tint(dark, -0.15)}"/>`),
                legBack: talon(17.4), legFront: talon(15.4),
                torso: up(`<ellipse cx="16.4" cy="24.2" rx="7" ry="5.4" fill="${c}"/><path d="M10 25 Q14 30 20 28.6 Q14 27.6 10 25 Z" fill="${light}"/>`),
                head: up(sideHead),
                eyes: two ? '' : up(sf.eyes),
                armFront: up(b.flightless
                    ? `<path d="M13.4 21.6 Q18 20.4 20 23.4 Q17.4 24.6 13.6 24.4 Z" fill="${dark}"/>`
                    : `<path d="M12 21.4 Q19.4 16.6 25 20.6 Q22.4 22.4 21.6 24 Q18.6 25.6 13 25 Z" fill="${dark}"/>`),
                ...sfx.parts
            }
        },
        pivots: {
            front: { armFront: [11.4, 20 + raise], armBack: [20.6, 20 + raise], legFront: [14.2, legTop], legBack: [17.8, legTop], head: [16, 17 + raise], cape: [16, 28], ...fx.pivots },
            back: { armFront: [11.4, 20 + raise], armBack: [20.6, 20 + raise], legFront: [14.2, legTop], legBack: [17.8, legTop], head: [16, 17 + raise] },
            side: { armFront: [12.6, 22 + raise], armBack: [14.6, 21.4 + raise], legFront: [15.4, legTop], legBack: [17.4, legTop], head: [11, 18 + raise], cape: [21, 26], ...sfx.pivots }
        },
        melee: b.melee ?? 'bite', motion: { hover: b.hover, cast: b.cast ?? 'roar', gait: b.gait }, glows: b.glows
    });
};

/* ==== A mound of moss, a walking tree ============================================================= */

export const moundLook = (id: string, name: string, colour: string, eyes: string): ClassLook => {
    const dark = tint(colour, -0.25);
    const light = tint(colour, 0.25);
    const tendril = (from: [number, number], to: [number, number]) =>
        `<path d="M${from[0]} ${from[1]} Q${(from[0] + to[0]) / 2} ${from[1] - 4} ${to[0]} ${to[1]}" stroke="${dark}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    const lumps = `<circle cx="12" cy="27" r="1.2" fill="${light}"/><circle cx="19.6" cy="24.6" r="1" fill="${light}"/><circle cx="17" cy="31" r="1.1" fill="#c8c0a8"/>`;
    const fx = effects('#c8ffb0', [16, 26], [16, 30], false);
    const front: Parts = {
        shadow: shadow(16, 11),
        robe: `<path d="M5.4 37.6 Q5 30 10 28 L22 28 Q27 30 26.6 37.6 Z" fill="${dark}"/>`,
        torso: `<path d="M7 37 Q6.6 24 16 21 Q25.4 24 25 37 Z" fill="${colour}"/>${lumps}`,
        eyes: `${eye(13.6, 27, eyes, 0.6, true)}${eye(18.4, 27, eyes, 0.6, true)}`,
        armFront: tendril([9, 28], [3.6, 31]), armBack: tendril([23, 28], [28.4, 31]),
        ...fx.parts
    };
    return look({
        id, name,
        views: {
            front,
            back: { ...front, eyes: undefined },
            side: { ...front, eyes: eye(11.6, 27, eyes, 0.6, true), armBack: undefined }
        },
        pivots: { front: { armFront: [9, 28], armBack: [23, 28], ...fx.pivots }, back: { armFront: [9, 28], armBack: [23, 28] }, side: { armFront: [9, 28], ...fx.pivots } },
        melee: 'slam', motion: { cast: 'roar' }
    });
};

export const treeLook = (id: string, name: string, bark: string, leaves: string, eyes: string): ClassLook => {
    const dark = tint(bark, -0.25);
    const branch = (sx: number, flip: boolean) => {
        const d = flip ? mirrorX(`M${sx} 20 L5 27.6 L3.4 25.4 M6.2 26.4 L5 30.2`) : `M${sx} 20 L5 27.6 L3.4 25.4 M6.2 26.4 L5 30.2`;
        return `<path d="${d}" stroke="${bark}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
            <circle cx="${flip ? 28.6 : 3.4}" cy="25" r="1.6" fill="${leaves}"/>`;
    };
    const root = (x: number) => `<path d="M${x - 1.8} 27 L${x + 1.8} 27 L${x + 2.4} 37.6 L${x + 3.6} 38.2 L${x - 3.6} 38.2 L${x - 2.4} 37.6 Z" fill="${dark}"/>`;
    const canopy = `<circle cx="16" cy="8.6" r="7.4" fill="${leaves}"/><circle cx="10" cy="11" r="4.4" fill="${leaves}"/><circle cx="22" cy="11" r="4.4" fill="${leaves}"/>
        <circle cx="13" cy="6" r="2" fill="${tint(leaves, 0.2)}"/><circle cx="19.4" cy="7.4" r="1.6" fill="${tint(leaves, 0.2)}"/>`;
    const trunk = `<path d="M11 31 L11.6 14 Q16 12 20.4 14 L21 31 Z" fill="${bark}"/>
        <path d="M13 16 L13.4 30 M18.6 16 L18.4 30" stroke="${dark}" stroke-width="0.5"/>`;
    const fx = effects('#b8ffb0', [16, 18], [16, 24], false);
    const front: Parts = {
        shadow: shadow(16, 10),
        hairBack: canopy,
        legFront: root(13), legBack: root(19),
        torso: trunk,
        head: `<path d="M13.4 21 Q16 22.6 18.6 21 Q16 21.8 13.4 21 Z" fill="${DARK}"/>`,
        eyes: `${eye(14, 17.6, eyes, 0.7, true)}${eye(18, 17.6, eyes, 0.7, true)}`,
        armFront: branch(12, false), armBack: branch(20, true),
        ...fx.parts
    };
    return look({
        id, name,
        views: {
            front,
            back: { ...front, eyes: undefined, head: undefined, hairBack: undefined, cape: canopy },
            side: { ...front, eyes: eye(12.4, 17.6, eyes, 0.7, true), head: undefined, armBack: undefined }
        },
        pivots: {
            front: { armFront: [12, 20], armBack: [20, 20], legFront: [13, 27], legBack: [19, 27], ...fx.pivots },
            back: { armFront: [12, 20], armBack: [20, 20], legFront: [13, 27], legBack: [19, 27] },
            side: { armFront: [14, 20], legFront: [15, 27], legBack: [17, 27], ...fx.pivots }
        },
        melee: 'swing', motion: { cast: 'arms' }
    });
};
