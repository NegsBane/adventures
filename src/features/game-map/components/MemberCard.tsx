/**
 * One party member, as a card: portrait, experience, health, focus, conditions and load.
 *
 * Out of `PartyPanel` so the same card can be shown in two places — the roster, and the
 * hover card over a portrait on the map. Two copies of it would be two answers to *how is
 * this person doing*, and they would drift one field at a time.
 */

import React from 'react';
import { Character } from '../../character-builder/types/Character';
import { focusOf, maxFocusOf } from '../../magic/utils/Casting';
import { calculateWeightLoad, getWeightLoadDisplay } from '../../character-builder/utils/WeightSystem';
import { Item } from '../../items/types/Item';
import { activeConditions, effectOf } from '../../magic/utils/Conditions';
import { conditionById } from '../../magic/data/Conditions';
import { healthPercent, healthTone } from '../utils/Health';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';

interface MemberCardProps {
    member: Character;
    items: Item[];
}

export const MemberCard: React.FC<MemberCardProps> = ({ member, items }) => {
    const load = calculateWeightLoad(member, items);
    const loadDisplay = getWeightLoadDisplay(load.category);
    const tone = healthTone(member.currentHealth, member.maxHealth);

    return (
        <>
            <div className="member-avatar" aria-hidden="true">
                <CharacterPortrait character={member} className="portrait-fill" />
            </div>
            <div className="member-body">
                <div className="member-name">{member.name}</div>
                <div className="member-meta">
                    Level {member.level} {member.race.name} {member.characterClass.name}
                </div>

                {/*
                  * How far off the next level is.
                  *
                  * The card said what level somebody was and nothing about where
                  * they were going, so the one number that answers *is this fight
                  * worth taking* lived only on the full sheet. Shown as a count
                  * rather than a bar: a bar says *nearly* and a player wants to
                  * know whether it is forty experience or four hundred.
                  */}
                <div className="member-xp" title={`${member.experience} of `
                    + `${member.nextLevelExperience} experience toward level `
                    + `${member.level + 1}`}>
                    {member.experience} / {member.nextLevelExperience} XP
                    <span className="xp-left">
                        {Math.max(0, member.nextLevelExperience - member.experience)} to go
                    </span>
                </div>

                {/*
                  * The label above the bar, not below it.
                  *
                  * It read the other way round and the bar came out **between**
                  * the experience line and the health line, touching the
                  * experience — so a green bar that had just moved after a kill
                  * looked like progress towards a level. Reported exactly so.
                  *
                  * A bar means whatever is written nearest it, and the fix is to
                  * put the writing on the side the eye starts from.
                  */}
                <div className={`member-health ${tone}`}>
                    <span className="health-text">
                        {member.currentHealth} / {member.maxHealth} HP

                        {/*
                          * And focus, for anybody who has any.
                          *
                          * It lived on the spell bar under the map, which made
                          * it a fact about *the bar* — visible only while that
                          * row was on screen, and only for whoever happened to
                          * be active. It is a fact about a **person**, like the
                          * health beside it and the experience above it, so it
                          * belongs on the card and it belongs on every card.
                          *
                          * Hidden for anybody with none. `maxFocusOf` returns
                          * nought for a fighter, and *Focus 0/0* on ten cards is
                          * ten rows of nothing.
                          */}
                        {maxFocusOf(member) > 0 && (
                            <span
                                className="focus-gauge"
                                title={'Focus — what casting spends.'
                                    + ' A rest restores it.'}
                            >
                                {focusOf(member)}/{maxFocusOf(member)} focus
                            </span>
                        )}
                    </span>
                    <div className="health-bar">
                        <div
                            className="health-fill"
                            style={{
                                width: `${healthPercent(member)}%`
                            }}
                        />
                    </div>
                </div>

                {/*
                  * What is currently true about them, with how long it lasts.
                  *
                  * The count is the whole point. "Burning" is flavour; "burning,
                  * 2" is a decision about whether to spend a turn on it — and a
                  * timer the player cannot see is the hidden stat the charter
                  * forbids.
                  */}
                {activeConditions(member).length > 0 && (
                    <div className="member-conditions">
                        {activeConditions(member).map(condition => (
                            <span
                                key={condition.id}
                                className={`condition-chip ${
                                    effectOf(condition).boon ? 'boon' : 'bane'}`}
                                title={conditionById(condition.id)?.description
                                    ?? condition.name}
                            >
                                {condition.name}
                                <b>{condition.rounds}</b>
                            </span>
                        ))}
                    </div>
                )}

                <div className={`member-load ${loadDisplay.cssClass}`}>
                    {loadDisplay.icon} {loadDisplay.text}
                    <span className="load-detail">
                        {Math.round(load.currentWeight)}/{load.maxCapacity} lbs
                    </span>
                    {load.skillPenalty !== 0 && (
                        <span className="load-penalty">{load.skillPenalty} to skill checks</span>
                    )}
                </div>
            </div>
        </>
    );
};
