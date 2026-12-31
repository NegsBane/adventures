/**
 * Whether a key press is the page's to take.
 *
 * Two questions, both of which every global key binding in the game has to ask, and both of
 * which are easy to get wrong in the same way: by not asking. They lived as private
 * functions inside `useDirectionalInput` until a second caller needed exactly the reasoning
 * in them, which is the moment a private helper becomes a shared one.
 *
 * The failure they prevent is not a crash. It is a key that does its job *and* something
 * else at the same time, which is the kind of fault a player reports as "it did it twice"
 * and nobody can reproduce on demand.
 */

/** True when the event target is a field the player is typing into. */
export const isTypingTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;

    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
};

/**
 * True when a button or link has focus.
 *
 * `Enter` and `Space` activate whatever is focused, so binding them globally as well would
 * fire the focused control *and* the global action — press Space after clicking "End turn"
 * and you would end the turn twice. Movement keys have never had this problem because no
 * control answers to `W`.
 */
export const isActivationTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;

    const tag = target.tagName.toLowerCase();
    return tag === 'button' || tag === 'a' || tag === 'summary';
};

/** True when the press should be left alone entirely: a field, a control, or a shortcut. */
export const isClaimedElsewhere = (event: KeyboardEvent): boolean =>
    isTypingTarget(event.target)
    || isActivationTarget(event.target)
    || event.ctrlKey || event.metaKey || event.altKey;

const used = new WeakSet<KeyboardEvent>();

/**
 * One key with two uses: whoever has used a press says so, and the other looks a moment later. `defaultPrevented`
 * cannot say it, because the canvas of the live world prevents what the browser does with every key.
 */
export const markKeyUsed = (event: KeyboardEvent): void => { used.add(event); };
export const isUsedUp = (event: KeyboardEvent): boolean => used.has(event);
