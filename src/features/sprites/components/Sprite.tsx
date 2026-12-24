/**
 * One figure, animated — see `types.ts` for what it is made of and `utils/Rig.ts` for how.
 *
 * Drawn on a 32×40 board, so it is a little taller than it is wide: on the map it stands on its
 * cell with its head over the cell above, the way a figure does in the games it is modelled on.
 * The race's build scales it from the feet, so a dwarf stands on the same spot as an elf.
 *
 * Travelling, it faces the way it goes: from the front walking down the map, from behind walking
 * up it, and in profile walking to either side. Everything else is seen from the front.
 */

import React, { useId, useMemo } from 'react';
import { ClassLook, Facing, RaceLook, SpriteAnimationName, SpriteSex } from '../types';
import { animationCss, assemble, scopeOf, viewOf, FEET, SPRITE_WIDTH, SPRITE_HEIGHT } from '../utils/Rig';
import { rideFor } from '../data/Animations';

interface SpriteProps {
    race: RaceLook;
    sex: SpriteSex;
    /** The class's body for the same sex, dressed in what is worn — `Classes.dressedLook`. */
    look: ClassLook;
    animation?: SpriteAnimationName;
    /** Which way it faces while travelling. */
    facing?: Facing;
    /** Width in pixels; the height follows. */
    width: number;
    /**
     * Keep a looping animation in time with the clock, so a figure drawn afresh carries on where
     * it was rather than starting again — see `Rig.animationCss`. For idle and walking on the
     * map; a blow or a spell starts from its beginning.
     */
    inStep?: boolean;
    /**
     * How far ahead of the clock it runs, in milliseconds, with `inStep`: so a street of people
     * standing about do not all breathe in together.
     */
    phase?: number;
    /**
     * Riding, in profile facing left, in place of `animation` and `facing`: in a saddle or on a
     * deck — see `Animations.rideFor` and `MountedFigure`, which turns it the way it is going.
     */
    riding?: 'saddle' | 'deck';
    className?: string;
}

export const Sprite: React.FC<SpriteProps> = ({
    race, sex, look, animation = 'idle', facing = 'front', width, inStep = false, phase = 0, riding, className
}) => {
    const scope = scopeOf(useId());
    const { view, mirrored } = viewOf(riding ? 'left' : animation === 'travel' ? facing : 'front');
    const ride = useMemo(() => (riding ? rideFor(riding, look.glowsAtRest) : null), [riding, look]);
    const moving = ride ?? (view === 'front' ? look.animations[animation] : look.walks[view]);

    /* Riding, the shadow is the horse's or the hull's: the rider's own would lie on its back. */
    const parts = useMemo(
        () => assemble(race, sex, look, view).filter(part => !(riding && part.layer === 'shadow')),
        [race, sex, look, view, riding]
    );
    const css = useMemo(() => animationCss(scope, moving, {
        pivots: look.pivots[view], glowsAtRest: look.glowsAtRest, clock: inStep ? Date.now() + phase : undefined
    }), [scope, look, moving, view, inStep, phase]);
    const [fx, fy] = FEET;
    const { height, width: breadth } = race.build;
    const turn = mirrored ? -breadth : breadth;
    /* Keyed on what is shown, so a change starts every bone from the top together. */
    const shown = `${riding ?? animation}-${view}-${mirrored ? 'm' : 'n'}`;

    return (
        <svg
            className={`sprite ${scope}${className ? ` ${className}` : ''}`}
            viewBox={`0 0 ${SPRITE_WIDTH} ${SPRITE_HEIGHT}`}
            width={width}
            height={(width * SPRITE_HEIGHT) / SPRITE_WIDTH}
            overflow="visible"
            role="img"
            aria-label={`${race.name} ${sex} ${look.name}, ${riding ? 'riding' : animation}${!riding && animation === 'travel' ? ` ${facing}` : ''}`}
            data-animation={animation}
            data-facing={animation === 'travel' ? facing : 'front'}
        >
            <style key={`css-${shown}`}>{css}</style>
            <g key={`figure-${shown}`} transform={`translate(${fx} ${fy}) scale(${turn} ${height}) translate(${-fx} ${-fy})`}>
                {parts.map(part => (
                    <React.Fragment key={part.layer}>
                        {part.bones.reduceRight<React.ReactNode>(
                            (inner, bone) => <g className={`bone-${bone}`}>{inner}</g>,
                            <g data-layer={part.layer} dangerouslySetInnerHTML={{ __html: part.svg }} />
                        )}
                    </React.Fragment>
                ))}
            </g>
        </svg>
    );
};
