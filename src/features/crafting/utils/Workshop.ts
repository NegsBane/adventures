/**
 * Making things that are not food: materials, weapons, armour.
 *
 * The kitchen's loop (`Kitchen.ts`) with two differences the request asked for.
 *
 * - **Quantities.** A greatsword takes more iron than a dagger, so an ingredient is a name and
 *   a count rather than one of each.
 * - **Tools that are kept.** An anvil, a hammer, tongs: they have to be in somebody's pack, or
 *   in somebody's hands, and they are never used up — but for a crude tool, which wears with
 *   each attempt it is used in and breaks when its uses run out (`items/utils/Wear.ts`).
 *
 * The tier is still *how many things go into it* — every distinct material and every tool —
 * and it still sets how hard the work is.
 *
 * ## Failure, and a fine piece
 *
 * As in the kitchen, a failure spoils one unit of one material and keeps the rest; tools are
 * never lost. A roll well clear of what was needed makes an **Uncommon** piece, where the
 * catalogue has one — the finer versions `items/utils/Tiers.ts` derives for every plain weapon
 * and piece of armour.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import {
    performDifficultyCheck, createEnhancedCharacterParticipant, describeRoll, CHECK_STEP
} from '../../character-builder/utils/SkillCheckSystem';
import { addToInventory, removeFromInventory } from '../../character-builder/utils/EquipmentManager';
import { variantId } from '../../items/utils/Tiers';
import { wearOne, wearsOut } from '../../items/utils/Wear';
import { Blueprint, ToolRole, TOOL_ROLES, Workplaces } from '../data/Smithy';
import { oneOf } from '../../../shared/utils/Words';

/** A roll this far past what was needed makes an Uncommon piece. Five points, twenty-five on the die. */
export const FINER_MARGIN = 5 * CHECK_STEP;

export interface Holding {
    holder: Character;
    item: Item;
    quantity: number;
}

/** What the party carries in their packs, by item name, with who has it. Tools in hand are `toolsOf`. */
export const stockOf = (party: Character[], items: Item[]): Map<string, Holding[]> => {
    const byId = new Map(items.map(item => [item.id, item]));
    const stock = new Map<string, Holding[]>();
    for (const holder of party) {
        for (const entry of holder.inventory?.items ?? []) {
            const item = byId.get(entry.itemId);
            if (!item || entry.quantity <= 0) continue;
            stock.set(item.name, [...(stock.get(item.name) ?? []), { holder, item, quantity: entry.quantity }]);
        }
    }
    return stock;
};

export const countOf = (stock: Map<string, Holding[]>, name: string): number =>
    (stock.get(name) ?? []).reduce((total, one) => total + one.quantity, 0);

/**
 * Who has a tool that fills this role, carried or in hand, and which it is. A station that somebody
 * has built comes first: it is the best there is, and nothing wears out on it.
 */
export const toolFor = (
    role: ToolRole,
    party: Character[],
    items: Item[]
): { name: string; holder: Character } | null => {
    const placed = party.find(one => (one as Workplaces).stations?.[role]);
    if (placed) return { name: (placed as Workplaces).stations![role]!, holder: placed };
    const byId = new Map(items.map(item => [item.id, item]));
    for (const name of TOOL_ROLES[role].items) {
        for (const holder of party) {
            const carried = (holder.inventory?.items ?? [])
                .some(entry => entry.quantity > 0 && byId.get(entry.itemId)?.name === name);
            const held = Object.values(holder.equipment ?? {})
                .some(id => id && byId.get(id)?.name === name);
            if (carried || held) return { name, holder };
        }
    }
    return null;
};

/**
 * The tools that fill a role, split for a recipe to list: the proper ones, and the crude stand-in
 * (`items/utils/Wear.ts`) when the role has one. The stand-in matters to a party with nothing,
 * because it is made from gathered things alone with no tools, so a recipe that only named the
 * proper tool hid the one it could make today.
 */
export const toolOptions = (role: ToolRole, items: Item[]): { proper: string[]; crude: Item | null } => {
    const named = (name: string) => items.find(item => item.name === name);
    const names = TOOL_ROLES[role].items;
    const crude = names.map(named).find(item => wearsOut(item)) ?? null;
    return { proper: names.filter(name => !wearsOut(named(name))), crude };
};

/** How many things go into it: every distinct material and every tool. */
export const blueprintTier = (blueprint: Blueprint): number =>
    blueprint.consumes.length + blueprint.tools.length;

/** 5 for one thing, 2 more for each after: a seven-part suit of plate is 17. */
export const craftDifficulty = (tier: number): number => 3 + 2 * tier;

export interface Shortfall {
    materials: Array<{ item: string; need: number; have: number }>;
    tools: ToolRole[];
}

export const shortfallFor = (blueprint: Blueprint, party: Character[], items: Item[]): Shortfall => {
    const stock = stockOf(party, items);
    return {
        materials: blueprint.consumes
            .map(one => ({ item: one.item, need: one.count, have: countOf(stock, one.item) }))
            .filter(one => one.have < one.need),
        tools: blueprint.tools.filter(role => !toolFor(role, party, items))
    };
};

export const canMake = (blueprint: Blueprint, party: Character[], items: Item[]): boolean => {
    const short = shortfallFor(blueprint, party, items);
    return short.materials.length === 0 && short.tools.length === 0;
};

/** The whole shortfall in words: *2 × Iron ingots / Bars, an anvil*. */
export const describeShortfall = (short: Shortfall): string =>
    [
        ...short.materials.map(one => `${one.need - one.have} × ${one.item}`),
        ...short.tools.map(role => TOOL_ROLES[role].label.toLowerCase())
    ].join(', ');

const participantFor = (who: Character, blueprint: Blueprint, items: Item[]) =>
    createEnhancedCharacterParticipant(
        who, SKILLS[blueprint.skill]?.attribute ?? 'dexterity', blueprint.skill, 0, 0, items);

/** The chance of getting it right, 0 to 1 — the d100 arithmetic of `rollAgainst`, counted. */
export const craftChance = (who: Character, blueprint: Blueprint, items: Item[]): number => {
    const participant = participantFor(who, blueprint, items);
    const bonus = participant.attribute + (participant.skillLevel ?? 0)
        + (participant.untrainedPenalty ?? 0) + (participant.weightPenalty ?? 0);
    const added = Math.round(bonus * CHECK_STEP);
    const needed = Math.round(craftDifficulty(blueprintTier(blueprint)) * CHECK_STEP);
    return Math.max(0, Math.min(100, 101 - Math.max(1, needed - added))) / 100;
};

export interface Making {
    ok: boolean;
    succeeded: boolean;
    /** Everybody whose record changed, the crafter last. */
    changed: Character[];
    entry: string;
    made?: Item;
    /** A cart the party now owns, by conveyance id, when that is what was made. */
    conveyance?: string;
    spoiled?: string;
    /** Crude tools that broke on this attempt, by name (`items/utils/Wear.ts`). */
    broke?: string[];
    progress: string[];
}

/**
 * Try to make it. Materials come from the crafter first and then from whoever else has them;
 * what is made goes to the crafter. Nothing passed in is changed.
 */
export const make = (options: {
    crafter: Character;
    party: Character[];
    blueprint: Blueprint;
    items: Item[];
    roll?: () => number;
}): Making => {
    const { blueprint, items, roll = Math.random } = options;

    const everyone = options.party.some(one => one.id === options.crafter.id)
        ? options.party.map(one => (one.id === options.crafter.id ? options.crafter : one))
        : [options.crafter, ...options.party];

    const short = shortfallFor(blueprint, everyone, items);
    if (short.materials.length > 0 || short.tools.length > 0) {
        return { ok: false, succeeded: false, changed: [], progress: [], entry: `Still needed: ${describeShortfall(short)}.` };
    }

    /* A cart is owned by the party rather than carried, so there is no item to look for. */
    const plain = items.find(item => item.name === blueprint.name && !item.id.includes('~'));
    if (!plain && !blueprint.conveyance) {
        return { ok: false, succeeded: false, changed: [], progress: [], entry: `There is nothing called ${blueprint.name} to make.` };
    }

    const crafter: Character = {
        ...options.crafter,
        skills: Object.fromEntries(
            Object.entries(options.crafter.skills ?? {}).map(([id, skill]) => [id, { ...skill }]))
    };

    const check = performDifficultyCheck({
        checker: participantFor(crafter, blueprint, items),
        difficulty: craftDifficulty(blueprintTier(blueprint)),
        description: `Making ${blueprint.name}`,
        character: crafter,
        rollFn: roll
    });

    const working = new Map(everyone.map(one => [one.id, one]));
    working.set(crafter.id, crafter);
    const stock = stockOf(everyone, items);

    /* Take `count` of a material, the crafter's own first. */
    const takeAway = (name: string, count: number): void => {
        let left = count;
        const holdings = [...(stock.get(name) ?? [])]
            .sort((a, b) => Number(b.holder.id === crafter.id) - Number(a.holder.id === crafter.id));
        for (const holding of holdings) {
            if (left <= 0) break;
            const from = Math.min(left, holding.quantity);
            const holder = working.get(holding.holder.id);
            if (!holder) continue;
            working.set(holder.id, removeFromInventory(holder, holding.item.id, from));
            left -= from;
        }
    };

    let made: Item | undefined;
    let spoiled: string | undefined;

    if (check.success && blueprint.conveyance) {
        blueprint.consumes.forEach(one => takeAway(one.item, one.count));
    } else if (check.success && plain) {
        blueprint.consumes.forEach(one => takeAway(one.item, one.count));
        const finer = check.rolled.margin >= FINER_MARGIN
            ? items.find(item => item.id === variantId(plain.id, 'uncommon'))
            : undefined;
        made = finer ?? plain;
        working.set(crafter.id, addToInventory(working.get(crafter.id) ?? crafter, made.id, 1));
    } else {
        const pick = blueprint.consumes[Math.min(
            blueprint.consumes.length - 1, Math.floor(roll() * blueprint.consumes.length))];
        spoiled = pick?.item;
        if (spoiled) takeAway(spoiled, 1);
    }

    /*
     * And each crude tool it was made with wears, success or not (`items/utils/Wear.ts`). Only
     * a crude tool is ever taken when nothing better is to hand, and one that fills two roles
     * (a stone hammer is a mallet too) wears once.
     */
    const broke: string[] = [];
    const worn = new Set<string>();
    blueprint.tools.forEach(role => {
        /* What was to hand before: not the hammer just made, if a hammer was what it made. */
        const tool = toolFor(role, everyone, items);
        const item = tool ? items.find(one => one.name === tool.name) : undefined;
        if (!tool || !wearsOut(item) || worn.has(`${tool.holder.id}:${tool.name}`)) return;
        worn.add(`${tool.holder.id}:${tool.name}`);
        const holder = working.get(tool.holder.id) ?? tool.holder;
        const result = wearOne(holder, item!);
        working.set(holder.id, result.who);
        if (result.broke) broke.push(tool.name);
    });

    const changed = everyone
        .filter(one => one.id !== crafter.id && working.get(one.id) !== one)
        .map(one => working.get(one.id) as Character);
    changed.push(working.get(crafter.id) as Character);

    const arithmetic = describeRoll(check.rolled);
    const breaks = broke.map(name => ` The ${name.toLowerCase()} breaks.`).join('');
    return {
        ok: true,
        succeeded: check.success,
        changed,
        made,
        spoiled,
        broke,
        /* Only a level gained is worth a line — see `gathering/utils/Harvest.ts`. */
        progress: check.skillProgression?.skillUsed?.leveledUp
            ? check.skillProgression.progressionMessages ?? []
            : [],
        conveyance: check.success ? blueprint.conveyance : undefined,
        entry: (check.success && blueprint.conveyance
            ? `${crafter.name} builds the ${blueprint.name}, and it is the party’s (${arithmetic}).`
            : made
            ? `${crafter.name} makes ${made.id === plain?.id ? oneOf(made.name) : `a fine ${made.name}`} (${arithmetic}).`
            : spoiled
                ? `It goes wrong, and one ${spoiled} is ruined (${arithmetic}). The rest is kept.`
                : `It goes wrong (${arithmetic}).`) + breaks
    };
};
