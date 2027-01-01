/**
 * The controls that the appearance is changed with, one for each kind of adjustment in the catalog:
 * a slider, a choice, a color, a switch. They know nothing about what they change: the name, the
 * range and the choices come from the catalog, and the fields of a tattoo use the same ones.
 */

import React, { useEffect, useId, useState } from 'react';
import { Feature, Option, Single } from '../../../../shared/customization';
import { sliderWords, stepOf } from '../../utils/LookWords';

interface ControlProps<T extends Single> {
    feature: Feature;
    value: T;
    label: string;
    onChange: (value: T) => void;
}

interface SliderProps extends ControlProps<number> {
    onHold: () => void;
    onRest: () => void;
    onReset: () => void;
}

export const Slider: React.FC<SliderProps> = ({ feature, value, label, onChange, onHold, onRest, onReset }) => {
    const said = sliderWords(feature, value);
    const usual = (Number(feature.default) - feature.min) / (feature.max - feature.min || 1);
    return (
        <span className="looks-slider" title={said.also}>
            <span className="looks-slider-line" style={{ '--usual': usual } as React.CSSProperties}>
                <input
                    type="range" aria-label={label} aria-valuetext={said.also ? `${said.text}, ${said.also}` : said.text}
                    min={feature.min} max={feature.max} step={stepOf(feature)} value={value}
                    onChange={event => onChange(Number(event.target.value))}
                    onPointerDown={onHold} onPointerUp={onRest} onPointerCancel={onRest} onKeyUp={onRest} onBlur={onRest}
                    onDoubleClick={onReset}
                />
                {(feature.low || feature.high) && (
                    <span className="looks-ends" aria-hidden="true"><span>{feature.low}</span><span>{feature.high}</span></span>
                )}
            </span>
            <output className="looks-value" aria-hidden="true">{said.text}</output>
        </span>
    );
};

/** More than this, and a list that opens is easier than a wall of buttons. */
const MOST_PILLS = 45;

/** What a kind of option is called over its part of a long list. */
const KINDS: Record<string, string> = {
    face: 'Face', head: 'Head and neck', torso: 'Body', arms: 'Arms', legs: 'Legs', mark: 'Marks', scar: 'Scars', tattoo: 'Pictures', tribal: 'Tribal',
    religious: 'Religious', cultural: 'Of the peoples', rune: 'Runes', pattern: 'Patterns', scarification: 'Raised', warPaint: 'War paint',
    facePaint: 'Face paint', facial: 'Of the peoples', own: 'Your own'
};

const byKind = (options: Option[]): Array<[string, Option[]]> => {
    const kinds = new Map<string, Option[]>();
    options.forEach(one => {
        const kind = KINDS[one.kind] ?? '';
        kinds.set(kind, [...(kinds.get(kind) ?? []), one]);
    });
    return [...kinds];
};

export const Choice: React.FC<ControlProps<string>> = ({ feature, value, label, onChange }) => {
    const group = useId();
    const kinds = byKind(feature.options);
    if (kinds.length > 1 || feature.options.length > MOST_PILLS) {
        return (
            <select className="looks-select" aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
                {kinds.map(([kind, options]) => {
                    const entries = options.map(one => <option key={one.id} value={one.id}>{one.name}</option>);
                    return kind ? <optgroup key={kind} label={kind}>{entries}</optgroup> : entries;
                })}
            </select>
        );
    }
    return (
        <span className={`looks-pills${feature.options.length > 9 ? ' many' : ''}`} role="radiogroup" aria-label={label}>
            {feature.options.map(one => (
                <label key={one.id} className={`looks-pill${one.id === value ? ' selected' : ''}`}>
                    <input type="radio" name={group} className="creator-hidden" checked={one.id === value} onChange={() => onChange(one.id)} />
                    {one.name}
                </label>
            ))}
        </span>
    );
};

export const Color: React.FC<ControlProps<string>> = ({ feature, value, label, onChange }) => {
    /* What is typed, until it is a whole color. */
    const [typed, setTyped] = useState(value);
    useEffect(() => { setTyped(value); }, [value]);
    const type = (text: string) => {
        const next = (text.startsWith('#') ? text : `#${text}`).slice(0, 7);
        setTyped(next);
        if (/^#[0-9a-f]{6}$/i.test(next)) onChange(next.toLowerCase());
    };
    return (
        <span className="looks-color" role="group" aria-label={label}>
            <span className="looks-color-own">
                <input type="color" value={value} aria-label={`${label}: any color`} title="Any color" onChange={event => onChange(event.target.value)} />
                <input type="text" value={typed} aria-label={`${label}: hex value`} spellCheck={false} autoComplete="off" maxLength={7}
                    aria-invalid={/^#[0-9a-f]{6}$/i.test(typed) ? undefined : true}
                    onChange={event => type(event.target.value)} onBlur={() => setTyped(value)} />
            </span>
            <span className="looks-swatches">
                {feature.swatches.map(one => (
                    <button key={one} type="button" className={`looks-swatch${one === value ? ' selected' : ''}`} style={{ background: one }}
                        aria-label={one} aria-pressed={one === value} title={one} onClick={() => onChange(one)} />
                ))}
            </span>
        </span>
    );
};

export const Switch: React.FC<ControlProps<boolean>> = ({ value, label, onChange }) => (
    <label className="looks-switch">
        <input type="checkbox" role="switch" aria-label={label} checked={value} onChange={event => onChange(event.target.checked)} />
        <span aria-hidden="true">{value ? 'Yes' : 'No'}</span>
    </label>
);
