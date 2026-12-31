/**
 * Making a backup: all there is, or one game, as a file the browser saves.
 */

import { APP_VERSION } from '../../../shared/config/version';
import { hasRunRaceModifierMigration } from '../../character-builder/utils/RaceModifierMigration';
import { hasRunShieldMerge } from '../../items/utils/ShieldMerge';
import { wholeOf } from './Check';
import { Backup, BackupError, pack, Shelf, sizeInWords, writeDocument } from './Format';
import { gatherGame, shelfOf } from './Gather';
import { readSettings, readShelf } from './Vault';

export interface BackupFile {
    name: string;
    blob: Blob;
    /** One line on what was saved, how big it is, and what could not go in. */
    said: string;
}

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/**
 * The moment by the player's own clock, not by Greenwich's: *2026-12-31-1405*. With the time, since the
 * backup made just before a restore must not be taken for the one that is restored.
 */
export const momentOf = (when: Date): string =>
    `${when.getFullYear()}-${twoDigits(when.getMonth() + 1)}-${twoDigits(when.getDate())}-${twoDigits(when.getHours())}${twoDigits(when.getMinutes())}`;

/** A name that every disk takes: *Wren's Journey* is *wrens-journey*. */
export const slugOf = (name: string): string =>
    name.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'game';

const makeFile = async (shelf: Shelf, kind: Backup['kind'], name: string, settings: Record<string, string>): Promise<BackupFile> => {
    const { shelf: whole, leftOut } = wholeOf(shelf);
    const { bytes, ending, plain } = await pack(writeDocument({
        kind, app: APP_VERSION, made: new Date(), settings, shelf: whole,
        corrected: { races: hasRunRaceModifierMigration(), shields: hasRunShieldMerge() }
    }));
    const file = `${name}.${ending}`;
    return {
        name: file,
        blob: new Blob([bytes as BlobPart], { type: ending === 'json' ? 'application/json' : 'application/gzip' }),
        said: `Saved as ${file}: ${sizeInWords(bytes.length)}${bytes.length < plain ? `, packed from ${sizeInWords(plain)}` : ''}.`
            + (leftOut > 0 ? ` Left out, because it is not whole: ${leftOut} of its records.` : '')
    };
};

export const backUpEverything = async (): Promise<BackupFile> =>
    makeFile(await readShelf(), 'everything', `adventures-backup-${momentOf(new Date())}`, readSettings());

export const backUpGame = async (partyId: string): Promise<BackupFile> => {
    const game = gatherGame(await readShelf(), partyId);
    if (!game) throw new BackupError('failed', 'That game could not be found, so nothing was saved.');
    return makeFile(shelfOf(game), 'game', `adventures-${slugOf(String(game.party.name))}-${momentOf(new Date())}`, {});
};

/** Hands it to the browser to save. The desktop app asks where to. */
export const saveToDisk = (file: BackupFile): void => {
    const address = URL.createObjectURL(file.blob);
    const link = document.createElement('a');
    link.href = address;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    /* Not at once: the desktop app reads it only after the player has said where it goes. */
    window.setTimeout(() => URL.revokeObjectURL(address), 10 * 60_000);
};
