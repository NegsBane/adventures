/**
 * Whether what is in a backup file can be let in: every record's shape, and nothing in it that could
 * do more than be data.
 *
 * The checksum has only said that the file is as it was written. Anybody can write a file, so it is
 * read as a stranger's: a record that would stop the game from opening refuses the whole file, and
 * the few strings that the game puts on the page as markup, as a picture's address or as a color are
 * held to what the game itself would have written there.
 *
 * Only what every save has had is asked for. A field that came later is checked if it is there: a
 * save from an old build is a good save, and is brought up to date when it is read (`migrateSession`).
 */

import { AVATARS } from '../../character-builder/data/Avatars';
import { soundAppearance } from '../../character-builder/utils/Looks';
import { Backup, BackupError, Shelf, ShelfName, SHELVES, Stored } from './Format';
import { isSettingKey } from './Vault';

type Test = (value: unknown) => boolean;

const text: Test = value => typeof value === 'string';
/* Not asked to be finite: an old save may hold a NaN, and `migrateSession` puts that right. */
const number: Test = value => typeof value === 'number';
const anything: Test = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const date: Test = value => (value instanceof Date ? !Number.isNaN(value.getTime()) : typeof value === 'string' && !Number.isNaN(Date.parse(value)));
const maybe = (test: Test): Test => value => value === undefined || value === null || test(value);
const list = (test: Test): Test => value => Array.isArray(value) && value.every(test);
const each = (test: Test): Test => value => anything(value) && Object.values(value as object).every(test);
const shape = (fields: Record<string, Test>): Test => value =>
    anything(value) && Object.entries(fields).every(([key, test]) => test((value as Record<string, unknown>)[key]));

const id: Test = value => typeof value === 'string' && value.length > 0 && value.length < 300;
const position = shape({ x: number, y: number });
const coin = shape({ gold: number, silver: number, copper: number });
const named = shape({ id: text, name: text });
const portrait = maybe(shape({ id: text }));

const SHAPES: Record<ShelfName, Test> = {
    characters: shape({
        id, name: text, controlType: text, level: number,
        attributes: shape({ strength: number, dexterity: number, constitution: number, intuition: number, knowledge: number, charisma: number }),
        skills: maybe(anything), currentHealth: number, maxHealth: number, experience: maybe(number),
        race: named, characterClass: named, profession: named, background: named, avatar: portrait,
        equipment: maybe(each(maybe(text))),
        inventory: shape({ capacity: number, items: list(shape({ itemId: id, quantity: number })) }),
        partyId: maybe(id), knownSpells: maybe(list(text)), injuries: maybe(list(anything)), conditions: maybe(list(anything)),
        createdAt: date, updatedAt: date
    }),
    parties: shape({
        id, name: text, memberIds: list(id), reserveIds: list(id), marchingOrder: list(id), gold: coin,
        conveyances: maybe(list(text)), animals: maybe(list(anything)), blueprints: maybe(list(anything)),
        createdAt: date, updatedAt: date
    }),
    sessions: shape({
        id, partyId: id, seed: number, worldId: id, worldPosition: maybe(position), partyTrail: maybe(list(position)),
        dayNumber: maybe(number), travelProgress: maybe(number), exploredChunks: maybe(list(text)),
        currentLocationId: maybe(id), currentLocation: maybe(shape({ id, name: text, kind: text })),
        quests: maybe(list(shape({ id }))), dispositions: maybe(anything), standings: maybe(anything), log: maybe(list(anything)),
        mapInstances: maybe(list(shape({
            id, locationId: id, level: number, seed: number,
            rooms: list(shape({ instanceId: id, roomTemplateId: id, origin: position, exploredCells: list(text), consumedPlacements: list(text) })),
            connections: list(shape({ fromRoomId: id, fromCell: position, toRoomId: id, toCell: position })),
            entities: list(shape({ id, characterId: id, position, faction: text }))
        }))),
        currentMapInstanceId: maybe(id), turnState: maybe(anything), createdAt: date, updatedAt: date
    }),
    worlds: shape({
        id, name: text, seed: number, origin: position, discoveredLocationIds: list(text),
        territoryOverrides: maybe(each(text)), removedNodes: maybe(list(text)), createdAt: date, updatedAt: date
    }),
    bases: shape({
        id, partyId: id, name: text, position, biome: text, seed: number, foundedDay: number,
        absorbed: maybe(list(position)), purposes: maybe(each(text)), stationed: maybe(list(shape({ characterId: id, at: position }))),
        dens: maybe(each(shape({ state: text, monsters: list(id) }))),
        layers: maybe(list(shape({ depth: number, chunks: each(anything) }))),
        goods: maybe(shape({ items: each(number), loads: each(number) })),
        createdAt: date, updatedAt: date
    }),
    items: shape({ id, name: text, weight: number, category: text, price: maybe(anything), damage: maybe(text), magic: maybe(anything) }),
    scores: shape({
        id, partyName: text, fellAt: text, endedAt: date,
        hero: shape({ id, name: text, level: number, race: named, characterClass: named, avatar: portrait }),
        stats: shape({ daysSurvived: number, monstersSlain: number, purse: coin })
    })
};

/** What each is called, for a player. */
const KINDS: Record<ShelfName, string> = {
    characters: 'a character', parties: 'a party', sessions: 'a game', worlds: 'a world',
    bases: 'a base', items: 'an item', scores: 'an entry of the hall of fame'
};

const SHIPPED_PORTRAITS = new Set(AVATARS.map(one => one.imageData));
const COLOR = /^(#[0-9a-f]{3,8}|[a-z]{1,30})$/i;
/** A picture inside the file, or one of the game's own: never one fetched from elsewhere. */
const OWN_PICTURE = /^(data:image\/[a-z+.-]+[;,]|(?![a-z][a-z0-9+.-]*:|\/\/|\\)[^\s]*$)/i;

/**
 * Takes out what the page would show as more than words.
 *
 * A portrait is put on the page as markup (`CharacterPortrait`), so only the game's own are let
 * through; one that is not is left empty, and the game gives them theirs when it reads them
 * (`CharacterStorage.repairAvatar`). The crest's colors go into the banners' markup the same way.
 */
const makeHarmless = (value: unknown): void => {
    if (Array.isArray(value) || value instanceof Set) {
        value.forEach(makeHarmless);
        return;
    }
    if (value instanceof Map) {
        value.forEach(makeHarmless);
        return;
    }
    if (!anything(value)) return;
    const record = value as Record<string, unknown>;
    if ('imageData' in record && !(typeof record.imageData === 'string' && (SHIPPED_PORTRAITS.has(record.imageData) || !record.imageData.includes('<')))) {
        record.imageData = '';
    }
    if ('image' in record && !(typeof record.image === 'string' && OWN_PICTURE.test(record.image))) delete record.image;
    if ('crest' in record) {
        const crest = record.crest as { colour?: unknown; secondary?: unknown } | null | undefined;
        if (!crest || !COLOR.test(String(crest.colour)) || !COLOR.test(String(crest.secondary))) delete record.crest;
    }
    if ('appearance' in record) {
        const sound = soundAppearance(record.appearance);
        if (sound) record.appearance = sound;
        else delete record.appearance;
    }
    Object.values(record).forEach(makeHarmless);
};

/** The settings that are settings of this game, and can be read. */
const goodSettings = (settings: Record<string, string>): Record<string, string> =>
    Object.fromEntries(Object.entries(settings).filter(([key, value]) => {
        if (!isSettingKey(key) || value.length > 200_000) return false;
        try {
            /* Nothing chosen is the same as not being there, and some readers expect something. */
            return JSON.parse(value) !== null;
        } catch {
            return false;
        }
    }));

/**
 * What of this a backup can hold: a record that is not whole would have the whole file refused on the
 * way back in, so it is left out on the way out, and counted.
 */
export const wholeOf = (shelf: Shelf): { shelf: Shelf; leftOut: number } => {
    const whole = Object.fromEntries(SHELVES.map(name => [name, shelf[name].filter(SHAPES[name])])) as Shelf;
    return { shelf: whole, leftOut: SHELVES.reduce((sum, name) => sum + shelf[name].length - whole[name].length, 0) };
};

/** The same backup, checked through; or the reason it is refused. */
export const checkBackup = (backup: Backup): Backup => {
    SHELVES.forEach(name => {
        const seen = new Set<string>();
        backup.shelf[name].forEach((record: Stored) => {
            if (!SHAPES[name](record) || seen.has(record.id)) {
                throw new BackupError('damaged',
                    `This backup cannot be used: ${KINDS[name]} in it is not whole. Nothing here was touched.`);
            }
            seen.add(record.id);
        });
    });
    if (backup.kind === 'game' && backup.shelf.parties.length !== 1) {
        throw new BackupError('damaged', 'This backup cannot be used: the game is missing from it. Nothing here was touched.');
    }
    makeHarmless(backup.shelf);
    return { ...backup, settings: goodSettings(backup.settings) };
};
