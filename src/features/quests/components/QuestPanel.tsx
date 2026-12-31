/**
 * The quest log — what the party has taken on, and what they have finished.
 *
 * ## No longer where work is found
 *
 * This used to be a notice board with an *Work on offer* section at the top: every job in the
 * settlement, listed, with a Take it on button. Nobody offered them. The party read a panel
 * and a quest appeared, which made the giver a name in a paragraph rather than somebody they
 * had met.
 *
 * Work is taken in conversation now — see the offers section of `NpcPanel` — and this is the
 * **record**: what is in hand, what step each job is on, and what has already been settled.
 *
 * ## The steps are the point
 *
 * A job shows all of its steps from the moment it is taken: what is done, what is live, what
 * is still to come. A player deciding whether to press on can see how much is left, which is
 * the question the old single-task line could not answer.
 *
 * Abandoning is offered plainly rather than hidden: the charter's fail-forward rule means a
 * player should never be stuck with an impossible quest, and the failure consequence is
 * stated up front so the choice is informed.
 */

import React, { useState } from 'react';
import {
    Quest, describeProgress, describeHandIn, describeStep, isStepDone, isQuestDone,
    canHandIn, dispositionLabel, DispositionRecord, nameOfGiver, placeOfStep, thingsAskedFor
} from '../types/Quest';
import { Button } from '../../../shared';
import { FACTIONS, FactionId } from '../../factions/types/Faction';
import { huntAround } from '../utils/Quarry';
import { whereToGather } from '../utils/Gathering';

interface QuestPanelProps {
    quests: Quest[];
    dispositions: DispositionRecord;
    /** Where the party is standing, so the log can say whether a job can be settled here. */
    currentLocationId: string | null;
    /** Trades the party could walk up to right now. Absent outside a settlement. */
    rolesHere?: string[];
    onAbandon: (questId: string) => void;
    /**
     * Try the skill a job is asking for.
     *
     * The one action this panel hosts, and it is worth saying why it is not the same
     * kind of thing as handing a quest in. Settling a job happens **across a table**
     * and belongs in the conversation with whoever is owed. Attempting a skill is the
     * party doing something by themselves — following tracks, reading an inscription,
     * getting a door open — and there is nobody to do it in front of.
     */
    onAttempt?: (questId: string) => {
        who: string; skill: string; rolled: number; needed: number; passed: boolean;
        /** The arithmetic, ready to say: *"47 + 35 = 82 against 65"*. */
        said: string
    } | null;
    /**
     * A standing objective, shown only while there is no work in hand.
     *
     * The sentence the prologue ends on, kept somewhere a player can find it again after
     * the overlay has closed. Absent once the party has taken any work, because by then
     * the panel is answering the question itself.
     */
    standing?: string;
    /**
     * Which way a place is from here, as words — *"12 tiles east"* — or null when the party is
     * there or the place cannot be found.
     *
     * A job named *"Travel to the Black Bastion"* said nothing about where that was, while the
     * opening hint did (*"Yewdale lies 5 tiles south-east"*); the 2026-10-07 playtest found the
     * Bastion by walking east on a guess. The step already holds the place's id, and the caller
     * has the world and the party, so the answer comes from there.
     */
    wayTo?: (locationId: string) => string | null;
    /**
     * Leading the way in the live world: whether it is on, which job it is about (null: what now),
     * and the switch. Absent on the flat map, which has no way to show.
     */
    lead?: { on: boolean; questId: string | null; onSwitch: (questId: string | null, on: boolean) => void };
}

/** The switch for the light that leads there. On for one job at a time. */
const LeadSwitch: React.FC<{ questId: string | null; lead: NonNullable<QuestPanelProps['lead']> }> = ({ questId, lead }) => {
    const on = lead.on && lead.questId === questId;
    return (
        <button
            type="button"
            className={`quest-lead${on ? ' on' : ''}`}
            aria-pressed={on}
            title={on
                ? 'A light shows the way there. Press to put it out.'
                : 'A light shows the way: over the country to the place, and in it to whoever you have to speak to'}
            onClick={() => lead.onSwitch(questId, !on)}
        >
            Lead the way
        </button>
    );
};

export const QuestPanel: React.FC<QuestPanelProps> = ({
    quests,
    dispositions,
    currentLocationId,
    rolesHere,
    onAbandon,
    onAttempt,
    standing,
    wayTo,
    lead
}) => {
    /** What the last attempt came to, so the roll is shown rather than merely applied. */
    const [tried, setTried] = useState<{ questId: string; said: string } | null>(null);
    const active = quests.filter(quest => quest.status === 'active');
    // Kept apart: finishing something and giving it up are different outcomes, and reading
    // them in one list makes a record of work done look like a record of failures.
    const completed = quests.filter(quest => quest.status === 'completed');
    const failed = quests.filter(quest => quest.status === 'failed');

    /** Where a skill step in hand has to be tried, when the party is not there — and which way it is. */
    const awayFrom = (quest: Quest): string | null => {
        const place = placeOfStep(quest);
        if (!place || place.id === currentLocationId) return null;
        const way = wayTo?.(place.id);
        return `${place.name ?? 'the place it is about'}${way ? ` (${way})` : ''}`;
    };

    if (active.length + completed.length + failed.length === 0) {
        return (
            <section className="quest-panel" aria-label="Quests">
                <h4>Work</h4>

                {/*
                  * What the prologue ended on, kept where a player looks for *what now*.
                  *
                  * Not a quest: it names no giver, pays nothing and cannot be failed, so
                  * making it one would put something in the log that no conversation could
                  * ever resolve. It is the standing answer to the question the empty panel
                  * used to leave hanging — playing from a cold start, the game's whole first
                  * move was *pick a direction*.
                  */}
                {standing && (
                    <p className="quest-now">
                        <strong>What now:</strong> {standing}
                    </p>
                )}
                {standing && lead && <LeadSwitch questId={null} lead={lead} />}

                <p className="quest-empty">
                    Nothing in hand. Work is offered by the people who want it done — ask
                    at a guildhall, or anybody in a town who looks harried. A town’s notice
                    board says what is posted, and who to ask.
                </p>
            </section>
        );
    }

    /** One finished-work section. Renders nothing when there is nothing in it. */
    const renderResolved = (
        heading: string,
        entries: Quest[],
        outcomeOf: (quest: Quest) => string
    ) => entries.length === 0 ? null : (
        <>
            <h4>{heading}</h4>
            <ul className="quest-list resolved">
                {entries.map(quest => (
                    <li key={quest.id} className={`quest-entry ${quest.status}`}>
                        <div className="quest-head">
                            <strong>{quest.title}</strong>
                            <span className={`quest-status ${quest.status}`}>
                                {quest.status === 'completed' ? 'done' : 'given up'}
                            </span>
                        </div>
                        <p className="quest-outcome">{outcomeOf(quest)}</p>
                        <p className="quest-where">
                            {nameOfGiver(quest.giver)} of {quest.giver.locationName}
                            {quest.status === 'completed'
                                && ` · ${quest.experienceReward} XP · ${quest.goldReward}g`}
                        </p>
                    </li>
                ))}
            </ul>
        </>
    );

    return (
        <section className="quest-panel" aria-label="Quests">
            {active.length > 0 && (
                <>
                    <h4>In hand</h4>
                    <ul className="quest-list">
                        {active.map(quest => {
                            const standing = dispositions[quest.giver.id] ?? 0;
                            const done = isQuestDone(quest);
                            const live = quest.steps[quest.at] ?? null;
                            const here = { locationId: currentLocationId, roles: rolesHere };
                            const settle = canHandIn(quest, here);

                            return (
                                <li key={quest.id} className="quest-entry active">
                                    <div className="quest-head">
                                        <strong>{quest.title}</strong>
                                        {standing !== 0 && (
                                            <span className={`quest-standing ${dispositionLabel(standing)}`}>
                                                {dispositionLabel(standing)}
                                            </span>
                                        )}
                                        {describeProgress(quest) && (
                                            <span className="quest-stage">{describeProgress(quest)}</span>
                                        )}
                                    </div>

                                    <p className="quest-motivator">{quest.motivator.summary}</p>

                                    {/*
                                      * The whole job, not only the part in hand.
                                      *
                                      * This is the change the steps model was for. A single
                                      * objective line could not say whether handing the herbs
                                      * over would finish the job or begin it, so a player had
                                      * no way to judge whether to take it on at all.
                                      */}
                                    <ol className="quest-steps">
                                        {quest.steps.map((step, at) => {
                                            const state = at < quest.at || isStepDone(step)
                                                ? 'done'
                                                : at === quest.at ? 'live' : 'ahead';

                                            return (
                                                <li key={at} className={`quest-step ${state}${state === 'done' && step.kind === 'collect' ? ' kept' : ''}`}>
                                                    <span className="step-mark" aria-hidden="true">
                                                        {state === 'done' ? '✓' : state === 'live' ? '▸' : '·'}
                                                    </span>
                                                    <span className="step-text">{describeStep(step)}</span>
                                                    {/*
                                                      * Where to start as well as where to finish.
                                                      *
                                                      * A delivery that names only its destination
                                                      * cannot be started: the player has to find a
                                                      * market selling that commodity by walking to
                                                      * markets and looking. The source is a hint —
                                                      * goods bought anywhere else still count.
                                                      */}
                                                    {state === 'live' && step.sourceName && (
                                                        <span className="step-hint">
                                                            buy at {step.sourceName}
                                                        </span>
                                                    )}
                                                    {state === 'live' && whereToGather(step) && <span className="step-hint">{whereToGather(step)}</span>}
                                                    {/* A hunt goes on in the country around whoever asked for it. */}
                                                    {state === 'live' && huntAround(quest) && (
                                                        <span className="step-hint">
                                                            in the country around {huntAround(quest)!.name}{wayTo?.(quest.giver.locationId) ? `, ${wayTo(quest.giver.locationId)}` : ''}
                                                        </span>
                                                    )}
                                                    {/* And which way the place is, while it is somewhere else. */}
                                                    {state === 'live' && step.locationId
                                                        && wayTo?.(step.locationId) && (
                                                        <span className="step-hint">
                                                            {wayTo(step.locationId)}
                                                        </span>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ol>

                                    <p className="quest-where">
                                        {quest.turnInAt === 'guild' && `Asked for by ${nameOfGiver(quest.giver)} in ${quest.giver.locationName}. `}
                                        {describeHandIn(quest)}
                                        {/* They count while they are carried, and stay with whoever asked. */}
                                        {thingsAskedFor(quest) && ': it is handed over there, out of your packs'}
                                        {quest.giver.faction && ` · ${
                                            FACTIONS[quest.giver.faction as FactionId]?.name ?? 'unaligned'}`}
                                    </p>

                                    {tried?.questId === quest.id && (
                                        <p className="quest-attempt">{tried.said}</p>
                                    )}

                                    <div className="quest-actions">
                                        <span className="quest-reward">
                                            {quest.experienceReward} XP · {quest.goldReward}g
                                        </span>

                                        {/*
                                          * Whoever is best at it makes the try, and the
                                          * roll is shown. A failure costs a day and
                                          * nothing else — the charter rules out dead
                                          * ends, and a step that could be *spent* by
                                          * failing would be one.
                                          */}
                                        {live?.kind === 'skill' && onAttempt && (
                                            <Button
                                                variant="primary"
                                                size="small"
                                                /* Only at the place it is about — see `placeOfStep`. */
                                                disabled={awayFrom(quest) !== null}
                                                title={awayFrom(quest)
                                                    ? `Only at ${awayFrom(quest)}`
                                                    : `Takes a day, whether it works or not: ${live.skillName ?? 'a skill'}. After a failure it can be tried again, for another day.`}
                                                onClick={() => {
                                                    const result = onAttempt(quest.id);
                                                    if (!result) return;
                                                    setTried({
                                                        questId: quest.id,
                                                        said: result.passed
                                                            ? `${result.who} managed it — ${result.said}. It took a day.`
                                                            : `${result.who} could not — ${result.said}. A day gone. Another try takes another day.`
                                                    });
                                                }}
                                            >
                                                Try it (takes a day)
                                            </Button>
                                        )}

                                        {/*
                                          * Settled in conversation, never from here.
                                          *
                                          * The button would be the third place in the game that
                                          * hands a quest in and the only one where nobody is
                                          * standing opposite. What the log owes the player is
                                          * knowing they are finished and who is waiting.
                                          */}
                                        {done && (
                                            <span className={`quest-ready ${settle ? 'here' : ''}`}>
                                                {settle
                                                    ? thingsAskedFor(quest) ? 'Ready — speak to them and hand it over' : 'Ready — speak to them'
                                                    : thingsAskedFor(quest) ? 'Ready to hand over' : 'Ready to hand in'}
                                            </span>
                                        )}

                                        {lead && <LeadSwitch questId={quest.id} lead={lead} />}

                                        <Button
                                            variant="secondary"
                                            size="small"
                                            onClick={() => onAbandon(quest.id)}
                                            title={quest.motivator.failureOutcome}
                                        >
                                            Give it up
                                        </Button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}

            {active.length === 0 && standing && (
                <>
                    <p className="quest-now"><strong>What now:</strong> {standing}</p>
                    {lead && <LeadSwitch questId={null} lead={lead} />}
                </>
            )}

            {renderResolved('Completed', completed, quest => quest.motivator.successOutcome)}
            {renderResolved('Given up', failed, quest => quest.motivator.failureOutcome)}
        </section>
    );
};
