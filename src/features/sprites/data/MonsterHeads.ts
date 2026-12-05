/**
 * Heads for the monsters that stand on two legs — the dead, the goblin kinds, giants, demons,
 * fish-men, constructs (`Monsters.ts`).
 *
 * Built the way a playable race's head is (`Races.headsFor`): the same face, ears, eyes, hair,
 * tusks and horns, in the creature's own skin. On top of that, what no playable race has:
 *
 * - a **snout** — a gnoll's dog muzzle, a kobold's or a lizard-man's, a minotaur's, a fish-man's
 *   wide mouth;
 * - a **face** that is not a face — a skull with sockets and teeth, a mummy's wrappings, the closed
 *   helm of an empty suit of armour, a scarecrow's sacking, a mind flayer's tentacles, a stone or
 *   a stitched one, a cyclops's single eye;
 * - a heavy **brow**, **fangs**, and **bull horns**.
 *
 * Each is drawn from the front, from behind and in profile, so the creature can walk every way.
 */

import { LayerId, RaceLook, SpriteSex, View } from '../types';
import { Ears, Hair, headsFor, RaceDesign } from './Races';
import { tint } from '../utils/Tint';

export type Snout = 'dog' | 'lizard' | 'bull' | 'fish' | 'ape' | 'beak' | 'horse' | 'cat' | 'bat';
/**
 * Beyond the first eight: a noppera-bō's **blank** face, with nothing on it at all; a hyakume's
 * hundred eyes (**manyEyes**); a hopping corpse's paper **talisman** over the face; a kishi's
 * second face — a hyena's — on the back of the head (**twoFaced**); an aswang's long **tongue**.
 */
export type Face = 'skull' | 'wraps' | 'helm' | 'sack' | 'tentacles' | 'stitches' | 'stone' | 'cyclops'
    | 'blank' | 'manyEyes' | 'talisman' | 'twoFaced' | 'tongue';

export interface MonsterHead {
    skin: string;
    /** The eyes' colour; with `glowing`, eyes all one colour with no white. */
    eyes: string;
    glowing?: boolean;
    bigEyes?: boolean;
    ears?: Ears;
    hair?: { style: Hair; colour: string };
    beard?: string;
    tusks?: boolean;
    fangs?: boolean;
    brow?: boolean;
    /** Swept horns, a demon's — or a bull's, out from the sides of the head, or one alone in the middle of the brow. */
    horns?: { colour: string; kind?: 'swept' | 'bull' | 'single' };
    snout?: Snout;
    face?: Face;
    /** The metal of a helm, the cloth of wrappings or sacking, a beak's horn: the face's own colour. */
    faceColour?: string;
    /** A tiger's stripes across the brow and cheeks. */
    stripes?: string;
    /** A kappa's dish, full of water, on the crown of the head. */
    dish?: string;
}

const DARK = '#1a1414';
const BONE = '#f4ecd8';

/** Overlays on the face, from the front. */
const frontOverlay = (spec: MonsterHead): string => {
    const shade = tint(spec.skin, -0.18);
    const light = tint(spec.skin, 0.2);
    const parts: string[] = [];
    if (spec.brow) {
        parts.push(`<path d="M11.2 10.4 Q16 8.6 20.8 10.4 L20.8 11.8 Q16 10.2 11.2 11.8 Z" fill="${shade}"/>`);
    }
    switch (spec.snout) {
        case 'dog': parts.push(`
            <ellipse cx="16" cy="16.2" rx="3.8" ry="3" fill="${light}"/>
            <ellipse cx="16" cy="14.6" rx="1.4" ry="1" fill="${DARK}"/>
            <path d="M16 15.6 L16 17 M13.8 17.4 Q16 18.8 18.2 17.4" stroke="${DARK}" stroke-width="0.5" fill="none"/>`);
            break;
        case 'lizard': parts.push(`
            <path d="M11.6 14.4 Q16 13.2 20.4 14.4 Q21 18.8 16 19.2 Q11 18.8 11.6 14.4 Z" fill="${shade}"/>
            <circle cx="14.8" cy="15" r="0.4" fill="${DARK}"/><circle cx="17.2" cy="15" r="0.4" fill="${DARK}"/>
            <path d="M12.8 17.6 Q16 18.6 19.2 17.6" stroke="${DARK}" stroke-width="0.45" fill="none"/>`);
            break;
        case 'bull': parts.push(`
            <ellipse cx="16" cy="16.4" rx="4.2" ry="2.9" fill="${light}"/>
            <ellipse cx="14.6" cy="16" rx="0.7" ry="0.9" fill="${DARK}"/><ellipse cx="17.4" cy="16" rx="0.7" ry="0.9" fill="${DARK}"/>
            <circle cx="16" cy="18.4" r="1.1" fill="none" stroke="#d4a72c" stroke-width="0.5"/>`);
            break;
        case 'fish': parts.push(`
            <path d="M11.2 15.6 Q16 20 20.8 15.6 Q16 17.2 11.2 15.6 Z" fill="#3a1a1a"/>
            <path d="M12.4 16.2 L13 17 L13.6 16.4 L14.2 17.4 L14.8 16.6 L15.4 17.6 L16 16.7 L16.6 17.6 L17.2 16.6 L17.8 17.4 L18.4 16.4 L19 17 L19.6 16.2"
                  stroke="${BONE}" stroke-width="0.4" fill="none"/>`);
            break;
        case 'ape': parts.push(`
            <ellipse cx="16" cy="15.6" rx="3.8" ry="3" fill="${light}"/>
            <ellipse cx="15.2" cy="14.8" rx="0.45" ry="0.3" fill="${DARK}"/><ellipse cx="16.8" cy="14.8" rx="0.45" ry="0.3" fill="${DARK}"/>
            <path d="M13.8 17 Q16 18 18.2 17" stroke="${DARK}" stroke-width="0.5" fill="none"/>`);
            break;
        case 'beak': parts.push(`
            <path d="M13.6 13.4 Q16 12.2 18.4 13.4 L16 20.2 Z" fill="${spec.faceColour ?? '#d4a72c'}"/>
            <path d="M14.6 15.6 L16 16.2 L17.4 15.6" stroke="${tint(spec.faceColour ?? '#d4a72c', -0.35)}" stroke-width="0.4" fill="none"/>`);
            break;
        case 'horse': parts.push(`
            <path d="M12.6 13 Q16 12 19.4 13 L18.8 21.6 Q16 23 13.2 21.6 Z" fill="${spec.skin}"/>
            <path d="M13.4 18.6 Q16 17.8 18.6 18.6 L18.4 21.4 Q16 22.6 13.6 21.4 Z" fill="${light}"/>
            <ellipse cx="14.8" cy="20.4" rx="0.5" ry="0.7" fill="${DARK}"/><ellipse cx="17.2" cy="20.4" rx="0.5" ry="0.7" fill="${DARK}"/>`);
            break;
        case 'cat': parts.push(`
            <ellipse cx="14.8" cy="16.2" rx="1.6" ry="1.2" fill="${light}"/><ellipse cx="17.2" cy="16.2" rx="1.6" ry="1.2" fill="${light}"/>
            <path d="M15.2 14.6 L16.8 14.6 L16 15.6 Z" fill="${DARK}"/>
            <path d="M13.4 16 L10.4 15.4 M13.4 16.8 L10.6 17.4 M18.6 16 L21.6 15.4 M18.6 16.8 L21.4 17.4" stroke="${DARK}" stroke-width="0.25"/>`);
            break;
        case 'bat': parts.push(`
            <path d="M14.8 14.8 L16 12.8 L17.2 14.8 Q16 16.2 14.8 14.8 Z" fill="${shade}"/>
            <ellipse cx="15.5" cy="15.2" rx="0.3" ry="0.4" fill="${DARK}"/><ellipse cx="16.5" cy="15.2" rx="0.3" ry="0.4" fill="${DARK}"/>`);
            break;
    }
    if (spec.fangs) parts.push(`<path d="M14.8 16.7 L15.2 18.2 L15.6 16.7 Z M16.4 16.7 L16.8 18.2 L17.2 16.7 Z" fill="${BONE}"/>`);
    if (spec.stripes) parts.push(`<path d="M16 7.6 L16 10 M13.6 8.2 L14.4 10.2 M18.4 8.2 L17.6 10.2 M10.6 13.4 L12.6 14 M10.8 15.6 L12.6 15.4 M21.4 13.4 L19.4 14 M21.2 15.6 L19.4 15.4"
        stroke="${spec.stripes}" stroke-width="0.7" stroke-linecap="round"/>`);
    if (spec.dish) parts.push(dishOn(spec.dish, 'front'));
    const cloth = spec.faceColour ?? '#d8cfb4';
    switch (spec.face) {
        case 'skull': parts.push(`
            <path d="M11 14.6 Q12.4 16 12.6 17.8 M21 14.6 Q19.6 16 19.4 17.8" stroke="${shade}" stroke-width="0.6" fill="none"/>
            <path d="M15.2 15.2 L16 13.8 L16.8 15.2 Z" fill="${DARK}"/>
            <rect x="13.2" y="16.2" width="5.6" height="1.8" rx="0.5" fill="${BONE}"/>
            <path d="M14.3 16.2 V18 M15.4 16.2 V18 M16.6 16.2 V18 M17.7 16.2 V18" stroke="#8a8070" stroke-width="0.3"/>`);
            break;
        case 'wraps': parts.push(`
            <path d="M9.6 9.6 L22.4 11.4 M9.4 14 L22.6 12.2 M10 16.4 L22 17.4 M11.6 18.4 L20.6 15.2 M10.4 7 L21 8.6"
                  stroke="${tint(cloth, -0.25)}" stroke-width="0.7" opacity="0.85"/>`);
            break;
        case 'helm': parts.push(`
            <path d="M8.8 13.6 Q8.8 4.8 16 4.8 Q23.2 4.8 23.2 13.6 L23 18 Q16 20.4 9 18 Z" fill="${cloth}"/>
            <path d="M19.2 5.6 Q23.2 7.4 23.2 13.6 L23 18 L20.8 18.8 Q21.4 10 19.2 5.6 Z" fill="${tint(cloth, -0.18)}"/>
            <rect x="10.6" y="11.6" width="10.8" height="1.9" rx="0.6" fill="${DARK}"/>
            <path d="M16 13.6 L16 18.8" stroke="${tint(cloth, -0.3)}" stroke-width="0.6"/>
            <path d="M15 4.8 Q16 1 17 4.8 Z" fill="#9c2b2b"/>`);
            break;
        case 'sack': parts.push(`
            <path d="M10 8.6 Q16 7.4 22 8.6 M9.6 17 Q16 19 22.4 17" stroke="${tint(spec.skin, -0.25)}" stroke-width="0.5" fill="none"/>
            <path d="M13.2 16.6 L14 17.4 L14.8 16.6 L15.6 17.4 L16.4 16.6 L17.2 17.4 L18 16.6 L18.8 17.4"
                  stroke="${DARK}" stroke-width="0.5" fill="none"/>`);
            break;
        case 'tentacles': parts.push([12.6, 14.8, 17.2, 19.4].map((x, i) => `
            <path d="M${x} 15.4 Q${x + (i % 2 ? 1 : -1)} 19 ${x - (i % 2 ? -0.4 : 0.4)} 23.6" stroke="${shade}" stroke-width="1.5"
                  fill="none" stroke-linecap="round"/>`).join(''));
            break;
        case 'stitches': parts.push(`
            <path d="M11 9.6 Q15 11 21 9" stroke="#3a2a2a" stroke-width="0.45" fill="none"/>
            <path d="M12.4 9.4 L12.6 10.6 M14.4 9.8 L14.6 11 M16.4 9.9 L16.5 11 M18.4 9.6 L18.5 10.8 M20.2 9.2 L20.3 10.4" stroke="#3a2a2a" stroke-width="0.35"/>
            <path d="M19.4 14.6 L21.2 17" stroke="#3a2a2a" stroke-width="0.45"/>`);
            break;
        case 'stone': parts.push(`
            <path d="M11.4 8.4 L13 10.4 L12.2 12 M20.4 9 L19 11.4 L20 13.2 M14 18 L15.4 16.6" stroke="${shade}" stroke-width="0.5" fill="none"/>`);
            break;
        case 'blank': parts.push(`<ellipse cx="16" cy="13.4" rx="4.6" ry="4.4" fill="${spec.skin}"/>
            <path d="M13 11 Q14.4 10.4 15.6 11.4" stroke="${light}" stroke-width="0.6" fill="none" opacity="0.6"/>`);
            break;
        case 'talisman': parts.push(`
            <path d="M14.4 6.6 L17.6 6.6 L17.4 17.6 L14.6 17.6 Z" fill="${spec.faceColour ?? '#e8d060'}"/>
            <path d="M16 8 L16 11 M15 9 L17 9 M15.2 12.4 L16.8 13.2 M16.8 12.4 L15.2 13.2 M16 14 L16 16.4 M15.2 15.2 L16.8 15.2" stroke="#a01818" stroke-width="0.45"/>`);
            break;
        case 'tongue': parts.push(`
            <path d="M14.6 16.6 Q16 17.6 17.4 16.6 Q16 18 14.6 16.6 Z" fill="#3a1414"/>
            <path d="M15.4 17.2 Q14.8 21 16.4 24.6 Q17.4 21.4 16.8 17.2 Z" fill="#b8404a"/>`);
            break;
    }
    if (spec.horns?.kind === 'bull') parts.push(bullHorns(spec.horns.colour, 'front'));
    if (spec.horns?.kind === 'single') parts.push(singleHorn(spec.horns.colour, 'front'));
    return parts.join('');
};

/** Out from the sides of the head and up — the same from in front and from behind. */
const bullHorns = (colour: string, view: View): string => view === 'side'
    ? `<path d="M17.4 8.6 Q22 7 23.2 2.8 Q20.8 5 16.8 6.6 Z" fill="${colour}"/>`
    : `<path d="M10.4 9 Q4.2 8.4 3.6 3.6 Q6.6 6.4 10.8 7 Z" fill="${colour}"/>
       <path d="M21.6 9 Q27.8 8.4 28.4 3.6 Q25.4 6.4 21.2 7 Z" fill="${colour}"/>`;

/** One horn up from the middle of the brow: a dokkaebi's, an oni's of the one-horned kind. */
const singleHorn = (colour: string, view: View): string => view === 'side'
    ? `<path d="M12.6 7.4 L13.8 1.6 L15.4 7.2 Z" fill="${colour}"/>`
    : `<path d="M15 7.2 L16 1.4 L17 7.2 Z" fill="${colour}"/>`;

/** A kappa's dish: a shallow bowl of water on the crown, ringed with hair. */
const dishOn = (colour: string, view: View): string => view === 'side'
    ? `<ellipse cx="16" cy="5.6" rx="4.6" ry="1.2" fill="${colour}"/><ellipse cx="16" cy="5.4" rx="3.6" ry="0.7" fill="#9ad7ff"/>`
    : `<ellipse cx="16" cy="5.4" rx="5" ry="1.5" fill="${colour}"/><ellipse cx="16" cy="5.2" rx="3.9" ry="0.9" fill="#9ad7ff"/>
       <path d="M10.8 6 L10.4 8.4 M12 6.6 L11.8 8.8 M20 6.6 L20.2 8.8 M21.2 6 L21.6 8.4" stroke="${tint(colour, -0.4)}" stroke-width="0.6"/>`;

/** The eyes, where they are not a person's: sockets, a single eye, a slit, buttons. */
const eyesFor = (spec: MonsterHead, view: View): string | undefined => {
    const side = view === 'side';
    const at = side ? [11.8] : [13.4, 18.6];
    switch (spec.face) {
        case 'skull': return at.map(x => `<ellipse cx="${x}" cy="12.6" rx="${side ? 1.3 : 1.55}" ry="1.6" fill="${DARK}"/>
            <circle cx="${x}" cy="12.8" r="0.5" fill="${spec.eyes}"/>`).join('');
        case 'helm': return at.map(x => `<ellipse cx="${side ? 11 : x}" cy="12.55" rx="0.8" ry="0.45" fill="${spec.eyes}"/>`).join('');
        case 'wraps': return at.map(x => `<ellipse cx="${x}" cy="12.8" rx="1.2" ry="0.5" fill="${DARK}"/>
            <circle cx="${x}" cy="12.8" r="0.35" fill="${spec.eyes}"/>`).join('');
        case 'sack': return at.map(x => `<path d="M${x - 0.8} 12 L${x + 0.8} 13.6 M${x + 0.8} 12 L${x - 0.8} 13.6" stroke="${DARK}" stroke-width="0.6"/>`).join('');
        case 'cyclops': return side
            ? `<ellipse cx="11.4" cy="12.2" rx="1.2" ry="1.8" fill="#ffffff"/><circle cx="10.9" cy="12.3" r="0.8" fill="${spec.eyes}"/>`
            : `<ellipse cx="16" cy="12.2" rx="2.4" ry="2.1" fill="#ffffff"/><circle cx="16" cy="12.4" r="1.2" fill="${spec.eyes}"/>
               <circle cx="16" cy="12.4" r="0.5" fill="${DARK}"/>`;
        /* Nothing to look out of. */
        case 'blank': return '';
        /* Eyes everywhere — on the brow, the cheeks, the chin. */
        case 'manyEyes': {
            const spots: Array<[number, number, number]> = side
                ? [[11.6, 12.4, 0.7], [13.4, 9.6, 0.5], [12.2, 15.6, 0.55], [14.4, 13.4, 0.45], [15.6, 10.6, 0.4], [14.6, 16.6, 0.4]]
                : [[13.4, 12.6, 0.75], [18.6, 12.6, 0.75], [16, 9.4, 0.6], [12.4, 9.8, 0.45], [19.6, 9.8, 0.45], [11.6, 15.4, 0.5],
                    [20.4, 15.4, 0.5], [16, 15.2, 0.5], [14, 17.4, 0.4], [18, 17.4, 0.4], [14.4, 7.6, 0.35], [17.6, 7.6, 0.35]];
            return spots.map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" fill="#ffffff"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="${spec.eyes}"/>`).join('');
        }
        default: return undefined;
    }
};

/** Overlays in profile, facing left. */
const sideOverlay = (spec: MonsterHead): string => {
    const shade = tint(spec.skin, -0.18);
    const light = tint(spec.skin, 0.2);
    const parts: string[] = [];
    if (spec.brow) parts.push(`<path d="M9.6 10.8 Q12 9.4 14.6 10.4 L14.4 11.6 Q12 10.6 9.6 11.8 Z" fill="${shade}"/>`);
    switch (spec.snout) {
        case 'dog': parts.push(`
            <path d="M11 11.8 L4.2 13.8 Q3.4 15.8 4.6 17 L11.4 17.8 Z" fill="${spec.skin}"/>
            <path d="M4.6 17 L11.4 17.8 L11.2 16.4 L4.4 16 Z" fill="${light}"/>
            <circle cx="4.2" cy="14.2" r="0.85" fill="${DARK}"/>`);
            break;
        case 'lizard': parts.push(`
            <path d="M11 11.4 L3.6 13.4 Q2.8 15.4 4 16.6 L11.4 17.6 Z" fill="${shade}"/>
            <circle cx="4.4" cy="13.8" r="0.4" fill="${DARK}"/>
            <path d="M4.2 16 Q7.6 16.8 11 16.4" stroke="${DARK}" stroke-width="0.45" fill="none"/>`);
            break;
        case 'bull': parts.push(`
            <path d="M11 12 L6.4 13.6 Q5.4 16.4 6.8 18 L12 18.2 Z" fill="${light}"/>
            <ellipse cx="6.6" cy="15.2" rx="0.6" ry="0.8" fill="${DARK}"/>
            <path d="M7.4 18.6 Q6.4 19.6 7.6 20.2 Q8.6 19.6 7.8 18.6" stroke="#d4a72c" stroke-width="0.45" fill="none"/>`);
            break;
        case 'fish': parts.push(`
            <path d="M9 15 Q10.6 18.4 14 17.6 Q11.4 16.6 9 15 Z" fill="#3a1a1a"/>
            <path d="M9.6 15.6 L10.2 16.4 L10.8 15.8 L11.4 16.8 L12 16.2 L12.6 17" stroke="${BONE}" stroke-width="0.35" fill="none"/>`);
            break;
        case 'ape': parts.push(`
            <path d="M11 13.4 Q7.4 13.8 7 16.4 Q7.6 18.2 11 18 Z" fill="${light}"/>
            <ellipse cx="7.6" cy="15.2" rx="0.4" ry="0.3" fill="${DARK}"/>`);
            break;
        case 'beak': parts.push(`
            <path d="M11 12 L4 15.4 L11 16.8 Z" fill="${spec.faceColour ?? '#d4a72c'}"/>
            <path d="M5 15.2 L10.8 14.8" stroke="${tint(spec.faceColour ?? '#d4a72c', -0.35)}" stroke-width="0.4"/>`);
            break;
        case 'horse': parts.push(`
            <path d="M11.4 10.6 L4 14 Q2.6 17.4 4 19 L11.6 19 Z" fill="${spec.skin}"/>
            <path d="M4 19 L11.6 19 L11.4 17.6 L3.6 17.4 Z" fill="${light}"/><ellipse cx="3.8" cy="15.4" rx="0.5" ry="0.7" fill="${DARK}"/>`);
            break;
        case 'cat': parts.push(`
            <path d="M10.6 14 L8 15.2 Q8 17 10.6 17 Z" fill="${light}"/><path d="M8 15 L8.8 15.6" stroke="${DARK}" stroke-width="0.6"/>
            <path d="M9 16.4 L6 16 M9 17 L6.2 17.6" stroke="${DARK}" stroke-width="0.25"/>`);
            break;
        case 'bat': parts.push(`<path d="M10.6 13.4 L8.4 14.6 L10.6 16 Z" fill="${shade}"/>`);
            break;
    }
    if (spec.fangs) parts.push(`<path d="M10.4 16.7 L10.8 18.1 L11.2 16.7 Z" fill="${BONE}"/>`);
    if (spec.stripes) parts.push(`<path d="M13.4 8 L14 10.4 M15.6 8.4 L15.8 10.6 M13.2 13.6 L15 14.2 M13 15.6 L14.8 15.6" stroke="${spec.stripes}" stroke-width="0.7" stroke-linecap="round"/>`);
    if (spec.dish) parts.push(dishOn(spec.dish, 'side'));
    if (spec.horns?.kind === 'single') parts.push(singleHorn(spec.horns.colour, 'side'));
    switch (spec.face) {
        case 'blank': parts.push(`<path d="M10 10.4 Q9.4 14 10.4 17.2 L13 17.4 L13 10.2 Z" fill="${spec.skin}"/>`); break;
        case 'talisman': parts.push(`<path d="M9.4 6.6 L11.4 6.6 L10.4 17.6 L8.8 17.4 Z" fill="${spec.faceColour ?? '#e8d060'}"/>
            <path d="M10.2 8.4 L10 11 M9.8 13 L9.6 15.6" stroke="#a01818" stroke-width="0.45"/>`); break;
        case 'tongue': parts.push(`<path d="M10 16.6 Q9 20.6 10.6 24 Q11.4 20.6 11 16.8 Z" fill="#b8404a"/>`); break;
    }
    const cloth = spec.faceColour ?? '#d8cfb4';
    switch (spec.face) {
        case 'skull': parts.push(`
            <path d="M9 13.8 L9.8 14.8 L9 15 Z" fill="${DARK}"/>
            <rect x="9.2" y="16.2" width="3.4" height="1.7" rx="0.4" fill="${BONE}"/>
            <path d="M10.3 16.2 V17.9 M11.4 16.2 V17.9" stroke="#8a8070" stroke-width="0.3"/>`);
            break;
        case 'wraps': parts.push(`
            <path d="M9 9.8 L22 11.2 M9 14.4 L22 12.6 M9.6 16.8 L21.4 17.6 M10 7.4 L20.6 8.6"
                  stroke="${tint(cloth, -0.25)}" stroke-width="0.7" opacity="0.85"/>`);
            break;
        case 'helm': parts.push(`
            <path d="M9 13.6 Q8.8 4.8 16 4.8 Q22.8 5 22.6 13.6 L22.4 18 Q16 19.6 9.4 18 Z" fill="${cloth}"/>
            <path d="M18.6 5.4 Q22.8 7.4 22.6 13.6 L22.4 18 L19.6 18.6 Q20.6 10 18.6 5.4 Z" fill="${tint(cloth, -0.18)}"/>
            <rect x="8.8" y="11.8" width="5.2" height="1.6" rx="0.5" fill="${DARK}"/>
            <path d="M15.4 4.8 Q17 0.8 20 3.6 Q17.6 3.6 17.2 5 Z" fill="#9c2b2b"/>`);
            break;
        case 'sack': parts.push(`<path d="M9.2 16.6 L10 17.4 L10.8 16.6 L11.6 17.4" stroke="${DARK}" stroke-width="0.5" fill="none"/>`);
            break;
        case 'tentacles': parts.push([9.6, 11.2, 12.8].map((x, i) => `
            <path d="M${x} 15.6 Q${x - 1.4 + i * 0.4} 19.6 ${x - 0.6} 23.8" stroke="${shade}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`).join(''));
            break;
        case 'stitches': parts.push(`<path d="M10 9.8 Q15 10.6 20.4 9.2" stroke="#3a2a2a" stroke-width="0.45" fill="none"/>
            <path d="M12 9.6 L12.2 10.8 M14.4 9.9 L14.5 11 M16.8 9.9 L16.9 11 M19 9.5 L19.1 10.6" stroke="#3a2a2a" stroke-width="0.35"/>`);
            break;
        case 'stone': parts.push(`<path d="M14 8 L15.6 10.2 L14.8 12 M19.4 13 L18 15.4" stroke="${shade}" stroke-width="0.5" fill="none"/>`);
            break;
    }
    if (spec.horns?.kind === 'bull') parts.push(bullHorns(spec.horns.colour, 'side'));
    return parts.join('');
};

/** Overlays from behind: what covers the back of the head. */
const backOverlay = (spec: MonsterHead): string => {
    const cloth = spec.faceColour ?? '#d8cfb4';
    const parts: string[] = [];
    switch (spec.face) {
        case 'wraps': parts.push(`<path d="M9.6 9 L22.4 10.6 M9.4 13.4 L22.6 12 M10 16.4 L22 17.2" stroke="${tint(cloth, -0.25)}" stroke-width="0.7" opacity="0.85"/>`);
            break;
        case 'helm': parts.push(`
            <path d="M8.8 13.6 Q8.8 4.8 16 4.8 Q23.2 4.8 23.2 13.6 L23 18 Q16 20.4 9 18 Z" fill="${cloth}"/>
            <path d="M16 4.8 L16 18.6" stroke="${tint(cloth, -0.25)}" stroke-width="0.6"/>
            <path d="M15 4.8 Q16 1 17 4.8 Z" fill="#9c2b2b"/>`);
            break;
        case 'tentacles': parts.push([12.6, 19.4].map(x => `
            <path d="M${x} 17 Q${x} 20 ${x} 22.6" stroke="${tint(spec.skin, -0.18)}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`).join(''));
            break;
        case 'stitches': parts.push(`<path d="M10.6 11 Q16 13 21.4 11" stroke="#3a2a2a" stroke-width="0.45" fill="none"/>`);
            break;
        /* The kishi's other face, on the back of the head: a hyena's, all teeth and appetite. */
        case 'twoFaced': {
            const hyena = tint(spec.skin, -0.15);
            parts.push(`
            <path d="M10.4 9.6 L9.6 5.6 L12.8 8.2 Z M21.6 9.6 L22.4 5.6 L19.2 8.2 Z" fill="${hyena}"/>
            <ellipse cx="16" cy="13" rx="5.6" ry="5.4" fill="${hyena}"/>
            <ellipse cx="16" cy="16.4" rx="3.4" ry="2.6" fill="${tint(hyena, 0.2)}"/>
            <ellipse cx="16" cy="15" rx="1.2" ry="0.8" fill="${DARK}"/>
            <path d="M13 17.4 Q16 19.6 19 17.4 Q16 18.4 13 17.4 Z" fill="#3a1414"/>
            <path d="M13.8 17.6 L14.2 18.6 L14.6 17.8 M17.4 17.8 L17.8 18.6 L18.2 17.6" stroke="${BONE}" stroke-width="0.4" fill="none"/>
            <circle cx="13.8" cy="11.8" r="0.7" fill="${spec.eyes}"/><circle cx="18.2" cy="11.8" r="0.7" fill="${spec.eyes}"/>
            <circle cx="11" cy="13" r="0.4" fill="${tint(hyena, -0.3)}"/><circle cx="21" cy="13.4" r="0.4" fill="${tint(hyena, -0.3)}"/>`);
            break;
        }
    }
    if (spec.horns?.kind === 'bull') parts.push(bullHorns(spec.horns.colour, 'back'));
    if (spec.horns?.kind === 'single') parts.push(singleHorn(spec.horns.colour, 'back'));
    if (spec.dish) parts.push(dishOn(spec.dish, 'back'));
    return parts.join('');
};

/** One sex's head from every side, the race's way with the creature's additions laid over it. */
const headsOf = (spec: MonsterHead, design: RaceDesign, sex: SpriteSex): Record<View, Partial<Record<LayerId, string>>> => {
    const base = headsFor(design, sex);
    const add = (view: View, overlay: string): Partial<Record<LayerId, string>> => {
        const eyes = eyesFor(spec, view);
        return {
            ...base[view],
            head: `${base[view].head ?? ''}${overlay}`,
            ...(eyes !== undefined ? { eyes } : {})
        };
    };
    return { front: add('front', frontOverlay(spec)), back: add('back', backOverlay(spec)), side: add('side', sideOverlay(spec)) };
};

/** A creature's head, both cuts (most are drawn as one or the other — see `Monsters.ts`). */
export const monsterHead = (
    id: string,
    name: string,
    spec: MonsterHead,
    build: { height: number; width: number }
): RaceLook => {
    const hair = spec.hair ?? { style: 'none' as Hair, colour: '' };
    const style = { style: hair.style, colour: hair.colour, shine: hair.colour ? tint(hair.colour, 0.22) : '' };
    const hidesHead = spec.face === 'helm';
    const design: RaceDesign = {
        id,
        name,
        skin: spec.skin,
        shade: tint(spec.skin, -0.14),
        ears: spec.ears ?? (hidesHead || spec.face === 'skull' ? 'none' : 'round'),
        eyes: spec.eyes,
        bigEyes: spec.bigEyes,
        solidEyes: spec.glowing,
        hair: { female: style, male: style },
        beard: spec.beard ? { colour: spec.beard, size: 'full' } : undefined,
        tusks: spec.tusks,
        horns: spec.horns && spec.horns.kind !== 'bull' && spec.horns.kind !== 'single' ? spec.horns.colour : undefined,
        build
    };
    return {
        id,
        name,
        heads: { female: headsOf(spec, design, 'female'), male: headsOf(spec, design, 'male') },
        build
    };
};
