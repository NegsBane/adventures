/**
 * The shipped magic catalogue, checked for the faults it has actually had.
 *
 * Every assertion here corresponds to something that was wrong and was found by a player or by
 * a throwaway script rather than by a test. They are cheap, they run in milliseconds, and each
 * one names the bug it exists to stop coming back.
 */

import { BUILT_IN_SPELLS } from '../data/BuiltInSpells';
import { BUILT_IN_CONDITIONS } from '../data/BuiltInConditions';
import { conditionProblems } from '../types/Condition';
import { spellProblems, canAim, aimFor, ELEMENTS, SHAPE_KINDS, EFFECT_KINDS } from '../types/Spell';
import { cellsCovered } from '../utils/Areas';
import { describeSpell } from '../utils/Describe';
import { MapGrid } from '../../game-map/utils/MapGrid';
import { Position } from '../../room-editor/types/Room';

/** An open room with walls round the edge, big enough for the longest reach. */
const openRoom = (): MapGrid => ({
    roomAt: () => null,
    cellAt: () => null,
    isWalkable: (p: Position) => p.x > 0 && p.y > 0 && p.x < 20 && p.y < 20,
    entityAt: () => null,
    isEnterable: () => true,
    bounds: () => ({ minX: 0, minY: 0, maxX: 20, maxY: 20 })
});

const CENTRE: Position = { x: 10, y: 10 };

describe('the spell catalogue', () => {
    it('has no duplicate ids', () => {
        const ids = BUILT_IN_SPELLS.map(spell => spell.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    /**
     * `spellProblems` catches unparseable dice, empty payloads and a few slips. A spell that
     * fails it does nothing when cast — silently, mid-fight, hours after it was written.
     */
    it.each(BUILT_IN_SPELLS.map(spell => [spell.id, spell] as const))(
        '%s is well formed',
        (_id, spell) => {
            expect(spellProblems(spell)).toEqual([]);
        }
    );

    /**
     * Regression, reported as *"the Thunderclap spell appears to not work"*.
     *
     * `canStrike` refuses both `apart === 0` and `apart > reach`, and a `self` spell has reach
     * zero — so every cell failed one test or the other and **seven of twenty-seven spells were
     * armed and inert**, including both a cleric starts with. Nothing had ever asked whether a
     * spell could be aimed at all.
     */
    it.each(BUILT_IN_SPELLS.map(spell => [spell.id, spell] as const))(
        '%s can be aimed somewhere',
        (_id, spell) => {
            const grid = openRoom();
            const aimable: Position[] = [];

            for (let y = 1; y < 20 && aimable.length === 0; y++) {
                for (let x = 1; x < 20 && aimable.length === 0; x++) {
                    if (canAim(grid, CENTRE, { x, y }, spell)) aimable.push({ x, y });
                }
            }

            expect(aimable.length).toBeGreaterThan(0);
        }
    );

    /*
     * Regression from the 2026-10-07 playtest: a poisoned party of one could not drink its own
     * antidote nor cast its own Antivenom, because a touch was refused on the caster's cell.
     */
    it.each(BUILT_IN_SPELLS
        .filter(spell => spell.delivery.kind === 'touch')
        .map(spell => [spell.id, spell] as const))(
        '%s reaches the caster when it helps, and not when it harms',
        (_id, spell) => {
            expect(canAim(openRoom(), CENTRE, CENTRE, spell)).toBe(spell.targets !== 'enemies');
        }
    );

    it.each(BUILT_IN_SPELLS.map(spell => [spell.id, spell] as const))(
        '%s covers something when it is aimed',
        (_id, spell) => {
            const grid = openRoom();
            const at = { x: 13, y: 10 };
            const aim = aimFor(spell, CENTRE, at);

            expect(cellsCovered(spell.shape, CENTRE, aim, grid).length).toBeGreaterThan(0);
        }
    );

    /**
     * The charter forbids a hidden stat. A generated description cannot hide one — unless a
     * payload kind is missing from `describePayload`, which would throw or return undefined.
     */
    it.each(BUILT_IN_SPELLS.map(spell => [spell.id, spell] as const))(
        '%s describes itself',
        (_id, spell) => {
            const said = describeSpell(spell);
            expect(said).toBeTruthy();
            expect(said).not.toContain('undefined');
        }
    );

    /**
     * At-will spells are a charter obligation, not a courtesy: a caster who has spent their
     * focus must still have something to do on their turn.
     */
    it('ships at least three spells that cost nothing', () => {
        expect(BUILT_IN_SPELLS.filter(spell => spell.focus === 0).length)
            .toBeGreaterThanOrEqual(3);
    });

    /** A facet no shipped spell uses is a facet nobody has ever seen work. */
    it('reaches every element, shape and effect kind', () => {
        const elements = new Set<string>();
        const shapes = new Set<string>();
        const effects = new Set<string>();

        BUILT_IN_SPELLS.forEach(spell => {
            shapes.add(spell.shape.kind);
            spell.payloads.forEach(payload => {
                effects.add(payload.kind);
                if (payload.kind === 'damage') elements.add(payload.element);
            });
        });

        ELEMENTS.forEach(element => expect([...elements]).toContain(element));
        SHAPE_KINDS.forEach(shape => expect([...shapes]).toContain(shape));
        EFFECT_KINDS.forEach(effect => expect([...effects]).toContain(effect));
    });

    /** A spell naming a condition nobody wrote applies something with no effect. */
    it('never names a condition that does not exist', () => {
        const known = new Set(BUILT_IN_CONDITIONS.map(one => one.id));

        BUILT_IN_SPELLS.forEach(spell => {
            spell.payloads.forEach(payload => {
                if (payload.kind === 'condition') expect(known).toContain(payload.conditionId);
            });
        });
    });
});

describe('the condition catalogue', () => {
    it('has no duplicate ids', () => {
        const ids = BUILT_IN_CONDITIONS.map(one => one.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    /**
     * The death-spiral guard, and it is not theoretical: run over the twelve shipped conditions
     * the first time it existed, it immediately failed two. `corroded` took constitution and is
     * thrown off with constitution; `blinded` took intuition and is thrown off with intuition.
     * Both were written on purpose and both looked obviously right.
     */
    it.each(BUILT_IN_CONDITIONS.map(one => [one.id, one] as const))(
        '%s does not lower the attribute used to resist it',
        (_id, condition) => {
            expect(conditionProblems(condition)).toEqual([]);
        }
    );

    it('gives every condition a way out that is not waiting', () => {
        BUILT_IN_CONDITIONS.forEach(condition => {
            expect(condition.cure.trim()).not.toBe('');
            expect(condition.maxRounds).toBeGreaterThan(0);
        });
    });
});
