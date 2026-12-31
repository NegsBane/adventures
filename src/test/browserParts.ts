/**
 * What a real browser has and the test page has not, for whatever needs the real thing: files that can
 * be read, gzip, and a storage that keeps what it is given, dates included.
 *
 * `setup.ts` clones by way of JSON, which turns every date into a string: a test asking whether a date
 * comes back as a date would be told by the shim, not by the game.
 */

import { TextDecoder as NodeDecoder, TextEncoder as NodeEncoder } from 'node:util';
import { CompressionStream as Press, DecompressionStream as Unpress } from 'node:stream/web';

const cloneOf = (value: unknown): unknown => {
    if (typeof value === 'function') throw Object.assign(new Error('could not be cloned'), { name: 'DataCloneError' });
    if (typeof value !== 'object' || value === null) return value;
    if (value instanceof Date) return new Date(value.getTime());
    if (Array.isArray(value)) return value.map(cloneOf);
    if (value instanceof Map) return new Map([...value].map(([key, one]) => [cloneOf(key), cloneOf(one)]));
    if (value instanceof Set) return new Set([...value].map(cloneOf));
    return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, cloneOf(one)]));
};

const keptIn = (): Storage => {
    const kept = new Map<string, string>();
    return {
        getItem: key => kept.get(key) ?? null,
        setItem: (key, value) => { kept.set(key, String(value)); },
        removeItem: key => { kept.delete(key); },
        clear: () => { kept.clear(); },
        key: at => [...kept.keys()][at] ?? null,
        get length() { return kept.size; }
    };
};

/** Before the first import that opens a database is used. The stores are empty again after each call. */
export const giveBrowserParts = (): void => {
    Object.assign(globalThis, {
        structuredClone: cloneOf, TextEncoder: NodeEncoder, TextDecoder: NodeDecoder,
        CompressionStream: Press, DecompressionStream: Unpress
    });
    /* The bytes as this page's own array: Node's comes from outside it. */
    Object.defineProperty(Blob.prototype, 'arrayBuffer', {
        configurable: true,
        value(this: Blob) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsArrayBuffer(this);
            });
        }
    });
    /*
     * `setup.ts` puts these there for good, so what they do is changed, not what they are. No mocks,
     * which would forget what they do before every test; it only wants to clear them after each.
     */
    (['localStorage', 'sessionStorage'] as const).forEach(name => {
        const real = keptIn();
        const stub = window[name] as unknown as Record<string, unknown>;
        (['getItem', 'setItem', 'removeItem', 'clear', 'key'] as const).forEach(method => { stub[method] = Object.assign(real[method], { mockClear: () => undefined }); });
        Object.defineProperty(stub, 'length', { configurable: true, get: () => real.length });
    });
};
