import { useCallback } from 'react';
import { render, screen, act } from '@testing-library/react';
import { useElementSize } from '../useElementSize';

/** Observers created during a test, so one can be fired on demand. */
let observers: Array<{ callback: () => void; disconnect: jest.Mock }> = [];

class StubResizeObserver {
    disconnect = jest.fn();
    constructor(private callback: () => void) {
        observers.push({ callback: () => this.callback(), disconnect: this.disconnect });
    }
    observe() { /* measurement is driven by firing the callback directly */ }
    unobserve() { /* not used */ }
}

const Probe = ({ size }: { size: { width: number; height: number } }) => {
    const [ref, measured] = useElementSize<HTMLDivElement>();

    // Stable identity matters: React re-invokes a ref callback whose identity changed, so
    // an inline arrow here would attach and detach on every render.
    const merged = useCallback((node: HTMLDivElement | null) => {
        if (node) {
            // jsdom reports every element as 0×0, so the size under test is stubbed.
            Object.defineProperty(node, 'clientWidth', { value: size.width, configurable: true });
            Object.defineProperty(node, 'clientHeight', { value: size.height, configurable: true });
        }
        ref(node);
    }, [ref, size.width, size.height]);

    return (
        <div ref={merged} data-testid="probe">
            {measured.width}×{measured.height}
        </div>
    );
};

describe('useElementSize', () => {
    const original = global.ResizeObserver;

    beforeEach(() => {
        observers = [];
        (global as { ResizeObserver?: unknown }).ResizeObserver = StubResizeObserver;
    });

    afterEach(() => {
        (global as { ResizeObserver?: unknown }).ResizeObserver = original;
    });

    it('measures the element as soon as it mounts', () => {
        render(<Probe size={{ width: 640, height: 480 }} />);
        expect(screen.getByTestId('probe')).toHaveTextContent('640×480');
    });

    it('observes the element for later changes', () => {
        render(<Probe size={{ width: 640, height: 480 }} />);
        expect(observers).toHaveLength(1);
    });

    it('disconnects when the element goes away', () => {
        const { unmount } = render(<Probe size={{ width: 640, height: 480 }} />);
        unmount();
        expect(observers[0].disconnect).toHaveBeenCalled();
    });

    /**
     * A fresh size object on every observation would re-render the whole map grid on any
     * unrelated layout pass, which is exactly what the map cannot afford.
     */
    it('does not re-render when the size is unchanged', () => {
        let renders = 0;
        const Counting = () => {
            const [ref, size] = useElementSize<HTMLDivElement>();
            renders++;
            return <div ref={ref}>{size.width}</div>;
        };

        render(<Counting />);
        const before = renders;

        act(() => observers[0].callback());

        expect(renders).toBe(before);
    });

    /** jsdom has none, and the hook must still render rather than throw. */
    it('falls back to a single measurement without ResizeObserver', () => {
        (global as { ResizeObserver?: unknown }).ResizeObserver = undefined;

        expect(() => render(<Probe size={{ width: 320, height: 200 }} />)).not.toThrow();
        expect(screen.getByTestId('probe')).toHaveTextContent('320×200');
    });
});
