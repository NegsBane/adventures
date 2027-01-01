/**
 * Marks that lie over each other: tattoos, scars, paint, piercings. A list with the topmost last, as
 * they were put on; one of them is open and has all its fields, the others are a line each.
 */

import React, { useRef, useState } from 'react';
import { Feature, Layer, Single, completeLayer, holdsInLayer } from '../../../../shared/customization';
import { PictureError, ownPicture } from '../../utils/OwnPicture';
import { Choice, Color, Slider, Switch } from './Controls';
import { Act } from './useLooks';

/** What the button that adds one says. */
const ADD: Record<string, string> = {
    'deco.tattoos': 'Add a tattoo', 'deco.paint': 'Add paint', 'deco.piercings': 'Add a piercing', 'skin.marks': 'Add a mark or a scar', 'makeup.paint': 'Add face paint'
};

interface LayerListProps {
    feature: Feature;
    layers: Layer[];
    act: Act;
    onPlace: (place: string) => void;
}

const wordOf = (feature: Feature, layer: Layer, id: string): string => {
    const field = feature.fields.find(one => one.id === id);
    const value = field && (layer[id] ?? field.default);
    return field?.options.find(one => one.id === value)?.name ?? '';
};

/** "Rose, left forearm" */
const titleOf = (feature: Feature, layer: Layer): string => {
    const [first, ...rest] = ['design', 'jewelry', 'place'].map(id => wordOf(feature, layer, id)).filter(Boolean);
    return [first, ...rest.map(word => word.charAt(0).toLowerCase() + word.slice(1))].join(', ');
};

const PictureField: React.FC<{ value: string; onPicture: (picture: string) => void }> = ({ value, onPicture }) => {
    const [problem, setProblem] = useState<string | null>(null);
    const input = useRef<HTMLInputElement>(null);
    const take = async (file: File | undefined) => {
        if (!file) return;
        setProblem(null);
        try {
            onPicture(await ownPicture(file));
        } catch (error) {
            setProblem(error instanceof PictureError ? error.message : 'This picture could not be used.');
        }
    };
    return (
        <span className="looks-picture">
            {value && <img src={value} alt="Your picture" />}
            <button type="button" className="looks-button" onClick={() => input.current?.click()}>{value ? 'Another picture' : 'Choose a picture'}</button>
            <input ref={input} type="file" accept="image/*" className="creator-hidden" tabIndex={-1} aria-label="A picture from this computer"
                onChange={event => { void take(event.target.files?.[0]); event.target.value = ''; }} />
            <span className="looks-hint">It is made small and stays on this computer, with the character. What is clear in it stays skin.</span>
            {problem && <span className="looks-problem" role="alert">{problem}</span>}
        </span>
    );
};

export const LayerList: React.FC<LayerListProps> = ({ feature, layers, act, onPlace }) => {
    const [open, setOpen] = useState(layers.length === 1 ? 0 : -1);
    const { id, fields } = feature;

    const show = (at: number, layer: Layer) => {
        setOpen(at);
        const place = fields.some(field => field.id === 'place') ? String(completeLayer(feature, layer).place) : '';
        if (place) onPlace(place);
    };
    const change = (at: number, field: string, value: Single) => {
        if (field === 'place') onPlace(String(value));
        act.layer(id, at, field, value);
    };
    const move = (at: number, to: number) => act.do(editor => {
        if (open === at) setOpen(to);
        else if (open === to) setOpen(at);
        editor.moveLayer(id, at, to);
    });

    return (
        <span className="looks-layers">
            {layers.length > 0 && (
                <ol>
                    {layers.map((layer, at) => {
                        const title = titleOf(feature, layer);
                        const whole = completeLayer(feature, layer);
                        return (
                            <li key={at} className={at === open ? 'open' : ''}>
                                <span className="looks-layer-head">
                                    <button type="button" className="looks-layer-name" aria-expanded={at === open} onClick={() => (at === open ? setOpen(-1) : show(at, layer))}>
                                        <span className="looks-layer-dot" style={{ background: typeof whole.color === 'string' ? whole.color : undefined }} aria-hidden="true" />
                                        {title}
                                    </button>
                                    <button type="button" className="looks-tool" disabled={at === 0} aria-label={`Move up in the list: ${title}`} title="Under the one before"
                                        onClick={() => move(at, at - 1)}>↑</button>
                                    <button type="button" className="looks-tool" disabled={at === layers.length - 1} aria-label={`Move down in the list: ${title}`} title="Over the next one"
                                        onClick={() => move(at, at + 1)}>↓</button>
                                    <button type="button" className="looks-tool" disabled={layers.length >= feature.most} aria-label={`One more like: ${title}`} title="One more like it"
                                        onClick={() => act.do(editor => show(editor.copyLayer(id, at), layer))}>⧉</button>
                                    <button type="button" className="looks-tool" aria-label={`Remove: ${title}`} title="Remove"
                                        onClick={() => act.do(editor => { setOpen(now => (now === at ? -1 : now > at ? now - 1 : now)); editor.removeLayer(id, at); })}>✕</button>
                                </span>
                                {at === open && (
                                    <span className="looks-layer-fields">
                                        {fields.filter(field => field.available && field.when.every(when => holdsInLayer(when, feature, whole))).map(field => {
                                            const value = whole[field.id];
                                            const set = (next: Single) => change(at, field.id, next);
                                            const label = `${field.name}: ${title}`;
                                            return (
                                                <span key={field.id} className={`looks-field kind-${field.kind}`}>
                                                    <span className="looks-name">{field.name}</span>
                                                    {field.kind === 'slider' && <Slider feature={field} value={value as number} label={label} onChange={set}
                                                        onHold={act.hold} onRest={act.rest} onReset={() => set(field.default as number)} />}
                                                    {field.kind === 'choice' && <Choice feature={field} value={value as string} label={label} onChange={set} />}
                                                    {field.kind === 'color' && <Color feature={field} value={value as string} label={label} onChange={set} />}
                                                    {field.kind === 'toggle' && <Switch feature={field} value={value as boolean} label={label} onChange={set} />}
                                                    {field.kind === 'picture' && <PictureField value={value as string} onPicture={set} />}
                                                </span>
                                            );
                                        })}
                                    </span>
                                )}
                            </li>
                        );
                    })}
                </ol>
            )}
            <button type="button" className="looks-button" disabled={layers.length >= feature.most} onClick={() => act.do(editor => show(editor.addLayer(id), {}))}>
                {layers.length >= feature.most ? `No more than ${feature.most}` : ADD[id] ?? 'Add one'}
            </button>
        </span>
    );
};
