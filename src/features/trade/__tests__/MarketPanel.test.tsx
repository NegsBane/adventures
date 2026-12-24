/**
 * The Market panel, as it reads: where it is and who holds it, what is traded here and how
 * dear, what the party carries and its worth here, and where loads change hands.
 */

import { render, screen, within } from '@testing-library/react';
import { MarketPanel } from '../components/MarketPanel';
import { Biome } from '../../world/types/Biome';
import { FactionId, FACTIONS } from '../../factions/types/Faction';
import { BIOMES } from '../../world/types/Biome';

/** What the land trades: its plenty, then what it lacks (as the panel lists them). */
const tradedGoods = (biome: Biome) => [...BIOMES[biome].resources, ...BIOMES[biome].scarcities].map(tag => ({ tag }));

describe('the Market panel', () => {
    it("says where it is, and lists every good traded here with how dear it is", () => {
        render(<MarketPanel biome={Biome.Grassland} faction={FactionId.Crown} standings={{}} placeName="Hartwell" />);
        expect(screen.getByText('Hartwell')).toBeTruthy();
        expect(screen.getByText(new RegExp(`${BIOMES[Biome.Grassland].name}, ${FACTIONS[FactionId.Crown].adjective} held`))).toBeTruthy();
        const list = screen.getByRole('region', { name: 'Market' }).querySelector('.market-list') as HTMLElement;
        const goods = tradedGoods(Biome.Grassland);
        expect(within(list).getAllByRole('listitem')).toHaveLength(goods.length);
        goods.forEach(({ tag }) => expect(within(list).getByText(tag)).toBeTruthy());
        expect(within(list).getAllByText(/^(par|[+-]?\d+%)$/).length).toBe(goods.length);
    });

    it('shows what the party carries and its worth here, and where loads change hands', () => {
        const [first] = tradedGoods(Biome.Grassland);
        render(
            <MarketPanel biome={Biome.Grassland} faction={FactionId.Crown} standings={{}} cargo={{ [first.tag]: 2 }} dealerHere />
        );
        expect(screen.getByText(/Carrying/).textContent).toMatch(/Carrying 2 of \d+ loads — worth .+ here/);
        expect(screen.getByText(/Find the market trader or the warehouse factor in this town/)).toBeTruthy();
    });
});
