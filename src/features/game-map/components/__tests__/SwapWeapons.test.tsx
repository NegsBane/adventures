import { act, fireEvent, render, screen } from '@testing-library/react';
import { ALL_ITEMS } from '../../../items/data';
import { makeCharacter } from '../../../../test/characterFactory';
import { markKeyUsed } from '../../../../shared/utils/KeyTargets';
import { SwapWeapons } from '../SwapWeapons';

const idOf = (name: string) => ALL_ITEMS.find(item => item.name === name)!.id;
const wren = { ...makeCharacter({ name: 'Wren' }), equipment: { main_hand: idOf('Longsword'), ranged: idOf('Longbow') } };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const press = (key: string, more = {}) => act(() => { fireEvent.keyDown(window, { key, ...more }); jest.advanceTimersByTime(1); });

it('changes the weapon with X, and says which it is', () => {
    const onChange = jest.fn(), onSay = jest.fn();
    render(<SwapWeapons who={wren} items={ALL_ITEMS} onChange={onChange} onSay={onSay} />);
    press('x');
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ drawn: 'ranged' }));
    expect(onSay).toHaveBeenCalledWith('Wren draws the Longbow.');
    press('x', { ctrlKey: true });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /^Longsword/ })).toHaveAttribute('aria-pressed', 'true');
});

it('leaves X alone where somebody else has used it', () => {
    const onChange = jest.fn();
    const taken = (event: KeyboardEvent) => markKeyUsed(event);
    render(<SwapWeapons who={wren} items={ALL_ITEMS} onChange={onChange} onSay={jest.fn()} />);
    window.addEventListener('keydown', taken);
    press('x');
    window.removeEventListener('keydown', taken);
    expect(onChange).not.toHaveBeenCalled();

    /* The canvas prevents what the browser does with a key, and that alone means nothing. */
    const canvas = (event: KeyboardEvent) => event.preventDefault();
    window.addEventListener('keydown', canvas);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', cancelable: true })); jest.advanceTimersByTime(1); });
    window.removeEventListener('keydown', canvas);
    expect(onChange).toHaveBeenCalledTimes(1);
});

it('is not there for somebody with one weapon', () => {
    render(<SwapWeapons who={{ ...wren, equipment: { main_hand: idOf('Longsword') } }} items={ALL_ITEMS} onChange={jest.fn()} onSay={jest.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
});
