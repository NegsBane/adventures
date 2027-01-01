/**
 * The character creator, played through: straight on with *Next* and nothing else, a ready-made
 * character, a surprise, step by step with choices of one's own, back and forward, by the row of
 * steps, with a name left out, and left half-way and come back to.
 */

import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { CharacterCreator } from '../components/CharacterCreator';
import { CharacterStorage } from '../utils/CharacterStorage';
import { RACES } from '../data/Races';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { READY_MADE } from '../data/ReadyMade';
import { namesFor } from '../data/Names';
import { STEPS, suitedTo } from '../utils/Creation';
import { Character } from '../types/Character';

/* Whether the live world can be shown is the live world's to find out; here it is as the test says. */
const world = { live: false };
jest.mock('../../live-world/hooks/useLiveWorld', () => ({ useLiveWorld: () => world }));
/* And the figure in it is the engine's to draw: here it only says whom it was given. */
jest.mock('../../live-world/components/LiveFigure', () => ({
    LiveFigure: ({ character }: { character: Character }) => (
        <div data-testid="live-figure">{character.race.name} {character.characterClass.name} {character.sex}</div>
    )
}));

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const next = () => button('Next');
const title = () => screen.getByRole('heading', { level: 3 }).textContent;
const nameField = () => screen.getByLabelText('Name') as HTMLInputElement;
const pick = (group: string, name: string) => fireEvent.click(within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: new RegExp(`^${name}`) }));
const chosen = (group: string) => (within(screen.getByRole('radiogroup', { name: group })).getAllByRole('radio') as HTMLInputElement[]).filter(one => one.checked);

const open = () => {
    const save = jest.spyOn(CharacterStorage, 'saveCharacter').mockResolvedValue(undefined as never);
    const onCharacterCreated = jest.fn();
    const onClose = jest.fn();
    const view = render(<CharacterCreator onCharacterCreated={onCharacterCreated} onClose={onClose} />);
    return { save, onCharacterCreated, onClose, view };
};

/* The tests' storage remembers nothing by itself (`test/setup.ts`): here it does. */
const stored = new Map<string, string>();
beforeEach(() => {
    jest.restoreAllMocks();
    world.live = false;
    stored.clear();
    (window.localStorage.getItem as jest.Mock).mockImplementation((key: string) => stored.get(key) ?? null);
    (window.localStorage.setItem as jest.Mock).mockImplementation((key: string, value: string) => { stored.set(key, value); });
    (window.localStorage.removeItem as jest.Mock).mockImplementation((key: string) => { stored.delete(key); });
});
afterAll(() => {
    (['getItem', 'setItem', 'removeItem'] as const).forEach(name => (window.localStorage[name] as jest.Mock).mockReset());
});

describe('the character creator', () => {
    it('lets somebody who only wants to play go straight through: a name, then Next until it is done', async () => {
        const { save, onCharacterCreated, onClose } = open();

        expect(button('Previous').disabled).toBe(true);
        expect(next().disabled).toBe(false);
        fireEvent.change(nameField(), { target: { value: 'Wilmot' } });

        /* Every step has an answer already: Next is never held. */
        for (let step = 1; step < STEPS.length; step++) {
            expect(next().disabled).toBe(false);
            fireEvent.click(next());
        }
        expect(title()).toBe('Is this who you will be?');
        fireEvent.click(button('Create Character'));

        await waitFor(() => expect(onCharacterCreated).toHaveBeenCalledTimes(1));
        const made = onCharacterCreated.mock.calls[0][0];
        expect(made).toMatchObject({ name: 'Wilmot', controlType: 'user', sex: 'female' });
        expect(made.race.id).toBe(RACES[0].id);
        expect(made.characterClass.id).toBe(CLASSES[0].id);
        expect(made.avatar.imageData).toBeTruthy();
        expect(save).toHaveBeenCalledWith(made);
        expect(onClose).toHaveBeenCalled();
    });

    it('makes a ready-made character in three presses, with a name that suits them', async () => {
        const { onCharacterCreated } = open();
        const ready = READY_MADE[1];

        fireEvent.click(button(new RegExp(ready.title)));
        expect(title()).toBe('Is this who you will be?');
        expect(namesFor(ready.raceId, ready.sex)).toContain(nameField().value);
        expect(screen.getByText(/We suggested a name/)).toBeTruthy();
        fireEvent.click(button('Create Character'));

        await waitFor(() => expect(onCharacterCreated).toHaveBeenCalledTimes(1));
        const made = onCharacterCreated.mock.calls[0][0];
        expect(made.race.id).toBe(ready.raceId);
        expect(made.characterClass.id).toBe(ready.classId);
        expect(made.profession.id).toBe(ready.professionId);
        expect(made.background.id).toBe(ready.backgroundId);
        expect(made.sex).toBe(ready.sex);
    });

    it('surprises with somebody whole, under the name that was typed', async () => {
        const { onCharacterCreated } = open();
        fireEvent.change(nameField(), { target: { value: 'Wren' } });
        fireEvent.click(button('Surprise me'));
        expect(title()).toBe('Is this who you will be?');
        expect(nameField().value).toBe('Wren');
        fireEvent.click(button('Create Character'));
        await waitFor(() => expect(onCharacterCreated).toHaveBeenCalledTimes(1));
        expect(onCharacterCreated.mock.calls[0][0].name).toBe('Wren');
    });

    it('makes what was chosen step by step, keeps it going back and forward, and sums it up', async () => {
        const { onCharacterCreated } = open();
        fireEvent.change(nameField(), { target: { value: 'Wren' } });
        fireEvent.click(next());

        /* A race: one is taken already, and another can be. */
        expect(title()).toBe('Choose a race');
        expect(chosen('Race')).toHaveLength(1);
        const race = RACES[1];
        pick('Race', race.name);
        fireEvent.click(next());

        /* Back a step, and forward again, keeping what was chosen. */
        fireEvent.click(button('Previous'));
        expect(title()).toBe('Choose a race');
        expect(chosen('Race')[0].closest('label')!.textContent).toContain(race.name);
        fireEvent.click(next());

        /* Their looks: good as they are. */
        expect(title()).toBe('Choose their looks');
        fireEvent.click(next());

        /* A class brings the profession and the background that suit it. */
        expect(title()).toBe('Choose a class');
        const characterClass = CLASSES[2];
        pick('Class', characterClass.name);
        fireEvent.click(next());
        expect(title()).toBe('Choose a profession');
        const suited = suitedTo(characterClass.id);
        expect(chosen('Profession')[0].closest('label')!.textContent).toContain(PROFESSIONS.find(one => one.id === suited.professionId)!.name);
        expect(screen.getByText(`Suits a ${characterClass.name}`)).toBeTruthy();

        /* One's own profession, and one's own background. */
        const profession = PROFESSIONS[8];
        pick('Profession', profession.name);
        fireEvent.click(next());
        expect(title()).toBe('Choose a background');
        const background = BACKGROUNDS[0];
        pick('Background', background.name);
        fireEvent.click(next());

        /* The review names all four, and each can be changed from there. */
        expect(title()).toBe('Is this who you will be?');
        [race.name, characterClass.name, profession.name, background.name].forEach(name =>
            expect(screen.getAllByText(name).length).toBeGreaterThan(0));
        fireEvent.click(button('Change the class'));
        expect(title()).toBe('Choose a class');
        fireEvent.click(button(/Review/));

        /* The figure is chosen beside every step. */
        fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Figure' })).getByRole('radio', { name: 'Male' }));
        fireEvent.click(button('Create Character'));

        await waitFor(() => expect(onCharacterCreated).toHaveBeenCalledTimes(1));
        const made = onCharacterCreated.mock.calls[0][0];
        expect(made).toMatchObject({ name: 'Wren', sex: 'male' });
        expect(made.race.id).toBe(race.id);
        expect(made.characterClass.id).toBe(characterClass.id);
        expect(made.profession.id).toBe(profession.id);
        expect(made.background.id).toBe(background.id);
    });

    it('shows the character from the first moment, and changes them with every choice', () => {
        open();
        const preview = screen.getByRole('complementary', { name: 'Your character so far' });
        expect(within(preview).getByText('Human Fighter')).toBeTruthy();
        expect(within(preview).getByText('No name yet')).toBeTruthy();
        const health = () => Number(within(preview).getByText('Health').parentElement!.querySelector('strong')!.textContent);
        const before = health();
        expect(before).toBeGreaterThan(0);

        fireEvent.change(nameField(), { target: { value: 'Pim' } });
        expect(within(preview).getByText('Pim')).toBeTruthy();
        fireEvent.click(button(/Class/));
        pick('Class', 'Wizard');
        expect(within(preview).getByText('Human Wizard')).toBeTruthy();
        expect(health()).toBeLessThan(before);
    });

    it('shows them as they will look in the world where the live world can be shown, and as a flat figure elsewhere', () => {
        const flat = open();
        expect(screen.queryByTestId('live-figure')).toBeNull();
        expect(flat.view.container.querySelector('.creator-preview-flat .character-figure')).not.toBeNull();
        flat.view.unmount();

        world.live = true;
        open();
        expect(screen.getByTestId('live-figure').textContent).toBe('Human Fighter female');
        fireEvent.click(button(/Race/));
        pick('Race', 'Orc');
        fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Figure' })).getByRole('radio', { name: 'Male' }));
        expect(screen.getByTestId('live-figure').textContent).toBe('Orc Fighter male');
    });

    it('suggests a name where none was given, and another on request', () => {
        open();
        fireEvent.click(button(/Review/));
        const first = nameField().value;
        expect(namesFor(RACES[0].id, 'female')).toContain(first);
        fireEvent.click(button('Suggest a name'));
        expect(nameField().value).not.toBe(first);
        expect(namesFor(RACES[0].id, 'female')).toContain(nameField().value);
    });

    it('says plainly what is missing when the name was taken out again, and makes nobody', async () => {
        const { onCharacterCreated, save } = open();
        fireEvent.click(button(/Review/));
        fireEvent.change(nameField(), { target: { value: '  ' } });
        fireEvent.click(button('Create Character'));
        expect(screen.getByRole('alert').textContent).toMatch(/need a name/);
        expect(nameField().getAttribute('aria-invalid')).toBe('true');
        expect(save).not.toHaveBeenCalled();
        expect(onCharacterCreated).not.toHaveBeenCalled();

        /* Typing takes the complaint away. */
        fireEvent.change(nameField(), { target: { value: 'Wren' } });
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('says so when they could not be saved, and can try again', async () => {
        const { onCharacterCreated, onClose } = open();
        const save = jest.spyOn(CharacterStorage, 'saveCharacter').mockRejectedValueOnce(new Error('full'));
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        fireEvent.click(button(/Review/));
        fireEvent.click(button('Create Character'));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/could not be saved/));
        expect(onCharacterCreated).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();

        save.mockResolvedValue(undefined as never);
        fireEvent.click(button('Create Character'));
        await waitFor(() => expect(onCharacterCreated).toHaveBeenCalledTimes(1));
    });

    /* Players make their own characters: no choice of who controls them, and only playable races. */
    it('offers only playable races, and no choice of who controls them', () => {
        open();
        expect(screen.queryByText(/Control Type|AI Controlled|Monster/)).toBeNull();
        fireEvent.click(next());
        const offered = within(screen.getByRole('radiogroup', { name: 'Race' })).getAllByRole('radio')
            .map(radio => radio.closest('label')!.querySelector('.creator-option-name')!.textContent);
        expect(offered.sort()).toEqual(RACES.map(race => race.name).sort());
    });

    it('keeps what was begun when it is closed, and offers to begin afresh', () => {
        const { onClose, onCharacterCreated, view } = open();
        fireEvent.change(nameField(), { target: { value: 'Hild' } });
        fireEvent.click(next());
        pick('Race', 'Dwarf');
        fireEvent.click(button('Close'));
        expect(onClose).toHaveBeenCalled();
        expect(onCharacterCreated).not.toHaveBeenCalled();
        view.unmount();

        open();
        expect(title()).toBe('Choose a race');
        expect(screen.getByText(/the character you had begun/)).toBeTruthy();
        expect(chosen('Race')[0].closest('label')!.textContent).toContain('Dwarf');

        fireEvent.click(button('Start afresh'));
        expect(title()).toBe('Who will you be?');
        expect(nameField().value).toBe('');
        expect(screen.queryByText(/the character you had begun/)).toBeNull();
    });

    it('keeps nothing of a creator that was only opened, or of a character that was made', async () => {
        const first = open();
        first.view.unmount();
        const second = open();
        expect(screen.queryByText(/the character you had begun/)).toBeNull();

        fireEvent.click(button(new RegExp(READY_MADE[0].title)));
        fireEvent.click(button('Create Character'));
        await waitFor(() => expect(second.onCharacterCreated).toHaveBeenCalled());
        second.view.unmount();
        open();
        expect(title()).toBe('Who will you be?');
        expect(screen.queryByText(/the character you had begun/)).toBeNull();
    });

    it('is a dialog that says which step it is on, and closes with Escape', () => {
        const { onClose } = open();
        const dialog = screen.getByRole('dialog', { name: 'Create your character' });
        expect(dialog.getAttribute('aria-modal')).toBe('true');
        expect(screen.getByRole('status').textContent).toBe(`Step 1 of ${STEPS.length}: Start`);
        fireEvent.click(next());
        expect(screen.getByRole('status').textContent).toBe(`Step 2 of ${STEPS.length}: Race`);
        expect(button(/Race/).getAttribute('aria-current')).toBe('step');
        expect(document.activeElement).toBe(screen.getByRole('heading', { level: 3 }));
        fireEvent.keyDown(dialog, { key: 'Escape' });
        expect(onClose).toHaveBeenCalled();
    });
});
