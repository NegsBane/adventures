/**
 * What the sliders of the appearance say, in words for players.
 *
 * Most of the catalog's sliders go from -1 to 1 or from 0 to 1, which means nothing to anybody. So
 * the usual is called that, an end is called by its name where it has one, and in between there is
 * how far it is from the usual.
 */

import { Feature, shareOf } from '../../../shared/customization';

const feet = (cm: number): string => {
    const inches = Math.round(cm / 2.54);
    return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
};

const signed = (share: number): string => {
    const whole = Math.round(share * 100);
    return whole > 0 ? `+${whole}` : whole < 0 ? `−${-whole}` : 'Usual';
};

export interface Said {
    text: string;
    /** The same in other units, for whoever thinks in them. */
    also?: string;
}

export const sliderWords = (feature: Feature, value: number): Said => {
    switch (feature.unit) {
        case 'cm': return { text: `${Math.round(value)} cm`, also: feet(value) };
        case 'kg': return { text: `${Math.round(value)} kg`, also: `${Math.round(value * 2.20462)} lb` };
        case '°': return { text: `${Math.round(value)}°` };
        case '': break;
        default: return { text: `${Math.round(value)} ${feature.unit}` };
    }
    if (value <= feature.min && feature.low) return { text: feature.low };
    if (value >= feature.max && feature.high) return { text: feature.high };
    /* A factor, such as the size of a tattoo. */
    if (feature.min > 0) return { text: `${Math.round(value * 100)}%` };
    if (feature.min < 0) return { text: signed(shareOf(feature, value)) };
    if (value === 0) return { text: 'None' };
    return { text: value === feature.default ? 'Usual' : `${Math.round(value / feature.max * 100)}%` };
};

/** How fine a slider is, where the catalog leaves it open: a hundred steps feel smooth, and arrow keys still get somewhere. */
export const stepOf = (feature: Feature): number => (feature.step > 0 ? feature.step : (feature.max - feature.min) / (feature.min < 0 ? 200 : 100));
