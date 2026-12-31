/**
 * What an action looks like as a button you can fit six of across a sidebar.
 *
 * Three kinds of thing end up on the Actions card and each already has, or now has, its own
 * way of being drawn. This file's whole job is to give them one shape so the card does not
 * need three.
 *
 * * **Items** — `items/utils/ItemIconService.ts`, which has generated SVG for the catalogue
 *   since long before the Actions card existed: a bow looks like a bow, a potion like a
 *   potion. The first version of this file had a table of Unicode glyphs instead, which was
 *   a second answer to a solved question and a worse one.
 * * **Spells** — `magic/utils/SpellIconGenerator.ts`, written to match: colour from the
 *   element, form from the shape or from what the spell does.
 * * **Skill uses** — below. The shape says what is being attempted and a letter in the
 *   corner says which skill is attempting it, which is what was asked for: *a magnifying
 *   glass with a "P" in its upper right for perception*.
 *
 * The letter matters more than it looks. The same use is offered once per skill that could
 * try it — `Search it · Perception` and `Search it · Investigation` are two buttons — so
 * without it the Try row is a line of identical squares.
 */

import { Item } from '../../items/types/Item';
import { Spell } from '../../magic/types/Spell';
import { ItemIconService } from '../../items/utils/ItemIconService';
import { spellIcon } from '../../magic/utils/SpellIconGenerator';
import { SkillUse, skillUseById } from './SkillUses';

/** One button's face. */
export interface ActionIcon {
    /** A picture, which by now is nearly always what happens. */
    image?: string;
    /** A character, for anything with no picture to give. */
    glyph: string;
    /** The first letters of a word for the corner — which skill, for a Try button. */
    corner?: string;
}

/**
 * The face for a thing you are carrying.
 *
 * Straight through to the catalogue's own service, which already prefers an uploaded image
 * over a generated one. The fallback glyph is only reached for a category the generators do
 * not cover, and it is the item's initial rather than a guessed pictogram — a letter that is
 * definitely right beats a symbol that might be wrong.
 */
export const iconForItem = (item: Item): ActionIcon => ({
    image: ItemIconService.getItemIcon(item),
    glyph: item.name.charAt(0).toUpperCase()
});

/** The face for a spell — see `SpellIconGenerator`. */
export const iconForSpell = (spell: Spell): ActionIcon => ({
    image: spellIcon(spell),
    glyph: '✦'
});

/* ---- Things you try ---------------------------------------------------- */

const STROKE = '#c9d1e0';

const glass = `
    <circle cx="14" cy="13" r="8" fill="none" stroke="${STROKE}" stroke-width="2.5" />
    <line x1="19" y1="19" x2="27" y2="27" stroke="${STROKE}" stroke-width="3"
        stroke-linecap="round" />`;

/** Animal tracks: two pairs of pads walking away up the tile. Asked for by name. */
const tracks = `
    <ellipse cx="11" cy="24" rx="3" ry="4" fill="${STROKE}" />
    <ellipse cx="20" cy="19" rx="3" ry="4" fill="${STROKE}" />
    <ellipse cx="11" cy="13" rx="3" ry="4" fill="${STROKE}" opacity="0.65" />
    <ellipse cx="20" cy="8" rx="3" ry="4" fill="${STROKE}" opacity="0.4" />`;

/** A cross and a phial: field medicine. */
const physic = `
    <rect x="13" y="4" width="6" height="18" rx="1.5" fill="${STROKE}" />
    <rect x="7" y="10" width="18" height="6" rx="1.5" fill="${STROKE}" />
    <path d="M11 26 h10" stroke="${STROKE}" stroke-width="2.5" stroke-linecap="round" />`;

/** The tension coming out of a trap: a spring, and the pin drawn from it. */
const tension = `
    <path d="M7 24 q4 -5 8 0 q4 -5 8 0" fill="none" stroke="${STROKE}" stroke-width="2.5"
        stroke-linecap="round" />
    <line x1="21" y1="14" x2="27" y2="6" stroke="${STROKE}" stroke-width="2.5"
        stroke-linecap="round" />
    <circle cx="27" cy="5" r="2.5" fill="${STROKE}" />`;

/** A bar under an edge, and the block it is lifting. */
const lever = `
    <rect x="4" y="20" width="24" height="5" rx="1" fill="${STROKE}" opacity="0.45" />
    <line x1="5" y1="25" x2="27" y2="9" stroke="${STROKE}" stroke-width="3"
        stroke-linecap="round" />
    <circle cx="14" cy="18" r="2.5" fill="${STROKE}" />`;

/** A lock that somebody goes at with a bar: broken across, not opened. */
const wrench = `
    <rect x="5" y="15" width="14" height="12" rx="2" fill="none" stroke="${STROKE}" stroke-width="2.5" />
    <path d="M8 15 v-4 a4 4 0 0 1 7 -2" fill="none" stroke="${STROKE}" stroke-width="2.5" stroke-linecap="round" />
    <path d="M10 24 l5 -6 M27 5 l-9 11" fill="none" stroke="${STROKE}" stroke-width="3" stroke-linecap="round" />`;

/** A shout: a mouth open, and the noise leaving it. */
const shout = `
    <path d="M6 10 L16 6 L16 26 L6 22 Z" fill="${STROKE}" />
    <path d="M20 10 q4 6 0 12" fill="none" stroke="${STROKE}" stroke-width="2.5"
        stroke-linecap="round" />
    <path d="M25 6 q6 10 0 20" fill="none" stroke="${STROKE}" stroke-width="2"
        stroke-linecap="round" opacity="0.6" />`;

/** A hand held out flat: talking somebody down. */
const steady = `
    <path d="M10 27 v-9 a2 2 0 0 1 4 0 v-8 a2 2 0 0 1 4 0 v8 a2 2 0 0 1 4 0 v9"
        fill="none" stroke="${STROKE}" stroke-width="2.5" stroke-linejoin="round" />
    <path d="M7 15 q-2 8 3 12" fill="none" stroke="${STROKE}" stroke-width="2.5"
        stroke-linecap="round" />`;

/** A shackle, broken open. */
const broken = `
    <path d="M16 20 a7 7 0 1 1 7 -7" fill="none" stroke="${STROKE}" stroke-width="3"
        stroke-linecap="round" />
    <line x1="6" y1="26" x2="26" y2="20" stroke="${STROKE}" stroke-width="2.5"
        stroke-linecap="round" />`;

/**
 * A padlock with a pick in it.
 *
 * Deliberately not the same shackle as `broken` above: that one is *coming off somebody*,
 * and this is a lock being opened on purpose by a thin piece of wire. Two pictures of a
 * shackle would be exactly the fault the note on `USE_ART` records — the icon test counts
 * distinct pictures against uses and would have said so anyway.
 */
const picks = `
    <rect x="9" y="15" width="14" height="12" rx="2" fill="none" stroke="${STROKE}"
        stroke-width="2.5" />
    <path d="M12 15 v-4 a4 4 0 0 1 8 0 v4" fill="none" stroke="${STROKE}"
        stroke-width="2.5" stroke-linecap="round" />
    <path d="M4 25 l8 -4" fill="none" stroke="${STROKE}" stroke-width="2"
        stroke-linecap="round" />
    <circle cx="16" cy="21" r="1.6" fill="${STROKE}" />`;

/** Marks cut into a surface, which is what a decipher is looking at. */
const marks = `
    <rect x="6" y="5" width="20" height="22" rx="2" fill="none" stroke="${STROKE}"
        stroke-width="2.5" />
    <path d="M10 11 l4 5 l-4 5" fill="none" stroke="${STROKE}" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" />
    <line x1="17" y1="12" x2="22" y2="12" stroke="${STROKE}" stroke-width="2" />
    <line x1="17" y1="17" x2="22" y2="17" stroke="${STROKE}" stroke-width="2" />
    <line x1="17" y1="22" x2="20" y2="22" stroke="${STROKE}" stroke-width="2" />`;

/**
 * A picture for each thing you can try, **by what it is** rather than by what it does.
 *
 * Keyed on the use's id. The first version keyed on `outcome.kind` and argued that the
 * outcome was the closed half of a skill use, so a new entry in `SkillUses.ts` would get a
 * sensible picture for free. That argument was wrong in a way a moment's counting would have
 * caught: there are **nine uses and seven outcome kinds**, so two pairs already collided —
 * `search` and `decipher` are both `reveal`, `steady_nerves` and `free_them` are both
 * `cleanse` — and four more kinds had no entry at all and fell through to the magnifying
 * glass. Seven of the nine buttons came out as a magnifying glass. Reported as exactly that.
 *
 * The outcome is what a success *does to the world*; the id is what the **player is
 * choosing**, and a button is a choice. So this is keyed on the choice, and `OUTCOME_ART`
 * below survives as the fallback for a use somebody adds without drawing anything.
 */
const USE_ART: Record<string, string> = {
    disarm_trap: tension,
    pick_lock: picks,
    force_way: lever,
    break_lock: wrench,
    search: glass,
    cow: shout,
    tend: physic,
    steady_nerves: steady,
    free_them: broken,
    decipher: marks,
    read_ground: tracks
};

/**
 * And a picture per outcome, for anything not drawn above.
 *
 * Deliberately kept: a use added to the table without art still gets something better than a
 * question mark, chosen by what its success does. It is the floor, not the rule.
 */
const OUTCOME_ART: Record<string, string> = {
    disarm: tension,
    work: lever,
    reveal: glass,
    scout: tracks,
    mend: physic,
    cleanse: broken,
    afflict: shout
};

const asDataUrl = (svg: string): string => {
    const document = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"
        viewBox="0 0 32 32">${svg}</svg>`;

    try {
        return `data:image/svg+xml;base64,${btoa(document)}`;
    } catch {
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(document)}`;
    }
};

const cache = new Map<string, string>();

export const iconForUse = (
    use: { id: string; outcome?: SkillUse['outcome'] },
    skillName?: string
): ActionIcon => {
    const kind = (use.outcome ?? skillUseById(use.id)?.outcome)?.kind;

    let drawn = cache.get(use.id);
    if (!drawn) {
        drawn = asDataUrl(
            USE_ART[use.id] ?? (kind ? OUTCOME_ART[kind] : undefined) ?? glass);
        cache.set(use.id, drawn);
    }

    return {
        image: drawn,
        glyph: '?',
        /* Three letters of the skill. One alone, on a button, says that there is a key for it. */
        corner: skillName?.slice(0, 3)
    };
};

/* ---- Shove --------------------------------------------------------------- */

/** A push: an arrow driving into a block, and the block leaning away from it. */
const push = `
    <path d="M4 16 h11" stroke="${STROKE}" stroke-width="3" stroke-linecap="round" />
    <path d="M10 10 l6 6 l-6 6" fill="none" stroke="${STROKE}" stroke-width="3"
        stroke-linecap="round" stroke-linejoin="round" />
    <rect x="19" y="7" width="9" height="18" rx="1.5" fill="${STROKE}" opacity="0.55"
        transform="rotate(8 23.5 16)" />`;

/**
 * The face for a shove.
 *
 * On the Try card with the skills because it is the same sort of thing — something done to
 * whatever is beside you rather than an item or a spell. No corner letter: a shove rolls no
 * skill, and a letter would claim one.
 */
export const iconForShove = (): ActionIcon => {
    let drawn = cache.get('shove');
    if (!drawn) {
        drawn = asDataUrl(push);
        cache.set('shove', drawn);
    }
    return { image: drawn, glyph: '⇥' };
};
