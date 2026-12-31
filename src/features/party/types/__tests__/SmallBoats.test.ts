/** A rowboat and a canoe: made from what is gathered, for one or two, slow, and not worth a raider's while. */

import { ALL_ITEMS } from '../../../items/data';
import { GEAR } from '../../../crafting/data/Gear';
import { TOOL_ROLES } from '../../../crafting/data/Smithy';
import { avoidanceFor, bestOfKind, conveyanceById, isMadeOnly, paceFor, whyNoBoat } from '../Conveyance';

const SMALL = ['rowboat', 'canoe'];

it('can be made at the bench, with crude tools, from things there are', () => {
    SMALL.forEach(id => {
        const blueprint = GEAR.find(one => one.conveyance === id)!;
        expect(blueprint.name).toBe(conveyanceById(id)!.name);
        expect(isMadeOnly(conveyanceById(id)!)).toBe(true);
        blueprint.consumes.forEach(({ item }) => expect([item, ALL_ITEMS.some(one => one.name === item)]).toEqual([item, true]));
        blueprint.tools.forEach(role => expect([role, TOOL_ROLES[role].items.some(name => name.startsWith('Crude'))]).toEqual([role, true]));
    });
});

it('hold two, and a larger party takes the boat with room for it', () => {
    SMALL.forEach(id => {
        expect(bestOfKind([id], 'boat', 1)?.id).toBe(id);
        expect(bestOfKind([id], 'boat', 2)?.id).toBe(id);
        expect(bestOfKind([id], 'boat', 3)).toBeNull();
        expect(bestOfKind([id, 'fishing_boat'], 'boat', 3)?.id).toBe('fishing_boat');
    });
    expect(bestOfKind(SMALL, 'boat', 2)?.id).toBe('canoe');
});

it('say why a party cannot put to sea', () => {
    expect(whyNoBoat(['canoe'], 2)).toBeNull();
    expect(whyNoBoat(['canoe'], 3)).toBe('The canoe holds two, and there are three of you.');
    expect(whyNoBoat(['rowboat', 'fishing_boat'], 4)).toBeNull();
    expect(whyNoBoat([], 1)).toMatch(/no boat.*can be made/);
    expect(whyNoBoat(['riding_horse'], 1)).toMatch(/no boat/);
});

it('are slower than any boat with a sail, and meet nobody at sea; the others do', () => {
    SMALL.forEach(id => {
        expect(paceFor([id], true, 2)).toBeGreaterThan(paceFor(['fishing_boat'], true, 2));
        expect(bestOfKind([id], 'boat', 2)?.noDeck).toBe(true);
        expect(avoidanceFor([id], false, 2)).toBe(0);
    });
    expect(bestOfKind(['fishing_boat', 'canoe'], 'boat', 2)?.noDeck).toBeUndefined(); // they sail the faster one
    expect(paceFor(['canoe'], true, 2)).toBeLessThan(paceFor(['rowboat'], true, 2));
});
