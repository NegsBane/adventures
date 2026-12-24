/**
 * The party on horseback or afloat: a horse, a mule or a hull (`data/Conveyances.ts`), with a
 * figure riding it — in the saddle, legs over the flank and hands to the reins, or standing in
 * the boat with the gunwale to their waist.
 *
 * One drawing, so the rider is carried by whatever carries them: they rise and fall with the
 * horse's step and lean with the swell, because they are inside the group that does. Standing
 * still it breathes, swishes its tail and now and then puts its head down, or rocks at anchor;
 * under way it walks, or pitches with a wake behind. Seen side-on, facing the way the party
 * last went left or right.
 *
 * Laid out in a cell's slot like a standing figure (`CharacterFigure`), a cell and a half wide
 * at the same scale, so the rider is the size they are on foot.
 */

import React from 'react';
import { Figure } from '../utils/Figures';
import { Sprite } from './Sprite';
import {
    conveyanceLook, CONVEYANCE_GROUND, CONVEYANCE_HEIGHT, CONVEYANCE_WIDTH
} from '../data/Conveyances';
import { FEET, SPRITE_WIDTH } from '../utils/Rig';
import './Conveyance.css';

interface MountedFigureProps {
    conveyance: { id: string; kind: 'boat' | 'mount' };
    /** Who rides it, if the figures can draw them; an empty saddle or deck otherwise. */
    rider: Figure | null;
    /** The cell's size in pixels. */
    tile: number;
    /** Under way, rather than standing. */
    moving: boolean;
    side: 'left' | 'right';
    /** How far into its stride or its swell, in milliseconds, so a file of horses is not in step. */
    phase?: number;
}

/** As a standing figure's: the feet a little up from the cell's lower edge. */
const FOOTING = 0.06;

/** Where on a rider's own board the hips are, which sit on a saddle. */
const HIPS = 27;

/**
 * A rider a little smaller in the saddle than on foot: at full size their head, which is drawn big
 * so a face reads at the size of a cell, swamped the horse under them.
 */
const RIDER_SCALE = { saddle: 0.88, deck: 1 };

/** A part of the drawing, as markup. */
const Part: React.FC<{ svg: string }> = ({ svg }) => (svg ? <g dangerouslySetInnerHTML={{ __html: svg }} /> : null);

export const MountedFigure: React.FC<MountedFigureProps> = ({ conveyance, rider, tile, moving, side, phase = 0 }) => {
    const look = conveyanceLook(conveyance.id, conveyance.kind);
    const unit = tile / SPRITE_WIDTH;
    const width = CONVEYANCE_WIDTH * unit;
    const height = CONVEYANCE_HEIGHT * unit;
    const { seat } = look;
    const scale = RIDER_SCALE[seat.pose];
    const riderAt = {
        x: seat.x - FEET[0] * scale,
        y: seat.y - (seat.pose === 'saddle' ? HIPS : FEET[1]) * scale
    };

    return (
        <span
            className={`conveyance-figure ${look.family} cv-${look.id} ${moving ? 'travel' : 'idle'}`}
            style={{
                width,
                height,
                left: (tile - width) / 2,
                top: tile - CONVEYANCE_GROUND * unit - tile * FOOTING,
                '--cv-phase': `${-phase}ms`
            } as React.CSSProperties}
        >
            <svg
                viewBox={`0 0 ${CONVEYANCE_WIDTH} ${CONVEYANCE_HEIGHT}`}
                width={width}
                height={height}
                overflow="visible"
                role="img"
                aria-label={`${look.id.replace(/_/g, ' ')}, ${moving ? 'under way' : 'standing'} ${side}`}
                data-side={side}
            >
                <g transform={side === 'right' ? `translate(${CONVEYANCE_WIDTH} 0) scale(-1 1)` : undefined}>
                    <Part svg={look.under} />
                    <g
                        className="cv-body"
                        style={{ transformBox: 'view-box', transformOrigin: `${look.pivot[0]}px ${look.pivot[1]}px` }}
                    >
                        <Part svg={look.body} />
                        {rider && (
                            <g transform={`translate(${riderAt.x} ${riderAt.y}) scale(${scale})`}>
                                <Sprite
                                    race={rider.race}
                                    sex={rider.sex}
                                    look={rider.look}
                                    riding={seat.pose}
                                    width={SPRITE_WIDTH}
                                />
                            </g>
                        )}
                        <Part svg={look.front} />
                    </g>
                    <Part svg={look.over} />
                </g>
            </svg>
        </span>
    );
};
