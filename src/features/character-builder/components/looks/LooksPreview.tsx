/**
 * The picture of whoever is made or changed. While their looks are chosen it is large, looks at the part
 * that is being changed, and can show them in their underclothes.
 *
 * One picture for all steps of the creator: the live figure stays where it is when only its size changes.
 */

import React, { useMemo } from 'react';
import { LiveFigure } from '../../../live-world/components/LiveFigure';
import { CharacterFigure } from '../../../sprites/components/CharacterFigure';
import { Character } from '../../types/Character';
import { Sight, WHOLE } from './Sight';

/** A figure from the flat map, standing in a box of its own size. */
export const FlatFigure: React.FC<{ character: Character; tile: number }> = ({ character, tile }) => (
    <span className="creator-flat-figure" style={{ width: tile, height: tile, marginTop: tile * 0.3 }} aria-hidden="true">
        <CharacterFigure character={character} tile={tile} />
    </span>
);

const HEAD = ['head', 'side', 'face', 'eyes', 'mouth'];

/**
 * As the part that is changed has to be seen: without what is on the head when that is looked at, since
 * a helm hides the hair, and with the face that the part asks for, since nobody sees teeth behind closed
 * lips. Only in the picture.
 */
const making = (character: Character, { part, expression }: Sight): Character => {
    if (!HEAD.includes(part) || !character.appearance) return character;
    const equipment = { ...character.equipment };
    delete equipment.head;
    const face: Record<string, string | number> = expression ? { 'expression.rest': expression, 'expression.strength': 1 } : {};
    return { ...character, equipment, appearance: { ...character.appearance, set: { ...character.appearance.set, ...face } } };
};

interface LooksPreviewProps {
    character: Character;
    /** Whether the live world can be shown here. */
    live: boolean;
    /** What of them is looked at. Without it: all of them, turning. */
    sight?: Sight;
    /** Chosen by hand; null: as the part that is changed needs it. */
    undressed?: boolean | null;
    /** Given while their looks are chosen. */
    onUndressed?: (undressed: boolean) => void;
}

export const LooksPreview: React.FC<LooksPreviewProps> = ({ character, live, sight = WHOLE, undressed = null, onUndressed }) => {
    const shown = useMemo(() => making(character, sight), [character, sight]);
    const bare = Boolean(onUndressed) && (undressed ?? sight.bare);
    const flat = <FlatFigure character={shown} tile={onUndressed ? 250 : 128} />;
    if (!live) {
        return (
            <div className="looks-preview">
                <div className="creator-preview-flat">{flat}</div>
                {onUndressed && <p className="looks-hint">This is the small figure of the map. It shows colors, hair and build; the rest is kept, and seen where the world is shown in three dimensions.</p>}
            </div>
        );
    }
    return (
        <div className="looks-preview">
            <LiveFigure character={shown} part={sight.part} undressed={bare}>{flat}</LiveFigure>
            {onUndressed && <label className="looks-dressed">
                <input type="checkbox" checked={!bare} onChange={event => onUndressed(!event.target.checked)} /> Show their clothes
            </label>}
        </div>
    );
};
