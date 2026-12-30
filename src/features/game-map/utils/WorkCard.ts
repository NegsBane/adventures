/**
 * The card over the live world at a base: what the party looks at, what it would take, what it
 * gives, how far the work is, and which keys do what.
 *
 * Building and clearing in three dimensions happen where the leader looks, and until this card
 * the only word on any of it was the label of one key. Why a frame was red was said in the log
 * after the key was pressed; what a tree gave was said when it was down; what a wall cost was in
 * a window that had closed. The card says them before.
 *
 * Pure: `useBaseWork` hands it what is there, and `WorkCard.tsx` draws what comes back.
 */

import type { Site } from '../../bases/utils/Sites';

export interface CardLine {
    text: string;
    /** Something missing or refused, or something that is in order. */
    tone?: 'bad' | 'good';
}

export interface CardKey {
    key: string;
    does: string;
}

export interface WorkCardView {
    title: string;
    lines: CardLine[];
    /** 0 to 1: a bar under the title. */
    done?: number;
    keys: CardKey[];
}

export type PlacingMode = 'build' | 'remove' | 'plan' | 'stamp';

export interface WorkCardState {
    /** What is being placed, if anything. */
    placing: {
        name: string;
        mode: PlacingMode;
        summary?: { cost: Array<{ text: string; short: boolean }>; enough: number | null; work: string };
        /** Whether it can go where the leader looks, and why not; `far`: too far off to build now, so it is planned. */
        aim: { fits: boolean; why?: string | null; far?: boolean } | null;
        /** What else to know where the leader looks: what a roof takes, while walls and floors go down. */
        hint?: string | null;
        /** Taking down: what stands where the leader looks. */
        built?: Site | null;
    } | null;
    /** A job under way: a clear, a tile being built. */
    job: { what: string; kind: 'clear' | 'build' | 'plan' | 'use'; site: Site | null } | null;
    /** What the leader looks at, when something can be done with it; `far`: not from here. */
    site: { kind: 'clear' | 'planned' | 'broken'; site: Site; far?: boolean } | null;
    /** What is wrong with that tile, as far as the party can tell: a hazard's hint. */
    warning?: string;
    /** Whether that tile is marked to be cleared. */
    marked: boolean;
    /** How many tiles like it are close by, itself counted. */
    like: number;
    /** How many tiles are marked to be cleared. */
    wanted: number;
    /** Whether the party works the planned tiles it passes. */
    following: boolean;
    /** How many tiles a row from the last one placed to here would take: 0 when there is none. */
    row: number;
    /** Whether the build window can be opened. */
    canBuild: boolean;
}

const MODE_WORDS: Record<PlacingMode, string> = { build: 'Building', plan: 'Planning', stamp: 'Stamping', remove: 'Taking down' };

/** A refusal as a line of the card. */
const refused = (why: string): CardLine => ({ text: why, tone: 'bad' });

/** The card for what is being placed. */
const placingCard = (state: WorkCardState): WorkCardView => {
    const placing = state.placing!;
    const name = placing.mode === 'stamp' ? placing.name : placing.name.toLowerCase();
    const lines: CardLine[] = [];
    const keys: CardKey[] = [];

    if (placing.mode === 'remove') {
        if (placing.built) lines.push({ text: `${placing.built.title}.` }, ...placing.built.lines.map(text => ({ text })));
        else lines.push({ text: 'Look at something built, or at a planned tile.' });
        if (placing.aim?.fits) keys.push({ key: 'E', does: 'Take it down' });
        keys.push({ key: 'X', does: 'Stop' });
        return { title: 'Taking things down', lines, keys };
    }

    const summary = placing.summary;
    if (summary) {
        lines.push(...summary.cost.map(one => ({ text: one.text, ...(one.short ? { tone: 'bad' as const } : {}) })));
        if (summary.cost.length === 0) lines.push({ text: 'Uses no materials.' });
        if (summary.enough !== null) {
            lines.push(summary.enough > 0
                ? { text: `Enough for ${summary.enough}.`, tone: 'good' }
                : placing.mode === 'plan'
                    ? { text: 'Not enough yet. A plan waits until there is.' }
                    : refused('Not enough for one.'));
        }
        lines.push({ text: summary.work });
    }
    if (placing.hint) lines.push({ text: placing.hint });
    if (placing.aim && !placing.aim.fits) lines.push(refused(placing.aim.why ?? 'It cannot go here.'));

    const act = placing.mode === 'stamp' ? 'Stamp here' : placing.mode === 'plan' ? 'Plan here'
        : placing.aim?.far ? 'Plan here: built as you come near' : 'Build here';
    if (placing.aim?.fits) keys.push({ key: 'E', does: act });
    if (state.row > 1) keys.push({ key: 'G', does: `A row of ${state.row} from the last one` });
    if (state.canBuild) keys.push({ key: 'B', does: 'Choose something else' });
    keys.push({ key: 'X', does: 'Stop' });
    return { title: `${MODE_WORDS[placing.mode]}: ${name}`, lines, keys };
};

/** What a job under way is called while it runs. */
const jobTitle = (job: NonNullable<WorkCardState['job']>): string => {
    const what = job.what.toLowerCase();
    if (job.kind === 'clear') return `Clearing the ${what}`;
    /* A broken tile is named by what is done to it already: *mending the stone wall*. */
    return what.startsWith('mending ') ? `${what.charAt(0).toUpperCase()}${what.slice(1)}` : `Working on the ${what}`;
};

/**
 * The card for the moment, or `null` when there is nothing to say: no base, a fight, a walk.
 * What is being placed comes first, then a job under way, then what the leader looks at.
 */
export const workCard = (state: WorkCardState): WorkCardView | null => {
    if (state.job && state.job.kind !== 'use') {
        const job = state.job;
        return {
            title: jobTitle(job),
            lines: job.site ? [{ text: `${job.site.strokes} stroke${job.site.strokes === 1 ? '' : 's'} to go.` }] : [],
            ...(job.site ? { done: job.site.done } : {}),
            keys: [{ key: 'X', does: 'Stop. The work done is kept' }]
        };
    }
    if (state.placing) return placingCard(state);

    const found = state.site;
    if (found) {
        const { site, kind, far } = found;
        const keys: CardKey[] = [];
        if (!site.refusal && !far) keys.push({ key: 'E', does: site.doing });
        else if (!site.refusal && kind === 'clear' && !state.marked) keys.push({ key: 'E', does: 'Mark it: cleared as you come near' });
        else if (!site.refusal && kind !== 'clear' && !state.following) keys.push({ key: 'E', does: `${site.doing} as you come near` });
        if (kind === 'clear') {
            if (state.marked) keys.push({ key: 'G', does: 'Take the mark off' });
            else if (!site.refusal && !far) keys.push({ key: 'G', does: 'Mark it: cleared as you pass' });
            if (state.like > 1 && !site.refusal) keys.push({ key: 'Shift G', does: `${state.marked ? 'Unmark' : 'Mark'} all ${state.like} like it close by` });
        }
        if (kind === 'planned') keys.push({ key: 'X', does: 'Cancel the plan' });
        return {
            title: site.title,
            lines: [...site.lines.map(text => ({ text })), ...(state.warning ? [refused(state.warning)] : []), ...(site.refusal ? [refused(site.refusal)] : [])],
            ...(site.done > 0 && site.done < 1 ? { done: site.done } : {}),
            keys
        };
    }

    if (state.wanted > 0 || state.following) {
        const lines: CardLine[] = [];
        if (state.wanted > 0) lines.push({ text: `${state.wanted} tile${state.wanted === 1 ? '' : 's'} marked to clear. Walk past, and the party clears them.` });
        if (state.following) lines.push({ text: 'The party builds the planned tiles it passes.' });
        return { title: 'Work to do', lines, keys: [{ key: 'X', does: state.following ? 'Stop building' : 'Take the marks off' }] };
    }

    return state.canBuild ? { title: '', lines: [], keys: [{ key: 'B', does: 'Build' }] } : null;
};
