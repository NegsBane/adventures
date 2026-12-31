/**
 * Backing up and restoring as a player does it, in the game itself: from the title page of a computer
 * with nothing on it, from the list of games, and from the settings.
 *
 * Over real stores, with the whole game rendered. What is asked is that each way leads to its end,
 * that nothing is written before it is said, and that a bad file is told in words.
 */

import 'fake-indexeddb/auto';
import { giveBrowserParts } from '../../../../test/browserParts';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeCharacter } from '../../../../test/characterFactory';
import { AVATARS } from '../../../character-builder/data/Avatars';
import { buildStarterSession } from '../../../game-map/data/StarterMaps';
import { GameMap } from '../../../game-map/GameMap';
import { createWorld } from '../../../world/utils/ChunkGeneration';
import { emptyShelf, Shelf, Stored } from '../../utils/Format';
import { backUpEverything, backUpGame } from '../../utils/Export';
import { readShelf, writeShelf } from '../../utils/Vault';
import { BackupDialog } from '../BackupDialog';
import { useBackup } from '../../hooks/useBackup';

giveBrowserParts();
jest.mock('../../../../shared/utils/Assets', () => ({ loadCatalogue: async (_file: string, shipped: () => unknown[]) => shipped() }));

const PARTY = 'party_1790000000000_abcdefghi';
const game = (id: string, hero: string, name: string): Shelf => {
    const world = createWorld({ seed: id });
    const session = buildStarterSession({ partyId: id, seed: 7, memberIds: [hero], worldId: world.id, worldPosition: world.origin });
    return {
        ...emptyShelf(),
        parties: [{
            id, name, memberIds: [hero], reserveIds: [], marchingOrder: [hero], gold: { gold: 0, silver: 0, copper: 0 }, seed: 1,
            createdAt: new Date(2026, 11, 1), updatedAt: new Date(2026, 11, 2)
        }],
        sessions: [{ ...session, currentLocationId: null, currentLocation: null, prologueRead: true, dayNumber: 4 } as unknown as Stored],
        worlds: [world as unknown as Stored],
        characters: [{ ...makeCharacter({ id: hero, name: `${name}’s hero` }), avatar: AVATARS[0] } as unknown as Stored]
    };
};

/** What the browser was asked to save. */
const saved: Array<{ name: string; blob: Blob }> = [];
const empty = () => writeShelf({ clear: true, put: emptyShelf(), settings: {} });
const pick = (blob: Blob, name = 'adventures-backup.json.gz') =>
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [new File([blob], name)] } });

beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    saved.length = 0;
    await empty();
    let last: Blob;
    Object.assign(URL, { createObjectURL: (blob: Blob) => { last = blob; return 'blob:x'; }, revokeObjectURL: () => undefined });
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { saved.push({ name: this.download, blob: last }); });
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
});

describe('on a new computer', () => {
    it('brings a game in from the title page, and opens it', async () => {
        await writeShelf({ put: game(PARTY, 'char_1790000000000_heroheroh', 'Far Away') });
        const { blob } = await backUpGame(PARTY);
        await empty();

        render(<GameMap startAtTitle />);
        await userEvent.click(await screen.findByRole('button', { name: 'Restore a backup' }));
        pick(blob);
        const found = await screen.findByRole('list', { name: 'Games in this backup' });
        expect(found).toHaveTextContent('Far Away');
        expect(found).toHaveTextContent('Day 5 · On the road · Far Away’s hero');
        expect((await readShelf()).parties).toEqual([]);

        await userEvent.click(screen.getByRole('button', { name: 'Bring back 1 game' }));
        const back = await screen.findByRole('list', { name: 'Games brought back' });
        await userEvent.click(within(back).getByRole('button', { name: 'Open' }));
        expect(await screen.findByLabelText('Overworld map')).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    }, 30_000);
});

describe('in a game', () => {
    beforeEach(() => writeShelf({ put: game(PARTY, 'char_1790000000000_heroheroh', 'Near Here') }));

    it('saves one game from the list, and everything from the settings, with what was still waiting', async () => {
        render(<GameMap />);
        await screen.findByLabelText('Overworld map');
        await userEvent.click(await screen.findByRole('button', { name: /Make camp/ }));
        const menu = async (item: RegExp) => {
            await userEvent.click(screen.getByRole('button', { name: 'Games' }));
            await userEvent.click(await screen.findByRole('menuitem', { name: item }));
        };
        await menu(/games/i);
        await userEvent.click(await screen.findByRole('button', { name: 'Export' }));
        await screen.findByText(/^Saved as adventures-near-here-/);
        /* The camp was opened a moment ago, and storage writes only after a lull. */
        expect((await readShelf()).sessions[0].currentLocationId).not.toBeNull();

        await userEvent.keyboard('{Escape}');
        await menu(/Settings/);
        await userEvent.click(screen.getByRole('button', { name: 'Back up / Restore…' }));
        expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'Back up everything' }));
        await screen.findByText(/^Saved as adventures-backup-/);
        expect(saved.map(one => one.name.replace(/\d{4}-\d\d-\d\d-\d{4}/, 'DAY'))).toEqual(['adventures-near-here-DAY.json.gz', 'adventures-backup-DAY.json.gz']);
    }, 30_000);
});

describe('the dialog', () => {
    const startOver = jest.fn();
    const forgetUnsaved = jest.fn();
    const Alone = () => {
        const flow = useBackup({ currentPartyId: PARTY, flushSession: async () => undefined, forgetUnsaved, gamesChanged: async () => undefined, startOver });
        return <><button onClick={flow.open}>open</button><BackupDialog flow={flow} games={[]} onOpenGame={() => undefined} /></>;
    };
    const opened = async () => {
        render(<Alone />);
        await userEvent.click(screen.getByText('open'));
    };
    beforeEach(() => writeShelf({ put: game(PARTY, 'char_1790000000000_heroheroh', 'Near Here') }));

    it('tells what is wrong with a file, and stays for another', async () => {
        const before = await readShelf();
        await opened();
        pick(new Blob(['a photo']));
        expect(await screen.findByRole('alert')).toHaveTextContent('This is not a backup from Adventures. Nothing here was touched.');
        const { blob } = await backUpEverything();
        pick(blob.slice(0, blob.size - 30));
        await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('This backup is damaged'));
        expect(await readShelf()).toEqual(before);
        expect(screen.getByRole('button', { name: 'Choose a backup file…' })).toBeInTheDocument();
    });

    it('takes a file that is dropped, and asks what to do with a game that is here already', async () => {
        const { blob } = await backUpGame(PARTY);
        await opened();
        fireEvent.drop(screen.getByTestId('backup-well'), { dataTransfer: { files: [new File([blob], 'mine.json.gz')] } });
        const choice = await screen.findByLabelText('What to do with Near Here');
        expect(choice).toHaveValue('add');
        expect(choice).toHaveTextContent('Keep both');
        expect(screen.queryByRole('alert')).toBeNull();
        await userEvent.selectOptions(choice, 'replace');
        expect(screen.getByRole('alert')).toHaveTextContent('What you have played here of Near Here will be gone');
        await userEvent.click(screen.getByRole('button', { name: 'Bring back 1 game' }));
        await screen.findByRole('button', { name: 'Done' });
        expect(forgetUnsaved).toHaveBeenCalled();
        expect((await readShelf()).parties).toHaveLength(1);
        await userEvent.keyboard('{Escape}');
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('replaces everything only after asking, offers a backup of what is here first, and starts over', async () => {
        const { blob } = await backUpEverything();
        await empty();
        await writeShelf({ put: game('party_1790000000001_otherothe', 'char_1790000000001_otherothe', 'Other') });
        await opened();
        pick(blob);
        await userEvent.click(await screen.findByRole('button', { name: 'Replace everything here…' }));
        expect(screen.getByRole('list', { name: 'What will be gone' })).toHaveTextContent('1 game: Other');
        expect((await readShelf()).parties[0].name).toBe('Other');

        await userEvent.click(screen.getByRole('button', { name: 'First save a backup of what is here' }));
        await screen.findByText(/^Saved as/);
        expect(saved).toHaveLength(1);
        await userEvent.click(screen.getByRole('button', { name: 'Replace everything' }));
        await waitFor(() => expect(startOver).toHaveBeenCalled());
        expect((await readShelf()).parties.map(one => one.name)).toEqual(['Near Here']);
        /* The start that follows says what came back. */
        expect(JSON.parse(window.sessionStorage.getItem('adventures.restored')!)).toEqual([PARTY]);
    });
});
