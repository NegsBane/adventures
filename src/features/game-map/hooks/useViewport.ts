import { useEffect, useState } from 'react';

export interface Viewport { width: number; height: number }

const measured = (): Viewport | null => (typeof window === 'undefined' ? null : { width: window.innerWidth, height: window.innerHeight });

/** How large the window is, kept up to date as it is resized: for what has to fit beside other things. */
export const useViewport = (): Viewport | null => {
    const [viewport, setViewport] = useState<Viewport | null>(measured);
    useEffect(() => {
        const onResize = () => setViewport(before => {
            const now = measured();
            return now && before && now.width === before.width && now.height === before.height ? before : now;
        });
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);
    return viewport;
};
