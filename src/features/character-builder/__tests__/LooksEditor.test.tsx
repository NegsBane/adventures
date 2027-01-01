/**
 * Changing how somebody looks (`components/looks`): the tabs that build themselves from the catalog, each kind of
 * control, taking back, chance and what is kept from it, searching, looks of one's own, the way into the creator, and
 * the mirror.
 */

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Editor } from '../../../shared/customization';
import { adjustment, anotherColor } from '../../../test/looks';
import { customization } from '../data/Customization';
import { configOf } from '../utils/Appearances';
import { characterOf, firstDraft } from '../utils/Creation';
import { CharacterCreator } from '../components/CharacterCreator';
import { LooksEditor } from '../components/looks/LooksEditor';
import { Mirror } from '../components/looks/Mirror';
import { CharacterStorage } from '../utils/CharacterStorage';
import { Character } from '../types/Character';

const world = { live: true };
jest.mock('../../live-world/hooks/useLiveWorld', () => ({ useLiveWorld: () => world }));
jest.mock('../../live-world/components/LiveFigure', () => ({
    LiveFigure: ({ character, part, undressed }: { character: Character; part: string; undressed: boolean }) => (
        <div data-testid="live-figure">{JSON.stringify({ part, undressed, sex: character.sex, head: character.equipment.head ?? null, looks: character.appearance })}</div>
    )
}));

const editorOf = (raceId: string, sex: 'female' | 'male' = 'female', set = {}) =>
    new Editor(customization(), configOf({ raceId, sex }, { v: 1, seed: 1, set }));

const open = (editor: Editor) => {
    const onSight = jest.fn();
    render(<LooksEditor editor={editor} onSight={onSight} />);
    return onSight;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${name}`) }));
const section = (name: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}( ?\\d+ changed)?$`) }));
const slider = (name: string) => screen.getByRole('slider', { name }) as HTMLInputElement;
const drag = (name: string, ...values: number[]) => {
    fireEvent.pointerDown(slider(name));
    values.forEach(value => fireEvent.change(slider(name), { target: { value: String(value) } }));
    fireEvent.pointerUp(slider(name));
};

const tallest = (raceId: string, sex: 'female' | 'male') => adjustment(raceId, sex, 'body.height').max;
const brown = anotherColor('human', 'female', 'skin.tone');

const stored = new Map<string, string>();
beforeEach(() => {
    world.live = true;
    stored.clear();
    (window.localStorage.getItem as jest.Mock).mockImplementation((key: string) => stored.get(key) ?? null);
    (window.localStorage.setItem as jest.Mock).mockImplementation((key: string, value: string) => { stored.set(key, value); });
    (window.localStorage.removeItem as jest.Mock).mockImplementation((key: string) => { stored.delete(key); });
});
afterAll(() => {
    (['getItem', 'setItem', 'removeItem'] as const).forEach(name => (window.localStorage[name] as jest.Mock).mockReset());
});

describe('the tabs', () => {
    it('are those of the catalog, and only what this race can have', () => {
        open(editorOf('human'));
        const names = () => screen.getAllByRole('tab').map(one => one.textContent);
        expect(names()).toEqual(['General', 'Body', 'Face', 'Hair', 'Skin', 'Eyes and teeth', 'Cosmetics', 'Tattoos and piercings', 'Expressions']);
    });

    it('have one more for those with horns and tails', () => {
        const onSight = open(editorOf('fenhorn'));
        tab('Species');
        expect(screen.getByRole('radio', { name: 'Antlers' })).toBeTruthy();
        expect(onSight).toHaveBeenLastCalledWith({ part: 'head', expression: '', bare: true });
    });

    it('go by the arrow keys', () => {
        open(editorOf('human'));
        const first = screen.getByRole('tab', { name: 'General' });
        first.focus();
        fireEvent.keyDown(first, { key: 'ArrowRight' });
        expect(screen.getByRole('tab', { name: 'Body' }).getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Body' }));
        fireEvent.keyDown(document.activeElement!, { key: 'End' });
        expect(screen.getByRole('tab', { name: 'Expressions' }).getAttribute('aria-selected')).toBe('true');
    });

    it('only draw the sections that are open, and show what stands on something only when that is there', () => {
        open(editorOf('human', 'male'));
        tab('Hair');
        expect(screen.queryByRole('radiogroup', { name: 'Beard' })).toBeNull();
        section('Facial hair');
        expect(screen.queryByRole('slider', { name: 'Beard length' })).toBeNull();
        fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Beard' })).getByRole('radio', { name: 'Full' }));
        expect(slider('Beard length')).toBeTruthy();
    });

    it('send the camera to what is changed, with a grin for the teeth', () => {
        const onSight = open(editorOf('orc'));
        tab('Eyes and teeth');
        expect(onSight).toHaveBeenLastCalledWith({ part: 'eyes', expression: '', bare: false });
        section('Teeth');
        expect(onSight).toHaveBeenLastCalledWith({ part: 'mouth', expression: 'grin', bare: false });
        tab('Body');
        expect(onSight).toHaveBeenLastCalledWith({ part: 'body', expression: '', bare: true });
    });
});

describe('the controls', () => {
    it('say what a slider means: centimeters and feet, the usual, and how far from it', () => {
        const editor = editorOf('human');
        open(editor);
        tab('Body');
        section('Overall');
        expect(slider('Height').getAttribute('aria-valuetext')).toMatch(/^\d+ cm, \d ft \d+ in$/);
        expect(slider('Weight').getAttribute('aria-valuetext')).toMatch(/^\d+ kg, \d+ lb$/);
        expect(slider('Body fat').getAttribute('aria-valuetext')).toBe('Usual');
        drag('Body fat', 0.5);
        expect(slider('Body fat').getAttribute('aria-valuetext')).toBe('+50');
        drag('Overall build', -1);
        expect(slider('Overall build').getAttribute('aria-valuetext')).toBe(adjustment('human', 'female', 'body.build').low);
        fireEvent.doubleClick(slider('Body fat'));
        expect(editor.config.set).toEqual({ 'body.build': -1 });
        fireEvent.click(button('Put back: Overall build'));
        expect(editor.config.set).toEqual({});
    });

    it('take a color from the swatches, or as it is typed, but only a whole one', () => {
        const editor = editorOf('human');
        open(editor);
        tab('Skin');
        fireEvent.click(within(screen.getByRole('group', { name: 'Skin tone' })).getByRole('button', { name: brown }));
        expect(editor.config.set['skin.tone']).toBe(brown);
        const typed = screen.getByRole('textbox', { name: 'Skin tone: hex value' }) as HTMLInputElement;
        fireEvent.change(typed, { target: { value: '#ABC' } });
        expect(editor.config.set['skin.tone']).toBe(brown);
        expect(typed.getAttribute('aria-invalid')).toBe('true');
        fireEvent.change(typed, { target: { value: 'ABCDEF' } });
        expect(editor.config.set['skin.tone']).toBe('#abcdef');
    });

    it('lay tattoos over each other: add, change, copy, move and take away', () => {
        const editor = editorOf('human');
        const onSight = open(editor);
        tab('Tattoos and piercings');
        fireEvent.click(button('Add a tattoo'));
        fireEvent.change(screen.getByRole('combobox', { name: 'Design: Rose, chest' }), { target: { value: 'raven' } });
        fireEvent.change(screen.getByRole('combobox', { name: 'Place: Raven, chest' }), { target: { value: 'back' } });
        expect(onSight).toHaveBeenLastCalledWith({ part: 'back', expression: '', bare: true });
        fireEvent.click(button('One more like: Raven, whole back'));
        fireEvent.change(screen.getByRole('combobox', { name: 'Design: Raven, whole back' }), { target: { value: 'moon' } });
        const designs = () => (editor.config.set['deco.tattoos'] as Array<{ design?: string }>).map(one => one.design ?? 'rose');
        expect(designs()).toEqual(['raven', 'moon']);
        fireEvent.click(button('Move up in the list: Moon, whole back'));
        expect(designs()).toEqual(['moon', 'raven']);
        fireEvent.click(button('Remove: Raven, whole back'));
        expect(designs()).toEqual(['moon']);
        fireEvent.change(screen.getByRole('combobox', { name: 'Design: Moon, whole back' }), { target: { value: 'own' } });
        expect(button('Choose a picture')).toBeTruthy();
    });

    it('say what a rule has changed besides', () => {
        const editor = editorOf('cinderscale');
        open(editor);
        tab('Species');
        section('Hands and feet');
        fireEvent.click(screen.getByRole('radio', { name: 'Talons' }));
        expect(editor.config.set['species.legs']).toBe('animal');
        expect(screen.getByRole('status').textContent).toBe(`${customization().rules.find(one => one.id === 'talons')!.text} Changed with it: Legs.`);
        tab('Body');
        expect(screen.getByRole('status').textContent).toBe('');
    });
});

describe('taking back', () => {
    it('takes back a whole drag at once, by the button and by the keys', () => {
        const editor = editorOf('human');
        open(editor);
        tab('Body');
        section('Overall');
        drag('Height', 166, 170, 175, 180);
        drag('Weight', 80);
        fireEvent.click(button('Undo'));
        expect(editor.config.set).toEqual({ 'body.height': 180 });
        fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
        expect(editor.config.set).toEqual({});
        fireEvent.keyDown(document.body, { key: 'y', ctrlKey: true });
        fireEvent.keyDown(document.body, { key: 'Z', ctrlKey: true, shiftKey: true });
        expect(editor.config.set).toEqual({ 'body.height': 180, 'body.weight': 80 });
    });

    it('leaves the keys to a field in which somebody types', () => {
        const editor = editorOf('human', 'female');
        open(editor);
        act(() => { editor.set('body.height', 180); });
        fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'z', ctrlKey: true });
        expect(editor.config.set).toEqual({ 'body.height': 180 });
    });

    it('puts back a section, a tab, or all of them', () => {
        const editor = editorOf('human', 'female', { 'body.height': 180, 'body.hands': 1, 'hair.style': 'bob' });
        open(editor);
        tab('Body');
        fireEvent.click(button('Reset: Overall'));
        expect(editor.config.set).toEqual({ 'body.hands': 1, 'hair.style': 'bob' });
        fireEvent.click(button('Reset this tab'));
        expect(editor.config.set).toEqual({ 'hair.style': 'bob' });
        fireEvent.click(button('Reset all'));
        expect(editor.config.set).toEqual({});
        expect((button('Reset all') as HTMLButtonElement).disabled).toBe(true);
    });
});

describe('chance', () => {
    it('changes everything, a tab or a section, and leaves alone what is locked', () => {
        const editor = editorOf('human', 'female', { 'hair.style': 'bob' });
        open(editor);
        tab('Hair');
        fireEvent.click(button('Keep: Hairstyle'));
        fireEvent.click(button('Randomize this tab'));
        const made = Object.keys(editor.config.set);
        expect(made.length).toBeGreaterThan(3);
        expect(made.every(id => id.startsWith('hair.'))).toBe(true);
        expect(editor.config.set['hair.style']).toBe('bob');

        fireEvent.click(button('Keep all of: Hair'));
        const hair = JSON.stringify(Object.entries(editor.config.set));
        fireEvent.click(button('Surprise me'));
        expect(Object.keys(editor.config.set).some(id => id.startsWith('face.'))).toBe(true);
        expect(JSON.stringify(Object.entries(editor.config.set).filter(([id]) => id.startsWith('hair.')))).toBe(hair);
        /* One press, one step. */
        fireEvent.click(button('Undo'));
        expect(JSON.stringify(Object.entries(editor.config.set))).toBe(hair);
    });
});

describe('finding', () => {
    it('finds an adjustment by its name in any tab, and a choice by its own', () => {
        const editor = editorOf('human');
        open(editor);
        const search = (text: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } });
        search('nose len');
        fireEvent.change(slider('Nose length'), { target: { value: '0.5' } });
        expect(editor.config.set).toEqual({ 'face.noseLength': 0.5 });
        search('cornrows');
        expect(screen.getByRole('radio', { name: 'Cornrows' })).toBeTruthy();
        search('beard length');
        expect(screen.getByText(/Needs/)).toBeTruthy();
        search('wing size');
        expect(screen.getByText('That is not for Human: other peoples have it.')).toBeTruthy();
        search('spaceship');
        expect(screen.getByText(/Nothing here is called that/)).toBeTruthy();
    });

    it('shows only what was changed', () => {
        open(editorOf('human', 'female', { 'body.height': 180, 'hair.style': 'bob' }));
        fireEvent.click(screen.getByRole('checkbox', { name: 'Only my changes' }));
        expect(slider('Height')).toBeTruthy();
        expect(screen.getByRole('radiogroup', { name: 'Hairstyle' })).toBeTruthy();
        expect(screen.queryByRole('slider', { name: 'Weight' })).toBeNull();
    });
});

describe('starting points', () => {
    it('put on whole looks and bodies, and show which one is worn', () => {
        const editor = editorOf('dwarf', 'male');
        open(editor);
        const smith = button('Smith');
        fireEvent.click(smith);
        expect(smith.getAttribute('aria-pressed')).toBe('true');
        expect(editor.config.set['body.muscle']).toBeGreaterThan(0);
        expect(screen.queryByRole('button', { name: 'Willowy' })).toBeNull();
    });

    it('keep looks of one\'s own, wear them, rename them and delete them', () => {
        const editor = editorOf('human', 'female', { 'hair.style': 'bob' });
        open(editor);
        section('Your own looks');
        fireEvent.change(screen.getByRole('textbox', { name: 'Name for these looks' }), { target: { value: 'Mine' } });
        fireEvent.click(button('Keep these looks'));
        fireEvent.click(button('Reset all'));
        fireEvent.click(button(/^Mine/));
        expect(editor.config.set).toEqual({ 'hair.style': 'bob' });

        fireEvent.click(button('Rename Mine'));
        fireEvent.change(screen.getByRole('textbox', { name: 'New name for Mine' }), { target: { value: 'Yours' } });
        fireEvent.click(button('Rename'));
        expect(JSON.parse(stored.get('adventures.looks')!)[0].name).toBe('Yours');
        fireEvent.click(button('Delete Yours'));
        fireEvent.click(button('Delete it'));
        expect(JSON.parse(stored.get('adventures.looks')!)).toEqual([]);
    });

    it('say so when what a friend sent is not whole', () => {
        open(editorOf('human'));
        section('Your own looks');
        fireEvent.click(button('From a friend…'));
        fireEvent.change(screen.getByRole('textbox', { name: 'The text a friend sent you' }), { target: { value: 'NT1.abc.123' } });
        fireEvent.click(button('Use it'));
        expect(screen.getByRole('alert').textContent).toMatch(/not a look, or a part of it is missing/);
    });
});

describe('in the creator', () => {
    const shown = () => JSON.parse(screen.getByTestId('live-figure').textContent!);

    it('changes the figure beside it, goes along with the figure, and makes them so', async () => {
        jest.spyOn(CharacterStorage, 'saveCharacter').mockResolvedValue(undefined as never);
        const onCharacterCreated = jest.fn();
        render(<CharacterCreator onCharacterCreated={onCharacterCreated} onClose={jest.fn()} />);
        fireEvent.click(button(/Appearance/));
        tab('Hair');
        expect(shown()).toMatchObject({ part: 'head', undressed: false, head: null });
        fireEvent.click(screen.getByRole('radio', { name: 'Mohawk' }));
        tab('Body');
        section('Overall');
        drag('Height', tallest('human', 'female'));
        expect(shown()).toMatchObject({ part: 'body', undressed: true, looks: { set: { 'hair.style': 'mohawk', 'body.height': tallest('human', 'female') } } });
        fireEvent.click(screen.getByRole('checkbox', { name: 'Show their clothes' }));
        expect(shown().undressed).toBe(false);

        /* As a man they are as tall among men; and that can be taken back, too. */
        fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Figure' })).getByRole('radio', { name: 'Male' }));
        expect(shown()).toMatchObject({ sex: 'male', looks: { set: { 'body.height': tallest('human', 'male') } } });
        fireEvent.click(button('Undo'));
        expect(shown()).toMatchObject({ sex: 'female', looks: { set: { 'body.height': tallest('human', 'female') } } });

        /* Another step and back: what can be undone is still there. */
        fireEvent.click(button('Next'));
        fireEvent.click(button('Previous'));
        expect((button('Undo') as HTMLButtonElement).disabled).toBe(false);

        /* Of another people they begin anew, and take along what they can. */
        fireEvent.click(button(/Race/));
        fireEvent.click(screen.getByRole('radio', { name: /^Dwarf/ }));
        fireEvent.click(button('Next'));
        expect((button('Undo') as HTMLButtonElement).disabled).toBe(true);
        expect(shown().looks.set).toEqual({ 'hair.style': 'mohawk', 'body.height': tallest('dwarf', 'female') });

        fireEvent.click(button(/Review/));
        expect(screen.getAllByText('Their own').length).toBeGreaterThan(0);
        fireEvent.click(button('Create Character'));
        await waitFor(() => expect(onCharacterCreated).toHaveBeenCalled());
        expect(onCharacterCreated.mock.calls[0][0].appearance.set).toEqual({ 'hair.style': 'mohawk', 'body.height': tallest('dwarf', 'female') });
    });

    it('keeps the looks when it is closed in the middle of a drag', () => {
        const view = render(<CharacterCreator onCharacterCreated={jest.fn()} onClose={jest.fn()} />);
        fireEvent.click(button(/Appearance/));
        tab('Body');
        section('Overall');
        drag('Height', 180);
        view.unmount();
        expect(JSON.parse(stored.get('adventures.creator.draft')!).draft.appearance.set).toEqual({ 'body.height': 180 });
    });

    it('can all be done where the world is flat', () => {
        world.live = false;
        const view = render(<CharacterCreator onCharacterCreated={jest.fn()} onClose={jest.fn()} />);
        fireEvent.click(button(/Appearance/));
        tab('Skin');
        fireEvent.click(within(screen.getByRole('group', { name: 'Skin tone' })).getByRole('button', { name: brown }));
        expect(view.container.querySelector('.creator-preview-flat .character-figure')!.innerHTML).toContain(brown);
        expect(screen.queryByRole('checkbox', { name: 'Show their clothes' })).toBeNull();
    });
});

describe('the mirror', () => {
    const hero = () => ({ ...characterOf({ ...firstDraft(), name: 'Joan' }), id: 'joan' });

    it('saves what was changed, and nothing before', () => {
        const onSave = jest.fn();
        const onClose = jest.fn();
        const one = hero();
        render(<Mirror character={one} onSave={onSave} onClose={onClose} />);
        expect(screen.getByRole('dialog', { name: 'Joan at the mirror' })).toBeTruthy();
        fireEvent.click(button('Veteran'));
        expect(onSave).not.toHaveBeenCalled();
        fireEvent.click(button('Save'));
        expect(onSave).toHaveBeenCalledTimes(1);
        const saved = onSave.mock.calls[0][0] as Character;
        expect(Object.keys(saved.appearance!.set).length).toBeGreaterThan(1);
        expect({ ...saved, appearance: null }).toEqual({ ...one, appearance: null });
        expect(onClose).toHaveBeenCalled();
    });

    it('asks before it throws changes away, and only then', () => {
        const onClose = jest.fn();
        const view = render(<Mirror character={hero()} onSave={jest.fn()} onClose={onClose} />);
        fireEvent.click(button('Tall'));
        fireEvent.keyDown(document.body, { key: 'Escape' });
        expect(onClose).not.toHaveBeenCalled();
        fireEvent.click(button('Keep changing'));
        fireEvent.click(button('Cancel'));
        fireEvent.click(button('Leave'));
        expect(onClose).toHaveBeenCalledTimes(1);
        view.unmount();

        render(<Mirror character={hero()} onSave={jest.fn()} onClose={onClose} />);
        fireEvent.click(button('Cancel'));
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('takes whoever was made before there was a choice as they always looked', () => {
        const old: Character = { ...hero(), appearance: undefined };
        render(<Mirror character={old} onSave={jest.fn()} onClose={jest.fn()} />);
        const { looks } = JSON.parse(screen.getByTestId('live-figure').textContent!);
        expect(looks.set).toEqual({});
        expect(looks.seed).toBeGreaterThan(1);
    });
});
