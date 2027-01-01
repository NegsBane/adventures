/**
 * The editor of the library (`shared/customization/editor`), as the screens use it: whoever shows it
 * is drawn again with every change, and what a hand does to one slider is one step to take back.
 */

import React, { useEffect, useMemo, useReducer, useRef } from 'react';
import { Editor, Setting, Single } from '../../../../shared/customization';
import { customization } from '../../data/Customization';
import { Appearance } from '../../types/Appearance';
import { configOf, looksOf } from '../../utils/Appearances';

/** Draws whoever calls it again whenever something changes in the editor. */
export const useEditorChanges = (editor: Editor): void => {
    const [, again] = useReducer((count: number) => count + 1, 0);
    useEffect(() => editor.onChange(again), [editor]);
};

/** What a row can do. The same object for as long as the editor lives, so a row is only drawn again when its value changed. */
export interface Act {
    set: (id: string, value: Setting) => void;
    layer: (id: string, at: number, field: string, value: Single) => void;
    /** The hand is on a slider: until `rest` everything is one step. */
    hold: () => void;
    rest: () => void;
    reset: (scope: string, name: string) => void;
    lock: (scope: string, on: boolean) => void;
    /** Anything else that is a step of its own. */
    do: (change: (editor: Editor) => void) => void;
}

/** So long without a change, and the next one is another step: a color picker does not say when it is done. */
const PAUSE = 700;

const actOn = (editor: Editor): Act & { end: () => void } => {
    let changing = '';
    let held = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const end = () => {
        clearTimeout(timer);
        if (!changing) return;
        changing = '';
        editor.end();
    };
    const go = (what: string, change: () => void) => {
        if (changing !== what) {
            end();
            changing = what;
            editor.begin();
        }
        change();
        clearTimeout(timer);
        if (!held) timer = setTimeout(end, PAUSE);
    };
    return {
        end,
        set: (id, value) => go(id, () => { editor.set(id, value); }),
        layer: (id, at, field, value) => go(`${id} ${at} ${field}`, () => { editor.setLayer(id, at, field, value); }),
        hold: () => { held = true; },
        rest: () => { held = false; end(); },
        reset: (scope, name) => { end(); editor.reset(scope, name); },
        lock: (scope, on) => editor.lock(scope, on),
        do: change => { end(); change(editor); }
    };
};

export const useAct = (editor: Editor): Act => {
    const act = useMemo(() => actOn(editor), [editor]);
    useEffect(() => () => act.end(), [act]);
    return act;
};

type Sex = 'female' | 'male';

/** An editor that outlives the screen that shows it, so that going back a step does not lose what could be undone. */
export interface KeptEditor {
    editor: Editor;
    /** The looks that both sides agree on. */
    agreed: Appearance;
}

/**
 * The editor for somebody whose looks are held elsewhere: it follows them when they are changed there
 * (the figure was switched, a ready-made character was taken), and says what was changed in it.
 */
export const useEditorFor = (
    keeper: React.MutableRefObject<KeptEditor | null>,
    raceId: string, sex: Sex, looks: Appearance,
    onChange: (looks: Appearance, sex: Sex) => void
): Editor => {
    /* Of another race it begins anew: a step back must never lead into another people. What is locked stays locked. */
    const kept = useMemo(() => {
        const before = keeper.current;
        if (before?.editor.config.species === raceId) return before;
        const editor = new Editor(customization(), configOf({ raceId, sex }, looks));
        before?.editor.locks.forEach(scope => editor.locks.add(scope));
        return (keeper.current = { editor, agreed: looks });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the rest is followed below
    }, [raceId]);
    const tell = useRef(onChange);
    tell.current = onChange;
    const following = useRef(false);

    useEffect(() => kept.editor.onChange(({ config }) => {
        if (following.current || config.set === kept.agreed.set) return;
        kept.agreed = looksOf(config);
        tell.current(kept.agreed, config.sex === 'male' ? 'male' : 'female');
    }), [kept]);

    useEffect(() => {
        if (kept.agreed === looks && kept.editor.config.sex === sex) return;
        kept.agreed = looks;
        following.current = true;
        kept.editor.load(configOf({ raceId, sex }, looks), 'Figure');
        following.current = false;
    }, [kept, raceId, sex, looks]);

    return kept.editor;
};
