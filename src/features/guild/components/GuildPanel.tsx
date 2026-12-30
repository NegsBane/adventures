/**
 * The guild: rest off injuries, and hire a mercenary.
 *
 * Available inside cities. Recruitment here is the *secondary* route (ADR-009) — the
 * roster is small and fixed per settlement, so it fills a gap rather than replacing
 * exploration as the way a party grows.
 */

import React, { useMemo, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { activeInjuries, describeInjuries } from '../../character-builder/utils/Injuries';
import { generateGuildRoster, canAfford, HireOffer } from '../utils/HireGeneration';
import { formatPrice, Price } from '../../items/types/Item';
import { Party, PARTY_LIMITS } from '../../party/types/Party';
import { createRng } from '../../../shared/utils/Rng';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';
import { Button } from '../../../shared';

interface GuildPanelProps {
    /** Seed of the settlement, so its roster is stable across visits. */
    locationSeed: number;
    /** Day of the run. The guild's books turn over weekly. */
    day?: number;
    locationName: string;
    party: Party;
    members: Character[];
    wounded: Character[];
    reserve: Character[];
    onDowntime: () => void;
    /** Hire a mercenary, charging their fee. False if the party is full or cannot pay. */
    onHire: (hire: Character, cost: Price, offerKey?: string) => boolean;
    /** Offers already taken, by `HireOffer.key`. Saved with the run, so they stay taken. */
    hired?: string[];
    onBench: (characterId: string) => void;
    onSwap: (activeId: string, reserveId: string) => void;
    /** Bring somebody back without trading anybody out. Only offered when there is room. */
    onRecall: (characterId: string) => void;
    /**
     * Only the hiring, for a settlement with no guildhall.
     *
     * A guild is promised from 300 people (`town/Pressure.ts`), and below that a settlement had
     * no way at all to find a companion except the one-in-twenty-five chance of a townsperson
     * asking — the 2026-10-07 playtest visited every building in a village of 164 and stayed a
     * party of one. Every settlement over 50 has lodging, so the host keeps word of who is
     * looking for work: the same roster, at the same odds a guild has, and none of the rest of
     * a guild's business.
     */
    hireOnly?: boolean;
}

export const GuildPanel: React.FC<GuildPanelProps> = ({
    locationSeed,
    day = 0,
    locationName,
    party,
    members,
    wounded,
    reserve,
    onDowntime,
    onHire,
    hired = [],
    onBench,
    onSwap,
    onRecall,
    hireOnly = false
}) => {
    /* Taken this visit, until the saved list catches up on the next render. */
    const [hiredKeys, setHiredKeys] = useState<string[]>([]);
    const [message, setMessage] = useState<string | null>(null);
    const [selectedActive, setSelectedActive] = useState<string | null>(null);

    /** Whether anybody can simply walk back in. */
    const hasRoom = members.length < PARTY_LIMITS.MAX_ACTIVE_MEMBERS;

    // Seeded on the location and the week, so a guild that has nobody today may have
    // somebody in a few days — without the roster being re-rollable on the spot.
    const roster: HireOffer[] = useMemo(
        () => generateGuildRoster({
            locationSeed,
            rng: createRng(locationSeed).derive('guild'),
            day,
            partyLevel: members[0]?.level ?? 1
        }),
        [locationSeed, members, day]
    );

    const partyFull = party.memberIds.length >= PARTY_LIMITS.MAX_ACTIVE_MEMBERS;

    const handleHire = (offer: HireOffer) => {
        if (hired.includes(offer.key) || hiredKeys.includes(offer.key)) return;
        if (!canAfford(party.gold, offer.cost)) {
            setMessage(`You cannot afford ${offer.character.name}.`);
            return;
        }
        // The purse is charged by the caller, which owns the party — the check above is
        // for the message, not the money.
        if (!onHire(offer.character, offer.cost, offer.key)) {
            setMessage('Your party is full.');
            return;
        }
        setHiredKeys(previous => [...previous, offer.key]);
        setMessage(`${offer.character.name} joins you.`);
    };

    return (
        <section className="guild-panel" aria-label={hireOnly ? 'Looking for work' : 'Guild'}>
            <header className="guild-header">
                <h3>{hireOnly ? 'Looking for work' : `The Guild at ${locationName}`}</h3>
                <span className="guild-purse">Purse: {formatPrice(party.gold)}</span>
            </header>

            {message && <p className="guild-message" role="status">{message}</p>}

            {!hireOnly && (<>
            <div className="guild-section">
                <h4>Downtime</h4>
                {wounded.length === 0 ? (
                    <p className="guild-empty">Nobody needs tending.</p>
                ) : (
                    <>
                        <ul className="guild-wounded">
                            {wounded.map(member => (
                                <li key={member.id}>
                                    <strong>{member.name}</strong> — {describeInjuries(member)}
                                </li>
                            ))}
                        </ul>
                        <Button variant="primary" onClick={onDowntime}>
                            Rest and recover
                        </Button>
                    </>
                )}
            </div>

            <div className="guild-section">
                <h4>Roster</h4>
                <ul className="roster-list">
                    {members.map(member => {
                        const selected = selectedActive === member.id;
                        return (
                            <li key={member.id} className={`roster-entry ${selected ? 'selected' : ''}`}>
                                <button
                                    type="button"
                                    className="roster-pick"
                                    onClick={() => setSelectedActive(selected ? null : member.id)}
                                    aria-pressed={selected}
                                >
                                    <strong>{member.name}</strong>
                                    <span className="roster-meta">
                                        {' '}Level {member.level} {member.characterClass.name}
                                    </span>
                                </button>
                                <Button
                                    variant="secondary"
                                    size="small"
                                    disabled={members.length <= 1}
                                    onClick={() => {
                                        onBench(member.id);
                                        setSelectedActive(null);
                                        setMessage(`${member.name} waits at the guild.`);
                                    }}
                                >
                                    Bench
                                </Button>
                            </li>
                        );
                    })}
                </ul>
                {members.length <= 1 && (
                    <p className="guild-empty">You cannot bench your last companion.</p>
                )}
            </div>

            <div className="guild-section">
                <h4>On the bench</h4>
                {reserve.length === 0 ? (
                    <p className="guild-empty">Nobody is waiting here.</p>
                ) : (
                    <>
                        {/*
                          * Two different moves, and which one is available is a fact
                          * about the party rather than about the interface.
                          *
                          * With a place free, somebody on the bench simply comes back.
                          * That was the missing half: benching and swapping between them
                          * could not express *put them back*, so a party of five with one
                          * on the bench had to trade somebody out to get anybody in — and
                          * the Swap in button sat disabled with a hint pointing at a
                          * selection the player had no reason to want to make.
                          */}
                        <p className="guild-hint">
                            {hasRoom
                                ? 'There is a place free. Anybody here can take it.'
                                : selectedActive
                                    ? 'Choose who takes their place.'
                                    : 'The party is full — pick who steps aside, above.'}
                        </p>
                        <ul className="roster-list">
                            {reserve.map(member => (
                                <li key={member.id} className="roster-entry">
                                    <span className="roster-pick">
                                        <strong>{member.name}</strong>
                                        <span className="roster-meta">
                                            {' '}Level {member.level} {member.characterClass.name}
                                        </span>
                                    </span>
                                    <Button
                                        variant="primary"
                                        size="small"
                                        disabled={!hasRoom && !selectedActive}
                                        onClick={() => {
                                            if (hasRoom) {
                                                onRecall(member.id);
                                            } else if (selectedActive) {
                                                onSwap(selectedActive, member.id);
                                            } else {
                                                return;
                                            }
                                            setSelectedActive(null);
                                            setMessage(`${member.name} takes the field.`);
                                        }}
                                    >
                                        {hasRoom ? 'Bring back' : 'Swap in'}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </div>

            </>)}

            <div className="guild-section">
                <h4>For hire</h4>
                {partyFull && <p className="guild-empty">Your party is full.</p>}
                {/* Said rather than drawn as an empty list, which read as the panel being broken. */}
                {!partyFull && roster.length === 0 && (
                    <p className="guild-empty">
                        Nobody is looking for work this week. Ask again in a few days.
                    </p>
                )}

                <ul className="hire-list">
                    {roster.map(offer => {
                        /*
                         * By the offer, not the character: the roster is rebuilt whenever the
                         * party changes, and the same person comes back under a new id.
                         */
                        const alreadyHired = hired.includes(offer.key) || hiredKeys.includes(offer.key);
                        const affordable = canAfford(party.gold, offer.cost);

                        return (
                            <li key={offer.key} className="hire-offer">
                                <CharacterPortrait character={offer.character} className="hire-face" />
                                <div className="hire-details">
                                    <span className="hire-name">
                                        {offer.character.name}
                                        <span className="hire-meta">
                                            {' '}Level {offer.character.level} {offer.character.race.name}{' '}
                                            {offer.character.characterClass.name}
                                        </span>
                                    </span>
                                    {offer.character.lifeEvent && (
                                        <span className="hire-life-event">
                                            {offer.character.lifeEvent.summary}
                                        </span>
                                    )}
                                </div>

                                <span className="hire-cost">{formatPrice(offer.cost)}</span>

                                <Button
                                    variant="secondary"
                                    size="small"
                                    disabled={alreadyHired || partyFull || !affordable}
                                    onClick={() => handleHire(offer)}
                                >
                                    {alreadyHired ? 'Hired' : 'Hire'}
                                </Button>
                            </li>
                        );
                    })}
                </ul>
            </div>

            {members.some(member => activeInjuries(member).length > 0) && (
                <p className="guild-note">
                    Injured companions fight and move worse until they have rested.
                </p>
            )}
        </section>
    );
};
