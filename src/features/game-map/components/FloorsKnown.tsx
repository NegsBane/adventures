/** The floors of this dungeon the party has been on, each a button that takes them there (`utils/FloorTravel.ts`). */

import React from 'react';
import { Button } from '../../../shared';
import { KnownFloor } from '../utils/FloorTravel';

interface FloorsKnownProps {
    floors: KnownFloor[];
    /** Why nobody can go now, or null. */
    refusal: string | null;
    onGo: (id: string) => void;
}

export const FloorsKnown: React.FC<FloorsKnownProps> = ({ floors, refusal, onGo }) => (floors.length === 0 ? null : (
    <div className="floors-known" role="group" aria-label="Floors you know">
        <span className="floors-known-label">Go to</span>
        {floors.map(floor => (
            <Button
                key={floor.id}
                variant={floor.here ? 'primary' : 'secondary'}
                size="small"
                disabled={floor.here || refusal !== null}
                aria-current={floor.here ? 'location' : undefined}
                title={floor.here ? 'You are here' : refusal ?? `Go to ${floor.label}: you know the way`}
                onClick={() => onGo(floor.id)}
            >
                {floor.label}
            </Button>
        ))}
        {refusal && <span className="floors-known-refusal">{refusal}</span>}
    </div>
));
