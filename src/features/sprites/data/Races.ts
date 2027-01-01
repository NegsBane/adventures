/**
 * The eight playable races as heads — a race's whole share of a figure (`types.ts`), with how the
 * figure stands: a dwarf short and broad, an elf a little tall and slight.
 *
 * Drawn on the 32×40 board with the face centred on (16, 12.6), big for the body the way a figure
 * read at the size of one map cell has to be: at 64 pixels the face is what tells two people apart.
 * A head is three parts: `head` (neck, ears, face and anything over it: fringe, beard, tusks,
 * horns), `eyes` on their own so they can blink, and `hairBack` for hair that hangs behind the
 * shoulders and is drawn behind the body.
 */

import { RaceLook, SpriteSex, LayerId, View } from '../types';
import { tint } from '../utils/Tint';

/** `none` and `fin` are for creatures (`MonsterHeads.ts`): a skull or a helm, and a fish-man. */
export type Ears = 'round' | 'long' | 'pointed' | 'none' | 'fin';
export type Hair ='long' | 'short' | 'bob' | 'braids' | 'bun' | 'curly' | 'ponytail' | 'mohawk' | 'wild' | 'none';

export interface RaceDesign {
    id: string;
    name: string;
    skin: string;
    shade: string;
    ears: Ears;
    eyes: string;
    /** The left eye, where it is another color than the right one. */
    leftEye?: string;
    /** Bigger eyes, for the small folk. */
    bigEyes?: boolean;
    /** Eyes all one colour, with no white and no pupil. */
    solidEyes?: boolean;
    hair: Record<SpriteSex, { style: Hair; colour: string; shine: string }>;
    /** Drawn on men only, as the race has it; `anyone`: they chose it themselves. */
    beard?: { colour: string; size: 'full' | 'small'; anyone?: boolean };
    tusks?: boolean;
    horns?: string;
    /** Horns of another kind than the race's own (`utils/Likeness.ts`). */
    hornShape?: 'short' | 'single' | 'antlers';
    freckles?: boolean;
    /** The color of the mouth, painted or not. */
    mouth?: string;
    /** Scales by sex — a dragon's colour runs in families rather than with the race. */
    dragon?: Record<SpriteSex, { scales: string; shade: string; belly: string }> & { horns: string; hornless?: boolean };
    build: { height: number; width: number };
}

export const RACE_DESIGNS: RaceDesign[] = [
    {
        id: 'human', name: 'Human', skin: '#f1c7a5', shade: '#dca582', ears: 'round', eyes: '#2a1b3d',
        hair: {
            female: { style: 'long', colour: '#7a3b1f', shine: '#a2552c' },
            male: { style: 'short', colour: '#4a3020', shine: '#6a4630' }
        },
        build: { height: 1, width: 1 }
    },
    {
        id: 'elf', name: 'Elf', skin: '#f6dcc4', shade: '#e2bea0', ears: 'long', eyes: '#2f6b3a',
        hair: {
            female: { style: 'long', colour: '#e3d39a', shine: '#f6ecc4' },
            male: { style: 'ponytail', colour: '#d8d4c4', shine: '#f4f0e4' }
        },
        build: { height: 1.04, width: 0.94 }
    },
    {
        id: 'dwarf', name: 'Dwarf', skin: '#e9b48e', shade: '#d0946c', ears: 'round', eyes: '#2a1b10',
        hair: {
            female: { style: 'braids', colour: '#b5542a', shine: '#d0703c' },
            male: { style: 'short', colour: '#8a4a22', shine: '#a8623a' }
        },
        beard: { colour: '#8a4a22', size: 'full' },
        build: { height: 0.84, width: 1.12 }
    },
    {
        id: 'halfling', name: 'Halfling', skin: '#f1c09a', shade: '#daa07a', ears: 'pointed', eyes: '#3a2414',
        bigEyes: true,
        hair: {
            female: { style: 'curly', colour: '#6a3e20', shine: '#8a5a30' },
            male: { style: 'curly', colour: '#5a3418', shine: '#7a4c28' }
        },
        build: { height: 0.78, width: 1 }
    },
    {
        id: 'orc', name: 'Orc', skin: '#7fa05a', shade: '#66864a', ears: 'pointed', eyes: '#3a1a10',
        hair: {
            female: { style: 'ponytail', colour: '#1e1a18', shine: '#3a3430' },
            male: { style: 'mohawk', colour: '#1e1a18', shine: '#3a3430' }
        },
        tusks: true,
        build: { height: 1.05, width: 1.1 }
    },
    {
        id: 'gnome', name: 'Gnome', skin: '#f4cfb0', shade: '#e0b090', ears: 'pointed', eyes: '#2a3a6a',
        bigEyes: true,
        hair: {
            female: { style: 'bun', colour: '#d86a9a', shine: '#f08ab4' },
            male: { style: 'wild', colour: '#ece8e0', shine: '#ffffff' }
        },
        beard: { colour: '#ece8e0', size: 'small' },
        build: { height: 0.74, width: 0.98 }
    },
    {
        id: 'cinderscale', name: 'Cinderscale', skin: '#5a4e50', shade: '#40373a', ears: 'round', eyes: '#f4c430',
        hair: {
            female: { style: 'none', colour: '', shine: '' },
            male: { style: 'none', colour: '', shine: '' }
        },
        dragon: {
            female: { scales: '#8a7068', shade: '#66504a', belly: '#f0c8a0' },
            male: { scales: '#4a4248', shade: '#322c30', belly: '#e89050' },
            horns: '#4a3a30'
        },
        build: { height: 1.06, width: 1.08 }
    },
    {
        id: 'fenhorn', name: 'Fenhorn', skin: '#8fb8ae', shade: '#74998f', ears: 'pointed', eyes: '#2a4a3a',
        hair: {
            female: { style: 'long', colour: '#5a3a22', shine: '#7a5434' },
            male: { style: 'short', colour: '#3e2a1a', shine: '#5e4430' }
        },
        horns: '#e0d4b8',
        build: { height: 1, width: 1 }
    }
];

const MOUTH = '#9a4a3a';
const BLUSH = '#ee9d93';

const FRECKLES = `<g fill="#8a4a2a" opacity="0.55">${[[11.6, 14.6], [12.6, 14.9], [13.4, 14.5], [12.2, 15.6], [18.6, 14.5], [19.4, 14.9], [20.4, 14.6], [19.8, 15.6]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.24"/>`).join('')}</g>`;

const ears = (kind: Ears, skin: string, shade: string): string => {
    switch (kind) {
        case 'long': return `
            <path d="M10 12.4 L4.6 8.2 L9.4 15.2 Z" fill="${shade}"/>
            <path d="M22 12.4 L27.4 8.2 L22.6 15.2 Z" fill="${shade}"/>
            <path d="M9.6 13 L6.4 9.8 L9.4 14.4 Z" fill="${skin}"/>
            <path d="M22.4 13 L25.6 9.8 L22.6 14.4 Z" fill="${skin}"/>`;
        case 'pointed': return `
            <path d="M10 12.2 L7 10 L9.4 15 Z" fill="${shade}"/>
            <path d="M22 12.2 L25 10 L22.6 15 Z" fill="${shade}"/>`;
        case 'none': return '';
        case 'fin': return `
            <path d="M9.8 10.8 L5 8.6 L6.2 11.6 L4.6 13.8 L9.6 15.2 Z" fill="${shade}"/>
            <path d="M22.2 10.8 L27 8.6 L25.8 11.6 L27.4 13.8 L22.4 15.2 Z" fill="${shade}"/>
            <path d="M9 11.6 L6.4 10.6 M9 13.4 L6 13.6 M23 11.6 L25.6 10.6 M23 13.4 L26 13.6" stroke="${skin}" stroke-width="0.4"/>`;
        default: return `
            <circle cx="9.7" cy="13.4" r="1.1" fill="${shade}"/>
            <circle cx="22.3" cy="13.4" r="1.1" fill="${shade}"/>`;
    }
};

/** Hair that hangs behind: drawn behind the body. */
const hairBehind = (style: Hair, colour: string, shine: string): string | undefined => {
    switch (style) {
        case 'long': return `
            <path d="M9.4 11.5 C8.4 17 8.6 23.4 10.4 27.2 Q11.8 27.6 13.2 26.4 C12.2 22 12.1 17.6 12.6 14
                     L19.4 14 C19.9 17.6 19.8 22 18.8 26.4 Q20.2 27.6 21.6 27.2 C23.4 23.4 23.6 17 22.6 11.5 Z" fill="${colour}"/>
            <circle cx="16" cy="11.6" r="7.3" fill="${colour}"/>
            <path d="M10 18 C10.1 21.5 10.6 24 11.4 26" stroke="${shine}" stroke-width="0.6" fill="none"/>
            <path d="M22 18 C21.9 21.5 21.4 24 20.6 26" stroke="${shine}" stroke-width="0.6" fill="none"/>`;
        case 'bob': return `
            <path d="M8.8 12 C8.6 15.6 9 17.8 9.8 18.8 L22.2 18.8 C23 17.8 23.4 15.6 23.2 12 Z" fill="${colour}"/>
            <circle cx="16" cy="11.6" r="7.3" fill="${colour}"/>`;
        case 'braids': case 'curly': case 'bun': return `<circle cx="16" cy="11.6" r="7.3" fill="${colour}"/>
            ${style === 'bun' ? `<circle cx="16" cy="4.4" r="2.6" fill="${colour}"/><path d="M14.6 3.6 Q16 2.6 17.4 3.6" stroke="${shine}" stroke-width="0.5" fill="none"/>` : ''}`;
        case 'ponytail': return `
            <circle cx="16" cy="11.6" r="7.2" fill="${colour}"/>
            <path d="M21.4 8 Q25.6 11 24.6 18.4 Q24 22 22.4 23.4 Q23 18 21.6 13 Z" fill="${colour}"/>
            <path d="M22.6 12 Q24 15.6 23.2 20" stroke="${shine}" stroke-width="0.5" fill="none"/>`;
        default: return undefined;
    }
};

/** Hair over the brow, and anything worn on the face. */
const hairFront = (style: Hair, colour: string, shine: string): string => {
    switch (style) {
        case 'long': return `
            <path d="M9.2 12.6 C8.9 6.6 12.8 4.5 16 4.5 C19.6 4.5 23.2 6.6 22.8 12.6
                     C21.7 9.9 19.8 8.5 17.8 8.2 C17.1 9.6 15.5 10.5 13.6 10.4 C11.9 10.7 10.3 11.4 9.2 12.6 Z" fill="${colour}"/>
            <path d="M12 6.6 Q14.5 5.3 17.4 5.6" stroke="${shine}" stroke-width="0.7" fill="none" stroke-linecap="round"/>`;
        case 'short': return `
            <path d="M9.4 11.6 C9.1 6.1 12.9 4.7 16 4.7 C19.3 4.7 23 6.1 22.6 11.6
                     C21.1 9.5 18.6 8.9 16 9.2 C13.4 8.9 10.9 9.6 9.4 11.6 Z" fill="${colour}"/>
            <path d="M12.4 6.6 Q15 5.5 18 5.9" stroke="${shine}" stroke-width="0.7" fill="none" stroke-linecap="round"/>`;
        case 'bob': return `
            <path d="M9.2 13 C8.9 6.6 12.8 4.5 16 4.5 C19.6 4.5 23.2 6.6 22.8 13 C22 11.4 21.6 10 21 9.6
                     L11 9.6 C10.4 10 10 11.4 9.2 13 Z" fill="${colour}"/>
            <path d="M12 6.4 Q14.5 5.3 17.4 5.6" stroke="${shine}" stroke-width="0.7" fill="none" stroke-linecap="round"/>`;
        case 'braids': return `
            <path d="M9.3 12.6 C9 6.6 12.8 4.6 16 4.6 C19.6 4.6 23 6.6 22.7 12.6 C21.6 9.4 19 8.4 16 8.8
                     C13 8.4 10.4 9.4 9.3 12.6 Z" fill="${colour}"/>
            <path d="M16 4.8 L16 8.6" stroke="${shine}" stroke-width="0.4"/>
            ${[10, 22].map(x => `
                <g fill="${colour}">
                    <ellipse cx="${x}" cy="17" rx="1.3" ry="1.5"/><ellipse cx="${x}" cy="19.4" rx="1.2" ry="1.4"/>
                    <ellipse cx="${x}" cy="21.7" rx="1.1" ry="1.3"/><ellipse cx="${x}" cy="23.8" rx="1" ry="1.2"/>
                </g>
                <rect x="${x - 0.9}" y="24.6" width="1.8" height="0.8" fill="#d4a72c"/>`).join('')}`;
        case 'bun': return `
            <path d="M9.4 12 C9.1 6.4 12.8 4.8 16 4.8 C19.4 4.8 23 6.4 22.6 12 C21.4 9.6 19.4 8.6 16 8.8
                     C12.8 8.6 10.6 9.6 9.4 12 Z" fill="${colour}"/>`;
        case 'curly': return [
            [10.2, 9.6], [12.2, 7.2], [14.8, 6], [17.4, 6], [19.8, 7.2], [21.8, 9.6], [11, 11.6], [21, 11.6]
        ].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${colour}"/>`).join('')
            + `<path d="M13 6.4 Q15 5.4 17 5.8" stroke="${shine}" stroke-width="0.6" fill="none"/>`;
        case 'ponytail': return `
            <path d="M9.4 12 C9.1 6.2 12.9 4.7 16 4.7 C19.3 4.7 23 6.2 22.6 12 C21.4 9.4 18.6 8.4 16 8.6
                     C13.4 8.4 10.6 9.4 9.4 12 Z" fill="${colour}"/>
            <rect x="20.6" y="7.6" width="1.6" height="1.2" rx="0.3" transform="rotate(30 21.4 8.2)" fill="#c0392b"/>`;
        case 'mohawk': return `
            <path d="M14.4 9.2 L13.6 3.4 L15 4.6 L16 2.4 L17 4.6 L18.4 3.4 L17.6 9.2 Z" fill="${colour}"/>`;
        case 'wild': return `
            ${[[8.8, 10.4], [8.2, 12.6], [9.2, 8.4], [23.2, 10.4], [23.8, 12.6], [22.8, 8.4]]
                .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${colour}"/>`).join('')}
            <path d="M12.6 6.2 Q16 4.6 19.4 6.2" stroke="${shine}" stroke-width="0.5" fill="none"/>`;
        default: return '';
    }
};

const beard = (kind: RaceDesign['beard'], sex: SpriteSex): string => {
    if (!kind || (sex === 'female' && !kind.anyone)) return '';
    return kind.size === 'full' ? `
        <path d="M9.8 13.6 C9.6 19.6 12 24.4 16 25.4 C20 24.4 22.4 19.6 22.2 13.6 C21 16.6 19.4 17.2 18.2 16.4
                 Q16 15.6 13.8 16.4 C12.6 17.2 11 16.6 9.8 13.6 Z" fill="${kind.colour}"/>
        <path d="M13.6 16.2 Q16 14.8 18.4 16.2 Q16 16.6 13.6 16.2 Z" fill="${kind.colour}"/>
        <path d="M13.4 20 Q14 23 16 24.4 M18.6 20 Q18 23 16 24.4" stroke="${kind.anyone ? tint(kind.colour, 0.2) : '#a8623a'}" stroke-width="0.5" fill="none"/>
        <path d="M15.2 17.2 Q16 17.6 16.8 17.2" stroke="${MOUTH}" stroke-width="0.5" fill="none"/>` : `
        <path d="M13 17.4 Q16 22.8 19 17.4 Q16 18.6 13 17.4 Z" fill="${kind.colour}"/>
        <path d="M12.4 16.2 Q14.2 15 16 16.2 Q17.8 15 19.6 16.2 Q17.8 17.2 16 16.6 Q14.2 17.2 12.4 16.2 Z" fill="${kind.colour}"/>`;
};

const eyes = (design: RaceDesign, female: boolean): string => {
    const rx = design.bigEyes ? 1.2 : 0.95;
    const ry = design.bigEyes ? 1.5 : 1.25;
    const left = design.leftEye ?? design.eyes;
    if (design.dragon) {
        return [13.4, 18.6].map((x, side) => `
            <ellipse cx="${x}" cy="12.4" rx="1.15" ry="1" fill="${side === 1 ? left : design.eyes}"/>
            <ellipse cx="${x}" cy="12.4" rx="0.3" ry="0.9" fill="#1a1008"/>`).join('')
            + (female ? `<g stroke="#2a1608" stroke-width="0.4" stroke-linecap="round">
                <line x1="12.3" y1="12" x2="11.7" y2="11.6"/><line x1="19.7" y1="12" x2="20.3" y2="11.6"/></g>` : '');
    }
    if (design.solidEyes) {
        return [13.5, 18.5].map((x, side) => `<ellipse cx="${x}" cy="12.9" rx="${rx}" ry="${ry}" fill="${side === 1 ? left : design.eyes}"/>`).join('')
            + (female ? `<g stroke="#2a1018" stroke-width="0.4" stroke-linecap="round">
                <line x1="12.65" y1="12.45" x2="12.1" y2="12.15"/><line x1="19.35" y1="12.45" x2="19.9" y2="12.15"/></g>` : '');
    }
    return `
        <ellipse cx="13.5" cy="12.9" rx="${rx}" ry="${ry}" fill="${design.eyes}"/>
        <ellipse cx="18.5" cy="12.9" rx="${rx}" ry="${ry}" fill="${left}"/>
        <circle cx="13.85" cy="12.4" r="0.38" fill="#ffffff"/>
        <circle cx="18.85" cy="12.4" r="0.38" fill="#ffffff"/>
        ${female ? `<g stroke="${design.eyes}" stroke-width="0.4" stroke-linecap="round">
            <line x1="12.65" y1="12.45" x2="12.1" y2="12.15"/>
            <line x1="19.35" y1="12.45" x2="19.9" y2="12.15"/>
        </g>` : ''}`;
};

const horns = (colour: string, sex: SpriteSex, shape?: RaceDesign['hornShape']): string => {
    switch (shape) {
        case 'short': return `
            <path d="M11.8 7.4 L10.8 4.4 L13.4 6.4 Z" fill="${colour}"/>
            <path d="M20.2 7.4 L21.2 4.4 L18.6 6.4 Z" fill="${colour}"/>`;
        case 'single': return `<path d="M14.9 6.6 L16 0.8 L17.1 6.6 Z" fill="${colour}"/>`;
        case 'antlers': return `
            <g stroke="${colour}" stroke-width="0.9" stroke-linecap="round" fill="none">
                <path d="M12.4 6.8 Q9.6 5 9 1.2 M10.6 5 L7.4 4.2 M9.4 3 L11.2 1.2"/>
                <path d="M19.6 6.8 Q22.4 5 23 1.2 M21.4 5 L24.6 4.2 M22.6 3 L20.8 1.2"/>
            </g>`;
        default: return raceHorns(colour, sex);
    }
};

const raceHorns = (colour: string, sex: SpriteSex): string => sex === 'female' ? `
    <path d="M11.6 7.6 Q9.6 4.2 11.2 1.8 Q11 4.6 13.2 6.6 Z" fill="${colour}"/>
    <path d="M20.4 7.6 Q22.4 4.2 20.8 1.8 Q21 4.6 18.8 6.6 Z" fill="${colour}"/>` : `
    <path d="M11.4 8 Q7.4 6.4 8 2.4 Q9.6 4.8 13 6.4 Z" fill="${colour}"/>
    <path d="M20.6 8 Q24.6 6.4 24 2.4 Q22.4 4.8 19 6.4 Z" fill="${colour}"/>`;

/**
 * A dragon's head: a long scaled snout, horns swept back over the skull, frills along the jaw.
 * Hers are ash-brown with finer horns and a fuller frill; his charcoal, with heavier horns and brow.
 */
const dragonHead = (design: RaceDesign, sex: SpriteSex): string => {
    const d = design.dragon!;
    const { scales, shade, belly } = d[sex];
    const female = sex === 'female';
    const horn = female ? 0.9 : 1.3;
    return `
        <rect x="14.4" y="16.4" width="3.2" height="3.8" rx="0.8" fill="${shade}"/>
        ${d.hornless ? '' : `<path d="M10.4 9.6 Q${10.4 - horn * 3} ${7 - horn} ${12 - horn * 2.4} 1.8 Q${11.6} ${5.4} 13.4 7.4 Z" fill="${d.horns}"/>`}
        ${d.hornless ? '' : `<path d="M21.6 9.6 Q${21.6 + horn * 3} ${7 - horn} ${20 + horn * 2.4} 1.8 Q${20.4} ${5.4} 18.6 7.4 Z" fill="${d.horns}"/>`}
        <path d="M10 11.6 L${female ? 6.2 : 7.2} 12.6 L9.6 13.8 L${female ? 6.6 : 7.6} 15.4 L10.2 15.6 L${female ? 7.8 : 8.6} 17.6 L11.2 16.8 Z" fill="${shade}"/>
        <path d="M22 11.6 L${female ? 25.8 : 24.8} 12.6 L22.4 13.8 L${female ? 25.4 : 24.4} 15.4 L21.8 15.6 L${female ? 24.2 : 23.4} 17.6 L20.8 16.8 Z" fill="${shade}"/>
        <ellipse cx="16" cy="11.4" rx="6" ry="5.6" fill="${scales}"/>
        <path d="M12.2 13 Q12 18.6 16 19.2 Q20 18.6 19.8 13 Z" fill="${scales}"/>
        <path d="M13.4 15.6 Q13.6 18.8 16 19 Q18.4 18.8 18.6 15.6 Q16 16.6 13.4 15.6 Z" fill="${belly}"/>
        <path d="M15 16.2 L15 15.6 M17 16.2 L17 15.6" stroke="#1a0e08" stroke-width="0.55" stroke-linecap="round"/>
        <path d="M14 18 Q16 18.7 18 18" stroke="#3a1a10" stroke-width="0.45" fill="none"/>
        <path d="M11.2 11.2 Q13.4 ${female ? 10.2 : 9.6} 15 11 M17 11 Q18.6 ${female ? 10.2 : 9.6} 20.8 11.2"
              stroke="${shade}" stroke-width="${female ? 0.5 : 1}" fill="none"/>
        <path d="M16 5.8 L16 8.6" stroke="${shade}" stroke-width="0.7" stroke-linecap="round"/>
        <g fill="${shade}" opacity="0.6">
            <circle cx="13.2" cy="7.6" r="0.55"/><circle cx="18.8" cy="7.6" r="0.55"/>
            <circle cx="14.4" cy="9" r="0.4"/><circle cx="17.6" cy="9" r="0.4"/>
            <circle cx="13" cy="14.4" r="0.35"/><circle cx="19" cy="14.4" r="0.35"/>
        </g>
    `;
};

/** One race's head for one sex. */
const headFor = (design: RaceDesign, sex: SpriteSex): Partial<Record<LayerId, string>> => {
    if (design.dragon) return { head: dragonHead(design, sex), eyes: eyes(design, sex === 'female') };

    const female = sex === 'female';
    const hair = design.hair[sex];
    const mouth = design.mouth ?? MOUTH;
    const face = `
        <rect x="14.6" y="17.2" width="2.8" height="3" rx="0.8" fill="${design.shade}"/>
        ${ears(design.ears, design.skin, design.shade)}
        <circle cx="16" cy="12.6" r="6.6" fill="${design.skin}"/>
        <path d="M10 15.2 Q16 20.6 22 15.2 Q16 19.4 10 15.2 Z" fill="${design.shade}" opacity="0.45"/>
        ${female ? `
            <ellipse cx="12.3" cy="15.1" rx="1.15" ry="0.6" fill="${BLUSH}" opacity="0.5"/>
            <ellipse cx="19.7" cy="15.1" rx="1.15" ry="0.6" fill="${BLUSH}" opacity="0.5"/>
            <path d="M15 16.6 Q16 17.3 17 16.6" stroke="${mouth}" stroke-width="0.6" fill="none" stroke-linecap="round"/>`
        : `
            <g stroke="${hair.colour || design.shade}" stroke-width="0.7" stroke-linecap="round">
                <line x1="12.4" y1="11" x2="14.4" y2="10.8"/>
                <line x1="17.6" y1="10.8" x2="19.6" y2="11"/>
            </g>
            <path d="M15.1 16.7 Q16 17.1 16.9 16.7" stroke="${mouth}" stroke-width="0.6" fill="none" stroke-linecap="round"/>`}
        ${design.freckles ? FRECKLES : ''}
        ${design.tusks ? `
            <path d="M14 17.4 L14.3 15.6 L15 17.2 Z" fill="#f4ecd8"/>
            <path d="M18 17.4 L17.7 15.6 L17 17.2 Z" fill="#f4ecd8"/>` : ''}
        ${hairFront(hair.style, hair.colour, hair.shine)}
        ${design.horns ? horns(design.horns, sex, design.hornShape) : ''}
        ${beard(design.beard, sex)}
    `;
    return {
        hairBack: hairBehind(hair.style, hair.colour, hair.shine),
        head: face,
        eyes: eyes(design, female)
    };
};


/* ==== From behind ==============================================================================
 *
 * Drawn as though from the front, then mirrored with the body (`Rig.viewOf`): the back of the
 * head is the hair, or the scalp, the scales and the horns; long hair and a ponytail hang over the
 * back (the back view draws `hairBack` in front of the body). No face, so no eyes.
 */

const hairFromBehind = (style: Hair, colour: string, shine: string): string => {
    switch (style) {
        case 'short': return `
            <path d="M9.2 12.6 C9 6 13 4.4 16 4.4 C19 4.4 23 6 22.8 12.6 C22.6 15 21.6 16.6 20.4 17.2
                     Q16 18.4 11.6 17.2 C10.4 16.6 9.4 15 9.2 12.6 Z" fill="${colour}"/>
            <path d="M12 7 Q16 5.2 20 7" stroke="${shine}" stroke-width="0.6" fill="none"/>`;
        case 'mohawk': return `
            <path d="M14.8 4.6 L15 18 L17 18 L17.2 4.6 L16 2.4 Z" fill="${colour}"/>`;
        case 'wild': return [[8.8, 10.4], [8.2, 12.6], [9.2, 8.4], [23.2, 10.4], [23.8, 12.6], [22.8, 8.4]]
            .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${colour}"/>`).join('')
            + `<path d="M12 15.6 Q16 17 20 15.6" stroke="${colour}" stroke-width="1.2" fill="none"/>`;
        case 'curly': return [[10.2, 9.6], [12.2, 7.2], [14.8, 6], [17.4, 6], [19.8, 7.2], [21.8, 9.6],
            [10.6, 12.6], [21.4, 12.6], [13, 11], [16, 9.6], [19, 11], [12.4, 15], [16, 13.6], [19.6, 15], [16, 16.8]]
            .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1" fill="${colour}"/>`).join('');
        case 'none': return '';
        default: return `
            <circle cx="16" cy="12" r="7" fill="${colour}"/>
            <path d="M12 7 Q16 5 20 7" stroke="${shine}" stroke-width="0.7" fill="none"/>
            ${style === 'braids' ? [10.4, 21.6].map(x => `<ellipse cx="${x}" cy="18.6" rx="1.2" ry="1.6" fill="${colour}"/>`).join('') : ''}
            ${style === 'bun' ? `<circle cx="16" cy="4.4" r="2.6" fill="${colour}"/>` : ''}
            ${style === 'ponytail' ? `<rect x="15.1" y="8.6" width="1.8" height="1.4" rx="0.4" fill="#c0392b"/>` : ''}`;
    }
};

/** What hangs over the back, seen from behind. */
const overTheBack = (style: Hair, colour: string, shine: string): string | undefined => {
    switch (style) {
        case 'long': return `
            <path d="M9.4 12 C8.6 18 9 23.6 10.6 27.2 Q16 28.4 21.4 27.2 C23 23.6 23.4 18 22.6 12 Z" fill="${colour}"/>
            <path d="M12.6 18 C12.6 21.6 13 24.6 13.6 27 M19.4 18 C19.4 21.6 19 24.6 18.4 27" stroke="${shine}" stroke-width="0.6" fill="none"/>`;
        case 'bob': return `<path d="M8.8 12 C8.6 15.6 9 17.8 9.8 18.8 Q16 19.8 22.2 18.8 C23 17.8 23.4 15.6 23.2 12 Z" fill="${colour}"/>`;
        case 'ponytail': return `
            <path d="M15 9.6 Q13.6 15 14.6 21.6 Q16 23 17.4 21.6 Q18.4 15 17 9.6 Z" fill="${colour}"/>
            <path d="M16 11 Q15.4 15.6 16 21" stroke="${shine}" stroke-width="0.5" fill="none"/>`;
        default: return undefined;
    }
};

const dragonFromBehind = (design: RaceDesign, sex: SpriteSex): string => {
    const d = design.dragon!;
    const { scales, shade } = d[sex];
    const female = sex === 'female';
    const horn = female ? 0.9 : 1.3;
    return `
        <rect x="14.4" y="16.4" width="3.2" height="3.8" rx="0.8" fill="${shade}"/>
        <path d="M10 11.6 L${female ? 6.2 : 7.2} 12.6 L9.6 13.8 L${female ? 6.6 : 7.6} 15.4 L10.2 15.6 Z" fill="${shade}"/>
        <path d="M22 11.6 L${female ? 25.8 : 24.8} 12.6 L22.4 13.8 L${female ? 25.4 : 24.4} 15.4 L21.8 15.6 Z" fill="${shade}"/>
        <ellipse cx="16" cy="11.6" rx="6" ry="5.8" fill="${scales}"/>
        ${d.hornless ? '' : `<path d="M10.4 9.6 Q${10.4 - horn * 3} ${7 - horn} ${12 - horn * 2.4} 1.8 Q11.6 5.4 13.4 7.4 Z" fill="${d.horns}"/>`}
        ${d.hornless ? '' : `<path d="M21.6 9.6 Q${21.6 + horn * 3} ${7 - horn} ${20 + horn * 2.4} 1.8 Q20.4 5.4 18.6 7.4 Z" fill="${d.horns}"/>`}
        <path d="M16 6 L15 7.6 L16 8.4 L15 10 L16 10.8 L15 12.4 L16 13.2 L15 14.8 L16 16.8 L17 14.8 L16 13.2 L17 12.4
                 L16 10.8 L17 10 L16 8.4 L17 7.6 Z" fill="${shade}"/>`;
};

const headFromBehind = (design: RaceDesign, sex: SpriteSex): Partial<Record<LayerId, string>> => {
    if (design.dragon) return { head: dragonFromBehind(design, sex) };
    const hair = design.hair[sex];
    return {
        head: `
            <rect x="14.6" y="17.2" width="2.8" height="3" rx="0.8" fill="${design.shade}"/>
            ${ears(design.ears, design.skin, design.shade)}
            <circle cx="16" cy="12.6" r="6.6" fill="${design.skin}"/>
            ${hairFromBehind(hair.style, hair.colour, hair.shine)}
            ${design.horns ? horns(design.horns, sex, design.hornShape) : ''}`,
        hairBack: overTheBack(hair.style, hair.colour, hair.shine)
    };
};

/* ==== In profile, facing left ===================================================================
 *
 * The face is to the left: one eye, a nose, the mouth near the front of the jaw, the ear towards
 * the back. Hair covers the crown and the back of the head; long hair and a ponytail hang down the
 * back, behind the body.
 */

/** The hair over the crown and the back of the head, by style. */
const hairInProfile = (style: Hair, colour: string, shine: string): string => {
    const cap = `M9.6 11.4 C9.4 6.2 12.8 4.4 16 4.4 C20 4.4 22.8 7.4 22.4 12.4 C22.2 15.2 21.2 17.2 19.8 18
                 L18.4 17.2 C19 15.6 19.2 13.6 18.6 12.2 Q17.2 9.8 14.4 9.8 Q11.8 9.8 9.6 11.4 Z`;
    switch (style) {
        case 'short': return `
            <path d="M9.6 11.4 C9.4 6.2 12.8 4.4 16 4.4 C20 4.4 22.6 7.4 22.4 11.6 C22.2 13.8 21.6 15.4 20.8 16
                     L19.4 15.4 C19.6 13.6 19.2 12 18.2 11.2 Q16.6 9.8 14.4 9.8 Q11.8 9.8 9.6 11.4 Z" fill="${colour}"/>
            <path d="M12.4 6.4 Q15 5.2 18 5.8" stroke="${shine}" stroke-width="0.6" fill="none"/>`;
        case 'mohawk': return `
            <path d="M11 8.6 L11.6 5.4 L13 6.6 L14.6 3.6 L16 5.6 L17.8 3.4 L18.8 5.8 L20.8 4.8 L20.8 8 L21.6 11.6 L20.4 12
                     Q19.6 9.2 16 7.8 Q13.4 7.4 11 8.6 Z" fill="${colour}"/>`;
        case 'wild': return [[20.6, 10], [21.6, 12.4], [20.4, 8], [19.6, 14.4]]
            .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="${colour}"/>`).join('');
        case 'curly': return [[11, 8.6], [13.4, 6.6], [16.2, 5.8], [18.8, 6.6], [21, 8.6], [21.8, 11.6], [21, 14.4], [19.6, 16.4]]
            .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1" fill="${colour}"/>`).join('');
        case 'none': return '';
        default: return `
            <path d="${cap}" fill="${colour}"/>
            <path d="M12.6 6.4 Q15.4 5.2 18.4 6" stroke="${shine}" stroke-width="0.7" fill="none" stroke-linecap="round"/>
            ${style === 'bun' ? `<circle cx="20.6" cy="5.4" r="2.6" fill="${colour}"/>` : ''}
            ${style === 'braids' ? `<g fill="${colour}"><ellipse cx="17" cy="17.2" rx="1.3" ry="1.5"/><ellipse cx="17" cy="19.6" rx="1.2" ry="1.4"/>
                <ellipse cx="16.9" cy="21.8" rx="1.1" ry="1.3"/><ellipse cx="16.8" cy="23.8" rx="1" ry="1.2"/></g>
                <rect x="15.9" y="24.6" width="1.8" height="0.8" fill="#d4a72c"/>` : ''}
            ${style === 'ponytail' ? `<rect x="20.4" y="9.6" width="1.4" height="1.8" rx="0.4" fill="#c0392b"/>` : ''}`;
    }
};

/** What hangs down the back in profile, behind the body. */
const downTheBack = (style: Hair, colour: string): string | undefined => {
    switch (style) {
        case 'long': return `<path d="M18.2 10.2 C23.2 12 23.8 20 22 26.8 Q20.4 27.4 19 26.6 C20 22 19.8 17.6 18.2 14 Z" fill="${colour}"/>`;
        case 'bob': return `<path d="M18.2 10.2 C22.6 11.6 23 16.4 22 19.2 Q20.6 19.6 19.4 19.2 C19.8 16.6 19.6 14 18.2 12.6 Z" fill="${colour}"/>`;
        case 'ponytail': return `<path d="M21 9.6 Q25.6 12 24.6 19.4 Q24 22.4 22.6 23.6 Q23.2 18.4 21.4 13.4 Z" fill="${colour}"/>`;
        default: return undefined;
    }
};

const earInProfile = (kind: Ears, skin: string, shade: string): string => {
    switch (kind) {
        case 'long': return `<path d="M17.8 12.4 L24 8.2 L19 15 Z" fill="${shade}"/><path d="M18.4 12.8 L22.4 9.8 L19 14.2 Z" fill="${skin}"/>`;
        case 'pointed': return `<path d="M17.8 12.2 L21.4 10.2 L18.8 15 Z" fill="${shade}"/>`;
        case 'none': return '';
        case 'fin': return `<path d="M17.6 10.8 L23.4 8.6 L22 11.8 L23.6 14.2 L18.4 15.4 Z" fill="${shade}"/>`;
        default: return `<ellipse cx="18.2" cy="13.4" rx="1.2" ry="1.4" fill="${shade}"/>`;
    }
};

const eyeInProfile = (design: RaceDesign, female: boolean): string => {
    if (design.dragon) {
        return `<ellipse cx="12.4" cy="11.8" rx="1.15" ry="1" fill="${design.eyes}"/>
            <ellipse cx="12.4" cy="11.8" rx="0.3" ry="0.9" fill="#1a1008"/>`;
    }
    const rx = design.bigEyes ? 1.05 : 0.85;
    const ry = design.bigEyes ? 1.45 : 1.2;
    return `<ellipse cx="11.8" cy="12.9" rx="${rx}" ry="${ry}" fill="${design.eyes}"/>
        ${design.solidEyes ? '' : `<circle cx="11.5" cy="12.4" r="0.35" fill="#ffffff"/>`}
        ${female ? `<line x1="11" y1="12.3" x2="10.4" y2="12" stroke="${design.solidEyes ? '#2a1018' : design.eyes}" stroke-width="0.4" stroke-linecap="round"/>` : ''}`;
};

const dragonInProfile = (design: RaceDesign, sex: SpriteSex): string => {
    const d = design.dragon!;
    const { scales, shade, belly } = d[sex];
    const female = sex === 'female';
    return `
        <rect x="15.2" y="16.4" width="3.2" height="3.8" rx="0.8" fill="${shade}"/>
        <path d="M18.6 12 L${female ? 23.4 : 22.6} 13 L19.4 14.2 L${female ? 23 : 22.2} 15.8 L18.6 16.4 Z" fill="${shade}"/>
        ${d.hornless ? '' : `<path d="M17.4 8 Q${female ? '20.6 4.4 24.4 3.6' : '21 3 25.6 2.2'} Q${female ? '21.4 6' : '21.6 5.6'} 19.4 9.4 Z" fill="${d.horns}"/>`}
        <circle cx="16.4" cy="11.6" r="5.8" fill="${scales}"/>
        <path d="M12 9.8 L6.4 12.6 Q5.4 14.8 6.8 16.4 L12.8 17.8 Z" fill="${scales}"/>
        <path d="M6.8 16.4 L12.8 17.8 L13.8 15.6 Q10 16.2 6.4 15 Z" fill="${belly}"/>
        <circle cx="7" cy="13.4" r="0.4" fill="#1a0e08"/>
        <path d="M7.4 15.8 Q10 16.6 12.6 16.4" stroke="#3a1a10" stroke-width="0.45" fill="none"/>
        <path d="M11 10.6 Q12.6 ${female ? 9.8 : 9.2} 14 10.4" stroke="${shade}" stroke-width="${female ? 0.5 : 1}" fill="none"/>
        <path d="M16.6 5.8 L18.4 5.4 L18.2 7 L20 7.2 L19.4 8.6 L21 9.4" stroke="${shade}" stroke-width="0.6" fill="none"/>`;
};

const hornInProfile = (colour: string, female: boolean, shape: RaceDesign['hornShape']): string => {
    switch (shape) {
        case 'short': return `<path d="M14.4 6.4 L15.8 3.4 L16.8 6.8 Z" fill="${colour}"/>`;
        case 'single': return `<path d="M11 7.4 L8.4 2.4 L12.8 6 Z" fill="${colour}"/>`;
        case 'antlers': return `<path d="M15.4 6.6 Q17.2 4 17 0.8 M16.8 4 L19.8 2.8 M17 2.6 L15 1.2" stroke="${colour}" stroke-width="0.9"
            stroke-linecap="round" fill="none"/>`;
        default: return `<path d="${female ? 'M14.6 6.2 Q17.4 2.6 20.6 2.8 Q17.6 4.2 16.6 7 Z' : 'M14.2 6.4 Q17.6 1.6 22 2.4 Q17.8 4 16.8 7.4 Z'}" fill="${colour}"/>`;
    }
};

const headInProfile = (design: RaceDesign, sex: SpriteSex): Partial<Record<LayerId, string>> => {
    const female = sex === 'female';
    if (design.dragon) return { head: dragonInProfile(design, sex), eyes: eyeInProfile(design, female) };
    const hair = design.hair[sex];
    const longHair = hair.style === 'long' || hair.style === 'bob';
    const ear = earInProfile(design.ears, design.skin, design.shade);
    const beard = design.beard && (!female || design.beard.anyone)
        ? design.beard.size === 'full'
            ? `<path d="M15.4 13.4 C16 18 15.4 22.4 12.6 24.6 C10.4 22.4 9.4 19 9.6 16 Q12 17.4 14 15.6 Z" fill="${design.beard.colour}"/>
               <path d="M9.4 15.6 Q11 14.8 12.6 15.8 Q11 16.6 9.4 15.6 Z" fill="${design.beard.colour}"/>`
            : `<path d="M10 16.8 Q11.4 20.8 13.4 17 Q11.6 17.8 10 16.8 Z" fill="${design.beard.colour}"/>
               <path d="M9.2 15.8 Q10.6 15 12 15.8 Q10.6 16.4 9.2 15.8 Z" fill="${design.beard.colour}"/>`
        : '';
    return {
        hairBack: downTheBack(hair.style, hair.colour),
        head: `
            <rect x="15" y="17.2" width="2.8" height="3" rx="0.8" fill="${design.shade}"/>
            <circle cx="15.6" cy="12.6" r="6.6" fill="${design.skin}"/>
            <circle cx="9.2" cy="14.2" r="0.85" fill="${design.skin}"/>
            <path d="M10.4 16 Q15 20.4 21 15.4 Q15 19.2 10.4 16 Z" fill="${design.shade}" opacity="0.45"/>
            ${female ? `<ellipse cx="12.4" cy="15.2" rx="1" ry="0.55" fill="${BLUSH}" opacity="0.5"/>`
                : `<line x1="10.6" y1="11" x2="12.6" y2="10.8" stroke="${hair.colour || design.shade}" stroke-width="0.7" stroke-linecap="round"/>`}
            <path d="M9.8 16.6 Q10.6 17 11.4 16.6" stroke="${design.mouth ?? MOUTH}" stroke-width="0.55" fill="none" stroke-linecap="round"/>
            ${design.tusks ? '<path d="M10.6 17.4 L10.9 15.6 L11.6 17.2 Z" fill="#f4ecd8"/>' : ''}
            ${longHair ? '' : ear}
            ${hairInProfile(hair.style, hair.colour, hair.shine)}
            ${design.horns ? hornInProfile(design.horns, female, design.hornShape) : ''}
            ${beard}`,
        eyes: eyeInProfile(design, female)
    };
};

/** One race's head for one sex, from every side. */
export const headsFor = (design: RaceDesign, sex: SpriteSex): Record<View, Partial<Record<LayerId, string>>> => ({
    front: headFor(design, sex),
    back: headFromBehind(design, sex),
    side: headInProfile(design, sex)
});

export const RACE_LOOKS: RaceLook[] = RACE_DESIGNS.map(design => ({
    id: design.id,
    name: design.name,
    heads: { female: headsFor(design, 'female'), male: headsFor(design, 'male') },
    build: design.build
}));

export const raceLook = (id: string): RaceLook => RACE_LOOKS.find(one => one.id === id) ?? RACE_LOOKS[0];

/** Somebody's own skin and hair, rather than their race's. */
export interface Colouring {
    skin: string;
    hair: string;
    style: Hair;
    beard?: 'full' | 'small';
}

const coloured = new Map<string, RaceLook>();

/**
 * A human head in somebody's own colouring — for the people of a town, who have no race to be
 * drawn from and should not all wear the one face (`game-map/utils/NpcFigures.ts`). The race's
 * colours are a single person's; a street of them needs the variety their portraits have.
 */
export const humanIn = (colouring: Colouring): RaceLook => {
    const key = `${colouring.skin}:${colouring.hair}:${colouring.style}:${colouring.beard ?? ''}`;
    const known = coloured.get(key);
    if (known) return known;

    const human = RACE_DESIGNS[0];
    const hair = { style: colouring.style, colour: colouring.hair, shine: tint(colouring.hair, 0.22) };
    const design: RaceDesign = {
        ...human,
        skin: colouring.skin,
        shade: tint(colouring.skin, -0.12),
        hair: { female: hair, male: hair },
        beard: colouring.beard ? { colour: colouring.hair, size: colouring.beard } : undefined
    };
    const look: RaceLook = {
        id: human.id,
        name: human.name,
        heads: { female: headsFor(design, 'female'), male: headsFor(design, 'male') },
        build: human.build
    };
    coloured.set(key, look);
    return look;
};
