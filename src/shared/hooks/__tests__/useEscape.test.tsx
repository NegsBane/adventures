/**
 * Escape closes one window: the one on top. Every window listened for itself before, so one press
 * closed two of them, or none.
 */

import { fireEvent, render } from '@testing-library/react';
import { useEscape } from '../useEscape';

const Window = ({ close, open = true, children }: { close: () => void; open?: boolean; children?: React.ReactNode }) => {
    useEscape(close, open);
    return <div>{children}</div>;
};
const press = (on: Element = document.body, more: object = {}) => fireEvent.keyDown(on, { key: 'Escape', ...more });

describe('Escape', () => {
    it('closes only the window that opened last, and then the one under it', () => {
        const [first, second] = [jest.fn(), jest.fn()];
        const both = render(<><Window close={first} /><Window close={second} /></>);
        press();
        expect(second).toHaveBeenCalledTimes(1);
        expect(first).not.toHaveBeenCalled();

        both.rerender(<><Window close={first} /></>);
        press();
        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(1);
    });

    it('takes a window for the top one from when it opened, not from where it stands in the page', () => {
        const [early, late] = [jest.fn(), jest.fn()];
        const both = render(<><Window close={late} open={false} /><Window close={early} /></>);
        both.rerender(<><Window close={late} open /><Window close={early} /></>);
        press();
        expect(late).toHaveBeenCalledTimes(1);
        expect(early).not.toHaveBeenCalled();
    });

    it('closes one window for one press, however long it is held', () => {
        const close = jest.fn();
        render(<Window close={close} />);
        press(document.body, { repeat: true });
        expect(close).not.toHaveBeenCalled();
    });

    /* The live world's canvas keeps the keyboard while a window is open, and took the key before the window heard it. */
    it('is heard before whoever has the keyboard, and by nobody else', () => {
        const close = jest.fn();
        const world = document.createElement('canvas');
        const heard = jest.fn((event: Event) => event.preventDefault());
        world.addEventListener('keydown', heard);
        document.body.appendChild(world);
        const window_ = render(<Window close={close} />);
        press(world);
        expect(close).toHaveBeenCalledTimes(1);
        expect(heard).not.toHaveBeenCalled();
        window_.unmount();
        press(world);
        expect(heard).toHaveBeenCalledTimes(1);
        world.remove();
    });

    it('gets out of a field first', () => {
        const close = jest.fn();
        const page = render(<Window close={close}><input aria-label="Name" /><input type="checkbox" aria-label="Snow" /></Window>);
        const name = page.getByLabelText('Name');
        name.focus();
        press(name);
        expect(close).not.toHaveBeenCalled();
        expect(document.activeElement).not.toBe(name);


        /* A box to tick holds no words: Escape there is for the window. */
        press(page.getByLabelText('Snow'));
        expect(close).toHaveBeenCalledTimes(1);
    });
});
