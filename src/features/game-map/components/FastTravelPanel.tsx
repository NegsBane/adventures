/**
 * Returning to somewhere already found.
 *
 * The cost is stated on every entry before it is chosen — the charter asks that a decision
 * never be made blind, and "this will take you six days" is exactly the sort of thing a
 * player should not have to discover afterwards.
 */

import React from 'react';
import { Position } from '../../room-editor/types/Room';
import { WorldLocation } from '../../world/types/World';
import { floorLevel, monsterLevelAt } from '../../world/utils/MonsterLevels';
import { goalFor, isCleared } from '../../world/utils/DungeonGoals';
import { monsterRoster } from '../../character-builder/data/Roster';
import { FastTravelDestination } from '../utils/FastTravel';
import { tierFor } from '../data/TownSizes';
import { dungeonScaleFor, difficultyAtDepth } from '../data/DungeonGeneration';
import { tierForDifficulty, describeThreat } from '../../world/utils/Threat';
import { Button, useRemembered } from '../../../shared';
import { locationPicture } from '../utils/LocationPictures';
import { Picture } from './Picture';

/**
 * What a settlement is, in the two words the player cares about.
 *
 * `population` is the number a town's name, extent and contents are all derived from, so
 * saying it here is saying what the place *is* before the party spends four days walking to
 * it — a hamlet and a small city are the same entry in this list otherwise.
 *
 * Absent for dungeons, and for settlements in worlds saved before populations were drawn;
 * both get nothing rather than a guess, because the number would have to be invented and an
 * invented one would disagree with the town on arrival.
 */
/**
 * The separator between the facts on a card.
 *
 * A **non-breaking space before the dot** and an ordinary one after it. That is the
 * whole trick, and it is what stops a narrow column producing
 *
 * >     Major dungeon
 * >     · 9 floors ·
 * >     Deadly
 *
 * — a line may still break between facts, which it must in a sidebar, but the dot can
 * never start one. Reported as *the values are not formatted well*, and in a wide column
 * it is invisible, which is why it survived this long.
 */
const DOT = '\u00a0· ';

const sizeOf = (location: WorldLocation): string | null => {
    if (location.kind !== 'city' || location.population === undefined) return null;

    const people = location.population === 1 ? '1 person'
        : `${location.population.toLocaleString()} people`;

    return `${tierFor(location.population).name}${DOT}${people}`;
};

/**
 * How big a ruin is, and how bad it gets.
 *
 * The same promise the town line makes: say what the place *is* before the party spends
 * eleven days walking to it. A ruin showed only the journey, so the only way to tell a
 * one-floor barrow from a four-floor deep was to go.
 *
 * **The threat quoted is the deepest floor, not the door.** A dungeon gets worse as it goes
 * down (`difficultyAtDepth`), and the number worth knowing before setting out is the one at
 * the bottom — quoting the entrance would be true and misleading, which is worse than saying
 * nothing.
 *
 * **Read from the seed, not from the floors.** `dungeonScaleFor` repeats the generator’s three
 * draws and stops, so a ruin eleven days away can be described without generating a cell of
 * it. Quoting the *drawn* depth rather than the number of floors built today is deliberate:
 * the place is that deep, and Step 6 of the dungeon plan is what makes the rest of it
 * walkable.
 */
const scaleOf = (location: WorldLocation, start?: Position): string | null => {
    if (location.kind !== 'dungeon') return null;

    const scale = dungeonScaleFor(location);
    const land = start && monsterLevelAt(location.position, start);
    const [first, last] = land ? [floorLevel(land, 1), floorLevel(land, scale.drawnDepth)] : [0, 0];
    const deepest = tierForDifficulty(land ? last : difficultyAtDepth(location.difficulty, scale.drawnDepth));
    const levels = land ? `${DOT}monsters of level ${first === last ? first : `${first} to ${last}`}` : '';

    /* The number and its unit never split: "9 floors" is one fact. */
    const floors = `${scale.drawnDepth}\u00a0${scale.drawnDepth === 1 ? 'floor' : 'floors'}`;
    return `${scale.tier}${DOT}${floors}${DOT}${describeThreat(deepest)}${levels}`;
};

/** Whichever of the two applies. A location is one or the other. */
const detailOf = (location: WorldLocation, start?: Position): string | null =>
    sizeOf(location) ?? scaleOf(location, start);

/**
 * Where on the overworld the place actually is.
 *
 * "Six days away" says how far without saying **which way**, so a party wanting to swing
 * past two ruins on one trip had to leave the panel, find each on the map by eye, and come
 * back. The world is unbounded (ADR-010) and a coordinate is the only fixed reference in
 * it — every other description of a location is relative to wherever the party is standing.
 *
 * Written `(x, y)` to match the overworld's own tile tooltip, which is where a player reads
 * a coordinate everywhere else.
 */
const whereOf = (location: WorldLocation): string =>
    `(${location.position.x}, ${location.position.y})`;

/**
 * How big the place is, as one comparable number.
 *
 * People for a town, floors for a ruin — which are not the same unit and are not meant to be
 * compared across the two. They never are: each list sorts within itself, because towns and
 * ruins are already separate errands.
 */
const scaleValue = (location: WorldLocation): number =>
    location.kind === 'city'
        ? location.population ?? 0
        : location.kind === 'dungeon' ? dungeonScaleFor(location).rooms : 0;

type Ordering = 'near' | 'far' | 'name' | 'big';

const ORDERINGS: Array<{ id: Ordering; label: string }> = [
    { id: 'near', label: 'Nearest' },
    { id: 'far', label: 'Furthest' },
    { id: 'name', label: 'Name' },
    { id: 'big', label: 'Largest' }
];

const order = (entries: FastTravelDestination[], how: Ordering): FastTravelDestination[] => {
    const sorted = [...entries];

    /*
     * A stable tie-break on name, so two ruins the same distance away do not swap places
     * between renders. A list that reorders itself while being read is worse than an
     * arbitrary order.
     */
    const byName = (a: FastTravelDestination, b: FastTravelDestination) =>
        a.location.name.localeCompare(b.location.name);

    switch (how) {
        case 'far': return sorted.sort((a, b) => b.distance - a.distance || byName(a, b));
        case 'name': return sorted.sort(byName);
        case 'big': return sorted.sort((a, b) =>
            scaleValue(b.location) - scaleValue(a.location) || byName(a, b));
        default: return sorted.sort((a, b) => a.distance - b.distance || byName(a, b));
    }
};

/**
 * Matches on the name, on the line underneath it, and on the coordinates.
 *
 * So "village" and "deadly" both work, and so does a bare number: a player who noted down
 * where something is can type that rather than scroll for a name they half remember.
 */
const matches = (entry: FastTravelDestination, needle: string, start?: Position): boolean => {
    if (needle.trim() === '') return true;
    const hay = (`${entry.location.name} ${detailOf(entry.location, start) ?? ''} `
        + whereOf(entry.location)).toLowerCase();
    return needle.toLowerCase().split(/\s+/).every(word => hay.includes(word));
};

interface FastTravelPanelProps {
    destinations: FastTravelDestination[];
    /** Where the world begins: how strong monsters are goes by it (`MonsterLevels.ts`). */
    start?: Position;
    /** False inside a location or mid-encounter. */
    enabled: boolean;
    onTravel: (location: WorldLocation) => void;
    /**
     * Which part of the current location the party is standing in.
     *
     * A settlement is several maps since Step 8 of the town plan, and this list knew
     * nothing about it: nine quarters of a city all reported the same flat "You are
     * here", so the one view that exists to answer *where am I* could not distinguish
     * the temple precinct from the docks.
     *
     * Absent for a settlement that is a single map, which is most of them — there is no
     * quarter to name, and "You are here, Millbrook" would be worse than saying nothing.
     */
    hereLabel?: string | null;
    /**
     * Dungeons the party has finished.
     *
     * Passed in rather than derived, because it is the one fact about a goal that is not
     * a function of the seed — see `DungeonGoals.ts`.
     */
    cleared?: string[];
}

/**
 * One destination.
 *
 * Pulled out of the list so the same row can appear under either heading. The two lists
 * differ in what they hold, not in how an entry looks.
 */
const TravelEntry: React.FC<{
    entry: FastTravelDestination;
    enabled: boolean;
    onTravel: (location: WorldLocation) => void;
    hereLabel?: string | null;
    /** Dungeons the party has already finished. */
    cleared?: string[];
    start?: Position;
}> = ({
    entry: { location, distance, days, here }, enabled, onTravel, hereLabel, cleared, start
}) => {
    /*
     * What this place wants, and whether it has had it.
     *
     * Derived here rather than passed in, because `goalFor` is pure in the location seed
     * and the list already holds the location — threading a precomputed goal down would
     * be a second copy of a fact that cannot disagree with itself.
     *
     * This is the answer to *the quest log says "deal with the things in the dark" and I
     * have no idea where that is*: the place itself now says what it is for.
     */
    const goal = location.kind === 'dungeon' ? goalFor(location, monsterRoster()) : null;
    const done = isCleared(cleared, location.id);

    return (
    <li className={`travel-entry ${location.kind} ${done ? 'cleared' : ''}`}>
        <div className="travel-head">
            <span className="travel-mark" aria-hidden="true">
                <Picture svg={locationPicture(location, true)} className="travel-picture" />
                {done && <span className="travel-done">✔</span>}
            </span>
            <strong>{location.name}</strong>

            {/*
              * Beside the name rather than on a line of its own, because it is part of
              * *which place this is* rather than part of what the journey costs — and
              * because an entry is already three rows tall without it.
              */}
            <span className="travel-where">{whereOf(location)}</span>
        </div>

        {detailOf(location, start) && (
            <span className="travel-size">{detailOf(location, start)}</span>
        )}

        {goal && (
            <span className={`travel-goal ${done ? 'done' : ''}`} title={goal.description}>
                {done ? `Finished — ${goal.title}` : goal.title}
            </span>
        )}

        <span className="travel-detail">
            {here
                ? (hereLabel ? `You are here — ${hereLabel}` : 'You are here')
                : `${distance}\u00a0${distance === 1 ? 'tile' : 'tiles'}${DOT}${days}\u00a0${days === 1 ? 'day' : 'days'}`}
        </span>

        {!here && (
            <Button
                variant="secondary"
                size="small"
                disabled={!enabled}
                onClick={() => onTravel(location)}
                /*
                 * Why it is grey, on the control that is grey.
                 *
                 * The panel already says it once, at the top, and that was judged enough
                 * — it is not. A player who has scrolled to a destination is looking at
                 * the button, and this was the one disabled control in the game with no
                 * answer on it: every other one carries its reason, down to *stand on a
                 * way out to leave*.
                 */
                title={enabled
                    ? `Travel to ${location.name} — ${days} ${days === 1 ? 'day' : 'days'}`
                    : 'You would have to be out on the road to set off. Leave here first.'}
            >
                Set out
            </Button>
        )}
    </li>
    );
};

export const FastTravelPanel: React.FC<FastTravelPanelProps> = ({
    destinations,
    enabled,
    onTravel,
    hereLabel,
    cleared,
    start
}) => {
    /*
     * Which lists are folded away, remembered across visits.
     *
     * The sidebar renders only its active tab, so this panel is unmounted the moment the
     * player looks at the map — plain state would reset the fold on every visit, which is
     * worse than not offering it. See `useRemembered`.
     */
    const [closed, setClosed] = useRemembered<string[]>('adventures.travel.closed', []);

    /*
     * Remembered for the same reason the folds are: the panel is unmounted whenever the
     * player looks at the map, and a sort that resets every visit is a sort nobody uses.
     */
    const [how, setHow] = useRemembered<Ordering>('adventures.travel.order', 'near');
    const [needle, setNeedle] = useRemembered<string>('adventures.travel.filter', '');

    const toggle = (kind: string) => setClosed(
        closed.includes(kind) ? closed.filter(one => one !== kind) : [...closed, kind]
    );

    if (destinations.length === 0) {
        return (
            <p className="panel-empty">
                Nowhere to return to yet. Towns and ruins you walk into are remembered, and
                you can come back to them from here.
            </p>
        );
    }

    return (
        <>
            {!enabled && (
                <p className="panel-empty">
                    You would have to be out on the road to set off. Leave here first.
                </p>
            )}

            <div className="travel-controls">
                <input
                    type="search"
                    className="travel-filter"
                    placeholder="Filter by name or kind"
                    aria-label="Filter destinations"
                    value={needle}
                    onChange={event => setNeedle(event.target.value)}
                />

                <label className="travel-order">
                    <span className="sr-only">Order by</span>
                    <select
                        value={how}
                        aria-label="Order destinations"
                        onChange={event => setHow(event.target.value as Ordering)}
                    >
                        {ORDERINGS.map(one => (
                            <option key={one.id} value={one.id}>{one.label}</option>
                        ))}
                    </select>
                </label>
            </div>

            {/*
              * Towns first, ruins after.
              *
              * They are different errands. A town is where you resupply, sell, take work
              * and sleep; a ruin is where you go to do the work. Sorted together by
              * distance they interleaved, so finding the nearest place to spend money
              * meant reading past three barrows — and the two are told apart only by a
              * small glyph.
              *
              * Each list keeps its own nearest-first order, which is the order that
              * matters within an errand.
              */}
            {[
                /* The party's own, first: home is the journey asked for most, and it was not on the list at all. */
                { kind: 'base', heading: 'Your bases', empty: null },
                { kind: 'city', heading: 'Towns', empty: 'No towns found yet.' },
                { kind: 'dungeon', heading: 'Ruins and deeps', empty: null }
            ].map(group => {
                const all = destinations.filter(entry => entry.location.kind === group.kind);
                const mine = order(all.filter(entry => matches(entry, needle, start)), how);

                /*
                 * A group with nothing left after filtering still shows its heading, so the
                 * player can see that the filter is what emptied it rather than wondering
                 * where the ruins went.
                 */
                if (all.length === 0 && !group.empty) return null;

                /*
                 * Nothing found yet is a sentence, not a list with a nought beside it.
                 *
                 * It read *Towns 0* with a fold arrow before the party had walked into
                 * anywhere — a control offering to hide a list that does not exist, and
                 * a number counting what the panel cannot yet do. Reported as inviting a
                 * click that does nothing, which is exactly what it was.
                 */
                if (all.length === 0) {
                    return (
                        <section className="travel-group" key={group.kind}>
                            <p className="panel-empty">{group.empty}</p>
                        </section>
                    );
                }

                const folded = closed.includes(group.kind);

                return (
                    <section className="travel-group" key={group.kind}>
                        {/*
                          * The heading *is* the control, rather than carrying one.
                          *
                          * A list long enough to want folding is long enough that the fold
                          * should be easy to hit, and the whole row is a bigger target than
                          * a chevron beside it. It is a real `button`, so it answers to the
                          * keyboard and announces its state without any help.
                          */}
                        <button
                            type="button"
                            className="travel-heading"
                            aria-expanded={!folded}
                            onClick={() => toggle(group.kind)}
                        >
                            <span className="travel-fold" aria-hidden="true">
                                {folded ? '▸' : '▾'}
                            </span>
                            {group.heading}
                            <span className="travel-count">
                                {mine.length === all.length ? all.length : `${mine.length}/${all.length}`}
                            </span>
                        </button>

                        {folded ? null : mine.length === 0 ? (
                            <p className="panel-empty">
                                {all.length === 0 ? group.empty : 'Nothing matches that filter.'}
                            </p>
                        ) : (
                            <ul className="travel-list">
                                {mine.map(entry => (
                                    <TravelEntry
                                        key={entry.location.id}
                                        entry={entry}
                                        enabled={enabled}
                                        onTravel={onTravel}
                                        hereLabel={hereLabel}
                                        cleared={cleared}
                                        start={start}
                                    />
                                ))}
                            </ul>
                        )}
                    </section>
                );
            })}

            <p className="panel-note">
                The road is safe, but the days still pass — expect the season to have moved on.
            </p>
        </>
    );
};
