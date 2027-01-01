/**
 * How somebody looks, to be changed: used in the creator (`CharacterCreator`) and at the mirror
 * (`Mirror`), beside a picture of them.
 *
 * It builds itself from the catalog (`data/Customization.ts`): its categories are the tabs, its
 * groups the sections, and only what this race can have, and what makes a difference now, is there.
 * There are some four hundred adjustments, and nobody should have to see them to go on: chance and
 * the looks that come with the game are on top, sections are closed, and one can search by name.
 *
 * Only the tab that is open is drawn, of it only the open sections, and of those only the rows whose
 * value changed: a slider that is dragged has to feel like something in the hand.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Editor, Feature, Group, tabs as tabsOf } from '../../../../shared/customization';
import type { Part } from '../../../live-world/utils/Showing';
import { BackIcon, FeatureRow, LockIcon } from './FeatureRow';
import type { Sight } from './Sight';
import { OwnLooks, StartingLooks } from './StartingLooks';
import { useAct, useEditorChanges } from './useLooks';
import './Looks.css';

/** Tabs whose changes are on the body, where something is worn over them. Heads are bare in any case (`LooksPreview`). */
const UNDER_CLOTHES = ['body', 'skin', 'deco', 'species'];

interface LooksEditorProps {
    editor: Editor;
    onSight: (sight: Sight) => void;
}

const PARTS: Part[] = ['body', 'back', 'upper', 'arms', 'lower', 'feet', 'head', 'side', 'face', 'eyes', 'mouth'];
const partOf = (focus: string): Part => PARTS.find(one => one === focus) ?? 'body';

/** From where a mark on this place is seen (`lists.places` of the catalog, by its kind, and those behind). */
const BEHIND = ['neckBack', 'shoulderBladeL', 'shoulderBladeR', 'back', 'lowerBack', 'tail'];
const partOfPlace = (editor: Editor, place: string): Part => {
    if (BEHIND.includes(place)) return 'back';
    if (/^(foot)/.test(place)) return 'feet';
    if (['calfL', 'calfR'].includes(place)) return 'lower';
    const kind = editor.traits.feature('deco.tattoos')?.fields.find(one => one.id === 'place')?.options.find(one => one.id === place)?.kind;
    if (kind === 'arms') return 'arms';
    if (kind === 'legs') return 'lower';
    if (kind === 'torso' || place === 'navel' || place === 'collar') return 'upper';
    if (/^(lip|chin|tongue)/.test(place)) return 'mouth';
    if (/^(lobe|helix|helices|tip)/.test(place)) return 'side';
    return kind === 'head' ? 'head' : 'face';
};

const STRENGTHS = [{ value: 0.15, name: 'Modest' }, { value: 0.4, name: 'As people are' }, { value: 1, name: 'Wild' }];
const MOST_FOUND = 60;

interface Section {
    key: string;
    group: Pick<Group, 'name' | 'text' | 'focus' | 'expression'>;
    features: Feature[];
    /** Drawn instead of rows. */
    special?: 'start' | 'body' | 'own';
}

interface Tab {
    id: string;
    name: string;
    text: string;
    sections: Section[];
}

/** The tabs with their sections, for one race and sex. What has a place of its own is put in here. */
const layoutOf = (editor: Editor): Tab[] => tabsOf(editor.catalog, editor.sheet).map(({ category, groups }) => {
    const sections: Section[] = groups.map(({ group, features }) => ({ key: `${category.id}/${group.id}`, group, features }));
    const special = (key: 'start' | 'body' | 'own', name: string, text = ''): Section => ({ key, special: key, features: [], group: { name, text, focus: 'body', expression: '' } });
    if (category.id === 'general') sections.unshift(special('start', 'Starting points'), special('own', 'Your own looks'));
    if (category.id === 'body') sections.unshift(special('body', 'Starting points'));
    return { id: category.id, name: category.name, text: category.text, sections };
});

const isTyping = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement && target.matches('textarea, select, input:not([type="range"]):not([type="radio"]):not([type="checkbox"]):not([type="color"])');

export const LooksEditor: React.FC<LooksEditorProps> = ({ editor, onSight }) => {
    useEditorChanges(editor);
    const act = useAct(editor);
    const { config, traits, sheet } = editor;
    const layout = useMemo(() => layoutOf(editor), [editor, sheet]); // eslint-disable-line react-hooks/exhaustive-deps -- another sheet is another race or sex

    const [tabId, setTabId] = useState('general');
    const tab = layout.find(one => one.id === tabId) ?? layout[0];
    /** Which sections are open. The first of each tab is, until somebody closes it. */
    const [open, setOpen] = useState<Record<string, boolean>>({});
    const isOpen = (section: Section, at: number) => open[section.key] ?? at === 0;
    const [search, setSearch] = useState('');
    const [onlyChanged, setOnlyChanged] = useState(false);
    const [strength, setStrength] = useState(STRENGTHS[1].value);
    /** On a narrow screen the search is behind a button. */
    const [more, setMore] = useState(false);
    const body = useRef<HTMLDivElement>(null);
    const tabRow = useRef<HTMLDivElement>(null);
    /** Of these looks nothing has to be said any more (`news`). */
    const read = useRef<object | null>(null);

    /* The camera goes where the hand is. Told only when that is somewhere else. */
    const seen = useRef('');
    const tellSight = useRef(onSight);
    tellSight.current = onSight;
    const look = useCallback((part: Part, bare: boolean, expression = '') => {
        const key = `${part} ${bare} ${expression}`;
        if (key === seen.current) return;
        seen.current = key;
        tellSight.current({ part, expression, bare });
    }, []);
    const lookAt = (section: Section) => look(partOf(section.group.focus), UNDER_CLOTHES.includes(section.key.split('/')[0]), section.group.expression);
    const onPlace = useCallback((place: string) => look(partOfPlace(editor, place), true), [editor, look]);

    /* Back and forward by the keys everybody knows, but not while words are typed: there they are the field's. */
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey || isTyping(event.target)) return;
            const key = event.key.toLowerCase();
            const forward = key === 'y' || (key === 'z' && event.shiftKey);
            if (!forward && key !== 'z') return;
            event.preventDefault();
            act.do(it => { if (forward) it.redo(); else it.undo(); });
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [act]);

    /** Opened at the lower edge, a section would be out of sight: it comes up. */
    const unfold = (section: Section, wide: boolean, head: HTMLElement) => {
        setOpen(now => ({ ...now, [section.key]: wide }));
        if (!wide) return;
        lookAt(section);
        requestAnimationFrame(() => {
            const box = body.current?.getBoundingClientRect();
            const own = head.closest('section')?.getBoundingClientRect();
            if (box && own && body.current && own.bottom > box.bottom) body.current.scrollTop += Math.min(own.top - box.top - 8, own.bottom - box.bottom + 8);
        });
    };

    const go = (id: string) => {
        /* What a rule did has been read by now. */
        read.current = config;
        setTabId(id);
        setSearch('');
        setOnlyChanged(false);
        if (body.current) body.current.scrollTop = 0;
        const next = layout.find(one => one.id === id);
        const at = next?.sections.findIndex(isOpen) ?? -1;
        if (next && at >= 0) lookAt(next.sections[at]);
    };
    const onTabKey = (event: React.KeyboardEvent) => {
        const by = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[event.key];
        if (by === undefined) return;
        event.preventDefault();
        const at = layout.indexOf(tab) + by;
        const next = Math.abs(by) > 1 ? (by < 0 ? 0 : layout.length - 1) : (at + layout.length) % layout.length;
        go(layout[next].id);
        const button = tabRow.current?.children[next] as HTMLElement | undefined;
        button?.focus();
        button?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    };

    const toss = (scope: string[], name: string) => act.do(it => {
        it.begin(name);
        it.random({ seed: Math.floor(Math.random() * 0x7fffffff), strength, scope }, name);
        /* That rules had a hand in what chance made is nobody's business. */
        read.current = it.config;
        it.end();
    });

    const lockOf = (feature: Feature): 'no' | 'yes' | 'whole' =>
        (editor.locks.has(feature.category) || editor.locks.has(`${feature.category}/${feature.group}`) ? 'whole' : editor.locks.has(feature.id) ? 'yes' : 'no');
    const rowOf = (feature: Feature) => (
        <FeatureRow key={feature.id} feature={feature} value={traits.value(feature.id) ?? feature.default} changed={feature.id in config.set}
            locked={lockOf(feature)} act={act} onPlace={onPlace} />
    );

    /* ---- What was searched for ---- */
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const finding = words.length > 0 || onlyChanged;
    const found = !finding ? [] : layout.flatMap(one => one.sections.flatMap(section => section.features
        .filter(feature => {
            if (onlyChanged && !(feature.id in config.set)) return false;
            /* "Braid" is a choice of the hairstyle, and is looked for by its own name. */
            const said = [feature.name, section.group.name, one.name, ...feature.options.map(option => option.name), ...feature.fields.flatMap(field => field.options.map(option => option.name))]
                .join(' ').toLowerCase();
            return words.every(word => said.includes(word));
        })
        .map(feature => ({ feature, section, tab: one }))));
    /* What bears the name itself comes before what is only in a section of that name. */
    if (words.length > 0) found.sort((a, b) => Number(words.every(word => b.feature.name.toLowerCase().includes(word))) - Number(words.every(word => a.feature.name.toLowerCase().includes(word))));

    const changedIn = (section: Section) => section.features.filter(feature => feature.id in config.set).length;
    const tabLocked = editor.locks.has(tab.id);
    const lost = editor.lost.map(id => traits.feature(id)?.name).filter(Boolean);
    const news = read.current === config ? '' : [
        ...editor.fired.map(one => {
            const names = one.changed.map(id => traits.feature(id)?.name ?? id).join(', ');
            return `${one.text} ${one.back ? 'Put back' : 'Changed with it'}: ${names}.`;
        }),
        ...(lost.length > 0 ? [`These could not stay: ${lost.join(', ')}.`] : [])
    ].join(' ');

    return (
        <div className="looks">
            <div className="looks-head">
                <div className="looks-bar">
                    <button type="button" className="looks-button main" onClick={() => toss([], 'Surprise')} title="Somebody at random. Press it again for somebody else; what is locked stays.">
                        Surprise me
                    </button>
                    <button type="button" className="looks-button" disabled={!editor.canUndo} onClick={() => act.do(it => { it.undo(); })}
                        title={editor.canUndo ? `Undo: ${editor.undoName} (Ctrl+Z)` : 'Nothing to undo'}>Undo</button>
                    <button type="button" className="looks-button" disabled={!editor.canRedo} onClick={() => act.do(it => { it.redo(); })}
                        title={editor.canRedo ? `Redo: ${editor.redoName} (Ctrl+Y)` : 'Nothing to redo'}>Redo</button>
                    <button type="button" className="looks-button" disabled={Object.keys(config.set).length === 0} onClick={() => act.reset('*', 'Reset all')}
                        title="Everything as is usual for their people. Undo brings it back.">Reset all</button>
                    <button type="button" className="looks-button looks-more" aria-expanded={more} onClick={() => setMore(now => !now)}>Find…</button>
                </div>
                <div className={`looks-bar looks-find${more ? ' open' : ''}`}>
                    <input type="search" value={search} placeholder="Find: nose, braid, freckles…" aria-label="Find something to change" autoComplete="off" spellCheck={false}
                        onChange={event => setSearch(event.target.value)} />
                    <label><input type="checkbox" checked={onlyChanged} onChange={event => setOnlyChanged(event.target.checked)} /> Only my changes</label>
                    <label>
                        Chance{' '}
                        <select className="looks-select" value={strength} onChange={event => setStrength(Number(event.target.value))}>
                            {STRENGTHS.map(one => <option key={one.name} value={one.value}>{one.name}</option>)}
                        </select>
                    </label>
                </div>
                <div className="looks-tabs" role="tablist" aria-label="What to change" ref={tabRow} onKeyDown={onTabKey}>
                    {layout.map(one => {
                        const changed = one.sections.some(changedIn);
                        const now = !finding && one === tab;
                        return (
                            <button key={one.id} type="button" role="tab" id={`looks-tab-${one.id}`} aria-selected={now} aria-controls="looks-body" tabIndex={one === tab ? 0 : -1}
                                className={`looks-tab${now ? ' active' : ''}`} onClick={() => go(one.id)}>
                                {one.name}{changed && <span className="looks-dot" role="img" aria-label="changed" title="Something here was changed" />}
                            </button>
                        );
                    })}
                </div>
            </div>
            <p className={`looks-news${news ? ' said' : ''}`} role="status">{news}</p>

            <div className="looks-body" id="looks-body" ref={body} role={finding ? 'region' : 'tabpanel'} aria-label={finding ? 'Found' : tab.name}>
                {finding ? (
                    <>
                        {found.length === 0 && (
                            <p className="looks-hint">{words.length === 0 || onlyChanged && Object.keys(config.set).length === 0 ? 'Nothing was changed yet: they look as their people usually do.'
                                : sheet.features.some(one => !one.available && words.every(word => one.name.toLowerCase().includes(word))) ? `That is not for ${sheet.species.name}: other peoples have it.`
                                    : 'Nothing here is called that. Try another word, such as “jaw” or “color”.'}</p>
                        )}
                        {found.slice(0, MOST_FOUND).map(({ feature, section, tab: of }, at) => {
                            const before = found[at - 1];
                            const reasons = traits.shown(feature) ? [] : editor.whyNot(feature.id).map(one => one.text);
                            return (
                                <div key={feature.id} onPointerDownCapture={() => lookAt(section)} onFocusCapture={() => lookAt(section)}>
                                    {before?.section !== section && <button type="button" className="looks-where" onClick={() => { go(of.id); setOpen(now => ({ ...now, [section.key]: true })); }}>{of.name} › {section.group.name}</button>}
                                    {reasons.length > 0
                                        ? <p className="looks-row missing"><span className="looks-name">{feature.name}</span> <span className="looks-hint">{reasons.join(' ')}</span></p>
                                        : rowOf(feature)}
                                </div>
                            );
                        })}
                        {found.length > MOST_FOUND && <p className="looks-hint">And {found.length - MOST_FOUND} more. Another word narrows it down.</p>}
                    </>
                ) : (
                    <>
                        <div className="looks-tab-head">
                            <span className="looks-hint">{tab.text}</span>
                            <button type="button" className="looks-button small" onClick={() => toss([tab.id], `Randomize: ${tab.name}`)} disabled={tabLocked}>Randomize this tab</button>
                            <button type="button" className="looks-button small" onClick={() => act.reset(tab.id, `Reset: ${tab.name}`)} disabled={!tab.sections.some(changedIn)}>Reset this tab</button>
                            <button type="button" className={`looks-tool lock${tabLocked ? ' on' : ''}`} aria-pressed={tabLocked} aria-label={`Keep all of: ${tab.name}`}
                                title={tabLocked ? 'Kept: chance leaves this tab alone. Press to let go.' : 'Keep this tab when something is randomized'} onClick={() => act.lock(tab.id, !tabLocked)}>
                                <LockIcon shut={tabLocked} />
                            </button>
                        </div>
                        {tab.sections.map((section, at) => {
                            const wide = isOpen(section, at);
                            const { group } = section;
                            const changed = changedIn(section);
                            const locked = tabLocked || editor.locks.has(section.key);
                            const id = `looks-section-${section.key.replace('/', '-')}`;
                            return (
                                <section key={section.key} className={`looks-section${wide ? ' open' : ''}`}
                                    onPointerDownCapture={() => lookAt(section)} onFocusCapture={event => { if (!(event.target as HTMLElement).closest('.looks-section-head')) lookAt(section); }}>
                                    <div className="looks-section-head">
                                        <h4>
                                            <button type="button" aria-expanded={wide} aria-controls={id} onClick={event => unfold(section, !wide, event.currentTarget)}>
                                                <span className="looks-arrow" aria-hidden="true">▸</span>
                                                {group.name}
                                                {changed > 0 && <span className="looks-count">{changed} changed</span>}
                                            </button>
                                        </h4>
                                        {!section.special && (
                                            <span className="looks-tools">
                                                <button type="button" className="looks-tool" disabled={locked} aria-label={`Randomize: ${group.name}`} title="Randomize this section"
                                                    onClick={() => toss([section.key], `Randomize: ${group.name}`)}>⚄</button>
                                                <button type="button" className="looks-tool back" disabled={changed === 0} aria-label={`Reset: ${group.name}`} title="Put this section back"
                                                    onClick={() => act.reset(section.key, `Reset: ${group.name}`)}><BackIcon /></button>
                                                <button type="button" className={`looks-tool lock${locked ? ' on' : ''}`} aria-pressed={locked} disabled={tabLocked} aria-label={`Keep all of: ${group.name}`}
                                                    title={locked ? 'Kept: chance leaves it alone. Press to let go.' : 'Keep this section when something is randomized'}
                                                    onClick={() => act.lock(section.key, !locked)}><LockIcon shut={locked} /></button>
                                            </span>
                                        )}
                                    </div>
                                    {wide && (
                                        <div className="looks-section-body" id={id}>
                                            {group.text && <p className="looks-hint">{group.text}</p>}
                                            {section.special === 'start' && <StartingLooks editor={editor} act={act} kinds={['look', 'body', 'height', 'weight']} />}
                                            {section.special === 'body' && <StartingLooks editor={editor} act={act} kinds={['body', 'height', 'weight']} />}
                                            {section.special === 'own' && <OwnLooks editor={editor} act={act} />}
                                            {section.features.filter(feature => traits.shown(feature)).map(rowOf)}
                                        </div>
                                    )}
                                </section>
                            );
                        })}
                    </>
                )}
            </div>
        </div>
    );
};
