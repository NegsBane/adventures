/**
 * Who acts, in what order: a strip of faces across the top of the map in a fight.
 *
 * Turn order was invisible — you learnt whose turn it was when it arrived — and since the sides
 * take their turns whole (`TurnManager`) it is also how the player chooses who on their side
 * acts next: click a face. Hovering a face lights its token and hovering a token lights its
 * face, so the strip and the board are read as one thing. Modelled on Baldur's Gate 3 and
 * Divinity: Original Sin 2 (`docs/Combat-Experience.md`, 2a).
 *
 * A monster the party cannot see is shown as a shape and nothing more: the strip says that
 * something is in the fight without saying what or where, which the fog would not.
 */

import React from 'react';
import { Character } from '../../character-builder/types/Character';
import { MapEntity } from '../../world/types/World';
import { TurnState, activeCombatant, Combatant } from '../utils/TurnManager';
import { TokenFace } from './TokenFace';

interface TurnRibbonProps {
    turnState: TurnState;
    entities: MapEntity[];
    charactersById: Map<string, Character>;
    /** Hostiles the party can see, by entity id. The rest are drawn as shapes. */
    visibleIds: Set<string>;
    hoveredId: string | null;
    onHover: (entityId: string | null) => void;
    /** Choose who on the party's side acts. */
    onSelect: (entityId: string) => void;
    /** Companions playing their own turns, by character id — see `Character.fightsAlone`. */
    autoIds?: Set<string>;
    onToggleAuto?: (characterId: string) => void;
    /**
     * While the enemy's side is being played back, whoever is acting in it — the rules have
     * already moved on to the party, but the strip shows what the board is showing.
     */
    playingId?: string | null;
}

/** Whether a party member has nothing left this turn. */
const spentOf = (state: TurnState, combatant: Combatant, active: boolean): boolean => {
    if (active) return !state.actionAvailable && state.movementRemaining <= 0;
    const held = state.held?.[combatant.entityId];
    return held ? !held.actionAvailable && held.movementRemaining <= 0 : false;
};

export const TurnRibbon: React.FC<TurnRibbonProps> = ({
    turnState, entities, charactersById, visibleIds, hoveredId, onHover, onSelect,
    autoIds, onToggleAuto, playingId
}) => {
    const current = playingId !== undefined
        ? turnState.order.find(one => one.entityId === playingId)
            ?? turnState.order.find(one => one.faction !== 'party')
        : activeCombatant(turnState);
    const sides: Array<Combatant[]> = [];
    turnState.order.forEach(one => {
        const last = sides[sides.length - 1];
        if (last && last[0].faction === one.faction) last.push(one);
        else sides.push([one]);
    });

    return (
        <nav className="turn-ribbon" aria-label="Turn order">
            <span className="turn-ribbon-round">Round {turnState.round}</span>
            {sides.map(side => {
                const party = side[0].faction === 'party';
                const acting = current?.faction === side[0].faction;
                return (
                    <div
                        key={side[0].entityId}
                        className={`turn-side ${party ? 'party' : 'hostile'}${acting ? ' acting' : ''}`}
                    >
                        <span className="turn-side-label">
                            {party ? (acting ? 'Your turn' : 'You') : (acting ? 'Their turn' : 'Them')}
                        </span>
                        {side.map(one => {
                            const character = charactersById.get(one.characterId);
                            const entity = entities.find(e => e.id === one.entityId);
                            if (!character || !entity) return null;

                            const down = character.currentHealth <= 0 || entity.incapacitated === true;
                            const unseen = !party && !visibleIds.has(one.entityId) && !down;
                            const isActive = current?.entityId === one.entityId;
                            const spent = party && !down && spentOf(turnState, one, isActive);
                            const auto = autoIds?.has(one.characterId) ?? false;
                            const health = Math.max(0, Math.min(100,
                                Math.round(100 * character.currentHealth / Math.max(1, character.maxHealth))));
                            const name = unseen ? 'Something out of sight' : character.name;
                            const classes = ['turn-face',
                                isActive ? 'active' : '', spent ? 'spent' : '', down ? 'down' : '',
                                unseen ? 'unseen' : '', hoveredId === one.entityId ? 'hovered' : '']
                                .filter(Boolean).join(' ');

                            return (
                                <span key={one.entityId} className="turn-face-slot">
                                    <button
                                        type="button"
                                        className={classes}
                                        aria-label={party
                                            ? `${name}${isActive ? ', acting' : ''}${spent ? ', done' : ''}${down ? ', down' : ''}`
                                            : name}
                                        aria-pressed={party ? isActive : undefined}
                                        title={party
                                            ? down ? `${name} is down.`
                                                : isActive ? `${name} is acting.`
                                                    : `Act as ${name}${spent ? ' — nothing left this turn' : ''}`
                                            : unseen ? 'Something in this fight that nobody can see.'
                                                : `${name} — ${health}% health`}
                                        disabled={!party || down || acting === false}
                                        onClick={event => {
                                            event.currentTarget.blur();
                                            onSelect(one.entityId);
                                        }}
                                        onMouseEnter={() => onHover(one.entityId)}
                                        onMouseLeave={() => onHover(null)}
                                    >
                                        {unseen
                                            ? <span className="turn-face-unknown" aria-hidden="true">?</span>
                                            : <TokenFace character={character} />}
                                        {!unseen && (
                                            <span className="turn-face-health" aria-hidden="true">
                                                <span style={{ width: `${health}%` }} />
                                            </span>
                                        )}
                                    </button>
                                    {party && one.entityId !== side[0].entityId && onToggleAuto && !down && (
                                        <button
                                            type="button"
                                            className={`turn-face-auto${auto ? ' on' : ''}`}
                                            aria-pressed={auto}
                                            title={auto
                                                ? `${character.name} fights on their own. Click to give orders.`
                                                : `Let ${character.name} fight on their own: they act when you end the turn.`}
                                            onClick={event => {
                                                event.currentTarget.blur();
                                                onToggleAuto(one.characterId);
                                            }}
                                        >
                                            {auto ? 'Auto' : 'Orders'}
                                        </button>
                                    )}
                                </span>
                            );
                        })}
                    </div>
                );
            })}
        </nav>
    );
};
