/**
 * The character creator, played through: a name and who controls them, a race, a class, a
 * profession, a background and a figure, each step held until it is answered, a step back and
 * forward again, and the character made, saved and handed back.
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CharacterCreator } from '../components/CharacterCreator';
import { CharacterStorage } from '../utils/CharacterStorage';
import { RACES } from '../data/Races';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';

const next = () => screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement;
const choose = (name: string) => fireEvent.click(screen.getByRole('heading', { name, level: 4 }));

describe('the character creator', () => {
    it('makes a character step by step, and hands it back saved', async () => {
        const save = jest.spyOn(CharacterStorage, 'saveCharacter').mockResolvedValue(undefined as never);
        const onCharacterCreated = jest.fn();
        const onClose = jest.fn();
        render(<CharacterCreator onCharacterCreated={onCharacterCreated} onClose={onClose} />);

        /* 1: a name, and who controls them. Nothing goes on without a name. */
        expect((screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(true);
        expect(next().disabled).toBe(true);
        fireEvent.change(screen.getByPlaceholderText('Enter character name'), { target: { value: 'Wren' } });
        fireEvent.click(screen.getByRole('radio', { name: /AI Controlled/ }));
        expect((screen.getByRole('radio', { name: /AI Controlled/ }) as HTMLInputElement).checked).toBe(true);
        fireEvent.click(next());

        /* 2: a race, held until one is chosen. */
        expect(screen.getByRole('heading', { name: 'Choose Race' })).toBeTruthy();
        expect(next().disabled).toBe(true);
        const race = RACES[1];
        choose(race.name);
        fireEvent.click(next());

        /* And back a step, and forward again, keeping what was chosen. */
        fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
        expect(screen.getByRole('heading', { name: 'Choose Race' })).toBeTruthy();
        expect(next().disabled).toBe(false);
        fireEvent.click(next());

        /* 3 to 5: a class, a profession, a background. */
        const characterClass = CLASSES[2];
        expect(next().disabled).toBe(true);
        choose(characterClass.name);
        fireEvent.click(next());
        const profession = PROFESSIONS[0];
        choose(profession.name);
        fireEvent.click(next());
        const background = BACKGROUNDS[0];
        choose(background.name);
        fireEvent.click(next());

        /* 6: a figure, the first picked already; then made. */
        const create = screen.getByRole('button', { name: 'Create Character' }) as HTMLButtonElement;
        expect(create.disabled).toBe(false);
        fireEvent.click(create);

        await waitFor(() => expect(onCharacterCreated).toHaveBeenCalledTimes(1));
        const made = onCharacterCreated.mock.calls[0][0];
        expect(made).toMatchObject({ name: 'Wren', controlType: 'ai' });
        expect(made.race.id).toBe(race.id);
        expect(made.characterClass.id).toBe(characterClass.id);
        expect(save).toHaveBeenCalledWith(made);
        expect(onClose).toHaveBeenCalled();
    });

    /* Players make characters, not monsters: no Monster/NPC choice, and only playable races. */
    it('offers no way to make a monster', () => {
        render(<CharacterCreator onCharacterCreated={jest.fn()} onClose={jest.fn()} />);
        expect(screen.queryByRole('radio', { name: /Monster/ })).toBeNull();
        expect(screen.getAllByRole('radio')).toHaveLength(2);

        fireEvent.change(screen.getByPlaceholderText('Enter character name'), { target: { value: 'Wren' } });
        fireEvent.click(next());
        const offered = screen.getAllByRole('heading', { level: 4 }).map(heading => heading.textContent);
        expect(offered.sort()).toEqual(RACES.map(race => race.name).sort());
    });

    it('closes without making anybody', () => {
        const onCharacterCreated = jest.fn();
        const onClose = jest.fn();
        render(<CharacterCreator onCharacterCreated={onCharacterCreated} onClose={onClose} />);
        fireEvent.click(screen.getByRole('button', { name: '✕' }));
        expect(onClose).toHaveBeenCalled();
        expect(onCharacterCreated).not.toHaveBeenCalled();
    });
});
