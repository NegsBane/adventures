/**
 * One sun over the road and the towns.
 *
 * The two have clocks of their own: a town's counts actions, a day and a night for each day of the
 * calendar (`Light.TOWN_DAY`), and the road's takes eight days of travel over one (`Lands.roadHour`).
 * Each was read as if the other did not exist, so the party walked out of a town at dusk into broad
 * noon. The hour goes with them now: into a town it is set on the town's clock, and out of one it is
 * where the road's day goes on from.
 */

import { roadHour, turnFor } from '../../live-world/utils/Lands';
import { DAY_TRAVEL_COST } from '../hooks/useOverworld';
import type { GameSession } from '../types/GameSession';
import { TOWN_DAY } from './Light';
import { hourInTown } from './TownTalk';

type Clocks = Pick<GameSession, 'dayNumber' | 'dayProgress' | 'townClock' | 'roadTurn'>;

const partOf = (session: Clocks): number => (session.dayProgress ?? 0) / DAY_TRAVEL_COST;

/** The hour over the road, 0 to 24. */
export const hourOnRoad = (session: Clocks): number => roadHour(session.dayNumber, partOf(session), session.roadTurn ?? 0);

/** The hour of the day on a town's clock, which begins its count at seven in the morning. */
export const clockAt = (hour: number, clock = 0): number =>
    Math.floor(clock / TOWN_DAY) * TOWN_DAY + ((hour + 17) % 24) / 24 * TOWN_DAY;

/** Into a town or a base, at the hour the road has. The days its clock has counted stay counted. */
export const clockOnArriving = (session: Clocks): number => clockAt(hourOnRoad(session), session.townClock);

/** And out onto the road, at this hour: a town's own, or first light after a night in camp. */
export const turnOnLeaving = (session: Clocks, hour = hourInTown(session.townClock)): number =>
    turnFor(hour, session.dayNumber, partOf(session));
