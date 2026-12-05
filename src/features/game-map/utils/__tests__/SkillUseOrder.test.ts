/**
 * The Try bar keeps its order.
 *
 * Reported from play: the buttons changed places as the party walked, because offers were
 * listed in the order their targets were found round the character.
 */

import { inCatalogueOrder, SKILL_USES } from '../SkillUses';

const offer = (useId: string, skillIds: string[]) => ({
    use: { id: useId },
    skills: skillIds.map(id => ({ id }))
});

it('lists uses in the catalogue order, whatever order they were found in', () => {
    const found = [offer('search', []), offer('disarm_trap', []), offer('pick_lock', [])];
    const shuffled = [found[2], found[0], found[1]];

    const expected = SKILL_USES.map(one => one.id).filter(id =>
        ['search', 'disarm_trap', 'pick_lock'].includes(id));

    expect(inCatalogueOrder(found).map(one => one.use.id)).toEqual(expected);
    expect(inCatalogueOrder(shuffled).map(one => one.use.id)).toEqual(expected);
});

it('lists the skills under a use in the catalogue order, not best first', () => {
    const search = SKILL_USES.find(one => one.id === 'search')!;
    const bestFirst = offer('search', [...search.skills].reverse());

    expect(inCatalogueOrder([bestFirst])[0].skills.map(one => one.id)).toEqual(search.skills);
});
