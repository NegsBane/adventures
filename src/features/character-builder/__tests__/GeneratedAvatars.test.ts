/**
 * Regression: guild hires had no portrait.
 *
 * `createBaseCharacter` stored `{ id: avatarId, name: '', imageData: '' }` behind a "will be
 * set properly" comment that nothing ever honoured. The character builder happened to work
 * because its form supplies a whole `Avatar`; every programmatic path — hires, recruited
 * companions, monsters — produced a character with no image data and rendered blank.
 */

import { CharacterStorage } from '../utils/CharacterStorage';
import { AVATARS } from '../data/Avatars';
import { RACES } from '../data/Races';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { MONSTER_RACES } from '../data/MonsterRaces';
import { generateGuildRoster } from '../../guild/utils/HireGeneration';
import { createRng } from '../../../shared/utils/Rng';

const build = (name: string, raceId: string, avatarId = '') =>
    CharacterStorage.createBaseCharacter(
        name,
        'ai',
        raceId,
        CLASSES[0].id,
        PROFESSIONS[0].id,
        BACKGROUNDS[0].id,
        avatarId
    );

describe('portraits for generated characters', () => {
    it('gives every player race a portrait with image data', () => {
        RACES.forEach(race => {
            const character = build('Test', race.id);
            expect(character.avatar.imageData).not.toBe('');
            expect(character.avatar.imageData).toContain('<svg');
        });
    });

    it('honours an explicit avatar id when it names a real one', () => {
        const character = build('Test', 'human', 'human_mage');
        expect(character.avatar.id).toBe('human_mage');
    });

    it('falls back rather than keeping an id that matches nothing', () => {
        const character = build('Test', 'human', 'hire_default');
        expect(AVATARS.map(avatar => avatar.id)).toContain(character.avatar.id);
    });

    it('prefers a portrait of the character\'s own race', () => {
        expect(build('Test', 'elf').avatar.category).toBe('elf');
        expect(build('Test', 'dwarf').avatar.category).toBe('dwarf');
    });

    /** Gnomes, cinderscales and fenhorns have no portraits of their own. */
    it('never hands a player race a monster portrait', () => {
        RACES.forEach(race => {
            expect(build('Test', race.id).avatar.category).not.toBe('monster');
        });
    });

    it('gives monsters monster portraits', () => {
        MONSTER_RACES.slice(0, 6).forEach(race => {
            expect(build('Test', race.id).avatar.category).toBe('monster');
        });
    });

    /** The same character must not change face between loads. */
    it('is stable for the same name and race', () => {
        expect(build('Wilmot', 'gnome').avatar.id).toBe(build('Wilmot', 'gnome').avatar.id);
    });

    it('varies between characters, so a roster is not identical faces', () => {
        const faces = new Set(
            ['Ada', 'Bram', 'Cole', 'Dena', 'Esk', 'Finn']
                .map(name => build(name, 'human').avatar.id)
        );
        expect(faces.size).toBeGreaterThan(1);
    });
});

describe('guild hires', () => {
    it('all have portraits to show', () => {
        const roster = generateGuildRoster({
            locationSeed: 99,
            rng: createRng(99).derive('guild'),
            partyLevel: 3,
            size: 6
        });

        expect(roster).toHaveLength(6);
        roster.forEach(offer => {
            expect(offer.character.avatar.imageData).toContain('<svg');
        });
    });
});
