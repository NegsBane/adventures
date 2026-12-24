/**
 * A guild's mercenary can be hired once.
 *
 * Reported: *"At a guild I am given the option to hire the same character multiple times."* The
 * panel remembered a hire in its own state, gone when it closed, and rebuilt the roster whenever
 * the party changed — minting the same person under a new id, so the button came straight back.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GuildPanel } from '../components/GuildPanel';
import { generateGuildRoster } from '../utils/HireGeneration';
import { createRng } from '../../../shared/utils/Rng';
import { createSoloParty } from '../../party/types/Party';
import { makeCharacter } from '../../../test/characterFactory';
import { Character } from '../../character-builder/types/Character';

/** A town and day whose guild has somebody on its books — three in ten do. */
const withSomebody = (): { seed: number; day: number } => {
    for (let seed = 1; seed < 500; seed++) {
        const roster = generateGuildRoster({ locationSeed: seed, rng: createRng(seed).derive('guild'), day: 0 });
        if (roster.length > 0) return { seed, day: 0 };
    }
    throw new Error('no guild with a hire');
};

const panel = (props: { seed: number; members: Character[]; hired?: string[]; onHire?: jest.Mock }) => {
    const party = { ...createSoloParty(props.members[0].id), gold: { gold: 999, silver: 0, copper: 0 } };
    return (
        <GuildPanel
            locationSeed={props.seed}
            day={0}
            locationName="Hartwell"
            party={party}
            members={props.members}
            wounded={[]}
            reserve={[]}
            onDowntime={jest.fn()}
            onHire={props.onHire ?? jest.fn(() => true)}
            hired={props.hired}
            onBench={jest.fn()}
            onSwap={jest.fn()}
            onRecall={jest.fn()}
        />
    );
};

it('gives every offer a key that survives the roster being rebuilt', () => {
    const { seed } = withSomebody();
    const first = generateGuildRoster({ locationSeed: seed, rng: createRng(seed).derive('guild'), day: 0 });
    const again = generateGuildRoster({ locationSeed: seed, rng: createRng(seed).derive('guild'), day: 0 });

    expect(first[0].key).toBe(again[0].key);
    expect(first[0].character.id).not.toBe(again[0].character.id);
});

it('stays hired when the party changes and the roster is rebuilt', async () => {
    const { seed } = withSomebody();
    const hero = makeCharacter({ id: 'hero' });
    const onHire = jest.fn(() => true);
    const view = render(panel({ seed, members: [hero], onHire }));

    await userEvent.click(screen.getByRole('button', { name: 'Hire' }));
    expect(onHire).toHaveBeenCalledTimes(1);
    const key = (onHire.mock.calls[0] as unknown[])[2] as string;
    expect(key).toBeTruthy();

    /* The hire joins: the party changes, which rebuilds the roster with a new id. */
    view.rerender(panel({ seed, members: [hero, makeCharacter({ id: 'hired' })], onHire, hired: [key] }));

    expect(screen.getByRole('button', { name: 'Hired' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Hire' })).toBeNull();
});

it('stays hired when the guild is visited again', () => {
    const { seed } = withSomebody();
    const roster = generateGuildRoster({ locationSeed: seed, rng: createRng(seed).derive('guild'), day: 0 });

    render(panel({ seed, members: [makeCharacter({ id: 'hero' })], hired: [roster[0].key] }));

    expect(screen.getByRole('button', { name: 'Hired' })).toBeDisabled();
});

