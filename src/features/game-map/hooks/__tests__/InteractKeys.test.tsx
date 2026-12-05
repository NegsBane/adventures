/**
 * Who gets the key press, when a button is under the pointer and a map is under the button.
 *
 * `useDirectionalInput` refuses `Enter` and `Space` whenever a control has focus, and the
 * reason is sound: the browser activates a focused button on both of those keys by itself,
 * so a global binding that fired as well would do the thing twice. That guard is old and
 * correct.
 *
 * It is also what broke *press Enter to try it on yourself*. Arming a skill means **clicking
 * a button**, so the button that armed it still has focus when the player reaches for the
 * key — the guard bails, the browser re-activates the button instead, and the click handler
 * toggles the skill back off. The player sees the thing they just armed disarm itself.
 *
 * These tests are the reproduction and the guarantee, in that order.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { useRef, useState } from 'react';
import { useDirectionalInput } from '../useDirectionalInput';
import { isActivationTarget, isClaimedElsewhere } from '../../../../shared/utils/KeyTargets';

describe('the guard that stops a key doing two things', () => {
    it('recognises a focused control', () => {
        const button = document.createElement('button');
        expect(isActivationTarget(button)).toBe(true);
        expect(isActivationTarget(document.createElement('div'))).toBe(false);
    });

    it('leaves a press alone when one has it', () => {
        const button = document.createElement('button');
        const press = new KeyboardEvent('keydown', { key: 'Enter' });
        Object.defineProperty(press, 'target', { value: button });

        expect(isClaimedElsewhere(press)).toBe(true);
    });
});

/**
 * A button that arms something and then wants the keyboard back — which is every button on
 * the Actions card.
 */
const Armer: React.FC<{ onInteract: () => void }> = ({ onInteract }) => {
    const [armed, setArmed] = useState(false);
    useDirectionalInput(() => undefined, true, onInteract);

    return (
        <button type="button" onClick={() => setArmed(one => !one)}>
            {armed ? 'armed' : 'arm it'}
        </button>
    );
};

const Blurring: React.FC<{ onInteract: () => void }> = ({ onInteract }) => {
    const [armed, setArmed] = useState(false);
    const ref = useRef<HTMLButtonElement>(null);
    useDirectionalInput(() => undefined, true, onInteract);

    return (
        <button
            ref={ref}
            type="button"
            onClick={() => { ref.current?.blur(); setArmed(one => !one); }}
        >
            {armed ? 'armed' : 'arm it'}
        </button>
    );
};

describe('arming something with the mouse and then reaching for the key', () => {
    /** The reported fault, reduced: the button that armed it swallows the next press. */
    it('is swallowed while the button that armed it still has focus', () => {
        const onInteract = jest.fn();
        render(<Armer onInteract={onInteract} />);

        const button = screen.getByRole('button');
        button.focus();
        fireEvent.click(button);

        fireEvent.keyDown(button, { key: 'Enter' });
        expect(onInteract).not.toHaveBeenCalled();
    });

    /** And handing focus back is the whole of the fix. */
    it('reaches the map once the button lets go of the focus', () => {
        const onInteract = jest.fn();
        render(<Blurring onInteract={onInteract} />);

        const button = screen.getByRole('button');
        button.focus();
        fireEvent.click(button);

        expect(document.activeElement).not.toBe(button);

        fireEvent.keyDown(document.body, { key: 'Enter' });
        expect(onInteract).toHaveBeenCalledTimes(1);
    });

    /**
     * And the old guard still holds, which is the thing that must not regress: a button the
     * player has genuinely tabbed to still keeps its keys to itself.
     */
    it('still refuses to fire twice for a button that kept its focus', () => {
        const onInteract = jest.fn();
        const onActivate = jest.fn();

        const Plain: React.FC = () => {
            useDirectionalInput(() => undefined, true, onInteract);
            return <button type="button" onClick={onActivate}>Do it</button>;
        };

        render(<Plain />);
        const button = screen.getByRole('button');
        button.focus();

        fireEvent.keyDown(button, { key: ' ' });
        expect(onInteract).not.toHaveBeenCalled();
    });
});
