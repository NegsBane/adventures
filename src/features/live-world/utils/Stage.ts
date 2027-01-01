/**
 * The one stage: the engine's module, its canvas, and the talk between them and the game.
 *
 * One for the whole app, because loading it takes a few seconds and a page can hold only so many
 * graphics devices. The canvas outlives the view that shows it: a view takes it in (`show`) and
 * lets it go again, and walking out of a town into the country does not start the engine anew.
 */

import { Order, Report } from '../types';
import { GAME_CUSTOMIZATION } from '../../character-builder/data/Customization';
import { createCurtain } from './Curtain';

interface EngineModule {
    run(): number | undefined;
    post(text: string): void;
    readonly exited: Promise<number>;
}

interface EngineLoader {
    loadNothonics(options: {
        canvas: HTMLCanvasElement;
        wasm: string;
        files: string;
        args: string[];
        onMessage: (text: string) => void;
        onOutput: (stream: 1 | 2, line: string) => void;
        onCrash: (error: unknown) => void;
    }): Promise<EngineModule>;
}

export type StageState = 'idle' | 'loading' | 'ready' | 'failed';

/** Where the built module lies, beside the page — `npm run world` puts it there. */
const FOLDER = 'world';

/** Whether this browser can show the live world at all. Asked once: it does not change. */
let supported: Promise<boolean> | null = null;
export const liveWorldSupported = (): Promise<boolean> => {
    supported ??= (async () => {
        const gpu = typeof navigator === 'undefined' ? undefined
            : (navigator as Navigator & { gpu?: { requestAdapter(options?: { powerPreference: string }): Promise<unknown> } }).gpu;
        if (!gpu) return false;
        try {
            /* The fast card where there are two, as the engine asks: so both speak of the same one. */
            return (await gpu.requestAdapter({ powerPreference: 'high-performance' })) !== null;
        } catch {
            return false;
        }
    })();
    return supported;
};

type Listener = (report: Report) => void;

class Stage {
    state: StageState = 'idle';
    private canvas: HTMLCanvasElement | null = null;
    private module: EngineModule | null = null;
    private waiting: string[] = [];
    private listeners = new Set<Listener>();
    private watchers = new Set<(state: StageState) => void>();
    /** Hides the picture while another place is being set up (`Curtain.ts`). */
    private curtain = createCurtain();
    private curtainWatchers = new Set<() => void>();

    /** Whether the world holds the mouse, and whether it held it when its view went away. */
    private held = false;
    private wanted = false;

    /**
     * Puts the canvas into a view, and starts the engine the first time. Call the result to let it go.
     *
     * `picture`: only something to look at, in a page with buttons of its own (`LiveFigure`). It never
     * takes the mouse, and whoever held it before has let go of it for good.
     */
    show(into: HTMLElement, picture = false): () => void {
        if (picture) this.wanted = false;
        const canvas = this.canvas ??= this.makeCanvas();
        into.appendChild(canvas);
        /* Moving it took the keys away: the party would stand still behind a gate until somebody clicked. */
        if (!picture && (!document.activeElement || document.activeElement === document.body)) this.focus();
        if (this.state === 'idle') void this.load(canvas);
        this.tell({ do: 'pause', on: false });
        if (this.wanted) this.tell({ do: 'pause', on: false, mouse: true });
        return () => {
            /* Only if no other view has taken it in the meantime. */
            if (canvas.parentElement !== into) return;
            this.wanted = !picture && this.held;
            this.tell({ do: 'pause', on: true });
            into.removeChild(canvas);
        };
    }

    /**
     * The player has pressed a button that moves the party on: a journey, a camp, a gate. That is a click
     * to go on, so the world takes the mouse again, here and in the next view, and does not wait for one more.
     */
    takeUp(): void {
        if (!this.canvas?.isConnected) return;
        /* Taken as done: the view often goes away with this very click, before the engine can say so. */
        this.wanted = this.held = true;
        this.tell({ do: 'pause', on: false, mouse: true });
    }

    /**
     * The run is over, or another one begins: nobody goes on in the next view, so it does not take
     * the mouse by itself. Whoever wants to play there clicks into it.
     */
    endRun(): void {
        this.wanted = false;
        this.held = false;
    }

    /** An order for the engine. Kept until it is up, so nobody has to wait before saying what is there. */
    tell(...orders: Order[]): void {
        orders.forEach(order => {
            if (this.curtain.told(order)) this.curtainWatchers.forEach(watcher => watcher());
            const text = JSON.stringify(order);
            if (this.module) this.module.post(text);
            else if (this.state !== 'failed') this.waiting.push(text);
        });
    }

    listen(listener: Listener): () => void {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }

    watch(watcher: (state: StageState) => void): () => void {
        this.watchers.add(watcher);
        return () => { this.watchers.delete(watcher); };
    }

    /** Whether the picture is hidden: another place has been told, and is not all there yet. */
    get hidden(): boolean {
        return this.curtain.hides;
    }

    /** Tells whenever `hidden` changes. For `useSyncExternalStore`: the curtain falls before the next frame is shown. */
    watchCurtain = (watcher: () => void): (() => void) => {
        this.curtainWatchers.add(watcher);
        return () => { this.curtainWatchers.delete(watcher); };
    };

    /** The keyboard and the mouse, back to the game after a dialog had them. */
    focus(): void {
        this.canvas?.focus({ preventScroll: true });
    }

    private makeCanvas(): HTMLCanvasElement {
        const canvas = document.createElement('canvas');
        canvas.className = 'live-canvas';
        canvas.tabIndex = 0;
        canvas.setAttribute('aria-label', 'The world around your party');
        return canvas;
    }

    private become(state: StageState): void {
        this.state = state;
        this.watchers.forEach(watcher => watcher(state));
    }

    private async load(canvas: HTMLCanvasElement): Promise<void> {
        this.become('loading');
        try {
            const folder = new URL(`${FOLDER}/`, document.baseURI).href;
            const loader = await import(/* @vite-ignore */ `${folder}AdventuresWorld.js`) as EngineLoader;
            const module = await loader.loadNothonics({
                canvas,
                wasm: `${folder}AdventuresWorld.wasm`,
                files: folder,
                args: [],
                onMessage: text => this.hear(text),
                /* The engine's own log: only what went wrong is worth a line in the console. */
                onOutput: (stream, line) => { if (stream === 2) console.warn(`[world] ${line}`); },
                onCrash: error => this.fail(error)
            });
            const ended = module.run();
            if (ended !== undefined && ended !== 0) throw new Error(`The world ended with ${ended}`);
            this.module = module;
            void module.exited.then(code => { if (code !== 0) this.fail(new Error(`The world ended with ${code}`)); });
            /* Before anybody comes: what this game wants otherwise in how people can look. */
            if (Object.keys(GAME_CUSTOMIZATION).length > 0) module.post(JSON.stringify({ do: 'catalog', own: GAME_CUSTOMIZATION }));
            this.waiting.splice(0).forEach(text => module.post(text));
            this.become('ready');
        } catch (error) {
            this.fail(error);
        }
    }

    private fail(error: unknown): void {
        console.error('The live world cannot go on:', error);
        this.module = null;
        this.waiting = [];
        this.become('failed');
    }

    private hear(text: string): void {
        let report: Report;
        try {
            report = JSON.parse(text) as Report;
        } catch {
            console.warn('The world said something that is not JSON:', text);
            return;
        }
        if (report.say === 'mouse') {
            this.held = report.on;
            /*
             * The browser takes the mouse away when the canvas moves from one view to the next —
             * through a gate, down a stair. Nobody let go of it, so it is asked for again.
             */
            if (this.wanted) {
                if (!report.on && this.canvas?.isConnected) this.tell({ do: 'pause', on: false, mouse: true });
                else if (report.on) window.setTimeout(() => { this.wanted = false; }, 500);
                return;
            }
        }
        if (this.curtain.heard(report)) this.curtainWatchers.forEach(watcher => watcher());
        [...this.listeners].forEach(listener => listener(report));
    }
}

export const stage = new Stage();

/** The party goes on, by a button: the world takes the mouse again (`Stage.takeUp`). */
export const goOn = (): void => stage.takeUp();

/** The run that was played is over (`Stage.endRun`). */
export const stageOver = (): void => stage.endRun();
