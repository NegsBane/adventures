/**
 * What a spell is made of.
 *
 * A spell is **a set of facets, not a special case.** The ask named the design exactly — *"a
 * fire bolt is: ranged, fire, 1D4, causes burning"* — and that sentence is the record rather
 * than a description of it.
 *
 * ## Why a vocabulary and not a list of spells
 *
 * The alternative is a `switch` on spell id with one arm per spell: twenty-four spells are
 * twenty-four behaviours to get right and twenty-four places for a bug to hide, and every new
 * one costs code. Seven composable dimensions instead give a catalogue that grows by **data** —
 * and every spell in it is resolved by one code path, drawn by one renderer, described by one
 * sentence-builder and understood by one monster AI.
 *
 * It is also the only shape that can satisfy the requirement that spells be **editable assets**,
 * like rooms and items. A vocabulary can be authored as data; a `switch` cannot.
 *
 * This module is types and pure functions. Nothing here rolls a die, reads storage or knows
 * what a turn is.
 *
 * See `docs/Magic-System-Plan.md` for the reasoning in full.
 */

import { CharacterAttributes } from '../../character-builder/types/Character';
import { Position } from '../../room-editor/types/Room';
import { MapGrid } from '../../game-map/utils/MapGrid';
import { SIGHT_RANGE } from '../../game-map/utils/Awareness';
import { MELEE_REACH, canStrike } from '../../game-map/utils/Reach';
import { parseDiceNotation, averageRoll } from '../../game-map/utils/Dice';

/**
 * What a payload is made of.
 *
 * Drives resistance, the colour it is drawn in, and — later — what happens when it lands on
 * terrain that cares (`Hazards.ts`).
 */
export type Element =
    | 'fire' | 'frost' | 'lightning' | 'acid' | 'poison'
    | 'force' | 'radiant' | 'shadow' | 'arcane';

export const ELEMENTS: Element[] = [
    'fire', 'frost', 'lightning', 'acid', 'poison',
    'force', 'radiant', 'shadow', 'arcane'
];

/** How it gets there. */
export type Delivery =
    | { kind: 'self' }
    | { kind: 'touch' }
    | { kind: 'ranged'; reach: number };

export type DeliveryKind = Delivery['kind'];

export const DELIVERY_KINDS: DeliveryKind[] = ['self', 'touch', 'ranged'];

/** What ground it covers when it arrives. */
export type Shape =
    | { kind: 'single' }
    /** Centred on the target cell. */
    | { kind: 'circle'; radius: number }
    /** Widening away from the caster. */
    | { kind: 'cone'; length: number }
    /** The flight path, and everything standing on it. */
    | { kind: 'line'; length: number }
    /** Centred on the caster. */
    | { kind: 'burst'; radius: number };

export type ShapeKind = Shape['kind'];

export const SHAPE_KINDS: ShapeKind[] = ['single', 'circle', 'cone', 'line', 'burst'];

/** What it does to whatever it covers. A spell may carry several. */
export type Effect =
    | { kind: 'damage'; dice: string; element: Element }
    | { kind: 'healing'; dice: string }
    | { kind: 'condition'; conditionId: string; rounds: number; potency?: number }
    | { kind: 'boon'; attribute: keyof CharacterAttributes; amount: number; rounds: number }
    /** A protection spell: `+amount` to saves for `rounds`, against everything or one element. */
    | { kind: 'ward'; amount: number; rounds: number; against?: Element | 'all' }
    /** Push or pull. Resolved through the shove the terrain system already owns. */
    | { kind: 'shift'; cells: number; away: boolean }
    | { kind: 'light'; radius: number; rounds: number }
    /**
     * Lift conditions. Named ones, or everything harmful when the list is absent.
     *
     * Every condition already declares how it ends — *an antidote ends it immediately* —
     * and nothing kept that promise: the only ways out were the counter running down or a
     * night’s sleep. This is what an antidote is made of.
     */
    | { kind: 'cleanse'; conditionIds?: string[] }
    /**
     * Leave the ground itself burning.
     *
     * The one payload that does not act on a **creature**. Everything else in this union
     * answers *what happens to whoever is caught*; this answers *what is true of the
     * floor afterwards*, and so it has no save — you do not dodge a fire that is still
     * there, you walk around it. That is the point of it: a wall of flame is a spell
     * whose value is the ground it denies rather than the damage it deals.
     *
     * Resolved by the caller, like `shift`, because laying terrain needs a map and
     * `castSpell` has only characters. It reports the patch and the play session lays it.
     */
    | {
        kind: 'ground';
        element: Element;
        dice: string;
        rounds: number;
        /** Laid unlit: harmless until something burning is laid beside it. */
        fuel?: boolean;
        /** Impassable while it lasts, to everybody. */
        blocks?: boolean;
    };

export type EffectKind = Effect['kind'];

export const EFFECT_KINDS: EffectKind[] = [
    'damage', 'healing', 'condition', 'boon', 'ward', 'shift', 'light', 'cleanse', 'ground'
];

/**
 * The chance to avoid what is arriving.
 *
 * Not a new mechanic: it is the **opposer half of the opposed d100 the game already rolls**,
 * with the attribute and skill chosen by what is coming at you. See `saveFor`.
 */
export interface Save {
    /** What resists it. */
    attribute: keyof CharacterAttributes;
    /** The skill that goes with it, when one does — `dodge` to dive aside. */
    skillId?: string;
    /** What succeeding buys. */
    onSuccess: 'none' | 'half' | 'shorter';
    /**
     * The armour path: the defence an ordinary attack already uses.
     *
     * Set on aimed damage, and it is what *"Armor vs ranged or attack"* means. A payload
     * carrying this is resolved by the same opposed check `resolveAttack` runs — dexterity and
     * `dodge`, with armour as the equipment bonus, and armour subtracting again from what gets
     * through — rather than by an attribute save.
     */
    armour?: boolean;
}

export type Payload = Effect & { save?: Save };

/** Which discipline casts it, so faith and study are not the same thing. */
export type SpellSkill = 'arcana' | 'religion' | 'alchemy';

export const SPELL_SKILLS: SpellSkill[] = ['arcana', 'religion', 'alchemy'];

/** Who a spell may be aimed at. Guards the obvious misclick, not the interesting one. */
export type SpellTargets = 'enemies' | 'allies' | 'anyone' | 'ground';

export const SPELL_TARGETS: SpellTargets[] = ['enemies', 'allies', 'anyone', 'ground'];

export interface Spell {
    id: string;
    name: string;
    description: string;
    skillId: SpellSkill;
    delivery: Delivery;
    shape: Shape;
    payloads: Payload[];
    /** 0 means at-will. See the note on focus below. */
    focus: number;
    targets: SpellTargets;
    /**
     * Whether this spell can be raised above power 0 — **authored**, and only ever written
     * as `false`. Absent means *if anything in it can grow*, which `canEmpower` decides from
     * the payloads. See `magic/utils/Power.ts`.
     */
    empowers?: boolean;
    /**
     * The power it is being cast at, 0–5 — **never authored**. Set on the copy `empower`
     * returns, and read by the resolver to make it harder to resist. Absent is 0.
     */
    power?: number;
}

/**
 * Casting costs nothing when it costs nothing.
 *
 * At-will spells exist to satisfy a charter line rather than to be generous: a caster who has
 * spent everything must still have something to do on their turn. A party member who can only
 * watch is the weak link the charter rules out.
 */
export const isAtWill = (spell: Spell): boolean => spell.focus <= 0;

/**
 * How far a spell reaches, in cells.
 *
 * Capped at `SIGHT_RANGE` for the same reason a bow is (`Reach.ts`): a spell that outranges
 * sight would let the party kill things that never get a turn, which is opting out of the
 * encounter system rather than being good at it.
 */
export const reachOf = (spell: Spell): number => {
    switch (spell.delivery.kind) {
        case 'self': return 0;
        case 'touch': return MELEE_REACH;
        case 'ranged': return Math.max(MELEE_REACH, Math.min(spell.delivery.reach, SIGHT_RANGE));
    }
};

/** Whether it is thrown rather than swung or spoken over yourself. */
export const isRangedSpell = (spell: Spell): boolean => reachOf(spell) > MELEE_REACH;

/** Whether it covers ground rather than one target. */
export const coversArea = (spell: Spell): boolean => spell.shape.kind !== 'single';

/**
 * Whether this spell may be aimed at this cell.
 *
 * **A `self` spell is always castable**, and that is the whole reason this function exists
 * rather than the caller asking `canStrike` directly. `canStrike` answers a question about a
 * *weapon*: it refuses `apart === 0` because you cannot stab yourself, and it refuses
 * `apart > reach`. A `self` spell has reach 0, so **every cell failed one test or the
 * other** — the caster’s own cell for being too close and everything else for being too far.
 * Thunderclap, Cone of Frost, Bless, Mass Mending, Hallowed Ground, Guiding Light and Arcane
 * Sight were all uncastable: a quarter of the catalogue, armed and then silently refusing
 * every click.
 *
 * For a `self` spell the clicked cell is a **direction, not a target** — a cone needs to know
 * which way it points and a burst does not care at all — so there is nothing to check.
 */
export const canAim = (
    grid: MapGrid,
    from: Position,
    at: Position,
    spell: Spell
): boolean => {
    if (spell.delivery.kind === 'self') return true;

    /*
     * And a touch that helps reaches the one doing the touching.
     *
     * The same hole the `self` rule closed, one kind over: `canStrike` refuses the caster's
     * own cell, so every *"on someone you can reach"* cure — Antivenom, an antidote, a healing
     * draught — could be given to anybody but yourself. A party of one, poisoned, could neither
     * drink the antidote in their pack nor cast the spell they had paid to learn, and both
     * refused the click in silence. Found in the 2026-10-07 playtest, which it killed.
     *
     * Not for a touch aimed at enemies: you still cannot lay a frost touch on yourself.
     */
    if (spell.delivery.kind === 'touch' && spell.targets !== 'enemies'
        && from.x === at.x && from.y === at.y) {
        return true;
    }

    return canStrike(grid, from, at, reachOf(spell));
};

/**
 * The cell a shape should actually be measured from the click of.
 *
 * A `self` spell shaped at a single target means *on me* — Guiding Light and Arcane Sight
 * both do — so the click is ignored rather than obeyed. Without this, casting Arcane Sight
 * by clicking a goblin would light the goblin.
 *
 * Every other combination uses the click: a cone needs it for its direction, a burst ignores
 * it inside `cellsCovered` anyway, and everything thrown is aimed by it.
 */
export const aimFor = (spell: Spell, from: Position, at: Position): Position =>
    spell.delivery.kind === 'self' && spell.shape.kind === 'single' ? from : at;

/**
 * Which save a payload allows, when the spell has not said.
 *
 * **What resists something is a fact about the thing, not about the spell that sent it** —
 * poison is fought off by a constitution nobody chose for the purpose, a blast that covers
 * ground is dived out of, and something aimed at you is defended against the way an arrow is.
 * So nearly every spell in the catalogue declares no save at all and gets the right one anyway,
 * which leaves a written save meaning *this one is unusual* — the only thing worth reading.
 *
 * ## One defence per payload
 *
 * An aimed payload takes the **armour path** and nothing else. If it also allowed a dexterity
 * save, armour would be counted twice — once to make the bolt miss and once to make it dodged —
 * and every aimed spell in the game would quietly be half as good as the number on its card.
 * That fault never announces itself. It just makes magic feel weak, and nobody can say why.
 *
 * The corollary is the honest one, and it is what makes armour a choice rather than a number
 * that only goes up: **armour buys nothing against a fireball.** Getting out from under an area
 * is a dexterity problem, and plate makes you worse at it.
 */
export const saveFor = (payload: Payload, spell: Spell): Save | null => {
    if (payload.save) return payload.save;

    switch (payload.kind) {
        /*
         * Nobody dodges a mercy — and nobody dodges the floor.
         *
         * `ground` is in this group for a different reason from the rest of it. It
         * changes the map rather than the creature, so there is nothing to resist at the
         * moment it is cast; what it does to anyone standing in it later is a separate
         * question the terrain asks every round, and the answer to that one is to walk
         * out of it, which is a decision rather than a roll.
         */
        case 'healing':
        case 'boon':
        case 'ward':
        case 'light':
        case 'cleanse':
        case 'ground':
            return null;

        case 'damage':
            /* Aimed: the defence an attack already gets. Covering ground: dive aside. */
            return coversArea(spell)
                ? { attribute: 'dexterity', skillId: 'dodge', onSuccess: 'half' }
                : { attribute: 'dexterity', skillId: 'dodge', onSuccess: 'none', armour: true };

        case 'shift':
            /* Bracing against being moved. */
            return { attribute: 'strength', skillId: 'athletics', onSuccess: 'none' };

        case 'condition':
            return saveForCondition(payload.conditionId);
    }
};

/**
 * What resists a condition, by what kind of thing it is.
 *
 * Keyed off the condition id rather than a table on the condition record, because conditions
 * are Step 4 and this has to be right before they exist. When they do, this reads the record
 * instead and the ids below become its defaults.
 */
const saveForCondition = (conditionId: string): Save => {
    /* Anything that has to get inside you. */
    if (/poison|disease|venom|rot|acid|sicken/i.test(conditionId)) {
        return { attribute: 'constitution', skillId: 'survival', onSuccess: 'none' };
    }

    /* Anything that argues with your mind. */
    if (/paralys|fear|frighten|terror|dread|charm|sleep|confus|blind|madness/i.test(conditionId)) {
        return { attribute: 'intuition', skillId: 'insight', onSuccess: 'none' };
    }

    /* Anything that holds you still: shrugged out of early rather than avoided. */
    if (/frozen|entangl|web|held|grapple|bound|slow/i.test(conditionId)) {
        return { attribute: 'strength', skillId: 'athletics', onSuccess: 'shorter' };
    }

    /* Burning, bleeding and the rest: endured. */
    return { attribute: 'constitution', skillId: 'survival', onSuccess: 'half' };
};

/**
 * Whether a payload helps its target.
 *
 * Used to decide whether a save applies at all, and later to keep an area spell from asking a
 * healed ally to dodge the healing.
 */
export const isKindness = (payload: Payload): boolean =>
    payload.kind === 'healing'
    || payload.kind === 'ward'
    || payload.kind === 'light'
    || payload.kind === 'cleanse'
    || (payload.kind === 'boon' && payload.amount >= 0);

/**
 * Whether a spell is for using rather than for fighting: a heal, a ward, a light, a cleansing,
 * a boon, or moving somebody — and nothing in it that hurts.
 *
 * Out of a fight these are the only spells the actions card offers. A fireball in a market
 * square has nothing to be aimed at but the market, and a row of them was most of what the
 * card held between fights. In a fight every spell is offered again.
 */
export const isUtilitySpell = (spell: Spell): boolean =>
    spell.targets !== 'enemies'
    && spell.payloads.length > 0
    && spell.payloads.every(payload => isKindness(payload) || payload.kind === 'shift');

/**
 * The mean of a payload's dice, for previews and for sanity checks.
 *
 * Zero for anything that does not roll. Deliberately *not* how much the payload will do — that
 * is a fight, and fights are not previewable (`Dice.ts`).
 */
export const averageEffect = (payload: Payload): number => {
    if (payload.kind !== 'damage' && payload.kind !== 'healing') return 0;
    const dice = parseDiceNotation(payload.dice);
    return dice ? averageRoll(dice) : 0;
};

/**
 * Everything wrong with a spell, in the words a person would use.
 *
 * Returned as a list rather than thrown, because the caller is a form: a spell with three
 * problems should show three, not the first. An empty list means it will work.
 *
 * The important one is the dice. A malformed `1d`, `4d`, `2x6` parses as nothing, and a payload
 * whose dice do not parse does **nothing at all** when cast — silently, in the middle of a
 * fight, several hours after it was authored. Refusing it at save time is the whole point of
 * having this.
 */
export const spellProblems = (spell: Spell): string[] => {
    const problems: string[] = [];

    if (spell.name.trim() === '') problems.push('It needs a name.');
    if (spell.id.trim() === '') problems.push('It needs an id.');
    if (spell.payloads.length === 0) {
        problems.push('It does nothing — add at least one effect.');
    }
    if (spell.focus < 0) problems.push('Focus cannot be negative.');

    spell.payloads.forEach((payload, index) => {
        const which = `Effect ${index + 1}`;

        if ((payload.kind === 'damage' || payload.kind === 'healing')
            && !parseDiceNotation(payload.dice)) {
            problems.push(`${which}: "${payload.dice}" is not dice — try 1d6, 2d8+1.`);
        }

        if (payload.kind === 'condition' && payload.conditionId.trim() === '') {
            problems.push(`${which}: choose a condition.`);
        }

        if (payload.kind === 'condition' && payload.rounds < 1) {
            problems.push(`${which}: a condition has to last at least a round.`);
        }
    });

    /* A self-delivered spell that covers one cell only ever hits the caster. Usually a slip. */
    if (spell.delivery.kind === 'self' && spell.shape.kind === 'single'
        && spell.targets === 'enemies') {
        problems.push('Cast on yourself, shaped at one target, aimed at enemies — pick two.');
    }

    return problems;
};
