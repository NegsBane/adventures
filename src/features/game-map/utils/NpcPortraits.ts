/**
 * A portrait for each person in a town, drawn from who they are.
 *
 * Townsfolk were a pink `☺` on the map, all of them, so the smith and the magistrate and the
 * woman with the basket looked alike until the player hovered. There are over ninety trades
 * and every town is generated, so a drawn picture per person is not possible. As with the
 * spell icons (`magic/utils/SpellIconGenerator.ts`), each portrait is built from two facts
 * the person already carries:
 *
 * - their **trade** decides the clothes: a watchman's helmet, a smith's leather apron, an
 *   official's hat and chain, a shepherd's straw hat. Trades are grouped, because the point
 *   is telling *kinds* of people apart at a glance, not telling a cooper from a wheelwright;
 * - their **name** decides the face: skin, hair colour, hair style and beard. Seeded from the
 *   name, so the same person looks the same on the map, in the conversation and after a
 *   reload, and two smiths in two towns do not look like twins.
 *
 * Drawn on the avatars' 30×30 grid, with a background like theirs, so a townsperson and a
 * party member look like they belong to the same game.
 */

import { createRng, hashSeed } from '../../../shared/utils/Rng';
import { sexOfName } from '../data/Names';

type Headgear = 'none' | 'helmet' | 'hood' | 'cap' | 'hat' | 'straw' | 'scarf';

export interface Garb {
    background: string;
    /** Several, so a crowd of the same trade is not one coat. Picked by name. */
    body: string[];
    head: Headgear;
    /** For hoods, caps, hats and scarves. Helmets and straw have their own colours. */
    headColour?: string;
    apron?: string;
    /** An official's chain of office. */
    chain?: boolean;
    /** A tabard stripe down the front. */
    stripe?: string;
    /** Grey hair, whatever the name says. */
    grey?: boolean;
}

const GARB: Record<string, Garb> = {
    guard: {
        background: '#d9dde3', body: ['#5a6270', '#4f5866'], head: 'helmet', stripe: '#8b1e1e'
    },
    clergy: {
        background: '#efe8d0', body: ['#e8e2cc'], head: 'hood', headColour: '#d8d0b4', chain: true
    },
    scholar: {
        background: '#e6e0f0', body: ['#4b3b6b', '#3b4b6b', '#5a2e3e'], head: 'cap', headColour: '#2b2440'
    },
    mystic: {
        background: '#dfead6', body: ['#4e5d3a', '#5d4e3a'], head: 'hood', headColour: '#6b5a3a'
    },
    official: {
        background: '#e9e1cf', body: ['#3b3366', '#5a1e2e', '#1e3b4a'], head: 'hat',
        headColour: '#2b2b3a', chain: true
    },
    elder: {
        background: '#ece6da', body: ['#6b5a4a', '#4a5a6b'], head: 'none', grey: true
    },
    hospitality: {
        background: '#f3e3c8', body: ['#8b5a2b', '#7a3b2b', '#5a6b3b'], head: 'none', apron: '#f5f5f0'
    },
    merchant: {
        background: '#dcefe9', body: ['#2e7d6b', '#7d2e5a', '#2e4f7d'], head: 'cap', headColour: '#7a2e4a'
    },
    craft: {
        background: '#f0dcc8', body: ['#a0522d', '#8b6b3b', '#6b7a8b'], head: 'none', apron: '#5c3a1e'
    },
    labour: {
        background: '#dad4cc', body: ['#6b6158', '#5a5248'], head: 'cap', headColour: '#4a423a'
    },
    country: {
        background: '#e3ecd2', body: ['#556b2f', '#6b5a2f', '#2f5a6b'], head: 'straw'
    },
    witness: {
        background: '#f5e6e0', body: ['#7b4a6b'], head: 'scarf', headColour: '#b5485b'
    },
    townsfolk: {
        background: '#e8e8e8', body: ['#4a6fa5', '#8b4a4a', '#5a7a4a', '#7a6a4a', '#6a4a7a'], head: 'none'
    }
};

/** Trade → look. Anything not here is dressed as a townsperson. */
const GROUP_OF: Record<string, string> = Object.fromEntries(Object.entries({
    guard: ['watchman', 'sergeant', 'gaoler', 'warden'],
    clergy: ['cleric'],
    scholar: ['librarian', 'scribe', 'scholar', 'tutor', 'clerk', 'bookseller', 'physician'],
    mystic: ['hermit', 'hedgewitch', 'herbalist', 'healer'],
    official: [
        'steward', 'reeve', 'magistrate', 'banker', 'factor', 'guildmaster', 'crier',
        'auctioneer', 'cornfactor', 'pawnbroker'
    ],
    elder: ['elder'],
    hospitality: [
        'innkeeper', 'taverner', 'host', 'brewer', 'vintner', 'baker', 'butcher',
        'cheesemaker', 'attendant', 'greengrocer', 'fishmonger'
    ],
    merchant: [
        'trader', 'shopkeeper', 'merchant', 'jeweller', 'goldsmith', 'spicer', 'haberdasher',
        'clothier', 'pedlar', 'tinker', 'ironmonger', 'apothecary'
    ],
    craft: [
        'smith', 'armourer', 'carpenter', 'mason', 'cooper', 'fletcher', 'bowyer',
        'leatherworker', 'tanner', 'wheelwright', 'cutler', 'nailer', 'ropemaker', 'potter',
        'glassblower', 'dyer', 'fuller', 'weaver', 'engraver', 'furrier', 'hatter', 'tailor',
        'cobbler', 'glover', 'basketmaker', 'thatcher', 'brickmaker', 'saddler', 'farrier'
    ],
    labour: [
        'quarrier', 'miner', 'salter', 'collier', 'sawyer', 'limeburner', 'dockhand', 'carter'
    ],
    country: [
        'miller', 'ostler', 'fisher', 'hunter', 'drover', 'shepherd', 'beekeeper', 'ferryman', 'boatwright'
    ],
    witness: ['witness']
}).flatMap(([group, roles]) => roles.map(role => [role, group])));

const SKIN = ['#f1d3b3', '#e8c39e', '#d9a877', '#c08a5a', '#9a6740', '#6e4a2e'];
const HAIR = ['#2b1d12', '#4a2e1a', '#7a4a22', '#b5793a', '#d9b56a', '#1a1a1a', '#8a3a1e'];
const GREY = '#b8b4ae';

const drawHeadgear = (head: Headgear, colour: string): string => {
    switch (head) {
        case 'helmet':
            return `<path d="M8.5 11 Q8.5 3.5 15 3.5 Q21.5 3.5 21.5 11 Z" fill="#9aa0a8"/>
                <rect x="8" y="10" width="14" height="1.6" fill="#7a8088"/>
                <rect x="14.3" y="10" width="1.4" height="4" fill="#7a8088"/>`;
        case 'hood':
            return `<path d="M6.5 22 Q5.5 3.5 15 3.5 Q24.5 3.5 23.5 22 L20.5 20 Q21.5 7.5 15 7.5 Q8.5 7.5 9.5 20 Z" fill="${colour}"/>`;
        case 'cap':
            return `<path d="M8.6 9.5 Q9.5 4 15 4 Q20.5 4 21.4 9.5 Z" fill="${colour}"/>
                <rect x="8.2" y="8.8" width="13.6" height="1.4" fill="${colour}"/>`;
        case 'hat':
            return `<rect x="6.5" y="7.5" width="17" height="2" fill="${colour}"/>
                <rect x="10" y="2" width="10" height="6" fill="${colour}"/>
                <rect x="10" y="6" width="10" height="1.2" fill="#c9a43a"/>`;
        case 'straw':
            return `<ellipse cx="15" cy="7.8" rx="10.5" ry="2" fill="#d9b54a"/>
                <path d="M10 7.8 Q10.8 2.8 15 2.8 Q19.2 2.8 20 7.8 Z" fill="#e3c35e"/>
                <rect x="10" y="6.4" width="10" height="1" fill="#9c2b2b"/>`;
        case 'scarf':
            return `<path d="M8.4 13 Q7.8 3.8 15 3.8 Q22.2 3.8 21.6 13 Q19.5 7 15 7 Q10.5 7 8.4 13 Z" fill="${colour}"/>`;
        default:
            return '';
    }
};

/** Which kind of person a trade dresses as — `guard`, `craft`, … — or `townsfolk` for any other. */
export const tradeGroupOf = (role?: string): string => (role && GROUP_OF[role]) ?? 'townsfolk';

/** How somebody looks, drawn from their name and trade: their portrait's, and their figure's. */
export interface NpcLooks {
    group: string;
    garb: Garb;
    skin: string;
    /** The colour of their coat. */
    body: string;
    hair: string;
    style: 'short' | 'long' | 'bun' | 'bald';
    beard: boolean;
}

/**
 * The draws behind a portrait, on their own so the figure on the map (`NpcFigures.ts`) is the
 * same person as the face in the conversation: the same skin, coat, hair and beard.
 */
export const npcLooks = (name: string, role?: string): NpcLooks => {
    const group = tradeGroupOf(role);
    const garb = GARB[group] ?? GARB.townsfolk;
    const rng = createRng(hashSeed(`portrait:${role ?? ''}:${name}`));

    const skin = rng.pick(SKIN);
    const body = rng.pick(garb.body);
    const hair = garb.grey || rng.bool(0.12) ? GREY : rng.pick(HAIR);
    const style = rng.pick(['short', 'short', 'long', 'bun', 'bald'] as const);
    /* Drawn for everybody, so that nobody's other features move, and worn by men. */
    const beard = style !== 'long' && style !== 'bun' && rng.bool(0.4) && (name === '' || sexOfName(name) === 'male');
    return { group, garb, skin, body, hair, style, beard };
};

/**
 * The portrait for a townsperson, as SVG markup.
 *
 * @param name what they are called; seeds the face.
 * @param role their trade, if they have one; decides the clothes.
 */
export const npcPortrait = (name: string, role?: string): string => {
    const { garb, skin, body, hair, style, beard } = npcLooks(name, role);

    // Hair that would be under a hat is drawn anyway: the hat covers it, and long hair shows.
    const hairBack = style === 'long'
        ? `<rect x="8.4" y="9" width="2.8" height="11" fill="${hair}"/>
           <rect x="18.8" y="9" width="2.8" height="11" fill="${hair}"/>`
        : '';
    const hairTop = style === 'bald'
        ? ''
        : `<path d="M9 11.5 Q8.6 5 15 5 Q21.4 5 21 11.5 Q18.5 8.2 15 8.2 Q11.5 8.2 9 11.5 Z" fill="${hair}"/>`
            + (style === 'bun' ? `<circle cx="15" cy="4.6" r="2.6" fill="${hair}"/>` : '');

    return `<svg viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <rect width="30" height="30" fill="${garb.background}"/>
        ${hairBack}
        <path d="M4.5 30 Q4.5 20.5 15 20 Q25.5 20.5 25.5 30 Z" fill="${body}"/>
        ${garb.apron ? `<path d="M10.5 22 L19.5 22 L21 30 L9 30 Z" fill="${garb.apron}"/>` : ''}
        ${garb.stripe ? `<rect x="13.5" y="20.5" width="3" height="9.5" fill="${garb.stripe}"/>` : ''}
        <rect x="13" y="16" width="4" height="5" fill="${skin}"/>
        <circle cx="15" cy="12" r="6" fill="${skin}"/>
        ${hairTop}
        <circle cx="13" cy="12" r="0.9" fill="#222"/>
        <circle cx="17" cy="12" r="0.9" fill="#222"/>
        ${beard
            ? `<path d="M9.6 13.5 Q15 23 20.4 13.5 Q15 17.5 9.6 13.5 Z" fill="${hair}"/>`
            : `<rect x="13.6" y="15" width="2.8" height="0.8" fill="#8b4a3a"/>`}
        ${garb.chain
            ? `<path d="M10 21.5 Q15 27 20 21.5" stroke="#e0b93a" stroke-width="1.1" fill="none"/>
               <circle cx="15" cy="24.6" r="1.3" fill="#e0b93a"/>`
            : ''}
        ${drawHeadgear(garb.head, garb.headColour ?? body)}
    </svg>`;
};

/**
 * A stand-in portrait for somebody with a trade and no name yet.
 *
 * For a room design that says *a smith stands here*: the game names them on
 * the day. The clothes are the trade's, and the face is the same for everyone of that trade —
 * which is what marks it as a placeholder rather than a person.
 */
export const placeholderPortrait = (role?: string): string => npcPortrait('', role);
