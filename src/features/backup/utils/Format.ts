/**
 * The backup file: what is in it, and how it is written and read.
 *
 * One JSON document, pressed with gzip where the browser can (`.json.gz`), plain where it cannot
 * (`.json`). Either is read back. It says what it is, by which version it was made and when, how
 * much is in it, and carries a checksum over all of that, so that a file cut off or changed on the
 * way is noticed before anything is written.
 *
 * ## What JSON cannot say
 *
 * IndexedDB keeps real `Date`s, and may keep Maps and Sets. JSON would hand a date back as a string,
 * so those are written as small tagged objects (`{"$date": …}`) and made again on the way in.
 */

import { APP_VERSION } from '../../../shared/config/version';

export const FORMAT_NAME = 'adventures-backup';
/** Goes up when an older game could not read the file any more. */
export const FORMAT_VERSION = 1;

/** The most a file may be, as it lies on the disk, and once it is unpacked. */
export const MOST_BYTES = 256 * 1024 * 1024;
export const MOST_UNPACKED = 400 * 1024 * 1024;

/** A record as it lies in a store. Its shape is checked in `Check.ts`. */
export type Stored = { id: string } & Record<string, unknown>;

export const SHELVES = ['characters', 'parties', 'sessions', 'worlds', 'scores', 'bases', 'items'] as const;
export type ShelfName = typeof SHELVES[number];
/** Everything the game keeps, by store. `items` are only those that were made or found in a run. */
export type Shelf = Record<ShelfName, Stored[]>;

export const emptyShelf = (): Shelf => ({
    characters: [], parties: [], sessions: [], worlds: [], scores: [], bases: [], items: []
});

export interface Backup {
    /** All there was, or one game. */
    kind: 'everything' | 'game';
    /** The version of the game that wrote it. */
    app: string;
    /** When it was made. */
    made: Date;
    /** Which one-time corrections its characters have had (`Import.upToDate`). */
    corrected: { races: boolean; shields: boolean };
    /** The choices about how the game is shown, as the browser remembers them. */
    settings: Record<string, string>;
    shelf: Shelf;
}

export type Trouble = 'foreign' | 'damaged' | 'newer' | 'tooBig' | 'unreadable' | 'full' | 'failed';

/** Something the player is told, in the words of `message`. */
export class BackupError extends Error {
    constructor(readonly trouble: Trouble, message: string) {
        super(message);
        this.name = 'BackupError';
    }
}

const damaged = (): BackupError => new BackupError('damaged',
    'This backup is damaged: part of it is missing or was changed. Nothing here was touched.');

const foreign = (): BackupError => new BackupError('foreign',
    'This is not a backup from Adventures. Nothing here was touched.');

/* ---- Values ---------------------------------------------------------------- */

/** What it is, whichever window or worker made it: `instanceof` fails across those. */
const kindOf = (value: unknown): string => Object.prototype.toString.call(value).slice(8, -1);

export const encode = (value: unknown, inList = false): unknown => {
    if (value === undefined) return inList ? { $undefined: true } : undefined;
    if (typeof value === 'number') return Number.isFinite(value) ? value : { $number: String(value) };
    if (typeof value === 'bigint') return { $bigint: String(value) };
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(one => encode(one, true));

    switch (kindOf(value)) {
        case 'Date': {
            const time = (value as Date).getTime();
            return { $date: Number.isNaN(time) ? null : new Date(time).toISOString() };
        }
        case 'Map': return { $map: [...(value as Map<unknown, unknown>)].map(([key, one]) => [encode(key, true), encode(one, true)]) };
        case 'Set': return { $set: [...(value as Set<unknown>)].map(one => encode(one, true)) };
    }
    const entries = Object.entries(value).filter(([, one]) => one !== undefined).map(([key, one]) => [key, encode(one)] as const);
    /* A key that looks like one of the tags above is spelled out, so that it is not taken for one. */
    return entries.some(([key]) => key.startsWith('$')) ? { $object: entries } : Object.fromEntries(entries);
};

/** Deeper than any save goes, and well before the browser runs out of stack. */
const DEEPEST = 200;

const isPlain = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

export const decode = (value: unknown, depth = 0): unknown => {
    if (depth > DEEPEST) throw damaged();
    if (Array.isArray(value)) return value.map(one => decode(one, depth + 1));
    if (!isPlain(value)) return value;

    const keys = Object.keys(value);
    const list = (one: unknown): unknown[] => {
        if (!Array.isArray(one)) throw damaged();
        return one;
    };
    const pairs = (one: unknown): Array<[unknown, unknown]> => list(one).map(pair => {
        const [key, held, ...rest] = list(pair);
        if (rest.length > 0) throw damaged();
        return [decode(key, depth + 1), decode(held, depth + 1)];
    });
    if (keys.length === 1 && keys[0].startsWith('$')) {
        const held = value[keys[0]];
        switch (keys[0]) {
            case '$undefined': return undefined;
            case '$number': return Number(held);
            case '$bigint': {
                if (!/^-?\d+$/.test(String(held))) throw damaged();
                return BigInt(String(held));
            }
            case '$date': {
                if (held !== null && (typeof held !== 'string' || Number.isNaN(Date.parse(held)))) throw damaged();
                return new Date(held === null ? NaN : held as string);
            }
            case '$map': return new Map(pairs(held));
            case '$set': return new Set(list(held).map(one => decode(one, depth + 1)));
            case '$object': return plainOf(pairs(held).map(([key, one]) => [String(key), one]));
        }
        throw damaged();
    }
    return plainOf(keys.map(key => [key, decode(value[key], depth + 1)]));
};

/** An object of these, and nothing that would reach into what every object is made from. */
const plainOf = (entries: Array<[string, unknown]>): Record<string, unknown> => {
    const made: Record<string, unknown> = {};
    entries.forEach(([key, one]) => {
        if (key === '__proto__') throw damaged();
        made[key] = one;
    });
    return made;
};

/* ---- The document ---------------------------------------------------------- */

/**
 * A 53-bit sum of a text (cyrb53). Not a seal: anybody can make a file with the right sum. It is
 * there for a download cut short and a disk gone bad, and works on pages without `crypto.subtle`.
 */
export const checksumOf = (text: string): string => {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        a = Math.imul(a ^ code, 2654435761);
        b = Math.imul(b ^ code, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, '0');
};

export const countsOf = (shelf: Shelf): Record<string, number> => ({
    games: shelf.parties.length,
    characters: shelf.characters.length,
    worlds: shelf.worlds.length,
    bases: shelf.bases.length,
    items: shelf.items.length,
    hallOfFame: shelf.scores.length
});

export const writeDocument = (backup: Backup): string => {
    const body = {
        format: FORMAT_NAME,
        version: FORMAT_VERSION,
        app: backup.app,
        made: backup.made.toISOString(),
        kind: backup.kind,
        counts: countsOf(backup.shelf),
        corrected: backup.corrected,
        settings: backup.settings,
        shelf: encode(backup.shelf)
    };
    const text = JSON.stringify(body);
    /* Last, and over exactly the text before it. */
    return `${text.slice(0, -1)},"checksum":"${checksumOf(text)}"}`;
};

/** Which of two versions is later: above 0 when the first is. Anything after the numbers is ignored. */
export const compareVersions = (a: string, b: string): number => {
    const parts = (version: string) => version.split(/[.-]/).slice(0, 3).map(part => Number.parseInt(part, 10) || 0);
    const [x, y] = [parts(a), parts(b)];
    return x.map((part, i) => part - (y[i] ?? 0)).find(gap => gap !== 0) ?? 0;
};

/** A document's text, read as far as its own frame says: what is in the stores is `Check.ts`'s work. */
export const readDocument = (text: string, app = APP_VERSION): Backup => {
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        /* Ours, but cut short, or somebody else's altogether. */
        throw text.slice(0, 200).includes(FORMAT_NAME) ? damaged() : foreign();
    }
    if (!isPlain(parsed) || parsed.format !== FORMAT_NAME) throw foreign();

    const { checksum, ...body } = parsed;
    if (typeof body.version !== 'number' || !Number.isInteger(body.version) || body.version < 1 || typeof body.app !== 'string') throw damaged();
    /* Before the sum: a newer game may well count it another way. */
    if (body.version > FORMAT_VERSION || compareVersions(body.app, app) > 0) {
        throw new BackupError('newer',
            `This backup was made with a newer version of Adventures (${body.app.slice(0, 20)}), and this one is ${app}. `
            + 'Update the game here first. Nothing here was touched.');
    }
    if (checksum !== checksumOf(JSON.stringify(body))) throw damaged();

    const { kind, made, corrected, settings, shelf } = body;
    if ((kind !== 'everything' && kind !== 'game') || typeof made !== 'string' || Number.isNaN(Date.parse(made))
        || !isPlain(corrected) || !isPlain(settings) || !isPlain(shelf)) throw damaged();
    if (Object.values(settings).some(one => typeof one !== 'string')) throw damaged();

    const decoded = decode(shelf) as Record<string, unknown>;
    if (SHELVES.some(name => !Array.isArray(decoded[name]))) throw damaged();
    return {
        kind, app: body.app, made: new Date(made),
        corrected: { races: corrected.races === true, shields: corrected.shields === true },
        settings: settings as Record<string, string>,
        shelf: Object.fromEntries(SHELVES.map(name => [name, decoded[name]])) as Shelf
    };
};

/* ---- The bytes ------------------------------------------------------------- */

interface Press { readable: ReadableStream<Uint8Array>; writable: WritableStream<BufferSource> }

/** Everything through a press, and never more than `most` of it: a small file can unpack to a huge one. */
const through = async (bytes: Uint8Array, press: Press, most = Infinity): Promise<Uint8Array> => {
    const writer = press.writable.getWriter();
    /* Its failure is the reader's too, and is told there. */
    void writer.write(bytes as BufferSource).then(() => writer.close()).catch(() => undefined);

    const reader = press.readable.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > most) {
            void reader.cancel().catch(() => undefined);
            throw new BackupError('tooBig', 'This file is too big to be a backup of this game. Nothing here was touched.');
        }
        parts.push(value);
    }
    const all = new Uint8Array(size);
    parts.reduce((at, part) => { all.set(part, at); return at + part.length; }, 0);
    return all;
};

export interface Packed {
    bytes: Uint8Array;
    /** `json.gz` or `json`. */
    ending: string;
    /** How much it was before it was pressed. */
    plain: number;
}

export const pack = async (text: string): Promise<Packed> => {
    const bytes = new TextEncoder().encode(text);
    if (typeof CompressionStream === 'undefined') return { bytes, ending: 'json', plain: bytes.length };
    return { bytes: await through(bytes, new CompressionStream('gzip') as unknown as Press), ending: 'json.gz', plain: bytes.length };
};

export const unpack = async (bytes: Uint8Array): Promise<string> => {
    let plain = bytes;
    /* By how it begins, not by its name: a phone or a mail program may have renamed it. */
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
        if (typeof DecompressionStream === 'undefined') {
            throw new BackupError('unreadable', 'This browser is too old to open a packed backup. Try a newer one.');
        }
        try {
            plain = await through(bytes, new DecompressionStream('gzip') as unknown as Press, MOST_UNPACKED);
        } catch (error) {
            throw error instanceof BackupError ? error : damaged();
        }
    }
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(plain);
    } catch {
        throw foreign();
    }
};

/** *84 kB*, *1.2 MB*. */
export const sizeInWords = (bytes: number): string =>
    bytes < 1000 ? `${bytes} bytes`
        : bytes < 999_500 ? `${Math.round(bytes / 1000)} kB`
            : `${(bytes / 1_000_000).toFixed(1)} MB`;
