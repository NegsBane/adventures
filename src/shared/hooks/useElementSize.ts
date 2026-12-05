/**
 * Measure an element, and keep measuring as it changes.
 *
 * The map sizes itself to the space it is given rather than to a fixed tile count, so it
 * needs the real pixel size of its container — which only the browser knows, and which
 * changes whenever the window does.
 *
 * Returns a ref *callback* rather than a ref object so the observer attaches the moment the
 * node exists. A `useRef` + `useEffect` pair would miss the first paint on any element that
 * mounts conditionally, which is every map view here.
 */

import { useCallback, useRef, useState } from 'react';

export interface ElementSize {
    width: number;
    height: number;
}

const ZERO: ElementSize = { width: 0, height: 0 };

export const useElementSize = <T extends HTMLElement>(): [(node: T | null) => void, ElementSize] => {
    const [size, setSize] = useState<ElementSize>(ZERO);
    const observer = useRef<ResizeObserver | null>(null);

    const ref = useCallback((node: T | null) => {
        observer.current?.disconnect();
        observer.current = null;

        // Deliberately no state update on detach. React re-invokes a ref callback with
        // null whenever its identity changes, so resetting the size here would re-render,
        // which for any caller passing an inline arrow would re-create the callback and
        // detach again — an endless loop. Keeping the last size costs nothing: a detached
        // element is not being rendered against.
        if (!node) return;

        const measure = () => {
            const next = { width: node.clientWidth, height: node.clientHeight };
            // Bail on an unchanged size: a fresh object every observation would re-render
            // the whole grid on any unrelated layout pass.
            setSize(previous =>
                previous.width === next.width && previous.height === next.height ? previous : next
            );
        };

        measure();

        // jsdom has no ResizeObserver. Measuring once is the honest fallback — it keeps the
        // views rendering under test rather than making the hook a hard dependency on a
        // browser-only API.
        if (typeof ResizeObserver === 'undefined') return;

        observer.current = new ResizeObserver(measure);
        observer.current.observe(node);
    }, []);

    return [ref, size];
};
