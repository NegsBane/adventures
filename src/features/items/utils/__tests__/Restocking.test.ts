/**
 * The catalogue is a file; a save holds what the run made.
 *
 * ## The rule this file used to guard, and why it is gone
 *
 * It was *ship in code, seed storage once, read storage thereafter* — the arrangement every
 * catalogue in the game used — with a hard second clause: **what ships later has to arrive,
 * without trampling an edit.** A player could rename a longsword in the in-app Item editor,
 * and a build that added five potions had to deliver them around that rename. All the
 * `missingBuiltIns` merging in this codebase existed to pay for that one property.
 *
 * Nobody is editing a longsword in the game any more. The editors are a **development tool**
 * in a project of their own, so the authored catalogue is an asset file the game only ever
 * reads, and storage is left holding the half that was always a fact about a *run* rather
 * than about the game: gear the party crafted, relics the world invented.
 *
 * That deletes the restocking problem rather than solving it — a file cannot be out of date
 * with itself — so what is worth testing changed with it. These are the new properties:
 * **everything shipped is there**, **what a run made survives beside it**, and **an old save
 * full of the shipped catalogue does not double it**.
 *
 * `fake-indexeddb` rather than a mock, for the reason `SpellStorage.test.ts` gives: what is
 * in doubt is whether a record written in one session comes back in the next.
 */

import 'fake-indexeddb/auto';

import { EnhancedItemStorage } from '../EnhancedItemStorage';
import { ALL_ITEMS, GEAR } from '../../data';
import { Item } from '../../types/Item';
import { withTiers } from '../Tiers';
import { wipeStorage } from '../../../../test/storage';

/** `EnhancedItemStorage` memoises its manager on a static of its own, like the others. */
const wipe = async (): Promise<void> => {
    (EnhancedItemStorage as unknown as { initialized: boolean }).initialized = false;
    await wipeStorage(EnhancedItemStorage);
};

beforeEach(wipe);
afterAll(wipe);

/** Everything that ships with magic on it — the things an older store was missing. */
const MAGICAL = GEAR.filter(item => item.magic !== undefined);

/**
 * A save written by an older build: the whole shipped catalogue, in its own store.
 *
 * Every existing save looks like this, which is why it is the interesting fixture. Nothing
 * migrates it and nothing deletes it — the duplicates simply stop being read, because the
 * asset file answers for every id it knows.
 */
const anOldSave = async (extras: Item[] = []): Promise<void> => {
    await EnhancedItemStorage.saveItems([...ALL_ITEMS, ...extras]);
};

/** Items a run invented: crafted gear, a minted relic. Only these live in storage now. */
const minted = (count: number): Item[] =>
    Array.from({ length: count }, (_, at) => ({
        id: `crafted_sword_${at}`,
        name: `Sword (bound) ${at}`,
        weight: 3,
        category: 'Weapon' as const
    }));

describe('the catalogue the game plays with', () => {
    it('has magical items in it at all, so the checks below mean something', () => {
        expect(MAGICAL.length).toBeGreaterThan(0);
        expect(MAGICAL.every(item => item.magic !== undefined)).toBe(true);
    });

    /**
     * The whole of what restocking was for, now true by construction: the file *is* the
     * catalogue, so there is nothing for it to be missing.
     */
    it('holds everything that ships, with nothing in storage at all', async () => {
        const loaded = await EnhancedItemStorage.loadItemsWithValidation();
        const ids = new Set(loaded.map(item => item.id));

        expect(MAGICAL.filter(item => !ids.has(item.id)).map(item => item.name)).toEqual([]);
        expect(ALL_ITEMS.filter(item => !ids.has(item.id))).toEqual([]);
    });

    it('holds it just as fully for a save written by an older build', async () => {
        await anOldSave();

        const ids = new Set(
            (await EnhancedItemStorage.loadItemsWithValidation()).map(item => item.id));

        expect(ALL_ITEMS.filter(item => !ids.has(item.id))).toEqual([]);
    });

    /**
     * And the repair that costs nothing: an old save carries every shipped item in its own
     * store, and taking the file's answer for any id it knows leaves exactly the minted ones
     * behind. No migration, no delete.
     */
    it('does not serve the shipped catalogue twice to an old save', async () => {
        await anOldSave();

        const loaded = await EnhancedItemStorage.loadItemsWithValidation();

        const counted = new Map<string, number>();
        loaded.forEach(item => counted.set(item.id, (counted.get(item.id) ?? 0) + 1));

        expect([...counted.entries()].filter(([, count]) => count > 1)).toEqual([]);
        /* The catalogue as played: every plain item in all six tiers — see `Tiers.ts`. */
        expect(loaded).toHaveLength(withTiers(ALL_ITEMS).length);
    });

    it('is the same however many times the game is opened', async () => {
        await anOldSave();

        const once = await EnhancedItemStorage.loadItemsWithValidation();
        const twice = await EnhancedItemStorage.loadItemsWithValidation();

        expect(twice.map(item => item.id)).toEqual(once.map(item => item.id));
    });
});

/**
 * What a run adds to it.
 *
 * An inventory holds ids, so a pack naming a crafted sword the catalogue has never heard of
 * draws as nothing. This is the half of the old storage that is still doing a job.
 */
describe('what this run made', () => {
    it('is there beside the catalogue', async () => {
        const mine = minted(3);
        await EnhancedItemStorage.saveItems(mine);

        const ids = new Set(
            (await EnhancedItemStorage.loadItemsWithValidation()).map(item => item.id));

        expect(mine.every(one => ids.has(one.id))).toBe(true);
    });

    it('survives an old save full of the shipped catalogue', async () => {
        const mine = minted(4);
        await anOldSave(mine);

        const loaded = await EnhancedItemStorage.loadItemsWithValidation();
        const ids = new Set(loaded.map(item => item.id));

        expect(mine.every(one => ids.has(one.id))).toBe(true);
        expect(loaded).toHaveLength(withTiers(ALL_ITEMS).length + mine.length);
    });

    it('keeps the name it was given, because nothing in the file claims that id', async () => {
        const [sword] = minted(1);
        await EnhancedItemStorage.saveItems([{ ...sword, name: 'My Very Own Sword' }]);

        const loaded = await EnhancedItemStorage.loadItemsWithValidation();

        expect(loaded.find(item => item.id === sword.id)?.name).toBe('My Very Own Sword');
    });

    /**
     * And it cannot overwrite the catalogue, which is the property the file half buys.
     *
     * Under the old arrangement a stored record *was* the catalogue entry, so anything that
     * wrote one changed the game. Now the file answers first for every id it knows, and a
     * save that has somehow acquired a bad copy of a shipped item is simply ignored.
     */
    it('never overrides something the file has an answer for', async () => {
        const shipped = ALL_ITEMS[0];
        await EnhancedItemStorage.saveItems([{ ...shipped, name: 'Tampered' }]);

        const loaded = await EnhancedItemStorage.loadItemsWithValidation();

        expect(loaded.find(item => item.id === shipped.id)?.name).toBe(shipped.name);
    });
});
