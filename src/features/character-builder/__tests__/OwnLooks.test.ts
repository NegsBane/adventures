/** The looks a player keeps and sends to friends (`utils/OwnLooks.ts`): what is stored, and what gets in from outside. */

import { Editor, toCode } from '../../../shared/customization';
import { isSettingKey } from '../../backup/utils/Vault';
import { adjustment } from '../../../test/looks';
import { customization } from '../data/Customization';
import { configOf } from '../utils/Appearances';
import { keepLooks, lookFrom, lookFromText, ownLooks, textOf, wearLook } from '../utils/OwnLooks';

const editorOf = (raceId: string, sex: 'female' | 'male', set: Record<string, number | string | boolean>, seed = 7) =>
    new Editor(customization(), configOf({ raceId, sex }, { v: 1, seed, set }));

const stored = new Map<string, string>();
beforeEach(() => {
    stored.clear();
    (window.localStorage.getItem as jest.Mock).mockImplementation((key: string) => stored.get(key) ?? null);
    (window.localStorage.setItem as jest.Mock).mockImplementation((key: string, value: string) => { stored.set(key, value); });
});
afterAll(() => {
    (['getItem', 'setItem'] as const).forEach(name => (window.localStorage[name] as jest.Mock).mockReset());
});

describe('looks of one\'s own', () => {
    it('are kept where a backup takes them along, and come back as they were', () => {
        const look = lookFrom(editorOf('elf', 'female', { 'body.height': 187, 'hair.color': '#c45a26' }), 'Ash');
        expect(keepLooks([look])).toBe(true);
        expect([...stored.keys()].every(isSettingKey)).toBe(true);
        expect(ownLooks()).toEqual([look]);
        expect(look).toMatchObject({ name: 'Ash', raceId: 'elf', sex: 'female', scope: '*', seed: 7 });
    });

    it('are worn whole, as one step, by anybody', () => {
        const look = lookFrom(editorOf('elf', 'female', { 'body.height': adjustment('elf', 'female', 'body.height').max, 'hair.color': '#c45a26', 'face.earStyle': 'leaf' }), 'Ash');
        const other = editorOf('dwarf', 'male', { 'hair.beard': 'full' }, 3);
        wearLook(other, look);
        expect(other.config).toMatchObject({ species: 'dwarf', seed: 7, set: { 'body.height': adjustment('dwarf', 'male', 'body.height').max, 'hair.color': '#c45a26' } });
        expect(other.config.set['hair.beard']).toBeUndefined();
        expect(other.config.set['face.earStyle']).toBeUndefined();
        other.undo();
        expect(other.config).toMatchObject({ seed: 3, set: { 'hair.beard': 'full' } });
        expect(other.canUndo).toBe(false);
    });

    it('can be one tab only, and leave the rest alone', () => {
        const look = lookFrom(editorOf('human', 'female', { 'body.height': 180, 'hair.color': '#c45a26' }), 'Red', 'hair');
        expect(look.set).toEqual({ 'hair.color': '#c45a26' });
        const other = editorOf('human', 'female', { 'body.height': 150, 'hair.style': 'bob' }, 3);
        wearLook(other, look);
        expect(other.config).toMatchObject({ seed: 3, set: { 'body.height': 150, 'hair.color': '#c45a26' } });
        expect(other.config.set['hair.style']).toBeUndefined();
    });

    it('go to a friend as text, also through a mail that breaks its lines', () => {
        const look = lookFrom(editorOf('orc', 'male', { 'body.weight': 180, 'eyes.tusks': 'huge' }), 'Big Grul');
        const text = textOf(look);
        const got = lookFromText(`\n${text.replace(/(.{60})/g, '$1\r\n')}  `)!;
        expect({ ...got, id: '' }).toEqual({ ...look, id: '' });
        expect(got.id).not.toBe(look.id);
    });

    it('are refused where something is missing, and cleaned of what does not belong', () => {
        expect(lookFromText('hello')).toBeNull();
        expect(lookFromText(textOf(lookFrom(editorOf('orc', 'male', {}), 'x')).slice(0, -3))).toBeNull();
        expect(lookFromText(toCode({ set: 5 }))).toBeNull();
        const got = lookFromText(toCode({
            name: ' <b>Eve\u0000\n</b> ', scope: '"><x', raceId: 'a b', seed: 'x',
            set: { 'hair.color': '#c45a26', 'hair.style': '"/><script>', 'body.height': { share: 0.5, more: 1 }, 'body.weight': { share: 'x' }, '__proto__x y': 1 }
        }))!;
        expect(got).toMatchObject({ name: '<b>Eve </b>', scope: '*', raceId: '', seed: 1 });
        expect(got.set).toEqual({ 'hair.color': '#c45a26', 'body.height': { share: 0.5 } });
    });

    it('are none where the storage holds nonsense, and say when there is no room', () => {
        stored.set('adventures.looks', '{"a":1}');
        expect(ownLooks()).toEqual([]);
        stored.set('adventures.looks', 'not json');
        expect(ownLooks()).toEqual([]);
        const look = lookFrom(editorOf('orc', 'male', {}), 'x');
        expect(keepLooks(Array.from({ length: 61 }, () => look))).toBe(false);
        (window.localStorage.setItem as jest.Mock).mockImplementation(() => { throw new Error('full'); });
        expect(keepLooks([look])).toBe(false);
    });
});
