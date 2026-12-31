/**
 * Start of a run.
 *
 * A game begins with exactly ONE character (PARTY_LIMITS.STARTING_ACTIVE_MEMBERS).
 * Companions are found later through exploration and discovery, so there is deliberately
 * no party-building step here.
 *
 * And with one rule asked: what happens when the whole party falls. It stood in the settings only, so
 * most players learned that death ends everything by dying.
 */

import React, { useRef, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { CharacterCreator } from '../../character-builder/components/CharacterCreator';
import { Button } from '../../../shared';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';
import { DefeatRule } from '../types/GameSession';
import { DEFEAT_RULES } from '../data/DefeatRules';

interface NewGameSetupProps {
    characters: Character[];
    onBegin: (characterId: string, defeatRule: DefeatRule) => void;
    /** The rule that stands chosen as the page opens: that of the game before, or the usual one. */
    defeatRule?: DefeatRule;
    /**
     * Somebody new exists. The creator has already saved them; this is so the run can
     * put them in the list without a reload.
     */
    onCharacterCreated?: (character: Character) => void;
    /** Back to where this was asked for. With nobody made yet there is only the creator, and closing it goes back. */
    onBack?: () => void;
}

export const NewGameSetup: React.FC<NewGameSetupProps> = ({
    characters, onBegin, defeatRule = 'end', onCharacterCreated, onBack
}) => {
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [rule, setRule] = useState<DefeatRule>(defeatRule);

    /**
     * Whether the creator is open.
     *
     * Making a character happens **here** now, and nowhere else. It used to live in a
     * Character Builder reached from a menu, so the first thing the game ever said to a new
     * player was *go to a different screen and come back* — and the screen it sent them to
     * was a development tool that also edited monsters. The tool has gone to a project of
     * its own; this is the half of it a player needs, at the one moment they need it.
     */
    const nobody = characters.length === 0;
    const [creating, setCreating] = useState(nobody && onBack !== undefined);

    /** The creator saves them itself, so this only has to close and hand them up. */
    const madeOne = useRef(false);
    const made = (character: Character) => {
        madeOne.current = true;
        setCreating(false);
        setSelectedId(character.id);
        onCharacterCreated?.(character);
    };

    if (creating) {
        return <CharacterCreator onCharacterCreated={made} onClose={() => { if (nobody && !madeOne.current) onBack?.(); setCreating(false); }} />;
    }

    if (nobody) {
        return (
            <div className="game-empty-state">
                <h3>No characters yet</h3>
                <p>
                    Every journey begins with one character. Make the one you will set out
                    as.
                </p>
                <Button variant="primary" onClick={() => setCreating(true)}>
                    Create a character
                </Button>
            </div>
        );
    }

    return (
        <div className="new-game-setup">
            <header className="new-game-header">
                <h3>Begin a new journey</h3>
                <p>
                    Choose the character you will set out as. You travel alone at first —
                    companions are found out in the world.
                </p>
            </header>

            <ul className="character-choices">
                {characters.map(character => {
                    const selected = selectedId === character.id;
                    return (
                        <li key={character.id}>
                            <button
                                type="button"
                                className={`character-choice ${selected ? 'selected' : ''}`}
                                onClick={() => setSelectedId(character.id)}
                                aria-pressed={selected}
                            >
                                <span className="choice-avatar" aria-hidden="true">
                                    <CharacterPortrait character={character} className="portrait-fill" />
                                </span>
                                <span className="choice-details">
                                    <span className="choice-name">{character.name}</span>
                                    <span className="choice-meta">
                                        Level {character.level} {character.race.name} {character.characterClass.name}
                                    </span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>

            {/* Radio buttons underneath, so that Tab and the arrow keys work as everywhere. */}
            <fieldset className="defeat-choices">
                <legend>When your whole party falls</legend>
                {DEFEAT_RULES.map(one => (
                    <label key={one.value} className={`defeat-choice${rule === one.value ? ' selected' : ''}`}>
                        <input
                            type="radio"
                            name="new-game-defeat-rule"
                            value={one.value}
                            checked={rule === one.value}
                            onChange={() => setRule(one.value)}
                        />
                        <span className="choice-details">
                            <span className="choice-name">{one.label}</span>
                            <span className="choice-meta">{one.means}</span>
                        </span>
                    </label>
                ))}
                <p>It can be changed later, in the settings.</p>
            </fieldset>

            <Button
                variant="primary"
                disabled={!selectedId}
                /*
                 * Why it is grey, on the control that is grey.
                 *
                 * The first control a new player meets, and it said nothing at all — the same
                 * fault the travel panel's own `Set out` had, on a different button, found by
                 * the same reading of what a run refuses and why. A greyed button with no
                 * answer reads as broken rather than as waiting.
                 */
                title={selectedId
                    ? 'Begin the run with this character'
                    : 'Choose who to play first — pick one of the characters above'}
                onClick={() => selectedId && onBegin(selectedId, rule)}
            >
                Set out
            </Button>

            {/*
              * And somebody new, from the same screen.
              *
              * Beside *Set out* rather than on a menu, because "none of these is who I want
              * to be" is a thought a player has **while looking at the list** — and the
              * answer to it used to be a different screen in a different mode of play.
              */}
            <Button variant="secondary" onClick={() => setCreating(true)}>
                Make someone new
            </Button>
        </div>
    );
};
