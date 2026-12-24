/**
 * A settlement's promises, and the people who keep them.
 *
 * The town generator guarantees a settlement of the right size a bed, healing, a shop and a
 * hire, and keeps each promise by placing a **building**. The player collects it by talking to
 * that building's **occupant**, whose trade has to appear in `SERVICE_BY_ROLE`.
 *
 * Those are two lists that have to agree, and nothing made them. `guesthouse` became a second
 * provider of the `bed` guarantee — correctly, because with the inn as the only provider every
 * settlement over fifty people got the same inn — and its occupant, the `host`, had no service
 * at all. A town whose bed came from a guesthouse left the party with **nowhere to rest**: no
 * healing, no injuries mended, no conditions lifted, no focus restored.
 *
 * It was found by a player asking what the Host was for. This is the test that should have.
 */

import { ESSENTIAL_SERVICES } from '../../../game-map/data/town/Pressure';
import { TOWN_PARTS_BY_ID } from '../../../game-map/data/TownElements';
import { serviceFor } from '../Services';

/**
 * Providers whose occupant is deliberately not a vendor.
 *
 * `guildhall` is the only one, and it is not a fault: hiring is reached through the Guild
 * sidebar tab, which appears whenever the party is in a city, so the promise is kept through a
 * different door. Listed here rather than silently skipped, because the exemption is the
 * interesting part — the guildmaster stands exactly where the host stood, and this would break
 * if that tab ever became building-scoped rather than city-scoped.
 */
const KEPT_ELSEWHERE: Record<string, string> = {
    guildhall: 'hiring is reached through the Guild tab, not through the guildmaster'
};

describe('every guaranteed service has somebody who performs it', () => {
    const providers = Object.entries(ESSENTIAL_SERVICES).flatMap(([promise, service]) =>
        service.providers.map(id => ({ promise, id })));

    it('has providers to check', () => {
        // A vacuous pass here would hide the whole point of the file.
        expect(providers.length).toBeGreaterThan(0);
    });

    it.each(providers)('$promise: $id is a part the generator knows', ({ id }) => {
        expect(TOWN_PARTS_BY_ID.get(id)).toBeDefined();
    });

    it.each(providers)('$promise: $id has an occupant', ({ id }) => {
        expect(TOWN_PARTS_BY_ID.get(id)?.role).toBeTruthy();
    });

    it.each(providers)('$promise: $id\'s occupant offers a service', ({ id }) => {
        const role = TOWN_PARTS_BY_ID.get(id)?.role;

        if (KEPT_ELSEWHERE[id]) {
            // Assert the exemption rather than skipping it, so removing the other door fails here.
            expect(serviceFor(role)).toBeNull();
            return;
        }

        expect(serviceFor(role)).not.toBeNull();
    });

    /**
     * And the promise matches the trade.
     *
     * A bed provider whose occupant sells bulk grain would satisfy the check above and strand
     * the party exactly as before.
     */
    const EXPECTED: Record<string, string[]> = {
        bed: ['rest'],
        healing: ['care', 'rest'],
        shop: ['shop', 'commodities'],
        hire: []
    };

    it.each(providers.filter(({ id }) => !KEPT_ELSEWHERE[id]))(
        '$promise: $id offers a service of the right kind',
        ({ promise, id }) => {
            const service = serviceFor(TOWN_PARTS_BY_ID.get(id)?.role);
            expect(service).not.toBeNull();
            expect(EXPECTED[promise]).toContain(service!.kind);
        }
    );
});
