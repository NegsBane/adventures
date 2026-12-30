/**
 * Before a base is founded: what it costs, where it would stand, what the ground is like, and the
 * name to give it. One click on the button used to spend the charter on the spot.
 */

import React, { useState } from 'react';
import { Modal } from '../../../shared/components';
import { Button } from '../../../shared';
import { BASE_CHARTER, MIN_FOUNDING_DISTANCE } from '../utils/Founding';
import { BASE_NAME_LIMIT } from '../utils/Overview';
import { Prospect, prospectLines } from '../utils/Prospect';

interface FoundingDialogProps {
    prospect: Prospect;
    /** Who carries the charter, and gives it up. */
    holder: string;
    /** How many the party has. */
    charters: number;
    /** The nearest town the party knows: *Wolfhaven lies 6 tiles north-east*. */
    town: string | null;
    onFound: (name: string) => void;
    onClose: () => void;
}

export const FoundingDialog: React.FC<FoundingDialogProps> = ({ prospect, holder, charters, town, onFound, onClose }) => {
    const [name, setName] = useState('');
    return (
        <Modal isOpen onClose={onClose} title="Found a base here?" size="small">
            <form className="npc-panel base-founding" onSubmit={event => { event.preventDefault(); onFound(name.trim() || prospect.name); }}>
                {prospectLines(prospect).map(line => <p key={line} className="npc-note">{line}</p>)}
                <p className="npc-note">{town ? `${town}. Traders and work are there; a base this near is quick to reach.` : 'The party knows of no town yet: whatever the base cannot make has to be found.'}</p>
                <p className="npc-note">
                    It costs {charters > 1 ? 'one of the party\'s' : 'the'} {BASE_CHARTER}{charters > 1 ? 's' : ''}, which {holder} carries. A base stays where it is founded,
                    and no other can stand within {MIN_FOUNDING_DISTANCE} tiles of it.
                </p>
                <label className="base-founding-name">
                    Its name
                    <input maxLength={BASE_NAME_LIMIT} placeholder={prospect.name} value={name} onChange={event => setName(event.target.value)} />
                </label>
                <div className="base-founding-buttons">
                    <Button variant="primary" size="small" type="submit">Found the base</Button>
                    <Button variant="secondary" size="small" type="button" onClick={onClose}>Not here</Button>
                </div>
            </form>
        </Modal>
    );
};
