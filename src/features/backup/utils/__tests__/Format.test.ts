/**
 * The file itself: whatever the stores can hold comes out as it went in, and a file that is not
 * whole, not ours or from a later game is told apart from one that is.
 */

import { giveBrowserParts } from '../../../../test/browserParts';
import {
    Backup, BackupError, checksumOf, compareVersions, decode, emptyShelf, encode, pack, readDocument, sizeInWords, unpack, writeDocument
} from '../Format';

giveBrowserParts();

const backup = (): Backup => ({
    kind: 'game', app: '2.1.0', made: new Date('2026-12-31T10:00:00Z'), corrected: { races: true, shields: true },
    settings: { 'adventures.theme': '"dark"' }, shelf: { ...emptyShelf(), parties: [{ id: 'party_1', name: 'Una’s Journey', createdAt: new Date(5) }] }
});

/** The trouble it was refused for. */
const troubleOf = (work: () => unknown): string => {
    try {
        work();
    } catch (error) {
        return (error as BackupError).trouble;
    }
    return 'none';
};

/** The same document with something in it changed, and its sum made right again. */
const resealed = (text: string, change: (body: Record<string, unknown>) => void): string => {
    const body = JSON.parse(text);
    delete body.checksum;
    change(body);
    const plain = JSON.stringify(body);
    return `${plain.slice(0, -1)},"checksum":"${checksumOf(plain)}"}`;
};

describe('values', () => {
    it('keeps what JSON would lose: dates, maps, sets, holes and numbers that are none', () => {
        const value = {
            when: new Date('2026-12-31T23:59:59.123Z'), map: new Map<unknown, unknown>([['a', new Date(1)], [2, { x: 1 }]]),
            set: new Set(['a', 3]), list: [undefined, NaN, Infinity], big: 12345678901234567890n, nothing: null,
            $date: 'a key that looks like a tag', deep: { $map: 1 }
        };
        const back = decode(JSON.parse(JSON.stringify(encode(value))));
        expect(back).toEqual(value);
        expect((back as typeof value).when).toBeInstanceOf(Date);
        expect(Number((decode(encode({ never: new Date(NaN) })) as { never: Date }).never)).toBeNaN();
    });

    it('takes nothing that reaches into what every object is made from', () => {
        expect(troubleOf(() => decode(JSON.parse('{"a":{"__proto__":{"bad":1}}}')))).toBe('damaged');
        expect(({} as { bad?: number }).bad).toBeUndefined();
    });

    it('does not follow a file into the ground', () => {
        expect(troubleOf(() => decode(JSON.parse(`${'['.repeat(5000)}${']'.repeat(5000)}`)))).toBe('damaged');
    });
});

describe('the document', () => {
    it('comes back as it was, through gzip and without it', async () => {
        const text = writeDocument(backup());
        const packed = await pack(text);
        expect(packed.ending).toBe('json.gz');
        expect(readDocument(await unpack(packed.bytes))).toEqual(backup());
        expect(readDocument(await unpack(new TextEncoder().encode(text)))).toEqual(backup());
    });

    it('says what it is, and how much is in it', () => {
        expect(JSON.parse(writeDocument(backup()))).toMatchObject({
            format: 'adventures-backup', version: 1, app: '2.1.0', made: '2026-12-31T10:00:00.000Z', kind: 'game', counts: { games: 1, characters: 0 }
        });
    });

    it('is refused when a letter of it is changed, or the end is missing', async () => {
        const text = writeDocument(backup());
        expect(troubleOf(() => readDocument(text.replace('Una', 'Ona')))).toBe('damaged');
        expect(troubleOf(() => readDocument(text.slice(0, -40)))).toBe('damaged');
        const { bytes } = await pack(text);
        await expect(unpack(bytes.slice(0, bytes.length - 20))).rejects.toMatchObject({ trouble: 'damaged' });
    });

    it('is refused when it is somebody else’s', async () => {
        expect(troubleOf(() => readDocument('hello'))).toBe('foreign');
        expect(troubleOf(() => readDocument('{"format":"other"}'))).toBe('foreign');
        expect(troubleOf(() => readDocument('[]'))).toBe('foreign');
        await expect(unpack(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff]))).rejects.toMatchObject({ trouble: 'foreign' });
    });

    it('is refused when a newer game made it, by its format or by its version, and says so', () => {
        const text = writeDocument(backup());
        expect(troubleOf(() => readDocument(resealed(text, body => { body.version = 2; })))).toBe('newer');
        expect(troubleOf(() => readDocument(text, '2.0.9'))).toBe('newer');
        expect(troubleOf(() => readDocument(text, '2.2.0'))).toBe('none');
        expect(compareVersions('2.10.0', '2.9.3')).toBeGreaterThan(0);
        expect(compareVersions('2.1.0-beta', '2.1.0')).toBe(0);
    });

    it('is refused when a store is missing from it', () => {
        expect(troubleOf(() => readDocument(resealed(writeDocument(backup()), body => { delete (body.shelf as Record<string, unknown>).worlds; })))).toBe('damaged');
    });
});

it('says a size as a person would', () => {
    expect([sizeInWords(512), sizeInWords(84_300), sizeInWords(1_234_567)]).toEqual(['512 bytes', '84 kB', '1.2 MB']);
});
