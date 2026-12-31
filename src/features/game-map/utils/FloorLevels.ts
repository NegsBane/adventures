/** What level whoever lives on a floor is, from what a run knows of the place it is in (`world/utils/MonsterLevels.ts`). */

import { Position } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { floorLevel, monsterLevelAt } from '../../world/utils/MonsterLevels';
import { GameSession } from '../types/GameSession';

type Here = GameSession['currentLocation'];

/** The level of what lives on a floor of a dungeon; undefined anywhere else, where the place itself says how hard it is. */
export const levelOnFloor = (here: Here, map: Pick<MapInstance, 'level'>): number | undefined =>
    here?.kind === 'dungeon' && here.landLevel !== undefined ? floorLevel(here.landLevel, map.level) : undefined;

/** The level of the land over a place the party goes into. */
export const landLevelOf = (place: { kind: string; position?: Position }, start: Position | undefined): { landLevel?: number } =>
    place.kind === 'dungeon' && place.position && start ? { landLevel: monsterLevelAt(place.position, start) } : {};

/** A run that was saved in a dungeon before floors had levels: it learns the level of the land above. */
export const withLandLevel = (session: GameSession, start: Position | undefined): GameSession => {
    const here = session.currentLocation;
    if (!here || here.landLevel !== undefined) return session;
    const found = landLevelOf({ kind: here.kind, position: here.position ?? session.worldPosition }, start);
    return found.landLevel === undefined ? session : { ...session, currentLocation: { ...here, ...found } };
};
