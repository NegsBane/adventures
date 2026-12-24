/**
 * A picture for every spell, drawn from what the spell actually does.
 *
 * The item catalogue has had generated SVG icons since long before this — a bow looks like a
 * bow, a potion like a potion (`items/utils/ItemIconService.ts`). Spells never did, so the
 * Actions card showed them as a single character where an item showed a drawing. This is the
 * matching half.
 *
 * ## Derived, not drawn
 *
 * Fifty-five spells ship and the catalogue is the player's to edit, so an authored picture per
 * spell is a picture per spell somebody has to make, plus one more for every spell anybody
 * ever writes. Instead each icon is built from two facts the spell already carries:
 *
 * * its **element** decides the colour, from the same palette `.spell-mark` uses on the map —
 *   so the button and the cell the spell lands on are the same orange;
 * * its **shape** decides the form: a bolt is a dart, a burst is a ring of petals, a circle a
 *   filled ring, a cone a wedge, a line a beam. Only a spell that reaches nobody but the
 *   caster gets the ward.
 *
 * Which means the icon is legible before it is recognisable. A player who has never seen a
 * spell can still read *an orange thing that covers an area* off the button, and that is more
 * than a name in a five-character space would have told them.
 *
 * ## Why a data URL rather than a component
 *
 * So it drops into the same `<img src>` the item icons use, and the Actions card does not need
 * two ways to draw a button. `ItemIconService` settled that shape; this follows it.
 */

import { Element, Shape, Spell } from '../types/Spell';
import { elementOf } from './Glyphs';

/**
 * One colour per element.
 *
 * The same nine as `.spell-mark` in `Panels.css`, and the note there is the reason they are
 * these nine: red is a landed blow and pale grey is a miss, so fire is orange and nothing
 * here is grey. Duplicated as hex because an SVG cannot read a stylesheet, and held next to
 * a comment saying where the other copy is.
 */
export const ELEMENT_COLOURS: Record<Element, string> = {
    fire: '#ff9a3c',
    frost: '#86d8ff',
    lightning: '#ffe066',
    acid: '#a4e05a',
    poison: '#9fd86b',
    force: '#d3b4ff',
    radiant: '#fff3c4',
    shadow: '#9a86c9',
    arcane: '#7fd1ff'
};

/** Everything is drawn in a 32×32 box, like the item icons. */
const BOX = 32;

const bolt = (colour: string): string => `
    <line x1="6" y1="26" x2="24" y2="8" stroke="${colour}" stroke-width="3"
        stroke-linecap="round" />
    <path d="M24 8 L18 9 L23 14 Z" fill="${colour}" />
    <circle cx="25" cy="7" r="3" fill="${colour}" opacity="0.5" />`;

const burst = (colour: string): string => `
    <circle cx="16" cy="16" r="5" fill="${colour}" />
    ${[0, 45, 90, 135, 180, 225, 270, 315].map(angle => {
        const radians = (angle * Math.PI) / 180;
        return `<line x1="${16 + Math.cos(radians) * 8}" y1="${16 + Math.sin(radians) * 8}"
            x2="${16 + Math.cos(radians) * 13}" y2="${16 + Math.sin(radians) * 13}"
            stroke="${colour}" stroke-width="2.5" stroke-linecap="round" />`;
    }).join('')}`;

const cone = (colour: string): string => `
    <path d="M5 16 L27 5 L27 27 Z" fill="${colour}" opacity="0.45" />
    <path d="M5 16 L27 5 L27 27 Z" fill="none" stroke="${colour}" stroke-width="2"
        stroke-linejoin="round" />`;

const beam = (colour: string): string => `
    <rect x="4" y="13" width="24" height="6" rx="3" fill="${colour}" opacity="0.5" />
    <rect x="4" y="15" width="24" height="2" fill="${colour}" />`;

const ring = (colour: string): string => `
    <circle cx="16" cy="16" r="11" fill="${colour}" opacity="0.3" />
    <circle cx="16" cy="16" r="11" fill="none" stroke="${colour}" stroke-width="2.5" />
    <circle cx="16" cy="16" r="3" fill="${colour}" />`;

const cross = (colour: string): string => `
    <rect x="13" y="5" width="6" height="22" rx="2" fill="${colour}" />
    <rect x="5" y="13" width="22" height="6" rx="2" fill="${colour}" />`;

const chevron = (colour: string): string => `
    <path d="M6 20 L16 9 L26 20" fill="none" stroke="${colour}" stroke-width="3.5"
        stroke-linecap="round" stroke-linejoin="round" />
    <path d="M6 26 L16 15 L26 26" fill="none" stroke="${colour}" stroke-width="2.5"
        stroke-linecap="round" stroke-linejoin="round" opacity="0.5" />`;

const shackle = (colour: string): string => `
    <circle cx="16" cy="16" r="9" fill="none" stroke="${colour}" stroke-width="3" />
    <line x1="9" y1="23" x2="23" y2="9" stroke="${colour}" stroke-width="3"
        stroke-linecap="round" />`;

const sun = (colour: string): string => `
    <circle cx="16" cy="16" r="6" fill="${colour}" />
    <circle cx="16" cy="16" r="10.5" fill="none" stroke="${colour}" stroke-width="2"
        stroke-dasharray="2 4" />`;

const ward = (colour: string): string => `
    <circle cx="16" cy="16" r="11" fill="none" stroke="${colour}" stroke-width="2.5"
        stroke-dasharray="4 3" />
    <circle cx="16" cy="16" r="4" fill="${colour}" />`;

/**
 * The form an icon takes, keyed by the spell's **shape**.
 *
 * Every member of the `Shape` union, which is why there is no `self` here: *self* is a
 * `delivery`, not a shape, and it is handled a line below. A table rather than a `switch`
 * for the usual reason, and the fallback keeps a spell drawable if the union ever grows.
 *
 * `circle` and `burst` are told apart deliberately. Both cover ground, and the difference
 * is what a player needs from the button: a burst goes off where you put it, a circle sits
 * there. One throws petals outward, the other is a filled ring.
 */
const FORMS: Record<string, (colour: string) => string> = {
    single: bolt,
    circle: ring,
    burst,
    cone,
    line: beam
};

/**
 * What a spell that deals no damage looks like, from what it *does* instead.
 *
 * The reason this exists is a measurement: keyed on element and shape alone, **17 of the 55
 * shipped spells wore the same icon** — every `single` spell with no damage payload, because
 * `elementOf` quite correctly calls those arcane. Mending Touch, Stilling Word, Bless and
 * Serpent Venom are not the same spell and should not be the same button.
 *
 * And the split is the one a player actually wants. Choosing between spells, *does this heal
 * or does it curse* is the first question and *is it arcane* is nowhere near it. A damaging
 * spell keeps its shape, because for those the ground covered is the decision.
 */
const PAYLOAD_FORMS: Record<string, (colour: string) => string> = {
    healing: cross,
    cleanse: cross,
    boon: chevron,
    ward: chevron,
    condition: shackle,
    light: sun
};

const formFor = (spell: Spell): ((colour: string) => string) => {
    /*
     * The **shape** decides it, even when the spell is cast on yourself.
     *
     * The first version returned a ward for every `self` delivery, and measuring the book
     * said that was eighteen spells of fifty-five wearing one icon: `Concussion`,
     * `Winter Gust` and `Storm Breath` are all cast on yourself and none of them is a
     * ward — they are a burst, a cone and a line that happen to start where you stand, and
     * the ground they cover is the thing a player is choosing between.
     *
     * So the ward is kept for the case it actually describes: a spell whose shape is
     * `single` and whose target is yourself, which reaches nobody else at all.
     */
    if (spell.delivery.kind === 'self' && spell.shape.kind === 'single') return ward;

    /*
     * A spell that throws nothing is drawn by what it does, not by where it lands.
     *
     * Only when there is no `damage` payload at all: a fireball that also blinds is a
     * fireball, and its shape is what the player is aiming.
     */
    if (!spell.payloads.some(one => one.kind === 'damage')) {
        const doing = spell.payloads.map(one => PAYLOAD_FORMS[one.kind]).find(Boolean);
        if (doing) return doing;
    }

    return FORMS[(spell.shape as Shape).kind] ?? bolt;
};

/**
 * The same encoding `ItemIconService` uses, and the same fallback.
 *
 * `btoa` is the compact form and throws on anything outside Latin-1; the percent-encoded
 * version always works. Nothing here emits a non-ASCII character, but the guard costs a line
 * and the alternative is an icon that vanishes the first time somebody names a colour oddly.
 */
const asDataUrl = (svg: string): string => {
    const document = `<svg xmlns="http://www.w3.org/2000/svg" width="${BOX}" height="${BOX}"
        viewBox="0 0 ${BOX} ${BOX}">${svg}</svg>`;

    try {
        return `data:image/svg+xml;base64,${btoa(document)}`;
    } catch {
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(document)}`;
    }
};

const cache = new Map<string, string>();

/** A picture for this spell, as something an `<img>` can take. */
export const spellIcon = (spell: Spell): string => {
    const held = cache.get(spell.id);
    if (held) return held;

    const element = elementOf(spell.payloads);
    const colour = ELEMENT_COLOURS[element] ?? ELEMENT_COLOURS.arcane;
    const drawn = asDataUrl(formFor(spell)(colour));

    cache.set(spell.id, drawn);
    return drawn;
};
