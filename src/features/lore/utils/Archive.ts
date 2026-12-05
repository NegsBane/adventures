/**
 * What the party has pieced together.
 *
 * The Archive is a set of fragment ids on the session. Everything else — which chapters are
 * complete, what has been revealed, what a given ruin is holding — is derived from that set
 * and the world seed, so the story costs one array to save.
 *
 * ## Which fragment a place holds
 *
 * Position-addressed, like everything else in the world (ADR-010): a given marker in a given
 * dungeon always holds the same fragment. That matters more here than elsewhere, because a
 * fragment the player reads and then loses on reload would be worse than one they never
 * found — and because two players comparing notes should be describing the same world.
 *
 * Fragments already held are skipped when choosing, so exploring keeps yielding *new* story
 * rather than re-reading. Once everything is found, a marker gives nothing and says so.
 */

import { deriveSeed } from '../../../shared/utils/Rng';
import { hashLattice } from '../../world/utils/WorldNoise';
import { Position } from '../../room-editor/types/Room';
import {
    CHAPTERS,
    ChapterBoon,
    ChapterBoonId,
    FRAGMENTS,
    FRAGMENTS_BY_ID,
    LoreChapter,
    LoreFragment,
    fragmentsInChapter
} from '../types/Fragment';

/** Fragment ids the party holds. */
export type ArchiveRecord = string[];

export const holdsFragment = (archive: ArchiveRecord, id: string): boolean =>
    archive.includes(id);

export const recordFragment = (archive: ArchiveRecord, id: string): ArchiveRecord =>
    archive.includes(id) ? archive : [...archive, id];

/**
 * The fragment waiting at a particular marker.
 *
 * Returns null once the party holds everything — there is no filler, and a marker that has
 * nothing left to give should say so rather than repeat itself.
 */
export const fragmentAt = (options: {
    worldSeed: number;
    locationId: string;
    depth: number;
    position: Position;
    archive: ArchiveRecord;
}): LoreFragment | null => {
    const { worldSeed, locationId, depth, position, archive } = options;

    const remaining = FRAGMENTS.filter(fragment => !archive.includes(fragment.id));
    if (remaining.length === 0) return null;

    const seed = deriveSeed(worldSeed, `lore:${locationId}:${depth}:${position.x},${position.y}`);
    const index = Math.floor(hashLattice(position.x, position.y, seed) * remaining.length);

    return remaining[Math.min(remaining.length - 1, Math.max(0, index))];
};

export interface ChapterProgress {
    chapter: LoreChapter;
    held: LoreFragment[];
    total: number;
    complete: boolean;
}

export const chapterProgress = (archive: ArchiveRecord): ChapterProgress[] =>
    CHAPTERS.map(chapter => {
        const all = fragmentsInChapter(chapter.id);
        const held = all.filter(fragment => archive.includes(fragment.id));

        return { chapter, held, total: all.length, complete: held.length === all.length };
    });

export const completedChapters = (archive: ArchiveRecord): LoreChapter[] =>
    chapterProgress(archive).filter(entry => entry.complete).map(entry => entry.chapter);

/** Every fragment held, in the order the story tells them rather than the order found. */
export const heldFragments = (archive: ArchiveRecord): LoreFragment[] =>
    FRAGMENTS.filter(fragment => archive.includes(fragment.id));

export const archiveProgress = (archive: ArchiveRecord): { held: number; total: number } => ({
    held: archive.filter(id => FRAGMENTS_BY_ID.has(id)).length,
    total: FRAGMENTS.length
});

/**
 * ---- What the Archive has paid out ------------------------------------------
 *
 * Asked by boon rather than by chapter id, and that is the whole point of the change: the
 * caller says *may we do this yet*, not *has the party read chapter three*. Four places in
 * the game ask, and none of them now has to know which chapter is which — so the chapters
 * can be reordered, renamed or added to without touching a line of the code that depends on
 * them.
 *
 * `CHAPTERS` is walked rather than a lookup table being maintained beside it, because a
 * lookup table beside a list is a second copy of the list.
 */
export const boonsEarned = (archive: ArchiveRecord): ChapterBoon[] =>
    completedChapters(archive).map(chapter => chapter.boon);

export const hasBoon = (archive: ArchiveRecord, boon: ChapterBoonId): boolean =>
    boonsEarned(archive).some(earned => earned.id === boon);

/**
 * Why holding a town is worth anything — and therefore that one can be taken.
 *
 * Territory has been changeable since Slice 6 and nothing in play triggered it. This is the
 * trigger: the party learns what a ledger is for, and only then can act on it.
 */
export const understandsTheLedger = (archive: ArchiveRecord): boolean =>
    hasBoon(archive, 'reads_the_ledger');

/**
 * Whose ground this is, without having to walk in and look at the gate.
 *
 * The first chapter is about an administration that split over what was written down. Its
 * payout is the party being able to *read the map politically* — which is the smallest
 * possible version of the vision's visible faction war, and the one that costs nothing but
 * a label.
 */
export const readsTheGround = (archive: ArchiveRecord): boolean =>
    hasBoon(archive, 'reads_the_ground');

/**
 * That the old work bound something into everything it made.
 *
 * The crafting payout the vision asks for — *"collecting these could unlock new crafting
 * recipes"* — in this game's own vocabulary, which has essences and bindings rather than a
 * recipe book. Knowing what is in a magical thing is what lets you take it out; before
 * that you were melting it down and getting the metal.
 */
export const knowsTheOldWork = (archive: ArchiveRecord): boolean =>
    hasBoon(archive, 'knows_the_old_work');

/**
 * Where the lamp is lit.
 *
 * The other half of the vision's line — *"or reveal the location of the next major story
 * boss on the overworld"* — and the answer to the question the prologue asked and nothing
 * had picked up since.
 */
export const answersTheLamp = (archive: ArchiveRecord): boolean =>
    hasBoon(archive, 'answers_the_lamp');
