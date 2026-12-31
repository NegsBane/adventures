/**
 * An axe and a pickaxe can be had in a town. In one of 1,850 people no shop had either, the sawyer
 * included, and nothing at a base goes on without them.
 */

import { alsoSmith, SERVICE_BY_ROLE, smithsStandIn, TownService } from '../utils/Services';
import { shopStock } from '../utils/Shops';
import { toolTierOf } from '../../bases/data/Tools';
import { ALL_ITEMS } from '../../items/data';
import { Biome } from '../../world/types/Biome';
import { FactionId } from '../../factions/types/Faction';
import { createRng } from '../../../shared/utils/Rng';

const shelf = (service: TownService, seed: string, week = 0, difficulty = 1) => shopStock({
    rng: createRng(seed), catalog: ALL_ITEMS, service, week, difficulty,
    context: { biome: Biome.Grassland, faction: FactionId.Crown, standings: {} }
});
const SEEDS = ['r0:1,1', 'r0:9,4', 'r2:12,8', 'r7:3,30'];

describe('tools in a town', () => {
    it.each(['sawyer', 'carpenter'])('the %s always has an axe that fells a tree', role => {
        SEEDS.forEach(seed => [0, 1, 2].forEach(week => expect(
            shelf(SERVICE_BY_ROLE[role], seed, week).some(entry => toolTierOf(entry.item, 'axe') > 0)).toBe(true)));
    });

    it.each(['smith', 'armourer', 'ironmonger'])('the %s always has a pickaxe', role => {
        SEEDS.forEach(seed => [0, 1, 2].forEach(week => expect(
            shelf(SERVICE_BY_ROLE[role], seed, week).some(entry => toolTierOf(entry.item, 'pickaxe') > 0)).toBe(true)));
    });

    it('whoever stands in for a smith has the pickaxe too, whatever trade that is', () => {
        ['farrier', 'ironmonger', 'shopkeeper', 'trader', 'merchant', 'pedlar', 'tinker'].forEach(role => {
            expect(smithsStandIn(new Set([role]))).toBe(role);
            expect(shelf(alsoSmith(SERVICE_BY_ROLE[role]), 'r0:1,1').filter(entry => entry.item.name === 'Pickaxe / Mattock')).toHaveLength(1);
        });
    });

    /* A town that somebody knows keeps the shelves it had. */
    it('changes nothing else on a shelf', () => {
        ['sawyer', 'carpenter', 'smith', 'armourer', 'ironmonger'].forEach(role => SEEDS.forEach(seed => {
            const service = SERVICE_BY_ROLE[role];
            const said = (entries: ReturnType<typeof shelf>) => entries
                .filter(entry => !service.tools!.includes(entry.item.name)).map(entry => `${entry.quantity} ${entry.item.id}`);
            expect(said(shelf(service, seed, 3, 5))).toEqual(said(shelf({ ...service, tools: undefined }, seed, 3, 5)));
        }));
    });
});
