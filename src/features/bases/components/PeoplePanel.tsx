/**
 * Who stays at a base and who goes on — the plan's drop-off and pick-up
 * (`bases/utils/Stationing.ts`).
 *
 * Two ways in, one panel:
 *
 * - **The base's People button** lists the party, each with *Leave here*, and everyone stationed
 *   here, each with *Take back*.
 * - **Walking up to a stationed member** opens it on them alone (`only`): their role, their
 *   status, and the option to rejoin the party.
 *
 * At the base, each stationed member's role is chosen here too (`bases/utils/Roles.ts`), with what each
 * role does and how much room it has, and why the Builders have stopped, if they have.
 *
 * Every refusal is shown on the button's title and said when pressed, so the reason is never a
 * mystery: the last of the party cannot be left, and a full party cannot take anybody back.
 */

import { withArticle } from '../../../shared/utils/Words';
import React from 'react';
import { Modal } from '../../../shared/components';
import { Button } from '../../../shared';
import { Character } from '../../character-builder/types/Character';
import { Party } from '../../party/types/Party';
import { Base } from '../types/Base';
import { StationedHere, stationRefusal, rejoinRefusal, statusOf, stationedFor } from '../utils/Stationing';
import { ROLES, ROLE_IDS, RoleId, isRoleId } from '../data/Roles';
import { PURPOSES } from '../utils/Buildings';
import { PRODUCERS } from '../data/Producers';
import { BASE_NAME_LIMIT } from '../utils/Overview';
import { inRole, isIdle, roleOf, roleRefusal, roleSlots } from '../utils/Roles';

interface PeoplePanelProps {
    isOpen: boolean;
    onClose: () => void;
    base: Base;
    party: Party;
    /** The party's active members, in marching order. */
    members: Character[];
    /** Everyone stationed at this base. */
    stationed: StationedHere[];
    /** Today, for how long each has been here. */
    day: number;
    /** Open on this stationed member alone: the card for walking up to them. */
    only?: string | null;
    onStation: (characterId: string) => string;
    onRejoin: (characterId: string) => string;
    /** Give a stationed member a role, or none. Says what happened. */
    onSetRole: (characterId: string, role: RoleId | null) => string;
    /** Give the base a new name, here at the base itself. Says what happened. */
    onRename?: (name: string) => string;
}

export const PeoplePanel: React.FC<PeoplePanelProps> = ({
    isOpen, onClose, base, party, members, stationed, day, only, onStation, onRejoin, onSetRole, onRename
}) => {
    const [naming, setNaming] = React.useState('');
    const [notice, setNotice] = React.useState<string | null>(null);
    const alone = only ? stationed.find(one => one.character.id === only) : undefined;
    const shown = alone ? [alone] : stationed;

    /* Room in a role, said short: *no limit*, *1 of 2*, or what it needs built. */
    const roomIn = (role: RoleId): string => {
        const building = ROLES[role].building;
        const slots = roleSlots(base, role);
        const producers = ROLES[role].producers;
        if (producers && slots === 0) return `needs ${withArticle(PRODUCERS[producers[0]].name.toLowerCase())}${producers.length > 1 ? ' or the like' : ''}`;
        if (producers) return `${Math.min(inRole(base, role).length, slots)} of ${slots}`;
        if (building === null) return 'no limit';
        if (slots === 0) return `needs ${withArticle(PURPOSES[building].name.toLowerCase())}`;
        return `${Math.min(inRole(base, role).length, slots)} of ${slots}`;
    };

    const stationedRow = ({ character, station }: StationedHere) => {
        const refused = rejoinRefusal({ party, base, characterId: character.id, name: character.name });
        const role = roleOf(station);
        return (
            <li key={character.id} className="shop-row base-row">
                <span className="shop-name">
                    {character.name}
                    <span className="shop-note">
                        Role: {role ? ROLES[role].name.toLowerCase() : 'none'}
                        {isIdle(base, character.id) ? ' (idle: no room for them)' : ''}
                        {' · '}{statusOf(character)} · {stationedFor(station, day)}
                    </span>
                </span>
                <select
                    aria-label={`${character.name}'s role`}
                    value={role ?? ''}
                    title={role ? ROLES[role].does : 'Choose what they do here.'}
                    onChange={event => {
                        const chosen = event.target.value;
                        setNotice(onSetRole(character.id, isRoleId(chosen) ? chosen : null));
                    }}
                >
                    <option value="">No role</option>
                    {ROLE_IDS.map(id => {
                        const why = roleRefusal({ base, characterId: character.id, role: id, name: character.name });
                        return (
                            <option key={id} value={id} disabled={why !== null} title={why ?? ROLES[id].does}>
                                {ROLES[id].name}{why ? ` (${roomIn(id)})` : ''}
                            </option>
                        );
                    })}
                </select>
                <Button
                    variant="primary"
                    size="small"
                    disabled={refused !== null}
                    title={refused ?? `${character.name} rejoins the party, at the back of the line.`}
                    onClick={() => {
                        setNotice(onRejoin(character.id));
                        if (alone) onClose();
                    }}
                >
                    {alone ? 'Rejoin the party' : 'Take back'}
                </Button>
            </li>
        );
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={alone ? `${alone.character.name}, at ${base.name}` : `People at ${base.name}`}
            size={alone ? 'small' : 'medium'}
        >
            <div className="npc-panel base-people">
                {notice && <p className="npc-note" role="status">{notice}</p>}

                {!alone && onRename && (
                    <form
                        className="npc-service"
                        onSubmit={event => {
                            event.preventDefault();
                            setNotice(onRename(naming));
                            setNaming('');
                        }}
                    >
                        <input
                            aria-label={`A new name for ${base.name}`}
                            maxLength={BASE_NAME_LIMIT}
                            placeholder={base.name}
                            value={naming}
                            onChange={event => setNaming(event.target.value)}
                        />
                        <Button variant="secondary" size="small" type="submit" disabled={naming.trim().length === 0}>Rename the base</Button>
                    </form>
                )}

                {!alone && (
                    <div className="npc-shop">
                        <h4>With the party</h4>
                        <p className="npc-note">
                            Anyone left here stays where they stand, out of the party and off the guild&rsquo;s
                            bench, until somebody comes back for them.
                        </p>
                        <ul className="shop-list">
                            {members.map(character => {
                                const refused = stationRefusal({
                                    party, bases: [base], characterId: character.id, name: character.name
                                });
                                return (
                                    <li key={character.id} className="shop-row base-row">
                                        <span className="shop-name">
                                            {character.name}
                                            <span className="shop-note">{statusOf(character)}</span>
                                        </span>
                                        <Button
                                            variant="secondary"
                                            size="small"
                                            disabled={refused !== null}
                                            title={refused ?? `${character.name} stays at ${base.name}, where they stand.`}
                                            onClick={() => setNotice(onStation(character.id))}
                                        >
                                            Leave here
                                        </Button>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                )}

                <div className="npc-shop">
                    {!alone && <h4>Stationed here</h4>}
                    {base.workNote && <p className="npc-note" role="status">{base.workNote}</p>}
                    {shown.length === 0 ? (
                        <p className="panel-empty">Nobody yet.</p>
                    ) : (
                        <ul className="shop-list">{shown.map(stationedRow)}</ul>
                    )}
                </div>

                {!alone && (
                    <div className="npc-shop">
                        <h4>Roles</h4>
                        <p className="npc-note">
                            One role each. Most work in a building given that purpose, with room for one more for
                            every few tiles inside. Several in one role help, each a little less than the last.
                            Better skills make better workers.
                        </p>
                        <ul className="shop-list">
                            {ROLE_IDS.map(id => (
                                <li key={id} className="shop-row base-row">
                                    <span className="shop-name">
                                        {ROLES[id].plural}
                                        <span className="shop-note">{ROLES[id].does}</span>
                                    </span>
                                    <span className="shop-meta">{roomIn(id)}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </Modal>
    );
};
