import { useEffect, useMemo, useRef } from 'react';
import { OPEN_COUNTRY, useGuide } from '../../live-world';
import { Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { Goal, wayToTrade } from '../utils/Goal';

interface GoalWayOptions {
    /** Switched on, on the Work card, and there is a live world to show it in. */
    on: boolean;
    goal: Goal | null;
    /** The place the party is in; null out in the country. */
    locationId: string | null;
    /** The map it is on there. */
    mapId: string | null;
    /** The maps of that place, for somebody in another quarter. */
    maps: MapInstance[];
    templates: Map<string, Room>;
    /** The player is being led to somebody they picked themselves: until that is over, nobody is led here. */
    waits: boolean;
}

/**
 * Leads the way to what is next (`utils/Goal.ts`): over open country to its place, and there to
 * whoever has to be spoken to. In any other place nothing is led.
 *
 * Asked for once for each end: when the leader has got there the way is over, and it does not begin
 * again because the party has turned around. Somebody the player asks for on the town's map takes
 * its place, through every quarter on the way, and then this goes on.
 */
export const useGoalWay = ({ on, goal, locationId, mapId, maps, templates, waits }: GoalWayOptions): void => {
    const ground = locationId === null ? OPEN_COUNTRY : mapId;
    const { leading, lead, stop } = useGuide('job', ground);

    const end = useMemo(() => {
        if (!on || !goal?.place) return null;
        if (locationId === null) return { to: goal.place.position, label: goal.place.name };
        if (goal.place.id !== locationId || !mapId || !goal.role) return null;
        const to = wayToTrade(maps, templates, mapId, goal.role);
        return to && { to, label: `the ${goal.role.replace(/_/g, ' ')}` };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- a town's maps change with every step, and nobody's place with them
    }, [on, goal, locationId, mapId, maps.length, templates]);

    const key = end && ground ? `${ground}|${end.to.x},${end.to.y}|${end.label}` : '';
    /* The end that is led to, and the one that has been got to: that one is not led to twice. */
    const led = useRef('');
    const reached = useRef('');
    useEffect(() => {
        if (!leading && led.current && led.current === key && !waits) reached.current = key;
        if (!leading) led.current = '';
    }, [leading]); // eslint-disable-line react-hooks/exhaustive-deps -- only as the way ends

    useEffect(() => {
        if (key !== reached.current) reached.current = '';
        if (!end || waits) {
            led.current = '';
            stop();
        } else if (reached.current !== key) {
            led.current = key;
            lead(end.to, end.label);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each end, see above
    }, [key, waits]);

    /* Nobody is led in another game, or on the page before one. */
    useEffect(() => stop, [stop]);
};
