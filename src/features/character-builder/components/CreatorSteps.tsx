/**
 * The steps of the creator, each a panel: the quick ways in, the four choices, and the review.
 *
 * A choice is a group of radio buttons drawn as cards, so the arrow keys move through it and a
 * screen reader says how many there are and which is taken. One of them is always taken
 * (`Creation.firstDraft`): there is no step that has to be answered before the next.
 */

import { withArticle } from '../../../shared/utils/Words';
import React, { useMemo } from 'react';
import { RACES } from '../data/Races';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { ATTRIBUTE_GUIDES, CLASS_GUIDES } from '../data/Guidance';
import { READY_MADE, ReadyMade } from '../data/ReadyMade';
import {
    Draft, NAME_LIMIT, StepId, Summary, attributeChanges, characterOf, fromReadyMade, raceGifts, suitedTo, summaryOf
} from '../utils/Creation';
import { Button } from '../../../shared';
import { FlatFigure } from './looks/LooksPreview';
import { LooksEditor } from './looks/LooksEditor';
import type { Sight } from './looks/Sight';
import { KeptEditor, useEditorFor } from './looks/useLooks';
import { usualLooks } from '../utils/Appearances';

/** Shown at the head of every step: what the choice decides, and whether it can be changed later. */
const Lead: React.FC<{ title: string; children: React.ReactNode; headingRef: React.Ref<HTMLHeadingElement> }> = ({ title, children, headingRef }) => (
    <>
        <h3 tabIndex={-1} ref={headingRef} className="creator-step-title">{title}</h3>
        <p className="creator-step-lead">{children}</p>
    </>
);

const Chips: React.FC<{ words: string[]; kind?: string }> = ({ words, kind = '' }) => (
    words.length === 0 ? null : (
        <span className="creator-chips">
            {words.map(word => (
                <span key={word} className={`creator-chip ${kind} ${word.startsWith('-') ? 'less' : word.startsWith('+') ? 'more' : ''}`}>{word}</span>
            ))}
        </span>
    )
);

interface OptionProps {
    group: string;
    name: string;
    selected: boolean;
    onChoose: () => void;
    children: React.ReactNode;
    figure?: React.ReactNode;
    tags?: string[];
}

/** One card of a choice. */
const Option: React.FC<OptionProps> = ({ group, name, selected, onChoose, children, figure, tags = [] }) => (
    <label className={`creator-option${selected ? ' selected' : ''}`}>
        <input type="radio" name={group} className="creator-hidden" checked={selected} onChange={onChoose} />
        {figure}
        <span className="creator-option-body">
            <span className="creator-option-head">
                <span className="creator-option-name">{name}</span>
                <Chips words={tags} kind="tag" />
            </span>
            {children}
        </span>
    </label>
);

interface NameFieldProps {
    name: string;
    problem: string | null;
    note?: string | null;
    onName: (name: string) => void;
    onSuggest: () => void;
    inputRef?: React.Ref<HTMLInputElement>;
}

/** The name, with a suggestion one press away. On the first step and again on the last. */
export const NameField: React.FC<NameFieldProps> = ({ name, problem, note, onName, onSuggest, inputRef }) => (
    <div className="creator-name">
        <label htmlFor="creator-name-input">Name</label>
        <div className="creator-name-row">
            <input
                id="creator-name-input"
                ref={inputRef}
                type="text"
                value={name}
                onChange={event => onName(event.target.value)}
                placeholder="Enter character name"
                maxLength={NAME_LIMIT}
                autoComplete="off"
                aria-invalid={problem ? true : undefined}
                aria-describedby={problem ? 'creator-name-problem' : note ? 'creator-name-note' : undefined}
            />
            <Button variant="secondary" onClick={onSuggest}>Suggest a name</Button>
        </div>
        {problem && <p id="creator-name-problem" className="creator-problem" role="alert">{problem}</p>}
        {!problem && note && <p id="creator-name-note" className="creator-note">{note}</p>}
    </div>
);

export interface StepProps {
    step: StepId;
    draft: Draft;
    summary: Summary;
    problem: string | null;
    nameNote: string | null;
    headingRef: React.Ref<HTMLHeadingElement>;
    nameRef: React.Ref<HTMLInputElement>;
    onChoose: (choice: Partial<Draft>) => void;
    onSuggest: () => void;
    onReadyMade: (made: ReadyMade) => void;
    onSurprise: () => void;
    onGo: (step: StepId) => void;
    /** Where the editor of their looks is kept while other steps are open. */
    looksKeeper: React.MutableRefObject<KeptEditor | null>;
    onSight: (sight: Sight) => void;
}

/** What each ready-made character looks like: made once, they never change. */
let readyFigures: Map<string, ReturnType<typeof characterOf>> | null = null;
const readyFigure = (made: ReadyMade) => {
    readyFigures ??= new Map(READY_MADE.map(one => [one.id, characterOf(fromReadyMade(one, '', 0))]));
    return readyFigures.get(made.id)!;
};

const Start: React.FC<StepProps> = ({ draft, problem, nameNote, headingRef, nameRef, onChoose, onSuggest, onReadyMade, onSurprise }) => (
        <>
            <Lead title="Who will you be?" headingRef={headingRef}>
                Every journey begins with one character. Take somebody ready-made and be on your way, or build your
                own step by step. Nothing is fixed until you press <em>Create Character</em> at the end.
            </Lead>

            <NameField name={draft.name} problem={problem} note={nameNote ?? 'You can also leave this for the end: a name will be suggested.'}
                onName={name => onChoose({ name })} onSuggest={onSuggest} inputRef={nameRef} />

            <div className="creator-section-row">
                <h4 className="creator-section">Quick start</h4>
                <Button variant="secondary" size="small" onClick={onSurprise} title="Somebody at random. Press it again for somebody else.">Surprise me</Button>
            </div>
            <p className="creator-step-lead">Somebody ready to play. You see them whole before you decide, and can still change anything.</p>
            <ul className="creator-ready">
                {READY_MADE.map(made => {
                    const figure = readyFigure(made);
                    return (
                        <li key={made.id}>
                            <button type="button" className="creator-ready-card" onClick={() => onReadyMade(made)}>
                                <FlatFigure character={figure} tile={56} />
                                <span className="creator-option-body">
                                    <span className="creator-option-name">{made.title}</span>
                                    <span className="creator-option-kind">{figure.race.name} {figure.characterClass.name}</span>
                                    <span className="creator-option-text">{made.pitch}</span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>

            <h4 className="creator-section">Or build your own</h4>
            <p className="creator-step-lead">
                Press <em>Next</em> to choose a race, a class, a profession and a background. Every step has a
                suggestion already, so you can go straight on wherever you do not mind.
            </p>
        </>
);

const RaceStep: React.FC<StepProps> = ({ draft, headingRef, onChoose }) => {
    const { classId, professionId, backgroundId, sex } = draft;
    const figures = useMemo(
        () => new Map(RACES.map(race => [race.id, characterOf({ ...draft, name: '', raceId: race.id, appearance: usualLooks() })])),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the figures change with the gear and the cut, not with the name
        [classId, professionId, backgroundId, sex]);
    return (
        <>
            <Lead title="Choose a race" headingRef={headingRef}>
                Their people: what they look like, and what they are a little better and a little worse at.
                The differences are small, so take the one you like. It stays for good.
            </Lead>
            <div className="creator-options" role="radiogroup" aria-label="Race">
                {RACES.map(race => (
                    <Option key={race.id} group="creator-race" name={race.name} selected={draft.raceId === race.id}
                        onChoose={() => onChoose({ raceId: race.id })}
                        figure={<FlatFigure character={figures.get(race.id)!} tile={56} />}>
                        <span className="creator-option-text">{race.description}</span>
                        <Chips words={attributeChanges(race.attributeModifiers)} />
                        <span className="creator-option-list">
                            {raceGifts(race).map(gift => <span key={gift}>{gift}</span>)}
                            {race.speed < 6 && <span>Shorter legs: {race.speed} cells a turn where most go 6.</span>}
                        </span>
                    </Option>
                ))}
            </div>
        </>
    );
};

const LooksStep: React.FC<StepProps> = ({ draft, headingRef, onChoose, looksKeeper, onSight }) => {
    const editor = useEditorFor(looksKeeper, draft.raceId, draft.sex, draft.appearance, (appearance, sex) => onChoose({ appearance, sex }));
    return (
        <>
            <Lead title="Choose their looks" headingRef={headingRef}>
                They look good as they are, so you can press <em>Next</em> at any time. A starting point below or <em>Surprise
                me</em> gives them a face of their own, and you can change it later, at the mirror on their sheet.
            </Lead>
            <LooksEditor editor={editor} onSight={onSight} />
        </>
    );
};

const ClassStep: React.FC<StepProps> = ({ draft, headingRef, onChoose }) => {
    const { raceId, sex, appearance } = draft;
    const made = useMemo(
        () => new Map(CLASSES.map(one => {
            const suited = suitedTo(one.id);
            const character = characterOf({ ...draft, name: '', classId: one.id, ...suited });
            return [one.id, { character, summary: summaryOf(character) }];
        })),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- a class is shown with the profession and background that suit it
        [raceId, sex, appearance]);
    return (
        <>
            <Lead title="Choose a class" headingRef={headingRef}>
                How they fight, what they carry and what they know on the first day. This is the choice that
                changes play the most. It stays for good, though anybody can learn any skill or spell later.
            </Lead>
            <div className="creator-options" role="radiogroup" aria-label="Class">
                {CLASSES.map(one => {
                    const guide = CLASS_GUIDES[one.id];
                    const { character, summary } = made.get(one.id)!;
                    return (
                        <Option key={one.id} group="creator-class" name={one.name} selected={draft.classId === one.id}
                            onChoose={() => onChoose({ classId: one.id })}
                            figure={<FlatFigure character={character} tile={56} />}
                            tags={[...(guide ? [guide.role] : []), ...(guide?.simple ? ['Simple to play'] : [])]}>
                            <span className="creator-option-text">{guide?.play ?? one.description}</span>
                            <span className="creator-option-list">
                                <span>Health {summary.health}. Leans on {ATTRIBUTE_GUIDES[one.primaryAttribute].name}.</span>
                                {summary.outfit.worn.length > 0 && <span>Sets out with: {summary.outfit.worn.slice(0, 4).join(', ')}.</span>}
                                {summary.spells.length > 0 && <span>Knows: {summary.spells.map(spell => spell.name).join(', ')}.</span>}
                            </span>
                        </Option>
                    );
                })}
            </div>
        </>
    );
};

const ProfessionStep: React.FC<StepProps> = ({ draft, headingRef, onChoose }) => {
    const suited = suitedTo(draft.classId).professionId;
    const className = CLASSES.find(one => one.id === draft.classId)?.name ?? 'them';
    return (
        <>
            <Lead title="Choose a profession" headingRef={headingRef}>
                What they did for a living. It decides the gold in their purse and a few things in their pack,
                and it is who they are when people ask. It stays for good.
            </Lead>
            <div className="creator-options" role="radiogroup" aria-label="Profession">
                {PROFESSIONS.map(one => (
                    <Option key={one.id} group="creator-profession" name={one.name} selected={draft.professionId === one.id}
                        onChoose={() => onChoose({ professionId: one.id })}
                        tags={one.id === suited ? [`Suits ${withArticle(className)}`] : []}>
                        <span className="creator-option-text">{one.description}</span>
                        <span className="creator-option-list">
                            <span>Sets out with {one.startingGold} gold.</span>
                            {one.proficiencies && <span className="creator-quiet">Knows about: {one.proficiencies.join(', ')}.</span>}
                        </span>
                    </Option>
                ))}
            </div>
        </>
    );
};

const BackgroundStep: React.FC<StepProps> = ({ draft, headingRef, onChoose }) => {
    const suited = suitedTo(draft.classId).backgroundId;
    const className = CLASSES.find(one => one.id === draft.classId)?.name ?? 'them';
    return (
        <>
            <Lead title="Choose a background" headingRef={headingRef}>
                Where they come from. It adds a point or two to their attributes, and it stays for good.
            </Lead>
            <div className="creator-options" role="radiogroup" aria-label="Background">
                {BACKGROUNDS.map(one => (
                    <Option key={one.id} group="creator-background" name={one.name} selected={draft.backgroundId === one.id}
                        onChoose={() => onChoose({ backgroundId: one.id })}
                        tags={one.id === suited ? [`Suits ${withArticle(className)}`] : []}>
                        <span className="creator-option-text">{one.description}</span>
                        <Chips words={attributeChanges(one.skillBonuses)} />
                        {one.backgroundFeature && (
                            <span className="creator-option-list"><span className="creator-quiet">{one.backgroundFeature.replace(' - ', ': ')}</span></span>
                        )}
                    </Option>
                ))}
            </div>
        </>
    );
};

const Review: React.FC<StepProps> = ({ draft, summary, problem, nameNote, headingRef, nameRef, onChoose, onSuggest, onGo }) => {
    const of = <T extends { id: string; name: string }>(list: T[], id: string) => list.find(one => one.id === id)?.name ?? id;
    const choices: Array<[step: StepId, label: string, value: string]> = [
        ['race', 'Race', of(RACES, draft.raceId)],
        ['looks', 'Appearance', Object.keys(draft.appearance.set).length > 0 ? 'Their own' : 'Usual for their people'],
        ['class', 'Class', of(CLASSES, draft.classId)],
        ['profession', 'Profession', of(PROFESSIONS, draft.professionId)],
        ['background', 'Background', of(BACKGROUNDS, draft.backgroundId)]
    ];
    return (
        <>
            <Lead title="Is this who you will be?" headingRef={headingRef}>
                Look them over. Change anything with the buttons beside it, then press <em>Create Character</em>.
            </Lead>

            <NameField name={draft.name} problem={problem} note={nameNote} onName={name => onChoose({ name })} onSuggest={onSuggest} inputRef={nameRef} />

            <dl className="creator-review-choices">
                {choices.map(([step, label, value]) => (
                    <div key={step}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                        <dd><button type="button" className="creator-link" onClick={() => onGo(step)} aria-label={`Change the ${label.toLowerCase()}`}>Change</button></dd>
                    </div>
                ))}
            </dl>

            <h4 className="creator-section">What they are good at</h4>
            <table className="creator-attributes">
                <tbody>
                    {summary.attributes.map(line => (
                        <tr key={line.key}>
                            <th scope="row">{line.name}</th>
                            <td className="creator-attribute-value">{line.value}</td>
                            <td>{line.use} <span className="creator-quiet">({line.from.join(', ')})</span></td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <ul className="creator-review-list">
                <li><strong>Health {summary.health}</strong>: how much they can take.</li>
                <li><strong>Focus {summary.focus}</strong>: what casting a spell is paid from. It comes back with time.</li>
                {summary.skills.length > 0 && <li><strong>A start in:</strong> {summary.skills.join(', ')}. Every skill grows by being used.</li>}
                {summary.gifts.map(gift => <li key={gift}>{gift}</li>)}
            </ul>

            {summary.spells.length > 0 && (
                <>
                    <h4 className="creator-section">Spells they know</h4>
                    <ul className="creator-review-list">
                        {summary.spells.map(spell => <li key={spell.name}><strong>{spell.name}</strong>: {spell.does}</li>)}
                    </ul>
                </>
            )}

            <h4 className="creator-section">What they set out with</h4>
            <ul className="creator-review-list">
                {summary.outfit.worn.length > 0 && <li><strong>Worn and in hand:</strong> {summary.outfit.worn.join(', ')}.</li>}
                {summary.outfit.packed.length > 0 && <li><strong>In the pack:</strong> {summary.outfit.packed.join(', ')}.</li>}
                <li><strong>{summary.gold} gold</strong> in the purse.</li>
            </ul>

            <p className="creator-note">
                <strong>You can change later:</strong> the name, their looks, and where the attribute points you
                earn go. <strong>For good:</strong> race, class, profession and background.
            </p>
        </>
    );
};

const PANELS: Record<StepId, React.FC<StepProps>> = {
    start: Start, race: RaceStep, looks: LooksStep, class: ClassStep, profession: ProfessionStep, background: BackgroundStep, review: Review
};

export const CreatorStep: React.FC<StepProps> = props => {
    const Panel = PANELS[props.step];
    return <Panel {...props} />;
};
