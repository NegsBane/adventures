/**
 * The other weapon in hand: from the bow to the blade and the shield, and back. A button, and the X key.
 *
 * Shown to whoever wears one of each (`Hands.canSwap`), in a place, in a fight and on the road. It is free,
 * as drawing a weapon always was: all it buys is what suits the foe better.
 */

import React, { useEffect, useRef } from 'react';
import { Character } from '../../character-builder/types/Character';
import { canSwap, handsOf, withOtherDrawn } from '../../character-builder/utils/Hands';
import { dialogIsOpen } from '../../live-world/hooks/useStageUp';
import { wornItem } from '../../sprites/utils/Figures';
import { Item } from '../../items/types/Item';
import { isClaimedElsewhere, isUsedUp } from '../../../shared/utils/KeyTargets';
import { iconForItem } from '../utils/ActionIcons';

export const SWAP_KEY = 'x';

interface SwapWeaponsProps {
    /** Whoever the player leads. */
    who: Character | null;
    items: Item[];
    onChange: (who: Character) => void;
    onSay: (text: string) => void;
    /** Only the key: in a fight on the flat map there is a row with every weapon they carry. */
    keyOnly?: boolean;
}

export const SwapWeapons: React.FC<SwapWeaponsProps> = ({ who, items, onChange, onSay, keyOnly = false }) => {
    const nameOf = (id: string | undefined): Item | undefined => (id ? items.find(item => item.id === id) ?? wornItem(id) : undefined);
    const swap = (): void => {
        const changed = who && withOtherDrawn(who);
        if (!changed) return;
        onChange(changed);
        const { main, off } = handsOf(changed);
        onSay(`${changed.name} draws the ${[main, off].map(id => nameOf(id)?.name).filter(Boolean).join(' and the ')}.`);
    };

    const latest = useRef(swap);
    latest.current = swap;
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() !== SWAP_KEY || event.repeat || event.shiftKey) return;
            if (isClaimedElsewhere(event) || dialogIsOpen()) return;
            /* After everybody else has seen it: at a base X stops the work under way, and then it changes no weapon. */
            setTimeout(() => { if (!isUsedUp(event)) latest.current(); }, 0);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    if (keyOnly || !who || !canSwap(who)) return null;
    const drawn = handsOf(who).main;
    return (
        <div className="action-group swap-weapons">
            <span className="bar-label">In hand</span>
            <div className="action-grid">
                {[who.equipment.main_hand, who.equipment.ranged].map(id => {
                    const item = nameOf(id);
                    if (!item) return null;
                    const held = id === drawn;
                    const icon = iconForItem(item);
                    const reading = `${held ? 'in hand' : 'draw it'}. ${item.damage ?? 'No'} damage`;
                    return (
                        <button
                            key={id}
                            type="button"
                            className={`action-icon${held ? ' armed' : ''}`}
                            title={`${item.name} — ${reading}${held ? '' : ' [X]'}`}
                            aria-label={`${item.name}. ${reading}`}
                            aria-pressed={held}
                            aria-keyshortcuts={held ? undefined : 'X'}
                            onClick={event => {
                                event.currentTarget.blur();
                                if (!held) swap();
                            }}
                        >
                            {icon.image ? <img src={icon.image} alt="" /> : <span className="action-glyph" aria-hidden="true">{icon.glyph}</span>}
                            {!held && <span className="action-hotkey" aria-hidden="true">X</span>}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
