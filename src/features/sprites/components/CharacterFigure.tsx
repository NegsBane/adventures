/**
 * A party member as a figure, standing in a cell-sized slot — in place of their portrait in a
 * circle. On a map the slot is `FigureLayer`'s, which moves it from cell to cell.
 *
 * The figure is a little taller than the cell, standing on its lower edge with its head over the
 * cell above, the way figures stand in the games this one is modelled on. The caller says what it
 * is doing (`useFigureMotion`); this draws it.
 *
 * `StandingFigure` is the same for any figure at all — a townsperson, who is not a character and
 * has no class (`game-map/utils/NpcFigures.ts`), stands in a cell the same way.
 */

import React, { useMemo } from 'react';
import { Character } from '../../character-builder/types/Character';
import { Facing, SpriteAnimationName } from '../types';
import { Sprite } from './Sprite';
import { Figure, figureOf } from '../utils/Figures';
import { SPRITE_HEIGHT, SPRITE_WIDTH, FEET } from '../utils/Rig';
import './CharacterFigure.css';

interface StandingFigureProps {
    figure: Figure;
    /** The cell's size in pixels. */
    tile: number;
    animation?: SpriteAnimationName;
    facing?: Facing;
    /** See `Sprite.phase`. */
    phase?: number;
    className?: string;
}

/** How far up from the cell's lower edge the feet stand, as a share of the cell. */
const FOOTING = 0.06;

export const StandingFigure: React.FC<StandingFigureProps> = ({
    figure, tile, animation = 'idle', facing = 'front', phase, className
}) => {
    const width = tile;
    const height = (width * SPRITE_HEIGHT) / SPRITE_WIDTH;

    return (
        <span
            className={`character-figure${className ? ` ${className}` : ''}`}
            style={{
                width,
                height,
                left: 0,
                top: tile - height * (FEET[1] / SPRITE_HEIGHT) - tile * FOOTING
            }}
        >
            <Sprite
                race={figure.race}
                sex={figure.sex}
                look={figure.look}
                animation={animation}
                facing={facing}
                width={width}
                inStep={animation === 'idle' || animation === 'travel'}
                phase={phase}
            />
        </span>
    );
};

interface CharacterFigureProps {
    character: Character;
    /** The cell's size in pixels. */
    tile: number;
    animation?: SpriteAnimationName;
    facing?: Facing;
    className?: string;
}

export const CharacterFigure: React.FC<CharacterFigureProps> = ({ character, ...rest }) => {
    const figure = useMemo(() => figureOf(character), [character]);
    return figure ? <StandingFigure figure={figure} {...rest} /> : null;
};
