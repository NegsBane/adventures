/**
 * Spells on the road: what whoever the player leads can cast, in the Actions card of the overland.
 *
 * Until this, a party could only cast outside a fight once it had made camp, because the spell
 * bar belonged to the map of a place and the road had none. The rules are the live world's own,
 * the same as in a camp or a town: a spell costs its focus, a spell for the party's own happens on
 * the spot and is seen there, and one that is thrown flies where they look at its
 * number, and at F again. A click on its button only makes it ready for F.
 *
 * A spell that goes out at foes is not offered while there are none: the button says so.
 *
 * With the live world off it is the same card on the flat map, a row for each member who has
 * something to cast: the spells for using rather than fighting, by the rules alone (`flat`).
 */

import React, { useEffect, useRef } from 'react';
import { Character } from '../../character-builder/types/Character';
import { dialogIsOpen } from '../../live-world/hooks/useStageUp';
import { spellToThrow } from '../../live-world/utils/LiveCombat';
import { Spell } from '../../magic/types/Spell';
import { nameAtPower } from '../../magic/utils/Power';
import { isClaimedElsewhere } from '../../../shared/utils/KeyTargets';
import { iconForSpell } from '../utils/ActionIcons';
import { FLAT_ROAD_NOTE, RoadSpell, roadSpellsOf } from '../utils/RoadSpells';

interface RoadSpellsProps {
    /** Whoever the player leads on the road. */
    caster: Character | null;
    /** Whether somebody has set upon the party. */
    fighting: boolean;
    /** The spell they throw with F, where the player has chosen one. */
    chosen: string | undefined;
    onChoose: (characterId: string, spellId: string) => void;
    /** Casts it: in the live world, or by the rules alone on the flat map. A sentence where it could not be. */
    onCast: (spell: Spell) => string | null;
    onSay: (text: string) => void;
    /**
     * On the flat map, with the live world off: only the spells for using rather than fighting, each
     * cast on the spot, and no number keys, because every member has a row of their own there.
     */
    flat?: boolean;
}

export const RoadSpells: React.FC<RoadSpellsProps> = ({ caster, fighting, chosen, onChoose, onCast, onSay, flat = false }) => {
    /* Each time it is drawn: their focus changes on the same record, and what they can pay for with it. */
    const spells = caster ? roadSpellsOf(caster, fighting, flat) : [];
    const ready = caster && !flat ? chosen ?? spellToThrow(caster)?.id : undefined;

    const press = (one: RoadSpell, byKey: boolean) => {
        if (!caster) return;
        if (one.refusal) {
            onSay(one.refusal);
            return;
        }
        if (one.thrown) {
            onChoose(caster.id, one.spell.id);
            if (!byKey) return;
        }
        const refused = onCast(one.spell);
        if (refused) onSay(refused);
    };

    /* The number keys, as in a town: the world holds the mouse, and nobody should have to let go of it to heal. */
    const latest = useRef({ spells, press });
    latest.current = { spells, press };
    useEffect(() => {
        if (flat) return undefined;
        const onKey = (event: KeyboardEvent) => {
            if (isClaimedElsewhere(event) || dialogIsOpen() || !/^[1-9]$/.test(event.key)) return;
            const one = latest.current.spells[Number(event.key) - 1];
            if (!one) return;
            event.preventDefault();
            latest.current.press(one, true);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [flat]);

    if (!caster || spells.length === 0) return null;

    return (
        <div className="action-group road-spells">
            <span className="bar-label" title={flat ? FLAT_ROAD_NOTE : undefined}>{`${caster.name}'s spells`}</span>
            <div className="action-grid">
                {spells.map((one, index) => {
                    const { spell, refusal, reading } = one;
                    const icon = iconForSpell(spell);
                    const name = nameAtPower(spell);
                    const hotkey = !flat && index < 9 ? index + 1 : undefined;
                    return (
                        <button
                            key={spell.id}
                            type="button"
                            className={`action-icon${one.thrown && ready === spell.id ? ' armed' : ''}`}
                            disabled={refusal !== null}
                            title={`${name} — ${refusal ?? reading}${hotkey ? ` [${hotkey}]` : ''}`}
                            aria-label={`${name}. ${refusal ?? reading}`}
                            aria-keyshortcuts={hotkey ? String(hotkey) : undefined}
                            aria-pressed={one.thrown ? ready === spell.id : undefined}
                            /* The keys go back to the world once it has done its job. */
                            onClick={event => {
                                event.currentTarget.blur();
                                press(one, false);
                            }}
                        >
                            {icon.image
                                ? <img src={icon.image} alt="" />
                                : <span className="action-glyph" aria-hidden="true">{icon.glyph}</span>}
                            {spell.focus > 0 ? <span className="action-badge">{spell.focus}</span> : null}
                            {hotkey ? <span className="action-hotkey" aria-hidden="true">{hotkey}</span> : null}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
