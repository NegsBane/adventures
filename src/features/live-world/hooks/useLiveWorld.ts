import { useEffect, useState } from 'react';
import { useRemembered } from '../../../shared/hooks/useRemembered';
import { VERSION_ONE } from '../../../shared/config/version';
import { liveWorldSupported, stage } from '../utils/Stage';

export interface LiveSettings {
    /** Off, the game is played on its flat map, with turns — as it is where there is no WebGPU. */
    on: boolean;
    quality: 'low' | 'medium' | 'high' | 'ultra';
    /** How the world is drawn: the same things, as a camera or as an artist sees them. */
    style: 'realistic' | 'anime' | 'pixelArt';
    sensitivity: number;
    inverted: boolean;
    volume: number;
}

const USUAL: LiveSettings = { on: true, quality: 'medium', style: 'anime', sensitivity: 1, inverted: false, volume: 0.8 };

const hasGpu = (): boolean => !VERSION_ONE && typeof navigator !== 'undefined' && 'gpu' in navigator;

/** Whether the world is shown live here, and how the player likes it. */
export const useLiveWorld = () => {
    const [saved, setSettings] = useRemembered<LiveSettings>('adventures.live', USUAL);
    const settings = { ...USUAL, ...saved };
    /* Not known yet is taken for yes: a page that has WebGPU at all nearly always has a device too. */
    const [able, setAble] = useState(hasGpu);

    useEffect(() => {
        if (VERSION_ONE) return undefined;
        let here = true;
        void liveWorldSupported().then(yes => { if (here) setAble(yes && stage.state !== 'failed'); });
        const forget = stage.watch(state => { if (state === 'failed') setAble(false); });
        return () => { here = false; forget(); };
    }, []);

    const live = able && settings.on;
    const { quality, style, sensitivity, inverted, volume } = settings;
    useEffect(() => {
        if (live) stage.tell({ do: 'options', quality, style, sensitivity, inverted, volume });
    }, [live, quality, style, sensitivity, inverted, volume]);

    return { live, able, settings, setSettings };
};
