/**
 * Looks that the player has kept, to use again for somebody else, and the text that sends them to a friend.
 *
 * They belong to the player and not to a run, like the choices about how the game is shown, and lie
 * with those: in localStorage under a name that begins with `adventures`, so a full backup takes them
 * along (`backup/utils/Vault.readSettings`).
 *
 * What is read — from storage, from a backup, from a friend — may be anything. Only plain values get
 * through (`Looks.soundAppearance`), and whether they mean something for whoever puts them on is
 * decided when they are used (`applyPreset` of the library leaves out what the race does not have).
 */

import { Editor, Json, JsonObject, Preset, fromCode, readPreset, toCode } from '../../../shared/customization';
import { AppearanceValue } from '../types/Appearance';
import { soundAppearance } from './Looks';

const KEY = 'adventures.looks';
const MOST_KEPT = 60;
export const LOOK_NAME_LIMIT = 40;
/** The longest text that is even looked at: many tattoos from pictures, and more. */
const LONGEST = 2 * 1024 * 1024;

export interface OwnLook {
    id: string;
    name: string;
    /** Whose looks they were made from, to say so in the list. Anybody can wear them. */
    raceId: string;
    sex: 'female' | 'male';
    /** What of a person it changes: "*" for all, or a tab ("hair"). */
    scope: string;
    seed: number;
    /** By adjustment, as a preset of the library: a value, or `{share}` of the way to the end of a slider. */
    set: Record<string, AppearanceValue | { share: number }>;
}

const WORD = /^[\w-]{1,40}$/;

const soundSet = (value: unknown): OwnLook['set'] | null => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    /* A share is a number in a box: it is unpacked, looked at like any other number, and packed again. */
    const shares = new Set<string>();
    const plain = Object.fromEntries(Object.entries(value).map(([id, one]) => {
        const share = (one as { share?: unknown } | null)?.share;
        if (typeof share !== 'number' || Array.isArray(one)) return [id, one];
        shares.add(id);
        return [id, share];
    }));
    const sound = soundAppearance({ seed: 0, set: plain });
    if (!sound) return null;
    return Object.fromEntries(Object.entries(sound.set).map(([id, one]) => [id, shares.has(id) ? { share: one as number } : one]));
};

const nameOf = (value: unknown): string =>
    /* No letter that is not to be seen, and no line breaks: it stands on a button. */
    (typeof value === 'string' ? value.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, LOOK_NAME_LIMIT) : '') || 'Unnamed';

const soundLook = (value: unknown): OwnLook | null => {
    if (!value || typeof value !== 'object') return null;
    const one = value as Partial<OwnLook>;
    const set = soundSet(one.set);
    if (!set) return null;
    return {
        id: typeof one.id === 'string' && WORD.test(one.id) ? one.id : freshId(),
        name: nameOf(one.name),
        raceId: typeof one.raceId === 'string' && WORD.test(one.raceId) ? one.raceId : '',
        sex: one.sex === 'male' ? 'male' : 'female',
        scope: typeof one.scope === 'string' && WORD.test(one.scope) ? one.scope : '*',
        seed: typeof one.seed === 'number' && Number.isFinite(one.seed) ? Math.abs(Math.floor(one.seed)) % 0x7fffffff : 1,
        set
    };
};

let count = 0;
const freshId = (): string => `look_${Date.now().toString(36)}_${(count++).toString(36)}`;

export const ownLooks = (): OwnLook[] => {
    try {
        const read: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
        return Array.isArray(read) ? read.map(soundLook).filter((one): one is OwnLook => one !== null).slice(0, MOST_KEPT) : [];
    } catch {
        return [];
    }
};

/** False: the browser has no room for them, or there are too many. Nothing was changed then. */
export const keepLooks = (all: OwnLook[]): boolean => {
    if (all.length > MOST_KEPT) return false;
    try {
        window.localStorage.setItem(KEY, JSON.stringify(all));
        return true;
    } catch {
        return false;
    }
};

/** The looks of whoever is being changed, or one tab of them, under a name. */
export const lookFrom = (editor: Editor, name: string, scope = '*'): OwnLook => {
    const made = editor.keepPreset('own', name, scope);
    const { species, sex, seed } = editor.config;
    return {
        id: freshId(), name: nameOf(name), raceId: species, sex: sex === 'male' ? 'male' : 'female', scope, seed,
        set: made.set as unknown as OwnLook['set']
    };
};

const presetOf = (look: OwnLook): Preset =>
    readPreset({ id: `own.${look.id}`, kind: 'own', name: look.name, clear: [look.scope], set: look.set as unknown as JsonObject });

/** Puts them on, as one step that can be taken back. */
export const wearLook = (editor: Editor, look: OwnLook): void => {
    editor.begin(look.name);
    editor.preset(presetOf(look));
    const fired = editor.fired;
    /* A whole person also has their freckles where they were. */
    if (look.scope === '*') editor.load({ ...editor.config, seed: look.seed }, look.name);
    editor.end();
    editor.fired = fired;
};

/** As text, to be sent to somebody. */
export const textOf = (look: OwnLook): string => {
    const { name, raceId, sex, scope, seed, set } = look;
    return toCode({ look: 1, name, raceId, sex, scope, seed, set } as unknown as Json);
};

/** What somebody sent, or null if it is no such text or did not come whole. */
export const lookFromText = (text: string): OwnLook | null => {
    if (text.length > LONGEST) return null;
    /* A mail program breaks long lines. */
    const whole = text.trim();
    const read = fromCode(whole.startsWith('{') ? whole : whole.replace(/\s+/g, ''));
    return read ? soundLook({ ...read, id: undefined }) : null;
};
