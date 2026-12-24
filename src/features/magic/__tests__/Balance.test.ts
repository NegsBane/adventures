/**
 * Is any spell strictly better than another the same caster could cast instead?
 *
 * Fifty-five spells is well past the size where a pairwise comparison happens by accident, and
 * nothing had ever made one. A spell nobody has a reason to cast is not a bug — nothing
 * crashes, nothing is wrong on screen — which is exactly why it needs measuring rather than
 * playing: it costs the player nothing to never notice, and it costs the catalogue an entry.
 *
 * ## What "strictly better" has to mean
 *
 * A spell that does less damage over more ground at longer range is not worse, it is
 * different. So this is a **facet vector** and dominance means *no facet worse and at least
 * one better, at the same cost or less*. Three things the first versions of this got wrong,
 * each of which produced findings that were not findings:
 *
 *   1. **Element is part of the good.** Summing all damage into one number makes Fire Breath
 *      and Frost Breath the same spell. `elementMultiplier` reads the element and a salamander
 *      laughs at one of them.
 *   2. **Which condition is part of the good.** Held and blinded are both "rounds".
 *   3. **Cleansing is a good at all.** Leaving it out was four findings out of six: Absolution
 *      cleanses and heals, Mass Mending only heals, and with cleansing invisible the one that
 *      heals harder looked strictly better than the one that does more.
 *
 * And a fourth, about who is being asked. **School is the wrong partition.** Fireball and Fire
 * Breath are both arcana, identical in payload and cost, and Fireball is ranged with a bigger
 * circle — so by school, Fire Breath is a spell nobody would cast. Nobody *can* cast both:
 * breath belongs to dragons and hell hounds, Fireball to a lich. The question is only
 * meaningful asked of a caster who holds both.
 *
 * Measured at **nought** across twenty-six casters who choose between two spells or more.
 */

import { BUILT_IN_SPELLS } from '../data/BuiltInSpells';
import { BUILT_IN_CONDITIONS } from '../data/BuiltInConditions';
import { Spell, Effect, Shape, Delivery } from '../types/Spell';
import { parseDiceNotation } from '../../game-map/utils/Dice';
import { MONSTER_RACES } from '../../character-builder/data/MonsterRaces';
import { CLASSES } from '../../character-builder/data/Classes';

const EVERY_CONDITION = BUILT_IN_CONDITIONS.map(one => one.id);

/** The mean of a dice string: what a spell is worth over a fight, rather than once. */
const mean = (dice: string): number => {
    const parsed = parseDiceNotation(dice);
    if (!parsed) return 0;
    return parsed.count * (parsed.sides + 1) / 2 + parsed.modifier;
};

/** How far it can be thrown. Touch is one; a spell on yourself reaches nowhere. */
const reachOf = (delivery: Delivery): number =>
    delivery.kind === 'ranged' ? delivery.reach : delivery.kind === 'touch' ? 1 : 0;

/** Roughly how much ground it covers, which is the other half of what a spell is worth. */
const areaOf = (shape: Shape): number => {
    if (shape.kind === 'single') return 1;
    if (shape.kind === 'line') return shape.length;
    if (shape.kind === 'cone') return Math.round(shape.length * shape.length / 2);
    return (2 * shape.radius + 1) * (2 * shape.radius + 1);
};

/** Everything a spell is worth, keyed by what kind of good it is. More is always better. */
type Facets = Record<string, number>;

const facetsOf = (spell: Spell): Facets => {
    const facets: Facets = { reach: reachOf(spell.delivery), area: areaOf(spell.shape) };
    const add = (key: string, amount: number): void => {
        facets[key] = (facets[key] ?? 0) + amount;
    };

    spell.payloads.forEach((payload: Effect) => {
        if (payload.kind === 'damage') add(`damage:${payload.element}`, mean(payload.dice));
        if (payload.kind === 'healing') add('healing', mean(payload.dice));
        if (payload.kind === 'condition') add(`hold:${payload.conditionId}`, payload.rounds);
        if (payload.kind === 'boon') {
            add(`boon:${payload.attribute}`, payload.amount * payload.rounds);
        }
        if (payload.kind === 'ward') {
            add(`ward:${payload.against ?? 'all'}`, payload.amount * payload.rounds);
        }
        if (payload.kind === 'shift') add(payload.away ? 'push' : 'pull', payload.cells);
        if (payload.kind === 'ground') {
            add(`ground:${payload.element}`, mean(payload.dice) * payload.rounds);
        }
        if (payload.kind === 'light') add('light', payload.radius * payload.rounds);

        /*
         * An unlisted cleanse lifts everything, so it is expanded rather than treated as one
         * word. Otherwise a draught that lifts all of them and a draught that lifts poison
         * would each hold a facet the other lacks, neither could ever dominate, and what this
         * file reports would be a model that can never find anything dressed as one that
         * found nothing.
         */
        if (payload.kind === 'cleanse') {
            (payload.conditionIds ?? EVERY_CONDITION).forEach(one => add(`cleanse:${one}`, 1));
        }
    });

    return facets;
};

/** Why `better` is strictly better than `worse`, or null if it is not. */
const dominates = (better: Spell, worse: Spell): string[] | null => {
    if (better.id === worse.id) return null;
    /* A spell aimed at allies does not compete with one aimed at enemies. */
    if (better.targets !== worse.targets) return null;
    if (better.focus > worse.focus) return null;

    const a = facetsOf(better);
    const b = facetsOf(worse);
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];

    if (keys.some(key => (a[key] ?? 0) < (b[key] ?? 0))) return null;

    const gains = keys
        .filter(key => (a[key] ?? 0) > (b[key] ?? 0))
        .map(key => `${key} ${b[key] ?? 0} to ${a[key] ?? 0}`);

    if (better.focus < worse.focus) gains.push(`focus ${worse.focus} to ${better.focus}`);

    return gains.length > 0 ? gains : null;
};

const byId = new Map(BUILT_IN_SPELLS.map(one => [one.id, one]));

interface Caster { who: string; spells: string[] }

const startingSpellsOf = (one: unknown): string[] =>
    (one as { startingSpells?: string[] }).startingSpells ?? [];

/** Everybody in the game who chooses between two spells or more. */
const CASTERS: Caster[] = [
    ...MONSTER_RACES
        .filter(race => (race.knownSpells?.length ?? 0) > 1)
        .map(race => ({ who: `${race.name} (race)`, spells: race.knownSpells ?? [] })),
    ...CLASSES
        .filter(one => startingSpellsOf(one).length > 1)
        .map(one => ({ who: `${one.name} (class)`, spells: startingSpellsOf(one) }))
];

describe('no spell is strictly better than one the same caster could cast instead', () => {
    it('has casters who choose between several, or there is nothing to ask', () => {
        expect(CASTERS.length).toBeGreaterThan(10);
    });

    it('finds none', () => {
        const dominated: string[] = [];

        CASTERS.forEach(caster => {
            const held = caster.spells
                .map(id => byId.get(id))
                .filter((one): one is Spell => one !== undefined);

            held.forEach(better => held.forEach(worse => {
                const gains = dominates(better, worse);
                if (gains) {
                    dominated.push(`${caster.who}: ${better.name} over ${worse.name}`
                        + ` (${gains.join(', ')})`);
                }
            }));
        });

        expect(dominated).toEqual([]);
    });

    /**
     * The pair the report named, kept by name.
     *
     * A dart costs one focus for 4.5 arcane at eight cells; a lance costs two for seven
     * lightning at nine. More damage for more money in a different element is a trade, and a
     * trade is what a second spell is for.
     */
    it('neither the shock lance nor the arcane dart beats the other', () => {
        const lance = byId.get('shock_lance')!;
        const dart = byId.get('arcane_dart')!;

        expect(dominates(lance, dart)).toBeNull();
        expect(dominates(dart, lance)).toBeNull();
    });

    /**
     * The control.
     *
     * Every assertion above would pass against a `dominates` that always answered null, and
     * three earlier versions of the facet model were wrong in ways that pointed that way. So:
     * a spell identical to another in every respect but better has to be found.
     */
    it('finds one when there is one', () => {
        const dart = byId.get('arcane_dart')!;
        const stronger: Spell = {
            ...dart,
            id: 'arcane_dart_plus',
            name: 'Arcane Dart+',
            payloads: [{ kind: 'damage', dice: '3d6', element: 'arcane' }]
        };

        expect(dominates(stronger, dart)).not.toBeNull();
        expect(dominates(dart, stronger)).toBeNull();
    });

    /** And it does not mistake a different element for a lesser spell. */
    it('does not confuse a different element for a worse spell', () => {
        const fire = byId.get('fire_breath')!;
        const frost = byId.get('frost_breath')!;

        expect(dominates(fire, frost)).toBeNull();
        expect(dominates(frost, fire)).toBeNull();
    });
});

describe('burning', () => {
    /*
     * 1d4 for up to four turns was a whole level-2 ranger's health: a Goblin Sapper's firepot took
     * one from 81% to down in two turns (the base Phase 4 playtest). Two turns now.
     */
    it("costs at most half a starting ranger's health, on its own", () => {
        const burning = BUILT_IN_CONDITIONS.find(one => one.id === 'burning')!;
        expect(burning.maxRounds).toBeLessThanOrEqual(2);
        const most = parseDiceNotation(burning.tick!.dice)!;
        expect((most.count * most.sides + (most.modifier ?? 0)) * burning.maxRounds!).toBeLessThanOrEqual(8);
    });
});
