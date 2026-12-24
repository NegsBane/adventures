/**
 * Where the party stands with the powers of the world.
 *
 * Shows every faction at once rather than only the one whose ground you are on, because the
 * whole point of `rivalId` is that a choice here is felt somewhere else — and that is only
 * legible if both sides of the ledger are visible together.
 */

import React from 'react';
import { Button } from '../../../shared';
import {
    FACTIONS,
    FACTION_ORDER,
    FactionId,
    StandingRecord,
    standingWith,
    standingLabel,
    STANDING_MAX
} from '../types/Faction';

interface FactionPanelProps {
    standings: StandingRecord;
    /** Whoever holds the ground the party is on, if known. */
    here?: FactionId | null;
    /** Name of the place, for the "who holds this" line. */
    placeName?: string;
    /** True when the party took this place rather than finding it this way. */
    changedHands?: boolean;
    /** Set when this town could change hands, and for whom (§7.7). */
    claimable?: { holder: FactionId; claimant: FactionId } | null;
    /** Hand the settlement to the claimant. */
    onClaim?: () => void;
}

export const FactionPanel: React.FC<FactionPanelProps> = ({
    standings,
    here,
    placeName,
    changedHands,
    claimable,
    onClaim
}) => (
    <section className="faction-panel" aria-label="Factions">
        {here && (
            <p className="faction-here">
                <span className="faction-swatch" style={{ background: FACTIONS[here].color }} />
                {placeName ? <strong>{placeName}</strong> : 'This ground'}
                {' is held by '}
                <strong>{FACTIONS[here].name}</strong>
                {changedHands && <span className="faction-taken"> — by your doing</span>}
            </p>
        )}

        {claimable && onClaim && (
            /*
             * Taking a town, offered only once three things the player did line up: they
             * understand why a town is worth holding (the Archive's third chapter), the
             * current holder has no use for them, and the rival does.
             *
             * Stated in full before it is pressed. This is the most consequential button in
             * the game and it must not be a surprise.
             */
            <div className="faction-claim">
                <p>
                    <strong>{FACTIONS[claimable.claimant].name}</strong> would take this place
                    off <strong>{FACTIONS[claimable.holder].name}</strong>, if somebody opened
                    the gate.
                </p>
                <p className="faction-claim-warning">
                    It will be rebuilt in their manner, and {FACTIONS[claimable.holder].name} will
                    not forget who did it.
                </p>
                <Button variant="primary" size="small" onClick={onClaim}>
                    Hand it to {FACTIONS[claimable.claimant].adjective}
                </Button>
            </div>
        )}

        <ul className="faction-list">
            {FACTION_ORDER.map(id => {
                const faction = FACTIONS[id];
                const standing = standingWith(standings, id);
                const label = standingLabel(standing);
                // Two bars from a shared centre, so "cold" reads as clearly different from
                // "not yet met" rather than merely shorter.
                const magnitude = Math.min(100, (Math.abs(standing) / STANDING_MAX) * 100);

                return (
                    <li key={id} className={`faction-entry ${id === here ? 'here' : ''}`}>
                        <div className="faction-head">
                            <span className="faction-swatch" style={{ background: faction.color }} />
                            <strong>{faction.name}</strong>
                            <span className={`faction-standing ${label}`}>{label}</span>
                        </div>

                        <div className="faction-meter" aria-hidden="true">
                            <div className="faction-meter-centre" />
                            <div
                                className={`faction-meter-fill ${standing < 0 ? 'negative' : 'positive'}`}
                                style={{ width: `${magnitude / 2}%` }}
                            />
                        </div>

                        <p className="faction-blurb">{faction.description}</p>
                        <p className="faction-rival">
                            Rival: {FACTIONS[faction.rivalId].name}
                        </p>
                    </li>
                );
            })}
        </ul>

        <p className="panel-note">
            Helping one of them costs you with their rival. Nobody can be put beyond
            reconciling with.
        </p>
    </section>
);
