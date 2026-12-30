/**
 * Joining had no moment: a new portrait at the edge of the screen, and the coin they brought only
 * after the next load.
 */

import { act, fireEvent, render, screen } from '@testing-library/react';
import { CLASSES } from '../../character-builder/data/Classes';
import { RACES } from '../../character-builder/data/Races';
import { makeCharacter } from '../../../test/characterFactory';
import { JoinBanner } from '../components/JoinBanner';
import { announceJoining, joiningWords } from '../utils/Joining';

it('has something to say for every class and kin', () => {
    const base = makeCharacter({ id: 'c', name: 'Finn Ashby' });
    const said = new Set(CLASSES.flatMap(characterClass => RACES.map(race => joiningWords({ ...base, name: `Finn ${race.name}`, characterClass, race }))));
    expect(said.size).toBeGreaterThan(20);
    said.forEach(line => expect(line).not.toMatch(/undefined/));
});

it('shows who has joined, what they said and what they brought, one after the other', () => {
    render(<JoinBanner />);
    expect(screen.queryByRole('button')).toBeNull();
    const finn = makeCharacter({ id: 'a', name: 'Finn' });
    act(() => {
        announceJoining({ character: finn, says: 'Fine. Which way?', copper: 4300 });
        announceJoining({ character: { ...finn, id: 'b', name: 'Edda' }, says: 'Well.', copper: 0 });
    });
    expect(screen.getByText('Finn joins you')).toBeInTheDocument();
    expect(screen.getByText(/43g/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('Edda joins you')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.queryByRole('button')).toBeNull();
});
