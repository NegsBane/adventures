/**
 * Where to begin: whole looks, bodies, heights and weights that come with the game, one press each;
 * and the player's own, kept from one character to the next and sent to friends as text.
 */

import React, { useState } from 'react';
import { Editor, Preset, presetsFor, wears } from '../../../../shared/customization';
import { RACES } from '../../data/Races';
import { LOOK_NAME_LIMIT, OwnLook, keepLooks, lookFrom, lookFromText, ownLooks, textOf, wearLook } from '../../utils/OwnLooks';
import { Act, useEditorChanges } from './useLooks';

const PRESET_KINDS: Record<string, string> = { look: 'Whole looks', body: 'Body', height: 'Height', weight: 'Weight' };

/** Rows of presets, those that they look like now marked. */
export const StartingLooks: React.FC<{ editor: Editor; act: Act; kinds: string[] }> = ({ editor, act, kinds }) => {
    useEditorChanges(editor);
    const { catalog, config } = editor;
    return (
        <>
            {kinds.map(kind => {
                const presets: Preset[] = presetsFor(catalog, config.species, config.sex, kind);
                return presets.length > 0 && (
                    <div key={kind} className="looks-row presets">
                        <span className="looks-name">{PRESET_KINDS[kind] ?? kind}</span>
                        <span className="looks-pills" role="group" aria-label={PRESET_KINDS[kind] ?? kind}>
                            {presets.map(one => {
                                const worn = wears(config, catalog, one);
                                return (
                                    <button key={one.id} type="button" className={`looks-pill${worn ? ' selected' : ''}`} aria-pressed={worn} title={one.text || undefined}
                                        onClick={() => act.do(it => it.preset(one))}>{one.name}</button>
                                );
                            })}
                        </span>
                    </div>
                );
            })}
        </>
    );
};

const raceName = (id: string): string => RACES.find(one => one.id === id)?.name ?? '';

interface OwnLooksProps {
    editor: Editor;
    act: Act;
}

export const OwnLooks: React.FC<OwnLooksProps> = ({ editor, act }) => {
    const [all, setAll] = useState<OwnLook[]>(ownLooks);
    const [name, setName] = useState('');
    const [scope, setScope] = useState('*');
    const [said, setSaid] = useState<{ text: string; wrong?: boolean } | null>(null);
    /** The one that is being renamed or is asked about before it goes. */
    const [busy, setBusy] = useState<{ id: string; what: 'rename' | 'delete' } | null>(null);
    const [newName, setNewName] = useState('');
    const [pasting, setPasting] = useState(false);
    const [pasted, setPasted] = useState('');
    /** Where the browser does not let a page copy, the text is shown to be copied by hand. */
    const [shown, setShown] = useState<string | null>(null);

    const store = (next: OwnLook[], word: string): boolean => {
        const kept = keepLooks(next);
        if (kept) setAll(next);
        setSaid(kept ? { text: word } : { text: 'There is no room for more. Delete one that you do not need.', wrong: true });
        return kept;
    };
    const keep = () => {
        const look = lookFrom(editor, name.trim() || `My ${raceName(editor.config.species) || 'look'} ${all.length + 1}`, scope);
        if (store([...all, look], `“${look.name}” is kept.`)) setName('');
    };
    const copy = async (look: OwnLook) => {
        const text = textOf(look);
        try {
            await navigator.clipboard.writeText(text);
            setShown(null);
            setSaid({ text: `“${look.name}” is copied. Paste it into a message to a friend.` });
        } catch {
            setShown(text);
            setSaid({ text: 'Copy this text:' });
        }
    };
    const paste = () => {
        const look = lookFromText(pasted);
        if (!look) {
            setSaid({ text: 'That is not a look, or a part of it is missing. Copy the whole text and try again.', wrong: true });
            return;
        }
        if (!store([...all, look], `“${look.name}” is kept, and they wear it now.`)) return;
        act.do(it => wearLook(it, look));
        setPasted('');
        setPasting(false);
    };

    return (
        <div className="looks-own">
            {all.length === 0 && <p className="looks-hint">Looks that you keep are here for every character you make, and can be sent to a friend.</p>}
            {all.length > 0 && (
                <ul>
                    {all.map(look => (
                        <li key={look.id}>
                            {busy?.id === look.id && busy.what === 'rename' ? (
                                <form className="looks-own-form" onSubmit={event => {
                                    event.preventDefault();
                                    if (newName.trim()) store(all.map(one => (one.id === look.id ? { ...one, name: newName.trim() } : one)), 'Renamed.');
                                    setBusy(null);
                                }}>
                                    <input type="text" value={newName} maxLength={LOOK_NAME_LIMIT} aria-label={`New name for ${look.name}`} autoFocus onChange={event => setNewName(event.target.value)} />
                                    <button type="submit" className="looks-button">Rename</button>
                                    <button type="button" className="looks-button" onClick={() => setBusy(null)}>Cancel</button>
                                </form>
                            ) : (
                                <>
                                    <button type="button" className="looks-own-name" onClick={() => act.do(it => wearLook(it, look))} title="Put it on">
                                        <strong>{look.name}</strong>
                                        <span>{[raceName(look.raceId), look.scope === '*' ? '' : editor.catalog.categories.find(one => one.id === look.scope)?.name].filter(Boolean).join(', ')}</span>
                                    </button>
                                    {busy?.id === look.id ? (
                                        <>
                                            <button type="button" className="looks-button danger" onClick={() => { store(all.filter(one => one.id !== look.id), `“${look.name}” is deleted.`); setBusy(null); }}>Delete it</button>
                                            <button type="button" className="looks-button" onClick={() => setBusy(null)}>No</button>
                                        </>
                                    ) : (
                                        <>
                                            <button type="button" className="looks-button" onClick={() => void copy(look)} aria-label={`Copy ${look.name} as text`}>Copy</button>
                                            <button type="button" className="looks-button" onClick={() => { setNewName(look.name); setBusy({ id: look.id, what: 'rename' }); }} aria-label={`Rename ${look.name}`}>Rename</button>
                                            <button type="button" className="looks-button" onClick={() => setBusy({ id: look.id, what: 'delete' })} aria-label={`Delete ${look.name}`}>Delete</button>
                                        </>
                                    )}
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            <form className="looks-own-form" onSubmit={event => { event.preventDefault(); keep(); }}>
                <input type="text" value={name} placeholder="Name for these looks" aria-label="Name for these looks" maxLength={LOOK_NAME_LIMIT} autoComplete="off"
                    onChange={event => setName(event.target.value)} />
                <select className="looks-select" value={scope} aria-label="What to keep of them" onChange={event => setScope(event.target.value)}>
                    <option value="*">Everything</option>
                    {editor.catalog.categories.map(one => <option key={one.id} value={one.id}>Only {one.name.toLowerCase()}</option>)}
                </select>
                <button type="submit" className="looks-button">Keep these looks</button>
                <button type="button" className="looks-button" aria-expanded={pasting} onClick={() => setPasting(now => !now)}>From a friend…</button>
            </form>
            {pasting && (
                <form className="looks-own-form" onSubmit={event => { event.preventDefault(); paste(); }}>
                    <textarea value={pasted} rows={3} aria-label="The text a friend sent you" placeholder="Paste the text here. It begins with NT1." spellCheck={false}
                        onChange={event => setPasted(event.target.value)} />
                    <button type="submit" className="looks-button" disabled={!pasted.trim()}>Use it</button>
                </form>
            )}
            {said && <p className={said.wrong ? 'looks-problem' : 'looks-hint'} role={said.wrong ? 'alert' : 'status'}>{said.text}</p>}
            {shown && <textarea className="looks-shown" readOnly rows={3} value={shown} aria-label="The look as text" onFocus={event => event.target.select()} />}
        </div>
    );
};
