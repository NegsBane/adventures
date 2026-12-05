/**
 * Every item has a picture of what it is, not a coloured square with its first letter on it.
 *
 * Two hundred items fell through every generator to that square (glass marbles were an orange
 * one with a G). They are drawn now (`ItemPictures.ts`); this keeps any item added later from
 * falling through unnoticed.
 */

import { ALL_ITEMS } from '../data';
import { ItemIconService } from '../utils/ItemIconService';
import { PICTURED_NAMES, pictureFor } from '../utils/ItemPictures';
import { withTiers } from '../utils/Tiers';

const svgOf = (src: string): string => atob(src.slice('data:image/svg+xml;base64,'.length));
/** A picture that is only a letter: one character of text, the item's first. */
const isLetterOnly = (name: string, src: string): boolean => {
    const letter = svgOf(src).match(/<text[^>]*>\s*([A-Za-z0-9])\s*<\/text>/);
    return letter !== null && letter[1].toUpperCase() === name.charAt(0).toUpperCase();
};

describe('item pictures', () => {
    it('draws every item as something, never a letter on a square', () => {
        const lettered = ALL_ITEMS
            /* A coin is drawn with its letter on its face, on purpose. */
            .filter(item => item.category !== 'Currency')
            .filter(item => {
                const src = ItemIconService.getItemIcon(item);
                return !src || (src.startsWith('data:image/svg+xml;base64,') && isLetterOnly(item.name, src));
            })
            .map(item => item.name);
        expect(lettered).toEqual([]);
    });

    it('draws only items the catalogue has, by exact name, each once', () => {
        const names = new Set(ALL_ITEMS.map(item => item.name));
        expect(PICTURED_NAMES.filter(name => !names.has(name))).toEqual([]);
        expect(new Set(PICTURED_NAMES).size).toBe(PICTURED_NAMES.length);
    });

    it('draws a finer copy as the plain one, and is valid markup', () => {
        const marbles = ALL_ITEMS.find(item => item.name === 'Glass marbles (for checking slopes)')!;
        const finer = withTiers(ALL_ITEMS).find(item => item.baseId === marbles.id && item.id !== marbles.id);
        if (finer) expect(pictureFor(finer.name)).toBe(pictureFor(marbles.name));
        PICTURED_NAMES.forEach(name => {
            const doc = new DOMParser().parseFromString(svgOf(pictureFor(name)!), 'image/svg+xml');
            expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
        });
    });
});
