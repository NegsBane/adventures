/**
 * The Factions panel, as it is seen and pressed: who holds the ground here, every faction's
 * standing with the party, and handing a place to its claimant.
 */

import { render, screen, fireEvent, within } from '@testing-library/react';
import { FactionPanel } from '../components/FactionPanel';
import { FactionId, FACTIONS } from '../types/Faction';

describe('the Factions panel', () => {
    it('says who holds the ground here, and that the party took it', () => {
        render(<FactionPanel standings={{}} here={FactionId.Crown} placeName="Hartwell" changedHands />);
        const here = screen.getByText(/is held by/).closest('p') as HTMLElement;
        expect(within(here).getByText('Hartwell')).toBeTruthy();
        expect(within(here).getByText(FACTIONS[FactionId.Crown].name)).toBeTruthy();
        expect(within(here).getByText(/by your doing/)).toBeTruthy();
    });

    it("shows every faction's standing with the party, and its rival", () => {
        render(<FactionPanel standings={{ [FactionId.Crown]: 30, [FactionId.Consortium]: -40 }} />);
        const entry = (id: FactionId) => screen.getByText(FACTIONS[id].name).closest('li') as HTMLElement;
        expect(within(entry(FactionId.Crown)).getByText('trusted')).toBeTruthy();
        expect(within(entry(FactionId.Consortium)).getByText('hostile')).toBeTruthy();
        expect(within(entry(FactionId.Covenant)).getByText('neutral')).toBeTruthy();
        expect(within(entry(FactionId.Crown)).getByText(`Rival: ${FACTIONS[FACTIONS[FactionId.Crown].rivalId].name}`)).toBeTruthy();
        /* Nothing to claim, so nothing to press. */
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('hands a place to its claimant when asked', () => {
        const onClaim = jest.fn();
        render(
            <FactionPanel
                standings={{}} here={FactionId.Crown} placeName="Hartwell"
                claimable={{ holder: FactionId.Crown, claimant: FactionId.Freeholders }} onClaim={onClaim}
            />
        );
        expect(screen.getByText(/would take this place/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: `Hand it to ${FACTIONS[FactionId.Freeholders].adjective}` }));
        expect(onClaim).toHaveBeenCalledTimes(1);
    });
});
