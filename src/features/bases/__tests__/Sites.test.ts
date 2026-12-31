/**
 * Sites: what the party is told about a tile before it works there (`bases/utils/Sites.ts`).
 *
 * Every answer has to be the one the work itself would give: a card that says *you have an axe*
 * while the clear refuses for want of one is worse than no card. So each is checked against the
 * rule it stands for.
 */

import {
    awaitsClearing, brokenSite, builtSite, clearingSite, clearingVerb, costLines, enoughFor, firstInReach, inReach, likeNearby,
    placingRefusal, placingSummary, plannedSite, rowBetween, ROW_LIMIT, yieldWords
} from '../utils/Sites';
import { clearStep } from '../utils/Clearing';
import { buildStep } from '../utils/Construction';
import { planTile } from '../utils/Blueprints';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { storeItems } from '../utils/Goods';
import { tileKind } from '../data/TileKinds';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { WORK } from '../utils/Work';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const named = (name: string) => ALL_ITEMS.find(item => item.name === name)!;
const founded = (): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Forest, worldSeed: 12345, day: 3, bases: [] });

/** A tile just east of the cleared start, and one on the cleared ground. */
const EAST: Position = { x: 16, y: 5 };
const SPOT: Position = { x: 3, y: 3 };

/** The ground at a tile made into a kind of the test's choosing. */
const withKind = (base: Base, at: Position, kind: string): Base => setTile(base, 0, at, { refill: { kind } });

const wren = () => makeCharacter({ id: 'wren', name: 'Wren' });
const withAxe = () => makeCharacter({ id: 'wren', name: 'Wren', inventoryItems: [{ itemId: named('Hatchet').id, quantity: 1 }] });
const source = (base: Base, members = [wren()]) => ({ base, depth: 0, members, items: ALL_ITEMS });

describe('a tile to clear', () => {
    it('says what it is, what doing it is called, and what it gives', () => {
        const site = clearingSite({ ...source(withKind(founded(), EAST, 'tree'), [withAxe()]), position: EAST })!;
        expect(site.title).toBe('Tree');
        expect(site.doing).toBe('Chop down the tree');
        expect(site.refusal).toBeNull();
        expect(site.blocked).toBeUndefined();
        expect(site.lines).toContain('Needs an axe: you have one.');
        expect(site.lines).toContain('Gives 1 to 3: mostly timber, sometimes mushrooms or feathers.');
    });

    it('says the tool that is missing before anybody swings, as the clear itself would', () => {
        const base = withKind(founded(), EAST, 'tree');
        const site = clearingSite({ ...source(base), position: EAST })!;
        const step = clearStep({ ...source(base), position: EAST });
        expect(step.status).toBe('refused');
        expect(site.refusal).not.toBeNull();
        expect(site.blocked).toBe('needs an axe');
        expect(site.refusal).toMatch(/^It takes an axe/);
        expect(site.lines.some(line => line.startsWith('Needs'))).toBe(false);
        expect(site.lines.join(' ')).toMatch(/crude stone hatchet .* by hand/);
        /* And none of it when the axe is there. */
        expect(clearStep({ ...source(base, [withAxe()]), position: EAST }).status).toBe('working');
    });

    it('counts the strokes that are left, at the pace of whoever is best', () => {
        const base = withKind(founded(), EAST, 'brush');
        const fresh = clearingSite({ ...source(base), position: EAST })!;
        expect(fresh.strokes).toBe(WORK.short);
        expect(fresh.done).toBe(0);
        const step = clearStep({ ...source(base), position: EAST });
        if (step.status !== 'working') throw new Error('expected work');
        const begun = clearingSite({ ...source(step.base), position: EAST })!;
        expect(begun.strokes).toBe(WORK.short - 1);
        expect(begun.done).toBeCloseTo(1 / WORK.short);

        const skilled = wren();
        skilled.skills = { ...skilled.skills, woodcutting: { level: 10, experience: 0 } as never };
        expect(clearingSite({ ...source(base, [skilled]), position: EAST })!.strokes).toBe(WORK.short / 2);
    });

    it('says why ground that never clears does not, and offers no work on it', () => {
        const site = clearingSite({ ...source(withKind(founded(), EAST, 'open_water')), position: EAST })!;
        expect(site.refusal).toBe(tileKind('open_water')!.closed);
        expect(site.blocked).toBe('cannot be cleared');
        expect(site.lines).toEqual([]);
    });

    it('is nothing where there is nothing to clear', () => {
        expect(clearingSite({ ...source(founded()), position: SPOT })).toBeNull();
        expect(clearingSite({ ...source(founded()), position: { x: 40, y: 40 } })).toBeNull();
    });

    it('has a verb for every kind, and words for what every kind gives', () => {
        expect(clearingVerb(tileKind('boulder')!)).toBe('Break up');
        expect(clearingVerb(tileKind('brush')!)).toBe('Cut back');
        expect(clearingVerb(tileKind('meadow')!)).toBe('Clear');
        expect(clearingVerb(tileKind('bog')!)).toBe('Dig out');
        expect(clearingVerb(tileKind('ruins')!)).toBe('Break open');
        expect(clearingVerb(tileKind('tall_grass')!)).toBe('Gather in');
        expect(yieldWords(tileKind('boulder')!)).toBe('Gives 1 to 3 stone.');
    });
});

describe('something to place', () => {
    const wall = tileRecipe('wall')!;
    const timberWall = materialChoice(wall, 'timber')!;
    const road = tileRecipe('road')!;
    const gravel = materialChoice(road, 'gravel')!;

    it('says what it costs, what is to hand, and how many that is enough for', () => {
        const base = storeItems(founded(), named('Stone').id, 5);
        expect(costLines(gravel, source(base))).toEqual([{ text: '1 Stone (5 to hand)', short: false }]);
        expect(enoughFor(gravel, source(base))).toBe(5);
        expect(costLines(timberWall, source(base))).toEqual([{ text: '3 Timber (0 to hand)', short: true }]);
        expect(enoughFor(timberWall, source(base))).toBe(0);
        expect(enoughFor(materialChoice(road, 'dirt')!, source(base))).toBeNull();
        const summary = placingSummary({ ...source(base), recipe: road, choice: gravel });
        expect(summary.enough).toBe(5);
        expect(summary.work).toBe(`${WORK.short} strokes of work for Wren (Mining 0).`);
    });

    it('refuses for the reason building would give, and a plan only for the ground', () => {
        const base = founded();
        const what = { ...source(base), position: SPOT, recipe: road, choice: gravel };
        const step = buildStep(what);
        expect(step.status).toBe('refused');
        expect(placingRefusal(what)).toBe(step.status === 'refused' ? step.reason : null);
        expect(placingRefusal(what)).toMatch(/still needs 1 more Stone/);
        /* A ghost asks nothing of the materials. */
        expect(placingRefusal({ ...what, plan: true })).toBeNull();
        expect(placingRefusal({ ...what, position: EAST, plan: true })).toBe('Only cleared ground can be built on.');
        /* With the stone there, it goes. */
        expect(placingRefusal({ ...what, base: storeItems(base, named('Stone').id, 1) })).toBeNull();
    });
});

describe('a planned tile, a broken one, a built one', () => {
    const road = tileRecipe('road')!;
    const gravel = materialChoice(road, 'gravel')!;

    it('says what a plan still needs, and how far it is', () => {
        const planned = planTile({ base: founded(), depth: 0, position: SPOT, recipe: road, choice: gravel });
        const waiting = plannedSite({ ...source(planned), position: SPOT })!;
        expect(waiting.title).toBe('Planned: gravel road');
        expect(waiting.doing).toBe('Build the gravel road');
        expect(waiting.refusal).toBe('It still needs 1 more Stone.');
        expect(waiting.done).toBe(0);

        const stocked = storeItems(planned, named('Stone').id, 2);
        const step = buildStep({ ...source(stocked), position: SPOT, recipe: road, choice: gravel });
        if (step.status !== 'working') throw new Error('expected work');
        const begun = plannedSite({ ...source(step.base), position: SPOT })!;
        expect(begun.refusal).toBeNull();
        expect(begun.doing).toBe('Go on with the gravel road');
        expect(begun.strokes).toBe(WORK.short - 1);
        expect(plannedSite({ ...source(founded()), position: SPOT })).toBeNull();
    });

    it('says what taking a built tile down gives back', () => {
        const built = setTile(founded(), 0, SPOT, { state: 'built', built: 'timber_wall', variant: 'timber', recipe: 'wall' });
        const site = builtSite(built, 0, SPOT)!;
        expect(site.title).toBe('Timber wall');
        expect(site.doing).toBe('Take down the timber wall');
        expect(site.lines).toEqual(['Gives back 1 Timber, into the store.']);
        expect(builtSite(founded(), 0, SPOT)).toBeNull();
    });

    it('says what mending a broken tile takes', () => {
        const broken = setTile(founded(), 0, SPOT, { state: 'broken', built: 'timber_wall', variant: 'timber', recipe: 'wall' });
        const site = brokenSite({ ...source(broken), position: SPOT })!;
        expect(site.title).toBe('Broken: timber wall');
        expect(site.doing).toBe('Mend the timber wall');
        expect(site.refusal).toMatch(/needs 1 more Timber/);
        expect(brokenSite({ ...source(founded()), position: SPOT })).toBeNull();
    });
});

describe('many tiles in one go', () => {
    it('finds who stands beside a tile, and the first of a list that somebody does', () => {
        const party = [{ x: 5, y: 5 }, { x: 9, y: 9 }];
        expect(inReach(party, { x: 6, y: 6 })).toBe(true);
        /* Not from on top of it, and not from two away: the rule of every job at a base. */
        expect(inReach(party, { x: 5, y: 5 })).toBe(false);
        expect(inReach(party, { x: 7, y: 5 })).toBe(false);
        expect(firstInReach([{ x: 1, y: 1 }, { x: 10, y: 9 }, { x: 6, y: 5 }], party)).toEqual({ x: 10, y: 9 });
        expect(firstInReach([{ x: 1, y: 1 }], party)).toBeNull();
    });

    it('lays a row from one tile to another, along a row or a column only', () => {
        expect(rowBetween({ x: 2, y: 3 }, { x: 5, y: 3 })).toEqual([{ x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 }]);
        expect(rowBetween({ x: 2, y: 3 }, { x: 2, y: 1 })).toEqual([{ x: 2, y: 3 }, { x: 2, y: 2 }, { x: 2, y: 1 }]);
        expect(rowBetween({ x: 2, y: 3 }, { x: 4, y: 5 })).toBeNull();
        expect(rowBetween({ x: 2, y: 3 }, { x: 2, y: 3 })).toBeNull();
        expect(rowBetween({ x: 0, y: 0 }, { x: ROW_LIMIT, y: 0 })).toBeNull();
        expect(rowBetween({ x: 0, y: 0 }, { x: ROW_LIMIT - 1, y: 0 })).toHaveLength(ROW_LIMIT);
    });

    it('finds the tiles like one close by, itself first, and only ground still to clear', () => {
        let base = founded();
        [{ x: 16, y: 4 }, EAST, { x: 16, y: 6 }, { x: 17, y: 5 }].forEach(at => { base = withKind(base, at, 'tree'); });
        base = withKind(base, { x: 16, y: 7 }, 'boulder');
        const like = likeNearby(base, 0, EAST);
        expect(like[0]).toEqual(EAST);
        expect(like).toEqual(expect.arrayContaining([{ x: 16, y: 4 }, { x: 16, y: 6 }]));
        expect(like).not.toContainEqual({ x: 16, y: 7 });
        like.forEach(at => expect(Math.max(Math.abs(at.x - EAST.x), Math.abs(at.y - EAST.y))).toBeLessThanOrEqual(3));
        /* Nothing on cleared ground, and nothing of what never clears. */
        expect(likeNearby(base, 0, SPOT)).toEqual([]);
        expect(likeNearby(withKind(base, EAST, 'open_water'), 0, EAST)).toEqual([]);
    });

    it('lets a mark wait on ground that is seen and still to clear, and on nothing else', () => {
        const base = withKind(withKind(founded(), EAST, 'tree'), { x: 16, y: 6 }, 'open_water');
        expect(awaitsClearing(base, 0, EAST)).toBe(true);
        expect(awaitsClearing(base, 0, SPOT)).toBe(false);
        expect(awaitsClearing(base, 0, { x: 16, y: 6 })).toBe(false);
        expect(awaitsClearing(base, 0, { x: 60, y: 60 })).toBe(false);
    });
});
