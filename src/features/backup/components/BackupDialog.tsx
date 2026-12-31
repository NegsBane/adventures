/**
 * Backing up, and bringing a backup back.
 *
 * From the title page, the list of games and the settings. A file is chosen or dropped here, is
 * checked through and shown, and only then is anything written. What the file says is only ever
 * drawn as words.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Button, Modal } from '../../../shared/components';
import { counted } from '../../../shared/utils/Words';
import { SavedGame } from '../../party/utils/Games';
import { BackupFlow } from '../hooks/useBackup';
import { Choice, FoundGame, Opened } from '../utils/Import';
import { sizeInWords } from '../utils/Format';
import './Backup.css';

interface BackupDialogProps {
    flow: BackupFlow;
    /** The games that are here now, for those that were just brought back. */
    games: SavedGame[];
    onOpenGame: (partyId: string) => void;
}

const atTime = (when: Date): string => when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** *Day 12 · Hills Camp · Wren, Bryn*. */
const lineOf = (day: number, where: string, members: string[]): string =>
    [day > 0 && `Day ${day}`, where, members.join(', ')].filter(Boolean).join(' · ');

/** A file chosen with a button, or dropped. */
const FileWell: React.FC<{ onFile: (file: File) => void }> = ({ onFile }) => {
    const input = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);

    /* Dropped beside the well, a file would be opened by the browser in place of the game. */
    useEffect(() => {
        const keep = (event: DragEvent) => event.preventDefault();
        window.addEventListener('dragover', keep);
        window.addEventListener('drop', keep);
        return () => {
            window.removeEventListener('dragover', keep);
            window.removeEventListener('drop', keep);
        };
    }, []);

    return (
        <div
            className={`backup-well${over ? ' over' : ''}`}
            data-testid="backup-well"
            onDragOver={event => { event.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={event => {
                event.preventDefault();
                setOver(false);
                const file = event.dataTransfer.files[0];
                if (file) onFile(file);
            }}
        >
            <Button variant="secondary" onClick={() => input.current?.click()}>Choose a backup file…</Button>
            <span>or drop it here</span>
            <input
                ref={input}
                type="file"
                accept=".gz,.json,application/gzip,application/json"
                aria-label="Backup file"
                tabIndex={-1}
                hidden
                onChange={event => {
                    const file = event.target.files?.[0];
                    /* So that the same file can be chosen again. */
                    event.target.value = '';
                    if (file) onFile(file);
                }}
            />
        </div>
    );
};

const Found: React.FC<{ game: FoundGame; choice: Choice; onChoose: (choice: Choice) => void }> = ({ game, choice, onChoose }) => (
    <li className={`backup-game${choice === 'skip' ? ' left-out' : ''}`}>
        <div className="backup-game-what">
            <strong>{game.name}</strong>
            <span>{lineOf(game.day, game.where, game.members)}</span>
            <span className="backup-small">
                Played {atTime(game.lastPlayed)}
                {game.lost > 0 && ` · ${counted(game.lost, 'member')} could not be read`}
                {game.herePlayed && ` · here already, played ${atTime(game.herePlayed)}`}
            </span>
        </div>
        <select value={choice} aria-label={`What to do with ${game.name}`} onChange={event => onChoose(event.target.value as Choice)}>
            <option value="add">{game.here ? 'Keep both' : 'Add'}</option>
            {game.here && <option value="replace">Replace the one here</option>}
            <option value="skip">Leave out</option>
        </select>
    </li>
);

const Look: React.FC<{ flow: BackupFlow; opened: Opened }> = ({ flow, opened }) => {
    const { backup, games, others, fallen, here } = opened;
    const [choices, setChoices] = useState<Record<string, Choice>>({});
    const choiceOf = (game: FoundGame): Choice => choices[game.partyId] ?? 'add';
    const taken = games.filter(game => choiceOf(game) !== 'skip');
    const lost = games.filter(game => choiceOf(game) === 'replace');
    const everything = backup.kind === 'everything';
    const empty = here.games.length === 0 && here.characters === 0 && here.fallen === 0;
    const more = [others > 0 && `${counted(others, 'character')} not in any game`, fallen > 0 && `${counted(fallen, 'entry')} in the hall of fame`].filter(Boolean);

    return (
        <>
            <p className="backup-made">
                {everything ? 'A backup of everything' : 'A backup of one game'}, made {atTime(backup.made)} with version {backup.app}.
                <span className="backup-small">{opened.fileName} · {sizeInWords(opened.size)}</span>
            </p>
            <ul className="backup-games" aria-label="Games in this backup">
                {games.map(game => (
                    <Found key={game.partyId} game={game} choice={choiceOf(game)}
                        onChoose={choice => setChoices({ ...choices, [game.partyId]: choice })} />
                ))}
                {games.length === 0 && <li className="backup-small">There is no game in it.</li>}
            </ul>
            {everything && more.length > 0 && <p className="backup-small">Also in it: {more.join(', ')}.</p>}
            {lost.length > 0 && (
                <p className="backup-warning" role="alert">
                    What you have played here of {lost.map(game => game.name).join(', ')} will be gone: the game in this backup takes its place.
                </p>
            )}
            <div className="backup-buttons">
                {everything && empty
                    ? <Button onClick={() => flow.replaceAll(opened)}>Restore everything</Button>
                    : <>
                        <Button disabled={taken.length === 0 && (!everything || more.length === 0)}
                            onClick={() => flow.bring(opened, Object.fromEntries(games.map(game => [game.partyId, choiceOf(game)])))}>
                            {taken.length === 0 ? 'Add the rest' : `Bring back ${counted(taken.length, 'game')}`}
                        </Button>
                        {everything && <Button variant="secondary" onClick={() => flow.askReplaceAll(opened)}>Replace everything here…</Button>}
                    </>}
                <Button variant="secondary" onClick={flow.back}>Another file</Button>
            </div>
            {!(everything && empty) && (
                <p className="backup-small">
                    Your other games stay as they are.
                    {everything && ' Your settings do too, unless you replace everything.'}
                </p>
            )}
        </>
    );
};

const Sure: React.FC<{ flow: BackupFlow; opened: Opened }> = ({ flow, opened }) => {
    const { games, characters, fallen } = opened.here;
    return (
        <>
            <p className="backup-warning" role="alert">
                <strong>Everything here will be gone</strong>, and what is in {opened.fileName} takes its place. It cannot be undone.
            </p>
            <ul className="backup-goes" aria-label="What will be gone">
                <li>{games.length > 0 ? `${counted(games.length, 'game')}: ${games.join(', ')}` : 'No games'}</li>
                {characters > 0 && <li>{counted(characters, 'character')}, in these games and outside them</li>}
                {fallen > 0 && <li>{counted(fallen, 'entry')} in the hall of fame</li>}
                <li>Your settings</li>
            </ul>
            <div className="backup-buttons">
                <Button onClick={flow.saveAll}>First save a backup of what is here</Button>
                <Button variant="danger" onClick={() => flow.replaceAll(opened)}>Replace everything</Button>
                <Button variant="secondary" onClick={flow.back}>Cancel</Button>
            </div>
        </>
    );
};

const Start: React.FC<{ flow: BackupFlow }> = ({ flow }) => (
    <>
        <section className="backup-part" aria-label="Back up">
            <h3>Back up</h3>
            <p>
                Your games are kept in this browser, on this computer only. A backup is one file with all of it: every
                game, your characters, your bases and worlds, the hall of fame and your settings.
            </p>
            <div className="backup-buttons"><Button onClick={flow.saveAll}>Back up everything</Button></div>
            <p className="backup-small">For one game alone, there is an Export button beside it in the list of games.</p>
        </section>
        <section className="backup-part" aria-label="Restore">
            <h3>Restore</h3>
            <p>Open a backup made here or on another computer. You see what is in it before anything is changed.</p>
            <FileWell onFile={flow.read} />
        </section>
    </>
);

const TITLES = {
    start: 'Back up and restore', busy: 'Back up and restore', look: 'What is in this backup',
    sure: 'Replace everything here?', done: 'Your games are back'
};

export const BackupDialog: React.FC<BackupDialogProps> = ({ flow, games, onOpenGame }) => {
    const { step, note } = flow;
    const body = useRef<HTMLDivElement>(null);
    /* The button that was pressed is gone with its page: the keyboard goes on from the top of the new one. */
    useEffect(() => { if (flow.isOpen) body.current?.focus({ preventScroll: true }); }, [step.at, flow.isOpen]);

    const back = step.at === 'done' ? step.partyIds.flatMap(id => games.find(game => game.party.id === id) ?? []) : [];

    return (
        <Modal isOpen={flow.isOpen} onClose={flow.close} title={TITLES[step.at]} size="large">
            <div className="backup-dialog" ref={body} tabIndex={-1}>
                {step.at === 'busy' && <p className="backup-busy" role="status">{step.doing}</p>}
                {step.at === 'start' && <Start flow={flow} />}
                {step.at === 'look' && <Look flow={flow} opened={step.opened} />}
                {step.at === 'sure' && <Sure flow={flow} opened={step.opened} />}
                {step.at === 'done' && (
                    <>
                        <p>{step.all
                            ? 'Everything in the backup is here, with its settings.'
                            : step.partyIds.length === 0 ? 'What was not here yet has been added.' : 'They are in your list of games now.'}</p>
                        <ul className="backup-games" aria-label="Games brought back">
                            {back.map(game => (
                                <li key={game.party.id} className="backup-game">
                                    <div className="backup-game-what">
                                        <strong>{game.party.name}</strong>
                                        <span>{lineOf(game.day, game.where, game.members.map(one => one.name))}</span>
                                    </div>
                                    <Button size="small" onClick={() => { flow.close(); onOpenGame(game.party.id); }}>Open</Button>
                                </li>
                            ))}
                        </ul>
                        <div className="backup-buttons"><Button variant="secondary" onClick={flow.close}>Done</Button></div>
                    </>
                )}
                {note && <p className={note.bad ? 'backup-warning' : 'backup-said'} role={note.bad ? 'alert' : 'status'}>{note.text}</p>}
            </div>
        </Modal>
    );
};
