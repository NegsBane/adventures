/**
 * Finn, a bearded man in green, joined the party and became a blue fenhorn with horns. Who joins
 * has to be who was seen: the same kin, sex, name and clothes, in the street and in the party.
 */

import { MapInstance } from '../../../world/types/World';
import { figureOf, figureSexOf } from '../../../sprites/utils/Figures';
import { lookOfCharacter } from '../../../live-world/utils/Looks';
import { QUEST_ROLES } from '../../../quests/data/Templates';
import { sexOfName } from '../../data/Names';
import { PlacementMarker } from '../Spawning';
import { isBound, personAt, STRANGER } from '../Strangers';

const map = (departed: string[] = []): MapInstance => ({
    id: 'city_a', locationId: 'loc_city_1_1', name: 'Yewdale', level: 0, seed: 1,
    rooms: [{ instanceId: 'r0', roomTemplateId: 'x', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [], departedPlacements: departed }],
    connections: [], entities: []
});
const marker = (id: string, role?: string): PlacementMarker =>
    ({ id, placement: 'npc_location', position: { x: 1, y: 1 }, roomInstanceId: 'r0', properties: role ? { role } : {} });

/** Everybody among a good many who would come along. */
const willing = Array.from({ length: 1500 }, (_, at) => marker(`r0:${at}`)).filter(one => personAt({ seed: 9, map: map(), marker: one }).companion);

it('has some who would come, and shows each as the one who joins', () => {
    expect(willing.length).toBeGreaterThan(20);
    willing.forEach(one => {
        const seen = personAt({ seed: 9, map: map(), marker: one }).companion!;
        const joins = personAt({ seed: 9, map: map(), marker: one, fresh: { level: 4 } }).companion!;
        expect(joins).not.toBe(seen);
        expect([joins.name, joins.race.id, joins.sex, joins.characterClass.id, joins.equipment])
            .toEqual([seen.name, seen.race.id, seen.sex, seen.characterClass.id, seen.equipment]);
        expect(joins.level).toBe(4);
        expect(lookOfCharacter(joins)).toEqual(lookOfCharacter(seen));
        expect(figureOf(joins)?.sex).toBe(figureOf(seen)?.sex);
    });
});

it('gives them the sex their name says, whatever id they are given later', () => {
    willing.forEach(one => {
        const { companion, name } = personAt({ seed: 9, map: map(), marker: one });
        expect(figureSexOf({ ...companion!, id: 'another' })).toBe(sexOfName(name));
    });
});

it('gives each of them a face of their own', () => {
    const faces = willing.map(one => JSON.stringify(personAt({ seed: 9, map: map(), marker: one }).companion!.appearance));
    expect(new Set(faces).size).toBe(faces.length);
});

it('says of them that they are passing through, and of nobody else', () => {
    expect(personAt({ seed: 9, map: map(), marker: willing[0] }).title).toBe(STRANGER);
    const other = personAt({ seed: 9, map: map([willing[0].id]), marker: willing[0] });
    expect([other.companion, other.title]).toEqual([null, 'a townsperson']);
});

/** Whoever left with the party could never be handed their job back. */
it('never takes away somebody who gives work or keeps a shop', () => {
    ['smith', 'cleric', ...QUEST_ROLES].forEach(role => expect([role, isBound(role)]).toEqual([role, true]));
    expect(isBound(undefined)).toBe(false);
});
