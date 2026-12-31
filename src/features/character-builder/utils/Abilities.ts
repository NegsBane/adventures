/**
 * What a creature's `specialAbilities` actually do.
 *
 * Ninety races carry three abilities each — 194 distinct names — and until now exactly one
 * mechanical thing read them: `elementMultiplier`, looking for the word *resistance*.
 * Everything else was display text. A troll had `Regeneration` and did not regenerate; a
 * goblin had `Pack Hunting` and fought alone. The roster was making a promise the engine did
 * not keep.
 *
 * ## A vocabulary, not a switch
 *
 * The temptation is a `switch` over 194 names. That is unwritable and, worse, unextendable:
 * anyone adding a race can type a new ability, and a `switch` can only ever know
 * about the ones that shipped. So this borrows the shape the magic system settled on — a small
 * set of **facets**, and a table of keyword rules that maps names onto them. Nine facets cover
 * the roster. `Thick Hide`, `Bone Armor`, `Natural Armor`, `Troll Hide` and `Thick Bark` are
 * all one facet with one number, which is also the honest reading: they are five ways of
 * saying *harder to hurt*.
 *
 * The same rules run over an ability nobody has written yet. Somebody who types `Iron Scales`
 * into a race gets toughness, because the word *scales* is in the table — no code change,
 * which is the whole point of doing it this way.
 *
 * ## What it deliberately does not do
 *
 * A facet only exists here if something reads it. There is no `flies` facet that merely
 * records that a bat flies, because a fact nothing consults is the problem this file was
 * written to fix — it would be the same broken promise with a type annotation on it.
 *
 * Abilities the vocabulary cannot yet say are listed in `Bugs.md`. They are not silently
 * approximated: a `Breath Weapon` is spellcasting, which monsters already do through
 * `knownSpells`, and pretending a keyword could stand in for a spell would make the roster
 * lie in a new direction.
 *
 * ## Read at the point of use
 *
 * Nothing here is ever written into a character. Traits are derived from the race every time
 * they are asked for, exactly as injuries, conditions and gear bonuses are — a number written
 * into the record has to be un-written at precisely the right moment, and the right moment
 * never quite arrives.
 */

import { Character } from '../types/Character';

export interface Traits {
    /** Health restored at the start of each of its own turns. */
    regenerates: number;
    /** Flat damage reduction, on top of armour. */
    toughness: number;
    /** Added to its attack when an ally is already engaged with the same target. */
    packHunting: number;
    /** The share of damage dealt that comes back as health. */
    drains: number;
    /** A condition laid on whoever it lands a blow on, by id. */
    afflicts: string | null;
    /** Added to its saves against spells. Negative for the things magic finds easy. */
    wards: number;
    /** Added to its dodge — hard to get a fix on. */
    elusive: number;
    /** Cancels an opponent's elusiveness. Senses that do not depend on seeing. */
    keenSenses: boolean;
    /**
     * How far it makes out a dark floor carrying no light, in cells.
     *
     * Deliberately separate from `keenSenses`, which is next door and is not this. Seeing
     * in the dark is not seeing through a blur, and the note on the `keenSenses` rule
     * below explains at length why conflating them handed five of the eight player races
     * a free answer to every elusive creature in the game.
     *
     * Read by the fog (`game-map/utils/Fog.ts`) and by nothing else. It does **not**
     * cancel the darkness penalty on a check: a dwarf can find the corridor without a
     * torch and still cannot pick a lock by what they can see of it, which is the
     * distinction between navigating and working.
     */
    seesInDark: number;
    /** Crosses ground that would hurt anybody else to cross. */
    ignoresTerrain: boolean;
    /** Strikes back when a blow misses it. */
    ripostes: boolean;
    /** Extra damage on a blow that followed a run at you. */
    charges: number;
    /** Damage to everything around it when it goes down. */
    burstsOnDeath: number;
    /** Swings this many extra times a turn. */
    extraAttacks: number;
    /**
     * Another creature arrives, mid-fight.
     *
     * The one facet in this list that adds something to the **map** rather than
     * changing what is already on it, and the reason it went unwritten for so long:
     * `createMonster` makes a character and `spawnHostiles` places them at markers, but
     * a fight in progress has a fixed turn order and nothing knew where a new arrival
     * goes in it. See `game-map/utils/Summoning.ts` — they go at the **end of the**
     * **round**, because a summon that acts immediately is a free extra turn.
     */
    summons: Summoning | null;
}

/**
 * What a summoner calls up.
 *
 * `kin` is words rather than a list of race ids, for the same reason every rule in this
 * file is words: the roster is the player’s to edit, and a wight that could only raise
 * the four undead that shipped would stop working the moment somebody drew a fifth.
 */
export interface Summoning {
    /** How many arrive at once. */
    count: number;
    /** Words that pick their kind out of the roster, by name or by what they can do. */
    kin: string;
    /**
     * How many threat tiers below the summoner they come.
     *
     * Never nought. A thing that calls up its own equal doubles an encounter for one
     * action, which is the closest the combat system can come to a hard fail.
     */
    below: number;
}

export const NO_TRAITS: Traits = {
    regenerates: 0,
    toughness: 0,
    packHunting: 0,
    drains: 0,
    afflicts: null,
    wards: 0,
    elusive: 0,
    keenSenses: false,
    seesInDark: 0,
    ignoresTerrain: false,
    ripostes: false,
    charges: 0,
    burstsOnDeath: 0,
    extraAttacks: 0,
    summons: null
};

/**
 * Ceilings, because three abilities stack.
 *
 * A creature with `Thick Hide`, `Bone Armor` and `Natural Armor` is not three times as tough
 * as one with a hide — it is a creature the roster describes three times. Numeric facets take
 * the **largest** contribution rather than the sum, and these bound even that.
 *
 * The numbers are small on purpose. Every one of them is paid by the player: toughness on a
 * monster is damage the party does not do, and the charter's no-weak-link rule cuts against
 * making an ordinary encounter into a wall. A trait should be felt as *this one is different*
 * rather than as *this one is immune*.
 */
export const TRAIT_LIMITS = {
    REGENERATES: 3,
    TOUGHNESS: 3,
    PACK_HUNTING: 10,
    DRAINS: 0.5,
    WARDS: 20,
    ELUSIVE: 10,
    CHARGES: 4,
    BURSTS_ON_DEATH: 6,
    /**
     * One extra swing, never two.
     *
     * `Many-armed Flurry` and `Multiple Heads` both suggest more, and more is a trap: a
     * creature taking three swings a turn against a party of four is a creature that can
     * put somebody down before they act, which is the closest thing to a hard fail the
     * combat system can produce. One extra is already a doubling.
     */
    EXTRA_ATTACKS: 1,
    /**
     * And the furthest anything sees with no light at all.
     *
     * Six, which is one better than the best lamp in the catalogue — and the reason it
     * is a *limit* rather than the value handed to `Night Vision` is that most of the
     * things holding the word do not deserve the best of it. Plain night vision is worth
     * a torch; hundred eyes and footfall sense are worth more, because a creature that does
     * not use its eyes is not inconvenienced by there being nothing to use them on.
     */
    SEES_IN_DARK: 6
} as const;

/**
 * Words that mean the ability is a *defence*, not an attack.
 *
 * Without this, `Fire Immunity` reads as a burning touch and `Cold Immunity` as a frost one,
 * because both contain the element word the affliction rules look for. Checked first, so a
 * creature that merely shrugs off fire is never given the ability to set anybody alight.
 */
const DEFENSIVE = /immun|resist|proof|absorb|vulnerab|fortitude|heritage|knowledge|memory|sense|wise|intelligence/i;

interface TraitRule {
    words: RegExp;
    /** Not applied to an ability that reads as a defence — see `DEFENSIVE`. */
    offensive?: boolean;
    trait: Partial<Traits>;
}

/**
 * The table. Order does not matter: every rule that matches contributes.
 *
 * Each entry is a claim that a set of words means one mechanical thing. Where a word is
 * genuinely ambiguous it is left out rather than guessed at — an ability that matches nothing
 * stays display text, which is what it already was, rather than becoming the wrong mechanic.
 */
const TRAIT_RULES: TraitRule[] = [
    {
        /* It closes. Trolls, and anything the roster says keeps going. */
        words: /regenerat|undead stubborn|hidden soul|rejuvenat/i,
        trait: { regenerates: 2 }
    },
    {
        /*
         * Whatever it is, more of it arrives.
         *
         * Three rows for three fictions, and each names the kind it calls by words the
         * roster can be searched with: a wight raises the dead it made, a fiend opens a
         * way for lesser fiends, a walking tree wakes the wood it stands in.
         */
        words: /raise dead|animate dead|call the fallen/i,
        trait: {
            summons: {
                count: 1,
                kin: 'undead|skeleton|zombie|ghoul|ghast|wight|wraith|shade|corpse|bone',
                below: 2
            }
        }
    },
    {
        words: /summon lesser|summon (imp|demon|devil|fiend)|open a gate|gate in/i,
        trait: {
            summons: {
                count: 2,
                kin: 'imp|demon|devil|fiend|hell|infernal|abyss',
                below: 2
            }
        }
    },
    {
        words: /animate trees|awaken (the )?(forest|wood)|call the wood/i,
        trait: {
            summons: {
                count: 2,
                kin: 'tree|wood|thorn|vine|bramble|sprout|shambl',
                below: 2
            }
        }
    },
    {
        /* Harder to hurt: five words for one idea, plus the ones about being enormous. */
        /*
         * `resilience`, `powerful build` and `stout` are here for the **player** roster,
         * which measurement found reading as nothing at all: five of the eight player
         * races had no mechanical identity — a Dwarf was three words about being a
         * Dwarf. Being hard to knock down is what all three of those words mean, and it
         * is a facet the table already had.
         */
        words: /thick (hide|scales?|fur|bark)|natural armou?r|bone armou?r|stone form|massive size|carapace|plating|hide|scales|resilien|stout|hardy/i,
        trait: { toughness: 2 }
    },
    {
        /* They fight better together, which is what makes a pack a pack. */
        words: /pack hunting|swarm|shield wall|martial drill|rally|red frenzy|flanking/i,
        trait: { packHunting: 10 }
    },
    {
        /* What it takes out of you goes into it. */
        words: /blood drain|feast on flesh|drain|vampir/i,
        offensive: true,
        trait: { drains: 0.5 }
    },
    {
        words: /venom|stinger|poison sting/i,
        offensive: true,
        trait: { afflicts: 'venom' }
    },
    {
        words: /poison|toxic|disease|filthy|rot|mucus|acid (touch|spray)|blight/i,
        offensive: true,
        trait: { afflicts: 'poisoned' }
    },
    {
        words: /fire (breath|touch)|hellfire|firepot|burn touch|flame|scorch/i,
        offensive: true,
        trait: { afflicts: 'burning' }
    },
    {
        words: /frost|freez|ice breath|chilling/i,
        offensive: true,
        trait: { afflicts: 'frozen' }
    },
    {
        /* Everything that means *you are not going anywhere*. */
        words: /web|constrict|grapple|grab|latch on|bear hug|tentacle|snare|sticky|engulf|swallow|drowning|snatch|strangle|harpoon/i,
        offensive: true,
        trait: { afflicts: 'entangled' }
    },
    {
        words: /paraly|petrif|stunning|knockdown|crushing blow/i,
        offensive: true,
        trait: { afflicts: 'paralysed' }
    },
    {
        /*
         * Things that tear.
         *
         * `Rend`, `Rending Blows`, `Gore`, `Claw`, `Spike Tail` — filed under *flavour*
         * when the vocabulary was first written, because the damage die already said
         * that a thing has claws. The `bleeding` condition is what changed the answer:
         * tearing is not a bigger hit, it is a hit that keeps costing, and now there is
         * a way to say so.
         */
        words: /rend|savage attack|gore|claw|talon|spike tail|red frenzy|filthy bite|harpoon/i,
        offensive: true,
        trait: { afflicts: 'bleeding' }
    },
    {
        /* It takes something out of you and gives it to nobody. */
        words: /withering|enfeebl|sap/i,
        offensive: true,
        trait: { afflicts: 'weakened' }
    },
    {
        /* Luck running the wrong way — the roster’s curses and evil eyes. */
        words: /hex|curse|evil eye|misfortune|doom/i,
        offensive: true,
        trait: { afflicts: 'hexed' }
    },
    {
        /*
         * Fear, which the game could not say until now.
         *
         * Ten abilities describe it — `Fear Aura`, `Dreadful Roar`, `Dread Presence`,
         * `Terrifying Glare`, `Terrifying Visage` — and there was no condition to point them
         * at, so `frightened` was added for them. It is the one facet whose mechanism did not
         * already exist, and the cheapest one to add: a frightened creature simply swings
         * worse, which the conditions system already expresses as an attribute penalty.
         */
        words: /fear|terrif|horrif|dread|intimidat|glare|visage|wail of death|demoralis|demoraliz/i,
        offensive: true,
        trait: { afflicts: 'frightened' }
    },
    {
        /* Magic slides off. Or, for one entry in the roster, it does the opposite. */
        /*
         * `brave`, `cunning` and the elemental *resistances* join the magic-resistance
         * row rather than getting one of their own: a save bonus is a save bonus, and
         * splitting it by which kind of thing you are shrugging off would be four rows
         * saying the same number.
         */
        words: /magic resistance|charm resistance|undead immunity|construct immunity|spell resist|magic immun|brave|fearless|cunning|\b(old|ancient|dragon|infernal) blood|absorption|absorb/i,
        trait: { wards: 10 }
    },
    {
        words: /magic vulnerab/i,
        trait: { wards: -10 }
    },
    {
        /* Hard to get a fix on — which is not the same as hard to hurt. */
        words: /incorporeal|invisib|misdirection|camouflage|stealth|slippery|nimbleness|lithe|small target|blur|phase step|illusion|play dead|motionless|ink cloud|distraction/i,
        trait: { elusive: 10 }
    },
    {
        /*
         * Senses that do not depend on seeing. The answer to the rule above.
         *
         * `Night Vision` is deliberately **not** here, though it was in the first draft and
         * reads like it belongs. Measuring caught it: five of the eight player races have
         * night vision, so including it handed most parties a free answer to every elusive
         * creature in the game — and the reading was wrong anyway. Seeing in the dark is
         * not seeing through a blur; what defeats a blur is not needing eyes.
         */
        words: /keen (smell|sight|senses|intelligence)|echolocation|enhanced senses|hundred eyes|footfall sense|trapwise|perfect aim|steady aim|labyrinth sense/i,
        trait: { keenSenses: true }
    },
    {
        /*
         * Eyes that do not need a torch.
         *
         * Worth exactly a torch and no more, which is the whole calibration: five of the
         * eight player races carry `Night Vision`, so anything better than the commonest
         * light source in the game would make buying one pointless for most parties.
         * A lantern still beats it, so gear still buys something — and what night vision
         * buys is not having to have bought anything, which is what the word means.
         */
        words: /dark ?vision|night ?vision|sees? in (the )?dark|gloomsight/i,
        trait: { seesInDark: 4 }
    },
    {
        /*
         * And eyes that are not doing the work at all.
         *
         * Rarer, and better than any light: something hunting by echo or by tremor is not
         * inconvenienced by the dark, because the dark was never what it was using.
         * These words are on the `keenSenses` rule above as well, and that is not a
         * duplication — they are two different facts about one sense and the merge takes
         * the best of each.
         */
        words: /hundred eyes|footfall sense|echolocation|lifesense|see invisib/i,
        trait: { seesInDark: TRAIT_LIMITS.SEES_IN_DARK }
    },
    {
        /*
         * And eyes that only need a little.
         *
         * Worth less than a torch on purpose: low-light vision is the answer to a lit
         * room two doors down, not to a cave.
         */
        words: /low.?light|dim vision|twilight sight|starlight|moonlit|keen eyes/i,
        trait: { seesInDark: 3 }
    },
    {
        /*
         * It answers a miss.
         *
         * `Riposte`, `Parry`, `Vengeance Strike` — three abilities that describe the
         * *defender’s* half of somebody else’s swing, which the turn loop had no place
         * for at all. See `AttackResult.riposte`.
         */
        words: /riposte|parry|counter-?attack|vengeance strike|retaliat/i,
        trait: { ripostes: true }
    },
    {
        /*
         * It hits harder for having run at you.
         *
         * Every one of these describes the same thing — distance closed turned into
         * force — and the game could not say it because an attack knew nothing about
         * the movement that preceded it.
         */
        words: /charge|pounce|rampage|diving attack|swooping attack|relentless pursuit|gore|thunderous steps|siege slam|reckless|berserk|frenzied/i,
        offensive: true,
        trait: { charges: 3 }
    },
    {
        /*
         * It is not finished when it falls over.
         *
         * The only facet that fires on **death**, which is why it needed a hook of its
         * own. It makes finishing a creature a decision about where you are standing,
         * which is the sort of thing the charter’s 90/10 line asks for.
         */
        words: /explod|burst of|final|dying (breath|curse)|self-?destruct/i,
        offensive: true,
        trait: { burstsOnDeath: 4 }
    },
    {
        /*
         * More than one swing.
         *
         * `Multiple Heads`, `Three Heads`, `Whirlwind`, `Longbow Volley`,
         * `Blinding Flurry`, `Many-armed Flurry` — six abilities and one mechanism.
         */
        words: /multiple heads|three heads|whirlwind|volley|flurry|extra attack|rapid strikes/i,
        offensive: true,
        trait: { extraAttacks: 1 }
    },
    {
        /* Over it, under it, through it, or at home in it. */
        words: /flight|flying|burrow|wall crawling|incorporeal|amphibious|aquatic|tree walking|phase step|hover|swim/i,
        trait: { ignoresTerrain: true }
    }
];

const merge = (into: Traits, add: Partial<Traits>): void => {
    /* Largest wins, never the sum: see `TRAIT_LIMITS`. */
    into.regenerates = Math.min(TRAIT_LIMITS.REGENERATES, Math.max(into.regenerates, add.regenerates ?? 0));
    into.toughness = Math.min(TRAIT_LIMITS.TOUGHNESS, Math.max(into.toughness, add.toughness ?? 0));
    into.packHunting = Math.min(TRAIT_LIMITS.PACK_HUNTING, Math.max(into.packHunting, add.packHunting ?? 0));
    into.drains = Math.min(TRAIT_LIMITS.DRAINS, Math.max(into.drains, add.drains ?? 0));
    into.elusive = Math.min(TRAIT_LIMITS.ELUSIVE, Math.max(into.elusive, add.elusive ?? 0));

    /* Wards run both ways, so this one clamps rather than maximises. */
    if (add.wards !== undefined) {
        const total = into.wards + add.wards;
        into.wards = Math.max(-TRAIT_LIMITS.WARDS, Math.min(TRAIT_LIMITS.WARDS, total));
    }

    into.charges = Math.min(TRAIT_LIMITS.CHARGES, Math.max(into.charges, add.charges ?? 0));
    into.burstsOnDeath = Math.min(
        TRAIT_LIMITS.BURSTS_ON_DEATH, Math.max(into.burstsOnDeath, add.burstsOnDeath ?? 0)
    );
    /*
     * First claim wins, and there is no adding up.
     *
     * A creature with two summoning abilities is a creature the roster described twice,
     * exactly as with the toughness rules above — and unlike toughness, stacking this
     * one would put four extra bodies on the floor for one action.
     */
    into.summons = into.summons ?? add.summons ?? null;

    into.extraAttacks = Math.min(
        TRAIT_LIMITS.EXTRA_ATTACKS, Math.max(into.extraAttacks, add.extraAttacks ?? 0)
    );

    into.seesInDark = Math.min(
        TRAIT_LIMITS.SEES_IN_DARK, Math.max(into.seesInDark, add.seesInDark ?? 0)
    );

    into.keenSenses = into.keenSenses || (add.keenSenses ?? false);
    into.ignoresTerrain = into.ignoresTerrain || (add.ignoresTerrain ?? false);
    into.ripostes = into.ripostes || (add.ripostes ?? false);

    /*
     * One affliction, the first named.
     *
     * A creature with `Venomous Bite` and `Web Spinning` bites *or* webs; laying both on one
     * blow would be two conditions from one swing, which nothing else in the game can do and
     * which stacks into a fight that is over before the player acts. First wins because the
     * roster lists abilities in the order they describe the creature, most characteristic
     * first.
     */
    if (add.afflicts && into.afflicts === null) into.afflicts = add.afflicts;
};

/**
 * Read the traits off a list of ability names.
 *
 * Exported so an authoring tool can show an author what the words they just typed will
 * actually do — the surest way to stop the roster drifting back into decoration is to make
 * the mechanical reading visible while it is being written.
 */
export const traitsFrom = (abilities: string[]): Traits => {
    const traits: Traits = { ...NO_TRAITS };

    abilities.forEach(ability => {
        const defensive = DEFENSIVE.test(ability);

        TRAIT_RULES.forEach(rule => {
            if (rule.offensive && defensive) return;
            if (!rule.words.test(ability)) return;
            merge(traits, rule.trait);
        });
    });

    return traits;
};

/**
 * What this creature is, mechanically.
 *
 * Works for party members as readily as for monsters: a dwarf's `Night Vision` is keen senses
 * by the same rule a bat's `Echolocation` is, and the charter's no-weak-link line would be
 * hard to defend if the roster's abilities only ever worked for the other side.
 */
export const traitsOf = (character: Character): Traits =>
    traitsFrom(character.race?.specialAbilities ?? []);

/** Whether any facet is set — cheap enough to call while rendering a row. */
export const hasTraits = (traits: Traits): boolean =>
    traits.regenerates > 0 || traits.toughness > 0 || traits.packHunting > 0
    || traits.drains > 0 || traits.afflicts !== null || traits.wards !== 0
    || traits.elusive > 0 || traits.keenSenses || traits.seesInDark > 0
    || traits.ignoresTerrain
    || traits.ripostes || traits.charges > 0 || traits.burstsOnDeath > 0
    || traits.extraAttacks > 0 || traits.summons !== null;

/**
 * The mechanical reading, in the words to show a player.
 *
 * Separate from the ability names themselves, which stay on the sheet: the names are what the
 * creature *is* and this is what that costs you. Showing only the names is how the roster got
 * into this state; showing only the mechanics would throw away the flavour that makes a troll
 * different from a golem.
 */
export const describeTraits = (
    traits: Traits, conditionName?: (id: string) => string,
    /** Read about oneself on the character sheet, or about something met: a halfling is no "it". */
    of: 'someone' | 'creature' = 'creature'
): string[] => {
    const lines: string[] = [];
    const own = of === 'someone';

    if (traits.regenerates > 0) {
        lines.push(`Closes its wounds: ${traits.regenerates} health back each turn, unless it is burning or corroded.`);
    }
    if (traits.toughness > 0) {
        lines.push(`Hard-skinned: ${traits.toughness} less from every blow, on top of armor.`);
    }
    if (traits.packHunting > 0) {
        lines.push(own ? 'Fights better beside a friend who is already at the same foe.' : 'Fights in a pack: harder to fend off when one of its own is already on you.');
    }
    if (traits.drains > 0) {
        lines.push(`Feeds: heals for ${Math.round(traits.drains * 100)}% of ${own ? 'the damage done' : 'what it takes out of you'}.`);
    }
    if (traits.afflicts) {
        const name = conditionName?.(traits.afflicts) ?? traits.afflicts;
        lines.push(own ? `Blows leave the one struck ${name.toLowerCase()}.` : `Its blows leave you ${name.toLowerCase()}.`);
    }
    if (traits.wards > 0) lines.push(own ? 'Hard to work magic on.' : 'Magic slides off it.');
    if (traits.wards < 0) lines.push(own ? 'Hurt more by magic than others are.' : 'Magic bites it harder than it should.');
    if (traits.elusive > 0) lines.push(own ? 'Hard to hit: never quite where one looks.' : 'Hard to get a fix on — unless you can sense it without looking.');
    if (traits.keenSenses) lines.push(own ? 'Notices what hides: senses that need no light.' : 'Senses that do not depend on seeing: hiding from it does not work.');
    if (traits.seesInDark > 0) {
        lines.push(
            `Sees in the dark: makes out ${traits.seesInDark} cells of an unlit floor`
            + ' without a light, though working by it is still working by feel.');
    }
    if (traits.ignoresTerrain) lines.push('Crosses ground that would hurt anybody else to cross.');
    if (traits.ripostes) {
        lines.push(own ? 'Answers a miss: whoever swings and misses is struck back.' : 'Answers a miss: swing at it and miss, and it swings back.');
    }
    if (traits.charges > 0) {
        lines.push(`Charges: ${traits.charges} more damage on a blow that followed a run.`);
    }
    if (traits.burstsOnDeath > 0) {
        lines.push(`Goes off when it dies: ${traits.burstsOnDeath} to everything beside it.`);
    }
    if (traits.extraAttacks > 0) {
        lines.push(`Strikes ${traits.extraAttacks === 1 ? 'once' : `${traits.extraAttacks} times`} more in a turn.`);
    }
    if (traits.summons) {
        lines.push(
            `Calls up ${traits.summons.count} more of its kind — once, and they arrive last.`
        );
    }

    return lines;
};
