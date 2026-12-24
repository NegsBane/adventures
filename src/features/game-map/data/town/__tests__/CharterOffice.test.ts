/**
 * Every settlement can issue a Base Charter: a reeve, a clerk, or its elder. A homestead of eight
 * had nobody who could, and a party there could never found a base (the base Phase 1 playtest).
 */

import { generateCityLevel, CHARTER_ROLES } from '../../CityGeneration';
import { SERVICE_BY_ROLE } from '../../../../trade/utils/Services';
import { BASE_CHARTER } from '../../../../bases/utils/Founding';
import { createRng } from '../../../../../shared/utils/Rng';

describe('a charter in every settlement', () => {
    it('is issued by every charter role', () => {
        CHARTER_ROLES.forEach(role => expect(SERVICE_BY_ROLE[role]?.stocks).toEqual([BASE_CHARTER]));
    });

    it('has somebody to issue it in every homestead', () => {
        for (let seed = 1; seed <= 30; seed++) {
            const level = generateCityLevel({ rng: createRng(seed), name: 'Homestead', population: 8, biome: 'grassland', quarter: 0 } as never);
            const roles = level.room.cells.flat()
                .filter(cell => cell.placementType === 'npc_location')
                .map(cell => String(cell.properties?.role ?? ''));
            expect(roles.some(role => CHARTER_ROLES.includes(role))).toBe(true);
        }
    });
});
