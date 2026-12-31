/** N makes camp on the road: the mouse is the world's there, and the button could only be pressed after Escape. */

import { fireEvent, render } from '@testing-library/react';
import { useRef } from 'react';
import { useCampKey } from '../useCampKey';

const Road = ({ camp, dialog = false }: { camp: (() => void) | null; dialog?: boolean }) => {
    const here = useRef(camp);
    here.current = camp;
    useCampKey(here);
    return <><input aria-label="name" />{dialog && <div role="dialog" />}</>;
};

it('makes camp once, in either case of the letter, and not while the key is held', () => {
    const camp = jest.fn();
    render(<Road camp={camp} />);
    fireEvent.keyDown(document.body, { key: 'n' });
    fireEvent.keyDown(document.body, { key: 'n', repeat: true });
    expect(camp).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.body, { key: 'N' });
    expect(camp).toHaveBeenCalledTimes(2);
});

it('leaves the letter to a name being typed, to a shortcut and to an open dialog, and does nothing where no camp can be made', () => {
    const camp = jest.fn();
    const view = render(<Road camp={camp} />);
    fireEvent.keyDown(view.getByLabelText('name'), { key: 'n' });
    fireEvent.keyDown(document.body, { key: 'n', ctrlKey: true });
    view.rerender(<Road camp={camp} dialog />);
    fireEvent.keyDown(document.body, { key: 'n' });
    expect(camp).not.toHaveBeenCalled();
    view.rerender(<Road camp={null} />);
    expect(fireEvent.keyDown(document.body, { key: 'n' })).toBe(true);
});
