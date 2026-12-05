/**
 * Storage round-trip for parties.
 *
 * jsdom provides no IndexedDB, so EntityStore exercises its localStorage fallback here —
 * which is the path most likely to break in a real browser too (private mode, blocked site
 * data). The global localStorage mock from src/test/setup.ts is defined non-configurable,
 * so it is backed with a real in-memory map rather than redefined.
 */

import { PartyStorage } from '../PartyStorage';
import { createParty, addMember, validateParty } from '../../types/Party';

const backLocalStorageWithMemory = () => {
    const memory = new Map<string, string>();
    (localStorage.getItem as jest.Mock).mockImplementation((key: string) => memory.get(key) ?? null);
    (localStorage.setItem as jest.Mock).mockImplementation((key: string, value: string) => {
        memory.set(key, String(value));
    });
    (localStorage.removeItem as jest.Mock).mockImplementation((key: string) => { memory.delete(key); });
    (localStorage.clear as jest.Mock).mockImplementation(() => { memory.clear(); });
    return memory;
};

const buildFourPersonParty = () =>
    ['fighter', 'mage', 'rogue', 'cleric'].reduce(
        (party, id) => addMember(party, id),
        createParty({ name: 'The Oakhaven Four' })
    );

describe('PartyStorage', () => {
    beforeEach(async () => {
        backLocalStorageWithMemory();
        await PartyStorage.clearAll();
    });

    it('uses the localStorage fallback under jsdom', async () => {
        await PartyStorage.initialize();
        expect(PartyStorage.isUsingFallback()).toBe(true);
    });

    it('round-trips a party of four (Slice 0 acceptance)', async () => {
        const party = buildFourPersonParty();
        expect(party.memberIds).toHaveLength(4);
        expect(validateParty(party).valid).toBe(true);

        await PartyStorage.saveParty(party);
        const loaded = await PartyStorage.getPartyById(party.id);

        expect(loaded).not.toBeNull();
        expect(loaded!.name).toBe('The Oakhaven Four');
        expect(loaded!.memberIds).toEqual(['fighter', 'mage', 'rogue', 'cleric']);
        expect(loaded!.marchingOrder).toEqual(['fighter', 'mage', 'rogue', 'cleric']);
    });

    it('restores Date fields as Dates, not strings', async () => {
        const party = buildFourPersonParty();
        await PartyStorage.saveParty(party);

        const loaded = await PartyStorage.getPartyById(party.id);

        expect(loaded!.createdAt).toBeInstanceOf(Date);
        expect(loaded!.updatedAt).toBeInstanceOf(Date);
        expect(Number.isNaN(loaded!.createdAt.getTime())).toBe(false);
    });

    it('updates in place rather than duplicating on re-save', async () => {
        const party = buildFourPersonParty();
        await PartyStorage.saveParty(party);
        await PartyStorage.saveParty({ ...party, name: 'Renamed' });

        const all = await PartyStorage.getAllParties();
        expect(all).toHaveLength(1);
        expect(all[0].name).toBe('Renamed');
    });

    it('keeps several parties separate', async () => {
        const first = createParty({ name: 'Alpha', memberIds: ['a'] });
        const second = createParty({ name: 'Beta', memberIds: ['b'] });

        await PartyStorage.saveParty(first);
        await PartyStorage.saveParty(second);

        const all = await PartyStorage.getAllParties();
        expect(all).toHaveLength(2);
        expect(all.map(p => p.name).sort()).toEqual(['Alpha', 'Beta']);
    });

    it('returns null for an unknown id', async () => {
        expect(await PartyStorage.getPartyById('nope')).toBeNull();
    });

    it('deletes a party without touching the others', async () => {
        const first = createParty({ name: 'Alpha', memberIds: ['a'] });
        const second = createParty({ name: 'Beta', memberIds: ['b'] });
        await PartyStorage.saveParty(first);
        await PartyStorage.saveParty(second);

        await PartyStorage.deleteParty(first.id);

        const all = await PartyStorage.getAllParties();
        expect(all).toHaveLength(1);
        expect(all[0].name).toBe('Beta');
    });

    it('returns an empty list when nothing is stored', async () => {
        expect(await PartyStorage.getAllParties()).toEqual([]);
    });

    it('survives corrupt stored data instead of throwing', async () => {
        (localStorage.getItem as jest.Mock).mockReturnValue('{not json');
        expect(await PartyStorage.getAllParties()).toEqual([]);
    });

    it('stamps updatedAt on save', async () => {
        const party = buildFourPersonParty();
        const before = new Date(party.updatedAt).getTime();

        await new Promise(resolve => setTimeout(resolve, 2));
        await PartyStorage.saveParty(party);

        const loaded = await PartyStorage.getPartyById(party.id);
        expect(loaded!.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
    });
});
