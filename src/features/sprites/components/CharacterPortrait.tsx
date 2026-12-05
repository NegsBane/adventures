/**
 * A character's portrait: their figure from the shoulders up, standing still.
 *
 * The portraits — down the side of the map, on the turn strip, in the acting row, on the cards —
 * were the avatar picked when the character was made, which looked nothing like the figure walking
 * about on the map. Now they are the figure itself, so the face in the corner is the one in the
 * fight. Anyone the figures cannot draw yet keeps their avatar.
 *
 * Framed on the head and shoulders, and drawn at a human's size whatever the race's build, so a
 * gnome's face fills the frame as well as an orc's.
 */

import React, { useId, useMemo } from 'react';
import { Character } from '../../character-builder/types/Character';
import { Picture } from '../../game-map/components/Picture';
import { assemble, animationCss, scopeOf } from '../utils/Rig';
import { figureOf } from '../utils/Figures';
import './CharacterFigure.css';

/** The part of the 32×40 board a portrait shows: the head and the tops of the shoulders. */
const FRAME = '4 0.5 24 24';

/** Behind the figure, as the avatars had a ground of their own. */
const BACKDROP = '#e9dcc0';

interface CharacterPortraitProps {
    character: Character;
    className?: string;
}

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({ character, className = 'token-face' }) => {
    const scope = scopeOf(useId());
    const figure = useMemo(() => figureOf(character), [character]);
    const parts = useMemo(() => (figure ? assemble(figure.race, figure.sex, figure.look, 'front') : []), [figure]);
    /* No movement: only what hides the effects, and the magic of a body whose magic does not show. */
    const css = useMemo(() => (figure ? animationCss(scope, undefined, { glowsAtRest: figure.look.glowsAtRest }) : ''),
        [scope, figure]);

    if (!figure) {
        return character.avatar?.imageData
            ? <Picture svg={character.avatar.imageData} className={className} />
            : <span className={className}>{character.name.charAt(0).toUpperCase()}</span>;
    }

    return (
        <span className={`${className} character-portrait`}>
            <svg viewBox={FRAME} className={scope} role="img" aria-label={character.name}>
                <style>{css}</style>
                <rect x="0" y="0" width="32" height="40" fill={BACKDROP} />
                {parts.map(part => (
                    <React.Fragment key={part.layer}>
                        {part.bones.reduceRight<React.ReactNode>(
                            (inner, bone) => <g className={`bone-${bone}`}>{inner}</g>,
                            <g dangerouslySetInnerHTML={{ __html: part.svg }} />
                        )}
                    </React.Fragment>
                ))}
            </svg>
        </span>
    );
};
