/**
 * The Travel tab.
 *
 * Mostly here for the settlement label: `population` is the number a town's name, extent and
 * contents are all derived from, and the tier that number falls in is what the player is
 * actually choosing between when two entries are four days apart.
 */

import { render, screen } from '@testing-library/react';
import { FastTravelPanel } from '../FastTravelPanel';
import { WorldLocation } from '../../../world/types/World';
import { FastTravelDestination } from '../../utils/FastTravel';

const location = (over: Partial<WorldLocation> = {}): WorldLocation => ({
    id: 'loc_city_0_0',
    name: 'Ashford',
    kind: 'city',
    position: { x: 4, y: 4 },
    seed: 1,
    difficulty: 1,
    discovered: true,
    ...over
} as WorldLocation);

const destination = (over: Partial<FastTravelDestination> = {}): FastTravelDestination => ({
    location: location(),
    distance: 6,
    days: 2,
    here: false,
    ...over
});

const show = (destinations: FastTravelDestination[]) =>
    render(
        <FastTravelPanel destinations={destinations} enabled onTravel={() => undefined} />
    );

describe('what the list says about a place', () => {
    it('names the size of a settlement and how many live there', () => {
        show([destination({ location: location({ population: 84 }) })]);
        expect(screen.getByText('Village · 84 people')).toBeInTheDocument();
    });

    it('has the party\'s own bases on it, before the towns', () => {
        show([destination(), destination({ location: location({ id: 'b', kind: 'base', name: 'Forest Camp' }) })]);
        const headings = screen.getAllByRole('button', { expanded: true }).map(one => one.textContent);
        expect(headings[0]).toMatch(/Your bases/);
        expect(screen.getByText('Forest Camp')).toBeInTheDocument();
    });

    it('groups the thousands, so a city reads as one', () => {
        show([destination({ location: location({ population: 10_000 }) })]);
        expect(screen.getByText(/^City · 10,000 people$/)).toBeInTheDocument();
    });

    /** A camp of one is a person, not a people. */
    it('counts a single resident in the singular', () => {
        show([destination({ location: location({ population: 1 }) })]);
        expect(screen.getByText('Camp · 1 person')).toBeInTheDocument();
    });

    it('says nothing about a dungeon, which has no population', () => {
        show([destination({ location: location({ kind: 'dungeon', name: 'The Deep' }) })]);

        expect(screen.getByText('The Deep')).toBeInTheDocument();
        expect(screen.queryByText(/people/)).not.toBeInTheDocument();
    });

    /**
     * A world saved before populations were drawn still loads.
     *
     * The label is dropped rather than guessed: an invented number would disagree with the
     * town the player walks into.
     */
    it('says nothing when a settlement has no population recorded', () => {
        show([destination()]);

        expect(screen.getByText('Ashford')).toBeInTheDocument();
        expect(screen.queryByText(/people/)).not.toBeInTheDocument();
    });

    it('still shows the journey alongside the size', () => {
        show([destination({ location: location({ population: 84 }) })]);

        expect(screen.getByText('Village · 84 people')).toBeInTheDocument();
        expect(screen.getByText('6 tiles · 2 days')).toBeInTheDocument();
    });

    it('labels somewhere the party is already standing', () => {
        show([destination({ here: true, location: location({ population: 400 }) })]);

        expect(screen.getByText('You are here')).toBeInTheDocument();
        expect(screen.getByText('Small Town · 400 people')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /set out/i })).not.toBeInTheDocument();
    });
});

describe('an empty list', () => {
    it('explains how somewhere gets onto it', () => {
        show([]);
        expect(screen.getByText(/Nowhere to return to yet/)).toBeInTheDocument();
    });
});
