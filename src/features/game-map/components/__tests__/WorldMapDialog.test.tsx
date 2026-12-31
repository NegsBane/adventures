/** The world map says what a place is before one goes there, and takes the party there by the rules of the Travel list. */

import { fireEvent, render, screen } from '@testing-library/react';
import { WorldLocation } from '../../../world/types/World';
import { createWorld, generateChunk } from '../../../world/utils/ChunkGeneration';
import { Biome } from '../../../world/types/Biome';
import { WorldMapDialog } from '../WorldMapDialog';

const world = createWorld({ seed: 20260930 });
const place = (id: string, name: string, kind: WorldLocation['kind'], x: number, more: Partial<WorldLocation> = {}): WorldLocation =>
    ({ id, name, kind, position: { x, y: 0 }, seed: 7, difficulty: 2, discovered: true, biome: Biome.Grassland, ...more });
const at = (location: WorldLocation, distance: number) => ({ location, distance, days: Math.max(1, Math.ceil(distance / 10)), here: distance === 0 });

const town = place('loc_city_0_0', 'Hartwell', 'city', 0, { population: 640 });
const ruin = place('loc_dungeon_2_0', 'the Cold Delve', 'dungeon', 34);
const base = place('base_1', 'Forest Camp', 'base', 60);

const open = (more: Partial<React.ComponentProps<typeof WorldMapDialog>> = {}) => {
    const onTravel = jest.fn();
    const onClose = jest.fn();
    render(
        <WorldMapDialog
            world={world} explored={['0,0', '1,0', '2,0', '3,0']} party={{ x: 0, y: 0 }}
            destinations={[at(town, 0), at(ruin, 34), at(base, 60)]}
            jobs={[{ title: 'The wards are failing', locationId: ruin.id }]}
            enabled onTravel={onTravel} onClose={onClose} {...more}
        />
    );
    return { onTravel, onClose };
};

it('has a marker for every town, ruin and base, and says what one is under the pointer', () => {
    open();
    [town, ruin, base].forEach(one => expect(screen.getByRole('button', { name: one.name })).toBeInTheDocument());
    fireEvent.pointerEnter(screen.getByRole('button', { name: ruin.name }));
    const card = screen.getByRole('status');
    expect(card).toHaveTextContent('the Cold Delve');
    expect(card).toHaveTextContent('monsters of level');
    expect(card).toHaveTextContent('Your job: The wards are failing');
    expect(card).toHaveTextContent('34 tiles away, 4 days on the way');
    fireEvent.pointerLeave(screen.getByRole('button', { name: ruin.name }));
    expect(screen.queryByRole('status')).toBeNull();
});

it('sets out for a place that was clicked, and only from the road', () => {
    const { onTravel } = open();
    fireEvent.click(screen.getByRole('button', { name: base.name }));
    fireEvent.click(screen.getByRole('button', { name: 'Set out' }));
    expect(onTravel).toHaveBeenCalledWith(base);
});

it('says why nobody can set out from inside a place, and that one is there already', () => {
    const { onTravel } = open({ enabled: false });
    fireEvent.click(screen.getByRole('button', { name: ruin.name }));
    expect(screen.getByRole('button', { name: 'Set out' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Leave here first');
    fireEvent.click(screen.getByRole('button', { name: town.name }));
    expect(screen.getByRole('status')).toHaveTextContent('You are here');
    expect(screen.queryByRole('button', { name: 'Set out' })).toBeNull();
    expect(onTravel).not.toHaveBeenCalled();
});

it('shows what was only seen from afar, and that one has to go there first', async () => {
    const keys = [-2, -1, 0, 1, 2].flatMap(x => [-2, -1, 0, 1, 2].map(y => `${x},${y}`));
    const near = keys.flatMap(key => { const [x, y] = key.split(',').map(Number); return generateChunk(world.seed, x, y).locations; });
    open({ explored: keys, destinations: [at(near[0], 5)] });
    expect(near.length).toBeGreaterThan(1);
    fireEvent.click(await screen.findByRole('button', { name: near[1].name }));
    expect(screen.getByRole('status')).toHaveTextContent('Only seen from afar');
    expect(screen.queryByRole('button', { name: 'Set out' })).toBeNull();
});

it('leaves out what is not wanted', () => {
    open();
    fireEvent.click(screen.getByRole('checkbox', { name: /Towns/ }));
    expect(screen.queryByRole('button', { name: town.name })).toBeNull();
    expect(screen.getByRole('button', { name: ruin.name })).toBeInTheDocument();
});
