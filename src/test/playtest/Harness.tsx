/**
 * Playing the game, without a person.
 *
 * ## Why through the screen
 *
 * Every measurement script in this project so far has called the game's own functions
 * directly, and they have found a great many faults. What they cannot find is the faults
 * that live in the **joins** — a panel that filters on a field the generator stopped
 * setting, a button hidden behind a condition that is never true, a feature that works and
 * that nothing in the interface can reach. Two of those shipped this month, and both were
 * reported by a person playing rather than by anything here.
 *
 * So this drives `<GameMap />` itself: it reads what is on the screen, presses what is on
 * the screen, and cannot see anything a player could not. If a feature is unreachable, the
 * harness cannot reach it either, which is the point.
 *
 * ## What it is for
 *
 * Observation, not assertion. A playthrough that ends in `expect` has already decided what
 * it was looking for; this one records **what was offered** at every step, so the question
 * *what is missing* has somewhere to be asked from. Nothing here fails — it reports.
 *
 * ## What it cannot do yet
 *
 * **It cannot find its way round an obstacle.** `walkToward` steps greedily toward a target
 * and a bay or a ridge stops it dead — one run spent sixty steps failing to reach a ruin
 * eleven tiles away. That is worth stating rather than hiding, because it is also a fact
 * about the game: overworld travel is one adjacent tile at a time with no routing of any
 * kind, so a *player* walking round that bay is doing exactly what the harness failed to do,
 * by hand, with no help from the interface.
 *
 * **It plays badly on purpose.** `fightIt` swings at whatever is adjacent and ends its turn.
 * The question it answers is whether a fight can be *finished* by pressing what the screen
 * offers, which is the floor every encounter has to clear — not whether the fight is good.
 */

import { render, screen, within, waitFor, act } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { GameMap } from '../../features/game-map/GameMap';
import { WEAPONS, ARMOUR, PROVISIONS, GEAR } from '../../features/items/data';
import { resetShelf, shelf } from './Storage';

/** Everything the catalogue ships, so shops and drops behave as they do in the browser. */
export const wholeCatalogue = () => [...WEAPONS, ...ARMOUR, ...PROVISIONS, ...GEAR];

/** One thing that happened, as a player would describe it. */
export interface Beat {
    /** What the harness did. */
    did: string;
    /** What the screen said afterwards, trimmed to what a person would read. */
    saw: string[];
    /** Every control that was offered and enabled. */
    could: string[];
    /** Controls that were offered and refused, with why, where the tooltip says. */
    couldNot: string[];
}

export interface Table {
    user: UserEvent;
    /** Everything that has happened, in order. */
    beats: Beat[];

    /** Every enabled control on screen, by its accessible name. */
    options: () => string[];
    /** Every disabled control, with the reason its tooltip gives. */
    refusals: () => string[];
    /** Text on screen, as lines. */
    reading: (limit?: number) => string[];
    /** Whether a piece of text is anywhere on screen. */
    shows: (text: string | RegExp) => boolean;

    /**
     * Press a control by name. Answers whether it was there to press.
     *
     * `ms` is how long to wait for it to turn up. The default suits a screen that is about
     * to change; pass something small when asking *is this offered at all*, because a
     * four-second wait per absent control turns thirty turns of exploring into ten minutes.
     */
    press: (name: string | RegExp, note?: string, ms?: number) => Promise<boolean>;
    /** Press a map tile by the title it carries. */
    pressTile: (title: string | RegExp, note?: string) => Promise<boolean>;
    /** Send a key to the window, which is how the overworld is walked. */
    key: (which: string, note?: string) => Promise<void>;
    /** Record what is on screen without touching anything. */
    look: (note: string) => void;
    /** Wait for something to appear, answering rather than throwing when it does not. */
    settle: (text: string | RegExp, ms?: number) => Promise<boolean>;
    /** What the game is telling the player right now — the header line above the map. */
    banner: () => string;
    /** The play log, newest last, which is where the game narrates itself. */
    log: () => string[];
    /** Places named on the map right now — a tile title carries "Name — Biome (x, y)". */
    places: () => string[];
}

const readable = (): string[] => {
    const root = document.body;
    const text = (root.textContent ?? '').replace(/\s+/g, ' ').trim();
    return text.length > 0 ? [text] : [];
};

const controls = (): HTMLElement[] =>
    Array.from(document.querySelectorAll<HTMLElement>('button, [role="button"]'));

const nameOf = (one: HTMLElement): string => {
    const label = one.getAttribute('aria-label');
    const text = (one.textContent ?? '').replace(/\s+/g, ' ').trim();
    return (label ?? (text.length > 0 ? text : one.getAttribute('title') ?? '')).slice(0, 80);
};

/**
 * A control a player would call a button.
 *
 * The party panel makes each member card a `role="button"`, which is right for the player
 * and wrong for a list of options: one card's accessible name is sixty characters of health
 * and encumbrance, and three of them bury every real control in the report.
 */
const isButtonish = (one: HTMLElement): boolean => {
    const name = nameOf(one);
    return name.length > 0 && name.length <= 34;
};

/**
 * Sit down at the game.
 *
 * The stores are filled first and `<GameMap />` mounted after, because the game reads
 * everything it needs on its first render — exactly as the browser does on a cold start.
 */
export const sitDown = async (options: {
    characters: Parameters<typeof shelf.characters.set>[1][];
    items?: ReturnType<typeof wholeCatalogue>;
    /** Fill the stores with a saved game before the game reads them — a run already under way. */
    prepare?: () => void;
}): Promise<Table> => {
    resetShelf(options.items ?? wholeCatalogue());
    options.characters.forEach(one => shelf.characters.set(one.id, one));
    options.prepare?.();

    const user = userEvent.setup({ delay: null });
    const beats: Beat[] = [];

    render(<GameMap />);

    const options_ = (): string[] => controls()
        .filter(one => !(one as HTMLButtonElement).disabled)
        .filter(isButtonish)
        .map(nameOf);

    const refusals = (): string[] => controls()
        .filter(one => (one as HTMLButtonElement).disabled)
        .filter(isButtonish)
        .map(one => {
            const why = one.getAttribute('title');
            return why ? `${nameOf(one)} — ${why}` : nameOf(one);
        })
        .filter(one => one.length > 0);

    /** A control matching this name that is there and not refused, waited for. */
    const pressable = async (
        name: string | RegExp,
        ms = 4_000
    ): Promise<HTMLElement | null> => {
        const matches = (one: HTMLElement): boolean => {
            const label = nameOf(one);
            return typeof name === 'string' ? label.includes(name) : name.test(label);
        };

        try {
            let found: HTMLElement | null = null;

            await waitFor(() => {
                const one = controls().find(
                    candidate => matches(candidate) && !(candidate as HTMLButtonElement).disabled);

                if (!one) throw new Error('not yet');
                found = one;
            }, { timeout: ms });

            return found;
        } catch {
            return null;
        }
    };

    const record = (did: string): void => {
        beats.push({
            did,
            saw: readable(),
            could: [...new Set(options_())],
            couldNot: [...new Set(refusals())]
        });
    };

    const table: Table = {
        user,
        beats,
        options: options_,
        refusals,
        reading: (limit = 2_000) => readable().map(line => line.slice(0, limit)),
        shows: text => (typeof text === 'string'
            ? (document.body.textContent ?? '').includes(text)
            : text.test(document.body.textContent ?? '')),

        press: async (name, note, ms) => {
            /*
             * Waited for, the way a person waits for a screen.
             *
             * The first version read the DOM once and gave up, and the first run of it
             * reported that the game could not start a new run — because the press landed
             * while the loading screen was still up. A harness that cannot tell *not there*
             * from *not there yet* reports faults that are its own.
             */
            const found = await pressable(name, ms);

            if (!found) {
                record(`${note ?? `press ${String(name)}`} — nothing to press`);
                return false;
            }

            await user.click(found);

            /*
             * Let React finish before the screen is read back.
             *
             * Without this the beat records the DOM as it was *before* the click's state
             * update flushed — so choosing a character and then looking for the enabled
             * *Set out* button finds it still disabled, and the harness concludes the game
             * is broken when the only thing broken is the harness's timing.
             */
            await act(async () => { await Promise.resolve(); });

            record(note ?? `press ${nameOf(found)}`);
            return true;
        },

        pressTile: async (title, note) => {
            const tiles = Array.from(
                document.querySelectorAll<HTMLElement>('[title]')
            ).filter(one => {
                const label = one.getAttribute('title') ?? '';
                return typeof title === 'string' ? label.includes(title) : title.test(label);
            });

            const clickable = tiles.find(one => one.getAttribute('role') === 'button')
                ?? tiles[0];

            if (!clickable) {
                record(`${note ?? `tile ${String(title)}`} — no such tile`);
                return false;
            }

            await user.click(clickable);
            await act(async () => { await Promise.resolve(); });
            record(note ?? `tile ${clickable.getAttribute('title')}`);
            return true;
        },

        key: async (which, note) => {
            /*
             * A named key (`Escape`, `Enter`) is pressed as that key. Passed bare, user-event types
             * its letters, and E-s-c-a-p-e walked the party off the way out (found 2026-11-13).
             */
            const named = /^(Escape|Enter|Tab|Space|Backspace|Delete|Insert|Home|End|PageUp|PageDown|Arrow(Up|Down|Left|Right)|F\d{1,2})$/.test(which) ? `{${which}}` : which;
            await act(async () => { await user.keyboard(named); });
            record(note ?? `key ${which}`);
        },

        banner: () => {
            /*
             * Where the game says where you are: the overworld's own header, or the map
             * header inside a location. Ordered, and never falling back to `header` — the
             * first version did and picked up the party panel's heading, so every reading
             * of *where are we* came back "Party 1 / 6" however far the party walked.
             */
            const bar = document.querySelector('.overworld-header')
                ?? document.querySelector('.play-header')
                ?? document.querySelector('.location-bar');

            return (bar?.textContent ?? '(nothing says where we are)')
                .replace(/\s+/g, ' ').trim().slice(0, 200);
        },

        /*
         * A **named** place, not every tile with a tooltip.
         *
         * This used to test for an em dash, on the reasoning that a settlement's title reads
         * `Name — Biome (x, y)` and plain ground reads `Biome (x, y) · travel 1`. True when
         * it was written and false since the overworld gained a click hint: every tile now
         * ends ` — click to head this way, a tile at a time`, so every stretch of ocean
         * counted as somewhere to go. The walking loop stopped on its first step with two
         * hundred tiles of sea in hand, and the report ran to 56 kB of them.
         *
         * A name is what comes **before** the coordinates, so that is what this asks now.
         */
        places: () => [...new Set(
            Array.from(document.querySelectorAll<HTMLElement>('.overworld-tile[title]'))
                .map(one => one.getAttribute('title') ?? '')
                .filter(one => /^[^(]+ — [^(]+ \(-?\d+, *-?\d+\)/.test(one))
        )],

        /*
         * The Log card, when it is open — pin it to have it every turn. It lists newest
         * first; this hands it back oldest first, which is what *latest last* promises.
         */
        log: () => Array.from(document.querySelectorAll('.log-list li'))
            .map(one => (one.textContent ?? '').replace(/\s+/g, ' ').trim())
            .filter(one => one.length > 0)
            .reverse(),

        look: note => record(note),

        settle: async (text, ms = 3_000) => {
            try {
                await waitFor(() => {
                    const body = document.body.textContent ?? '';
                    const there = typeof text === 'string' ? body.includes(text) : text.test(body);
                    if (!there) throw new Error('not yet');
                }, { timeout: ms });
                return true;
            } catch {
                return false;
            }
        }
    };

    /*
     * A ready screen, not a loading one.
     *
     * *Loading your journey…* matched the first version of this and the harness began
     * pressing buttons that were not there yet.
     */
    await table.settle(/Begin a new journey|No characters yet|Party/, 15_000);
    record('sat down');

    return table;
};

export { screen, within };
