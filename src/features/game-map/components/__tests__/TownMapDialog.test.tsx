/**
 * The town map, as it is used: a real town drawn whole, its people listed by trade, a group
 * folded and opened, a person marked on the map and cleared, and the map closed three ways.
 */

import { render, screen, fireEvent, within } from '@testing-library/react';
import { TownMapDialog } from '../TownMapDialog';
import { buildCityInstance } from '../../data/CityGeneration';
import { createRng } from '../../../../shared/utils/Rng';

const town = () => {
    const built = buildCityInstance({ rng: createRng(4242), name: 'Hartwell', population: 400, biome: 'grassland', locationId: 'loc_hartwell' } as never);
    return { quarters: built.instances, templates: new Map(built.rooms.map(room => [room.id, room])) };
};

const open = (onClose = jest.fn()) => {
    const { quarters, templates } = town();
    const view = render(
        <TownMapDialog townName="Hartwell" quarters={quarters} templates={templates} currentMapId={quarters[0].id} seed={4242} onClose={onClose} />
    );
    return { onClose, view };
};

describe('the town map', () => {
    it('draws the town, and lists its people by trade', () => {
        open();
        expect(screen.getByRole('dialog', { name: 'Map of Hartwell' })).toBeTruthy();
        expect(screen.getByRole('img', { name: /Map of Hartwell/ })).toBeTruthy();
        const people = screen.getByRole('complementary', { name: 'People of Hartwell' });
        expect(within(people).getByText(/People · \d+/)).toBeTruthy();
        expect(within(people).getAllByRole('button', { expanded: true }).length).toBeGreaterThan(0);
    });

    it('folds a trade away and opens it again, and marks a person on the map and clears them', () => {
        open();
        const people = screen.getByRole('complementary', { name: 'People of Hartwell' });
        const group = within(people).getAllByRole('button', { expanded: true })[0];
        const section = group.closest('section') as HTMLElement;
        const listed = within(section).getAllByRole('button', { pressed: false }).length;
        expect(listed).toBeGreaterThan(0);

        fireEvent.click(group);
        expect(group.getAttribute('aria-expanded')).toBe('false');
        expect(within(section).queryAllByRole('button', { pressed: false })).toHaveLength(0);
        fireEvent.click(group);
        expect(group.getAttribute('aria-expanded')).toBe('true');

        const person = within(section).getAllByRole('button', { pressed: false })[0];
        fireEvent.click(person);
        expect(person.getAttribute('aria-pressed')).toBe('true');
        expect(document.querySelector('.town-map-person-name')).not.toBeNull();
        fireEvent.click(person);
        expect(person.getAttribute('aria-pressed')).toBe('false');
        expect(document.querySelector('.town-map-person-name')).toBeNull();
    });

    it('closes by its button, by Escape, and by a click outside it', () => {
        const first = open();
        fireEvent.click(screen.getByRole('button', { name: 'Close the town map' }));
        expect(first.onClose).toHaveBeenCalledTimes(1);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(first.onClose).toHaveBeenCalledTimes(2);
        /* On the backdrop, pressed: it listens for the mouse going down, so a drag that ends outside does not close it. */
        fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
        expect(first.onClose).toHaveBeenCalledTimes(3);
        /* A click inside it is not a click outside it. */
        fireEvent.mouseDown(screen.getByRole('dialog'));
        expect(first.onClose).toHaveBeenCalledTimes(3);
    });
});
