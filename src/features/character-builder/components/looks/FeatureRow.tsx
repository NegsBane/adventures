/**
 * One adjustment: its name, its control, and what can be done with it — put it back, keep it from
 * chance. Drawn again only when its own value changes: a tab has up to eighty of them, and a slider
 * under a finger changes sixty times a second.
 */

import React, { memo } from 'react';
import { Feature, Layer, Setting } from '../../../../shared/customization';
import { Choice, Color, Slider, Switch } from './Controls';
import { LayerList } from './LayerList';
import { Act } from './useLooks';

export const LockIcon: React.FC<{ shut: boolean }> = ({ shut }) => (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <rect x="3" y="7" width="10" height="7" rx="1.5" fill={shut ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" />
        <path d={shut ? 'M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2' : 'M5.2 7V4.6a2.8 2.8 0 0 1 5.4-1'} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
);

export const BackIcon: React.FC = () => (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path d="M3.2 6.2A5.2 5.2 0 1 1 2.8 9.4M3 2.6v3.8h3.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

interface FeatureRowProps {
    feature: Feature;
    value: Setting;
    changed: boolean;
    /** `whole`: its section or its tab is locked, so it cannot be unlocked by itself. */
    locked: 'no' | 'yes' | 'whole';
    act: Act;
    /** What a layer lies on: the camera goes there. */
    onPlace: (place: string) => void;
}

export const FeatureRow = memo<FeatureRowProps>(({ feature, value, changed, locked, act, onPlace }) => {
    const { id, name } = feature;
    const reset = () => act.reset(id, name);
    return (
        <div className={`looks-row kind-${feature.kind}${changed ? ' changed' : ''}`} data-feature={id}>
            <span className="looks-name">
                {name}
                {feature.text && <span className="looks-hint">{feature.text}</span>}
            </span>
            <span className="looks-control">
                {feature.kind === 'slider' && (
                    <Slider feature={feature} value={value as number} label={name} onChange={next => act.set(id, next)}
                        onHold={act.hold} onRest={act.rest} onReset={reset} />
                )}
                {feature.kind === 'choice' && <Choice feature={feature} value={value as string} label={name} onChange={next => act.set(id, next)} />}
                {feature.kind === 'color' && <Color feature={feature} value={value as string} label={name} onChange={next => act.set(id, next)} />}
                {feature.kind === 'toggle' && <Switch feature={feature} value={value as boolean} label={name} onChange={next => act.set(id, next)} />}
                {feature.kind === 'layers' && <LayerList feature={feature} layers={value as Layer[]} act={act} onPlace={onPlace} />}
            </span>
            <span className="looks-tools">
                <button type="button" className="looks-tool back" onClick={reset} disabled={!changed} aria-label={`Put back: ${name}`} title="Put back as usual"><BackIcon /></button>
                <button type="button" className={`looks-tool lock${locked === 'no' ? '' : ' on'}`} aria-pressed={locked !== 'no'} disabled={locked === 'whole'}
                    onClick={() => act.lock(id, locked === 'no')} aria-label={`Keep: ${name}`}
                    title={locked === 'whole' ? 'Its section is kept' : locked === 'yes' ? 'Kept: chance leaves it alone. Press to let go.' : 'Keep it when something is randomized'}>
                    <LockIcon shut={locked !== 'no'} />
                </button>
            </span>
        </div>
    );
});
FeatureRow.displayName = 'FeatureRow';
