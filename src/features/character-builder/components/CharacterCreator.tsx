/**
 * Making a character, at the start of a run (`game-map/components/NewGameSetup`).
 *
 * Two ways through, on one screen. Somebody who only wants to play takes a ready-made character,
 * or a surprise, looks them over and is done in three presses. Somebody who wants to tune goes
 * step by step: race, looks, class, profession, background, each with what it means in play. Either
 * way the character is shown whole from the first moment, beside every step, as they will look in
 * the world; every step has an answer already, so *Next* never waits; and what was begun is still
 * there if the page is left (`utils/Creation.ts` has the reasons, and all of the logic).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../types/Character';
import { CharacterStorage } from '../utils/CharacterStorage';
import {
    Draft, REVIEW, STEPS, StepId, anotherName, characterOf, choose, firstDraft, forgetDraft, fromReadyMade,
    keepDraft, keptDraft, nameProblem, named, summaryOf, surprise
} from '../utils/Creation';
import { RACES } from '../data/Races';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { ReadyMade } from '../data/ReadyMade';
import { Button, useEscape } from '../../../shared';
import { useLiveWorld } from '../../live-world/hooks/useLiveWorld';
import { CreatorPreview } from './CreatorPreview';
import { CreatorStep } from './CreatorSteps';
import { keepTabInside } from './looks/Focus';
import { WHOLE } from './looks/Sight';
import type { KeptEditor } from './looks/useLooks';
import './CharacterCreator.css';

interface CharacterCreatorProps {
    onCharacterCreated: (character: Character) => void;
    onClose: () => void;
}

/** Whether anything has been done to a draft that would be a pity to lose. */
const begun = (draft: Draft, step: number): boolean =>
    step > 0 || JSON.stringify(draft) !== JSON.stringify(firstDraft());

const nameOf = (list: Array<{ id: string; name: string }>, id: string): string => list.find(one => one.id === id)?.name ?? '';

/** So long after the last change of their looks they are written down: a slider that is dragged changes them at every pixel. */
const KEEP_AFTER = 400;

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({ onCharacterCreated, onClose }) => {
    const kept = useMemo(keptDraft, []);
    const [draft, setDraft] = useState<Draft>(() => kept?.draft ?? firstDraft());
    const [step, setStep] = useState(() => kept?.step ?? 0);
    /** They come back to something they had begun: said once, with a way to begin afresh. */
    const [resumed, setResumed] = useState(kept !== null);
    const [problem, setProblem] = useState<string | null>(null);
    const [nameNote, setNameNote] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    /** Which names are suggested: different each time the creator is opened, and going on from there. */
    const luck = useRef(Math.floor(Math.random() * 1000));
    const { live } = useLiveWorld();

    const modal = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const nameInput = useRef<HTMLInputElement>(null);

    const { raceId, classId, professionId, backgroundId, sex, appearance } = draft;
    /* Who they are and their gear: made anew only when one of these changes, not with every letter of the name. */
    const made = useMemo(
        () => characterOf({ ...draft, name: '' }),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
        [raceId, classId, professionId, backgroundId]);
    const summary = useMemo(() => summaryOf(made), [made]);
    const body = useMemo(() => ({ ...made, sex, appearance }), [made, sex, appearance]);

    /* While their looks are chosen: the editor, kept while other steps are open, and what the picture looks at. */
    const looksKeeper = useRef<KeptEditor | null>(null);
    const [sight, setSight] = useState(WHOLE);
    const [undressed, setUndressed] = useState<boolean | null>(null);
    const choosingLooks = STEPS[step].id === 'looks';

    /* What was begun is kept, wherever they leave it. */
    const lastLooks = useRef(appearance);
    const toKeep = useRef<(() => void) | null>(null);
    useEffect(() => {
        const keep = () => {
            toKeep.current = null;
            if (begun(draft, step)) keepDraft({ draft, step });
            else forgetDraft();
        };
        if (lastLooks.current === appearance) {
            keep();
            return undefined;
        }
        lastLooks.current = appearance;
        toKeep.current = keep;
        const timer = setTimeout(keep, KEEP_AFTER);
        return () => clearTimeout(timer);
    }, [draft, step, appearance]);
    useEffect(() => () => toKeep.current?.(), []);

    /* A new step is said to whoever cannot see it, and the keyboard starts at its top. */
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            modal.current?.focus();
            return;
        }
        heading.current?.focus();
    }, [step]);

    const change = useCallback((choice: Partial<Draft>) => {
        setDraft(now => choose(now, choice));
        if (choice.name !== undefined) setProblem(null), setNameNote(null);
        setFailure(null);
    }, []);

    /** To a step. Nobody arrives at the review without a name: one is suggested, and said to be. */
    const go = useCallback((to: number) => {
        const next = Math.max(0, Math.min(REVIEW, to));
        if (next === REVIEW && !draft.name.trim()) {
            setDraft(named(draft, luck.current));
            setNameNote('We suggested a name. Type your own, or press “Suggest a name” for another.');
        }
        setProblem(null);
        setStep(next);
    }, [draft]);

    const goTo = useCallback((id: StepId) => go(STEPS.findIndex(one => one.id === id)), [go]);

    const suggest = () => {
        luck.current += 1;
        change({ name: anotherName(draft, luck.current) });
        nameInput.current?.focus();
    };

    const takeReadyMade = (made: ReadyMade) => {
        setDraft(fromReadyMade(made, draft.name, luck.current));
        setNameNote(draft.name.trim() ? null : 'We suggested a name. Type your own, or press “Suggest a name” for another.');
        setProblem(null);
        setStep(REVIEW);
    };

    const takeSurprise = () => {
        luck.current += 1;
        setDraft(surprise(Math.random, draft.name));
        setNameNote(draft.name.trim() ? null : 'We suggested a name. Type your own, or press “Suggest a name” for another.');
        setProblem(null);
        setStep(REVIEW);
    };

    const afresh = () => {
        setDraft(firstDraft());
        setStep(0);
        setResumed(false);
        setProblem(null);
        setNameNote(null);
    };

    const create = async () => {
        const wrong = nameProblem(draft.name);
        if (wrong) {
            setProblem(wrong);
            nameInput.current?.focus();
            return;
        }
        setSaving(true);
        setFailure(null);
        try {
            const character = characterOf(draft);
            await CharacterStorage.saveCharacter(character);
            toKeep.current = null;
            forgetDraft();
            onCharacterCreated(character);
            onClose();
        } catch (error) {
            console.error('Failed to create character:', error);
            setFailure('They could not be saved. Nothing is lost: press “Create Character” to try again.');
            setSaving(false);
        }
    };

    /* Escape closes; Tab stays inside the dialog. */
    useEscape(onClose);
    const onKeyDown = (event: React.KeyboardEvent) => keepTabInside(event, modal.current);

    /** What each step holds now, under its name in the row of steps. */
    const held: Record<StepId, string> = {
        start: draft.name.trim(),
        race: nameOf(RACES, raceId),
        looks: Object.keys(appearance.set).length > 0 ? 'Their own' : 'Usual',
        class: nameOf(CLASSES, classId),
        profession: nameOf(PROFESSIONS, professionId),
        background: nameOf(BACKGROUNDS, backgroundId),
        review: ''
    };
    const now = STEPS[step];

    return (
        <div className="character-creator-overlay" onKeyDown={onKeyDown}>
            <div className={`character-creator-modal${choosingLooks ? ' looks-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="creator-title" tabIndex={-1} ref={modal}>
                <div className="character-creator-header">
                    <h2 id="creator-title">Create your character</h2>
                    <button type="button" className="close-button" onClick={onClose} aria-label="Close" title="Close. What you have begun is kept.">✕</button>
                </div>

                <nav aria-label="Steps">
                    <ol className="creator-steps">
                        {STEPS.map((one, index) => (
                            <li key={one.id}>
                                <button type="button" className={`creator-step${index === step ? ' active' : ''}`}
                                    aria-current={index === step ? 'step' : undefined} onClick={() => go(index)}>
                                    <span className="creator-step-number" aria-hidden="true">{index + 1}</span>
                                    <span className="creator-step-words">
                                        <span className="creator-step-label">{one.label}</span>
                                        {held[one.id] && <span className="creator-step-held">{held[one.id]}</span>}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ol>
                </nav>
                <p className="creator-hidden" role="status">Step {step + 1} of {STEPS.length}: {now.label}</p>

                <div className={`creator-body${choosingLooks ? ' looks-step' : ''}`}>
                    <section className="creator-panel" aria-label={now.label}>
                        {resumed && (
                            <p className="creator-note creator-resumed">
                                This is the character you had begun.{' '}
                                <button type="button" className="creator-link" onClick={afresh}>Start afresh</button>
                            </p>
                        )}
                        <CreatorStep
                            step={now.id} draft={draft} summary={summary} problem={problem} nameNote={nameNote}
                            headingRef={heading} nameRef={nameInput}
                            onChoose={change} onSuggest={suggest} onReadyMade={takeReadyMade} onSurprise={takeSurprise} onGo={goTo}
                            looksKeeper={looksKeeper} onSight={setSight}
                        />
                    </section>

                    <CreatorPreview body={body} name={draft.name} summary={summary} sex={sex} live={live} onSex={cut => change({ sex: cut })}
                        looks={choosingLooks ? { sight, undressed, onUndressed: setUndressed } : undefined} />
                </div>

                <div className="character-creator-actions">
                    <Button variant="secondary" onClick={() => go(step - 1)} disabled={step === 0}>Previous</Button>
                    {failure && <p className="creator-problem" role="alert">{failure}</p>}
                    {step < REVIEW
                        ? <Button variant="primary" onClick={() => go(step + 1)}>Next</Button>
                        : <Button variant="primary" onClick={create} disabled={saving}>Create Character</Button>}
                </div>
            </div>
        </div>
    );
};
