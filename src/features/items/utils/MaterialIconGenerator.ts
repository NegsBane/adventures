/**
 * Pictures for raw materials: ore, stone, timber, hide, wool, herbs.
 *
 * A handful of shapes, each recoloured per material, on the same 30×30 grid as the other
 * icon generators. Chosen from the name, so a material authored later gets the right shape
 * if its name says what it is — *Gold Ore* is a lump of ore, *Oak Timber* is a log — and a
 * plain chip if it says nothing the table knows.
 */

type Shape = 'ore' | 'ingot' | 'glass' | 'vial' | 'stone' | 'gem' | 'clay' | 'log' | 'hide' | 'wool' | 'feather' | 'herb' | 'string' | 'chip';

interface Look {
    shape: Shape;
    base: string;
    accent: string;
}

/** Most specific first: *Iron Ore* is ore before it is anything else. */
const LOOKS: Array<{ words: RegExp; look: Look }> = [
    /* Refined first: a *Copper Ingot* is an ingot before it is copper. */
    { words: /copper ingot/i, look: { shape: 'ingot', base: '#c8703a', accent: '#f0a774' } },
    { words: /bronze ingot/i, look: { shape: 'ingot', base: '#a8742e', accent: '#e0b46a' } },
    { words: /steel ingot/i, look: { shape: 'ingot', base: '#6f7a86', accent: '#c4ccd6' } },
    { words: /silver ingot/i, look: { shape: 'ingot', base: '#b8bec6', accent: '#ffffff' } },
    { words: /ingot|\bbars?\b/i, look: { shape: 'ingot', base: '#5e5a58', accent: '#9a9592' } },
    { words: /vial/i, look: { shape: 'vial', base: '#cfe6f2', accent: '#7fb2cc' } },
    { words: /^glass$/i, look: { shape: 'glass', base: '#bfe0ee', accent: '#ffffff' } },
    { words: /nightshade/i, look: { shape: 'herb', base: '#3a5a34', accent: '#5a2a7a' } },
    { words: /bowstring|string|sinew/i, look: { shape: 'string', base: '#d9c9a0', accent: '#8a7a50' } },
    /* Tanned, so darker and smoother than the raw hide it was. */
    { words: /^leather$/i, look: { shape: 'hide', base: '#6e4024', accent: '#3e2210' } },
    { words: /copper/i, look: { shape: 'ore', base: '#6d5a4a', accent: '#d9773a' } },
    { words: /tin/i, look: { shape: 'ore', base: '#6b6b70', accent: '#cfd3d6' } },
    { words: /iron/i, look: { shape: 'ore', base: '#5a4a44', accent: '#9e3b2a' } },
    { words: /silver/i, look: { shape: 'ore', base: '#55595e', accent: '#f2f4f7' } },
    { words: /gold/i, look: { shape: 'ore', base: '#5e5240', accent: '#f2c230' } },
    { words: /\bore\b/i, look: { shape: 'ore', base: '#5f5a55', accent: '#b0a89e' } },
    { words: /coal/i, look: { shape: 'stone', base: '#222226', accent: '#4a4a52' } },
    { words: /gem/i, look: { shape: 'gem', base: '#3c8fd0', accent: '#b8e3ff' } },
    /* A black lump with a shine on it, in the shape the clay is drawn. */
    { words: /^tar$|pitch/i, look: { shape: 'clay', base: '#1e1a17', accent: '#4a423a' } },
    { words: /clay/i, look: { shape: 'clay', base: '#b0653a', accent: '#d48a5c' } },
    { words: /stone/i, look: { shape: 'stone', base: '#8a8780', accent: '#b5b1a8' } },
    { words: /timber|wood|log/i, look: { shape: 'log', base: '#7a5230', accent: '#d9b382' } },
    { words: /hide|leather|pelt|fur/i, look: { shape: 'hide', base: '#a87a4f', accent: '#7a5232' } },
    { words: /wool/i, look: { shape: 'wool', base: '#efe9dc', accent: '#cfc6b3' } },
    { words: /feather/i, look: { shape: 'feather', base: '#e8e4da', accent: '#8a7f6a' } },
    { words: /moss/i, look: { shape: 'herb', base: '#4f8a3a', accent: '#a6d27a' } },
    { words: /feverfew|herb|root|leaf|flower/i, look: { shape: 'herb', base: '#3f7d34', accent: '#f4e04d' } }
];

const svg = (body: string): string =>
    `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

const DRAW: Record<Shape, (look: Look) => string> = {
    ore: ({ base, accent }) => svg(`
        <path d="M5 20 L8 10 L16 6 L24 10 L26 19 L18 25 L9 24 Z" fill="${base}" stroke="#2b2622" stroke-width="1"/>
        <circle cx="12" cy="13" r="2" fill="${accent}"/>
        <circle cx="19" cy="17" r="1.6" fill="${accent}"/>
        <circle cx="14" cy="20" r="1.2" fill="${accent}"/>
        <circle cx="20" cy="11" r="1" fill="${accent}"/>`),
    stone: ({ base, accent }) => svg(`
        <path d="M4 21 Q5 11 13 9 Q22 7 26 15 Q27 23 17 24 Q7 25 4 21 Z" fill="${base}" stroke="#2b2622" stroke-width="1"/>
        <path d="M9 14 Q13 11 17 12" fill="none" stroke="${accent}" stroke-width="1.2" stroke-linecap="round"/>`),
    gem: ({ base, accent }) => svg(`
        <polygon points="15,4 24,11 15,26 6,11" fill="${base}" stroke="#1d3a55" stroke-width="1"/>
        <polygon points="15,4 19,11 15,26 11,11" fill="${accent}" opacity="0.55"/>
        <line x1="6" y1="11" x2="24" y2="11" stroke="#1d3a55" stroke-width="0.8"/>`),
    clay: ({ base, accent }) => svg(`
        <ellipse cx="15" cy="18" rx="10" ry="6.5" fill="${base}" stroke="#5c2f16" stroke-width="1"/>
        <ellipse cx="15" cy="15.5" rx="7" ry="3.5" fill="${accent}"/>`),
    log: ({ base, accent }) => svg(`
        <rect x="5" y="11" width="18" height="9" rx="2" fill="${base}" stroke="#3b2412" stroke-width="1" transform="rotate(-20 15 15)"/>
        <ellipse cx="22" cy="12" rx="3.2" ry="4.6" fill="${accent}" stroke="#3b2412" stroke-width="1" transform="rotate(-20 22 12)"/>
        <ellipse cx="22" cy="12" rx="1.2" ry="1.8" fill="none" stroke="${base}" stroke-width="0.7" transform="rotate(-20 22 12)"/>`),
    hide: ({ base, accent }) => svg(`
        <path d="M8 6 Q15 9 22 6 Q24 11 26 13 Q23 17 24 24 Q15 21 6 24 Q7 17 4 13 Q6 11 8 6 Z" fill="${base}" stroke="${accent}" stroke-width="1.2"/>
        <path d="M11 13 Q15 15 19 13" fill="none" stroke="${accent}" stroke-width="0.8"/>`),
    wool: ({ base, accent }) => svg(`
        <circle cx="11" cy="16" r="5" fill="${base}" stroke="${accent}" stroke-width="1"/>
        <circle cx="18" cy="13" r="5.5" fill="${base}" stroke="${accent}" stroke-width="1"/>
        <circle cx="19" cy="20" r="4.5" fill="${base}" stroke="${accent}" stroke-width="1"/>
        <circle cx="13" cy="21" r="4" fill="${base}" stroke="${accent}" stroke-width="1"/>`),
    feather: ({ base, accent }) => svg(`
        <path d="M22 4 Q8 8 8 22 Q16 20 22 4 Z" fill="${base}" stroke="${accent}" stroke-width="1"/>
        <line x1="21" y1="6" x2="6" y2="26" stroke="${accent}" stroke-width="1.2" stroke-linecap="round"/>`),
    herb: ({ base, accent }) => svg(`
        <line x1="15" y1="26" x2="15" y2="9" stroke="#2f5a26" stroke-width="1.4"/>
        <ellipse cx="10.5" cy="16" rx="5" ry="2.4" fill="${base}" transform="rotate(30 10.5 16)"/>
        <ellipse cx="19.5" cy="14" rx="5" ry="2.4" fill="${base}" transform="rotate(-30 19.5 14)"/>
        <ellipse cx="11" cy="22" rx="4.5" ry="2.2" fill="${base}" transform="rotate(25 11 22)"/>
        <circle cx="15" cy="8" r="2.6" fill="${accent}"/>`),
    ingot: ({ base, accent }) => svg(`
        <polygon points="4,21 9,13 26,13 22,21" fill="${base}" stroke="#2b2622" stroke-width="1"/>
        <polygon points="9,13 12,9 27,9 26,13" fill="${accent}" stroke="#2b2622" stroke-width="1"/>
        <polygon points="22,21 26,13 27,9 25,18" fill="${base}" stroke="#2b2622" stroke-width="0.8" opacity="0.8"/>`),
    glass: ({ base, accent }) => svg(`
        <polygon points="5,20 12,8 25,10 24,22 11,25" fill="${base}" stroke="#4a7a8f" stroke-width="1" opacity="0.9"/>
        <path d="M10 14 L15 11 M9 19 L13 16" stroke="${accent}" stroke-width="1.4" stroke-linecap="round"/>`),
    vial: ({ base, accent }) => svg(`
        <rect x="12" y="4" width="6" height="3" rx="1" fill="#8a6a44"/>
        <path d="M12.5 7 L17.5 7 L17.5 12 Q22 15 22 20 Q22 26 15 26 Q8 26 8 20 Q8 15 12.5 12 Z" fill="${base}" stroke="#4a7a8f" stroke-width="1" opacity="0.9"/>
        <path d="M11 17 Q12 14 14 13" stroke="${accent}" stroke-width="1.2" fill="none"/>`),
    string: ({ base, accent }) => svg(`
        <ellipse cx="15" cy="15" rx="10" ry="6" fill="none" stroke="${accent}" stroke-width="2.4"/>
        <ellipse cx="15" cy="15" rx="10" ry="6" fill="none" stroke="${base}" stroke-width="1.2"/>
        <ellipse cx="15" cy="15" rx="6" ry="3.5" fill="none" stroke="${base}" stroke-width="1.2"/>`),
    chip: ({ base }) => svg(`<rect x="7" y="7" width="16" height="16" rx="3" fill="${base}" stroke="#2b2622" stroke-width="1"/>`)
};

export class MaterialIconGenerator {
    static generateMaterialSVG(name: string): string {
        const look = LOOKS.find(entry => entry.words.test(name))?.look
            ?? { shape: 'chip' as const, base: '#8a8178', accent: '#b5ada3' };
        return DRAW[look.shape](look);
    }

    static convertSVGToBase64(svgString: string): string {
        return `data:image/svg+xml;base64,${btoa(svgString)}`;
    }
}
