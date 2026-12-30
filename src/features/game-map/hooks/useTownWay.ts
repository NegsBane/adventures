import { useCallback, useEffect, useRef, useState } from 'react';
import { legTo, useGuide } from '../../live-world';
import { Position } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';

/** Somebody or something in a town that the player wants to be led to. */
export interface TownGoal {
    /** Who or what it is: the marker of a person, or a building. */
    id: string;
    mapId: string;
    at: Position;
    label: string;
    /** A building: whoever is in any room of it is there. */
    inside?: boolean;
}

/**
 * Leads through a town to whoever was picked on its map or its notice board (`useGuide`).
 *
 * A large town is several maps, and the stage has one of them up. So somebody in another quarter is
 * a way to the street that goes there, and beyond it a way on, until the party stands before them.
 */
export const useTownWay = ({ locationId, mapId, maps }: {
    locationId: string | null;
    mapId: string | null;
    maps: MapInstance[];
}): { goal: TownGoal | null; leadTo: (goal: TownGoal) => void; stop: () => void } => {
    const [goal, setGoal] = useState<TownGoal | null>(null);
    const { leading, lead, stop: end } = useGuide('town', mapId);
    const latest = useRef(maps);
    latest.current = maps;

    const stop = useCallback(() => {
        setGoal(null);
        end();
    }, [end]);

    useEffect(() => {
        if (!goal || !mapId) return;
        const leg = legTo(latest.current.filter(map => map.locationId === locationId), mapId, goal);
        if (leg) lead(leg, goal.label, goal.inside && goal.mapId === mapId);
        else stop();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each goal and each quarter
    }, [goal, mapId]);

    /* There: the stage has ended the way by itself. At a street into the next quarter it goes on beyond. */
    const led = useRef(false);
    useEffect(() => {
        if (led.current && !leading && goal && goal.mapId === mapId) setGoal(null);
        led.current = leading;
    }, [leading, goal, mapId]);

    /* Out of the town, nobody in it is looked for any more. */
    useEffect(() => stop, [locationId, stop]);

    return { goal, leadTo: setGoal, stop };
};
