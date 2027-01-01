/**
 * The mirror: how somebody who is made already looks, to be changed at any time, from their sheet
 * (`game-map/components/MemberSheet`). The same editor as in the creator; nothing is changed until it
 * is saved.
 *
 * Their race stays what it is, because rules hang on it. Everything about their looks may change: it
 * is the player's game.
 */

import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, useEscape } from '../../../../shared';
import { useLiveWorld } from '../../../live-world/hooks/useLiveWorld';
import { figureSexOf } from '../../../sprites/utils/Figures';
import { Character } from '../../types/Character';
import { carriedOver, looksFor, usualLooks } from '../../utils/Appearances';
import { bodyOf, earlierLooks } from '../../utils/Looks';
import { keepTabInside } from './Focus';
import { LooksEditor } from './LooksEditor';
import { LooksPreview } from './LooksPreview';
import { WHOLE } from './Sight';
import { KeptEditor, useEditorFor } from './useLooks';
import '../CharacterCreator.css';

interface MirrorProps {
    character: Character;
    onSave: (character: Character) => void;
    onClose: () => void;
}

export const Mirror: React.FC<MirrorProps> = ({ character, onSave, onClose }) => {
    const { live } = useLiveWorld();
    const [sex, setSex] = useState(() => figureSexOf(character));
    /* Whoever never chose keeps what chance had given them: `bodyOf` says with which seed. */
    const [looks, setLooks] = useState(() => looksFor({ raceId: character.race.id, sex: figureSexOf(character) }, character.appearance ?? earlierLooks(character)) ?? usualLooks(bodyOf(character).seed));
    const keeper = useRef<KeptEditor | null>(null);
    const editor = useEditorFor(keeper, character.race.id, sex, looks, (next, as) => { setLooks(next); setSex(as); });
    const [sight, setSight] = useState(WHOLE);
    const [undressed, setUndressed] = useState<boolean | null>(null);
    const [leaving, setLeaving] = useState(false);
    const modal = useRef<HTMLDivElement>(null);
    const shown = useMemo(() => ({ ...character, sex, appearance: looks }), [character, sex, looks]);

    const leave = () => {
        if (editor.changedSinceSaved && !leaving) setLeaving(true);
        else onClose();
    };
    useEscape(leave);
    const change = (next: 'female' | 'male') => {
        const kin = { raceId: character.race.id, sex };
        setLooks(carriedOver(looks, kin, { ...kin, sex: next }));
        setSex(next);
    };

    return createPortal(
        <div className="character-creator-overlay mirror" onKeyDown={event => keepTabInside(event, modal.current)}>
            <div className="character-creator-modal looks-wide" role="dialog" aria-modal="true" aria-labelledby="mirror-title" ref={modal}>
                <div className="character-creator-header">
                    <h2 id="mirror-title">{character.name} at the mirror</h2>
                    <button type="button" className="close-button" onClick={leave} aria-label="Close">✕</button>
                </div>
                <div className="creator-body looks-step">
                    <section className="creator-panel" aria-label="Appearance"><LooksEditor editor={editor} onSight={setSight} /></section>
                    <aside className="creator-preview" aria-label="How they look">
                        <LooksPreview character={shown} live={live} sight={sight} undressed={undressed} onUndressed={setUndressed} />
                        <div className="creator-cut" role="radiogroup" aria-label="Figure">
                            {(['female', 'male'] as const).map(cut => (
                                <label key={cut} className={`creator-pill${sex === cut ? ' selected' : ''}`}>
                                    <input type="radio" name="mirror-cut" className="creator-hidden" checked={sex === cut} onChange={() => change(cut)} />
                                    {cut === 'female' ? 'Female' : 'Male'}
                                </label>
                            ))}
                        </div>
                    </aside>
                </div>
                <div className="character-creator-actions">
                    {leaving ? (
                        <>
                            <p className="creator-problem" role="alert">Leave without saving? What you changed here is lost.</p>
                            <Button variant="secondary" onClick={() => setLeaving(false)}>Keep changing</Button>
                            <Button variant="danger" onClick={onClose}>Leave</Button>
                        </>
                    ) : (
                        <>
                            <Button variant="secondary" onClick={leave}>Cancel</Button>
                            <Button variant="primary" onClick={() => { onSave(shown); onClose(); }}>Save</Button>
                        </>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};
