/**
 * What the people in a town are called and what they say, as **records rather than code**.
 *
 * `TownNpcs.ts` is the other half: it owns the **behaviour** — who will come with you, what
 * somebody is called when nobody has written them a voice — and reads its words from here.
 *
 * ## One source: `public/assets/voices.json`
 *
 * The words were written here as three TypeScript tables, generated into the asset file, and
 * copied a third time into the editor. The asset file is the only copy now: the editor writes it
 * in place, the game fetches it, and this module imports it for everything that reads voices
 * synchronously. The notes that sat beside the tables are in `docs/Catalogue-Notes.md`.
 *
 * ## One record type for three lists
 *
 * A role voice is `kind: 'role'` with a title and its lines. The loose townsfolk lines are a
 * single `kind: 'townsfolk'` record. The name pool is a single `kind: 'names'` record whose
 * "lines" are names. One file, one editor, one thing to reason about.
 */

import shipped from '../../../../public/assets/voices.json';

export type VoiceKind = 'role' | 'townsfolk' | 'names';

export interface TownVoice {
    /** `role:innkeeper`, `townsfolk`, `names`. */
    id: string;
    kind: VoiceKind;
    /**
     * What this person is called in conversation — "the innkeeper".
     *
     * Only meaningful for a role. The townsfolk record has no title because its speakers are
     * "a townsperson" by definition, which is the absence of one.
     */
    title?: string;
    /** What they may say, or — for the name pool — what they may be called. */
    lines: string[];
}

/** The id a role's voice is filed under. */
export const roleVoiceId = (role: string): string => `role:${role}`;

/** Every shipped voice, as the asset file holds them. */
export const BUILT_IN_VOICES: TownVoice[] = shipped as TownVoice[];

/*
 * The three shapes the words were once written in, read back out of the records — kept
 * because code and tests still ask for them by these names.
 */

/** The curated name pool. */
export const FIRST_NAMES: string[] =
    BUILT_IN_VOICES.find(voice => voice.id === 'names')?.lines ?? [];

/** Every role's title and lines, keyed by role. */
export const ROLE_TITLES: Record<string, { title: string; lines: string[] }> = Object.fromEntries(
    BUILT_IN_VOICES
        .filter(voice => voice.kind === 'role')
        .map(voice => [voice.id.replace(/^role:/, ''), { title: voice.title ?? '', lines: voice.lines }])
);

/** What a person in the street says. */
export const TOWNSFOLK_LINES: string[] =
    BUILT_IN_VOICES.find(voice => voice.id === 'townsfolk')?.lines ?? [];

export const missingBuiltInVoices = (existing: TownVoice[]): TownVoice[] => {
    const have = new Set(existing.map(voice => voice.id));
    return BUILT_IN_VOICES.filter(voice => !have.has(voice.id));
};

/**
 * The voices the game is currently speaking with.
 *
 * A settable seam, for the reason `character-builder/data/Roster.ts` documents at length:
 * `describeNpc` is pure and synchronous and is called from inside map rendering, where there
 * is nothing to await a database with. Set once at startup.
 *
 * Determinism is unaffected — the table is fixed before anything is drawn. Editing a line
 * does change what an existing town says, which is the point of being able to edit it.
 */
let voices: TownVoice[] = BUILT_IN_VOICES;

export const setVoices = (next: TownVoice[]): void => {
    if (next.length === 0) return;
    voices = next;
};

export const allVoices = (): TownVoice[] => voices;

/**
 * The lines a given speaker may say, and what to call them.
 *
 * Falls back to the townsfolk pool for a role nobody has written a voice for, which is what
 * makes it safe to add a new kind of building without adding a voice in the same breath: the
 * shopkeeper of an unwritten trade is a person in the street until somebody gives them words.
 */
export const voiceFor = (role?: string): { title: string; lines: string[] } => {
    const found = role
        ? voices.find(voice => voice.id === roleVoiceId(role))
        : undefined;

    if (found) return { title: found.title ?? 'a townsperson', lines: found.lines };

    const townsfolk = voices.find(voice => voice.id === 'townsfolk');
    return { title: 'a townsperson', lines: townsfolk?.lines ?? [...TOWNSFOLK_LINES] };
};

/** Whether `role` has a voice of its own, which decides how likely they are to walk away. */
export const hasOwnVoice = (role?: string): boolean =>
    role !== undefined && voices.some(voice => voice.id === roleVoiceId(role));

/** The pool of first names. */
export const namedFrom = (): string[] =>
    voices.find(voice => voice.id === 'names')?.lines ?? [...FIRST_NAMES];
