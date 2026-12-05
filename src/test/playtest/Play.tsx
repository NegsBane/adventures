/**
 * The game, driven one move at a time by whoever is reading the output.
 *
 * Run it:
 *
 *     npx jest --testMatch "**\/playtest/Play.tsx"
 *
 * It reads `playtest-moves.txt`, replays every move in it from a cold start, and writes
 * what the screen looks like afterwards to `playtest-state.txt`. To take the next turn you
 * append one line to the moves file and run it again.
 *
 * ## Why a driver and not a script
 *
 * There was a scripted playthrough here before — six hundred lines that walked the game by
 * itself and wrote a report. It kept finding things, and four of the things it found were
 * wrong, in the same confident voice as the real ones:
 *
 * * it decided a map tile named a settlement by asking whether the tooltip contained an em
 *   dash, which stopped being true the day every tile gained one;
 * * it walked in a fixed eight-key pattern and spent sixty steps oscillating against a wall,
 *   reporting the world beyond as empty;
 * * it matched a button by `/^Wren/` and opened the *Games* dialog instead of the character
 *   sheet, then reported the sheet's contents as missing;
 * * it ran half its checks while the party was on the overworld and reported the things that
 *   only exist inside a location as absent.
 *
 * Every one of those is the same mistake: **deciding in advance what the screen would look
 * like**, and then not looking. A script cannot notice that it is wrong, because the thing
 * that would notice is the thing that has been automated away.
 *
 * So this file automates the *hands* and nothing else. It presses what it is told and reports
 * what happened. Which button is worth pressing, whether the party actually moved, and
 * whether a section is even applicable here are judgements, and they stay with the reader.
 *
 * ## Replay rather than a live session
 *
 * Each run starts cold and replays the whole list, so the moves file *is* the reproduction:
 * anything found comes with the exact sequence that found it.
 *
 * That only works if the same moves mean the same thing twice, and **they did not**. A new
 * game's party id is `party_${Date.now()}_${Math.random()}` and the world seed is derived
 * from it, so every run built a different world: twenty identical moves ended at (-6, -6) on
 * day 4 one run and (28, -17) on day 1 the next. Found by playing the same moves twice and
 * looking at where they landed, which is the only way it could have been found.
 *
 * So the clock and the coin are pinned below. The game is seeded and deterministic once its
 * seed is (ADR-005); this is the one thing upstream of the seed. `Math.random` becomes a
 * seeded stream rather than a constant, because a constant would flatten every dice roll in
 * the game and a playtest that never misses is not a playtest.
 */

import { characterShelf, partyShelf, sessionShelf, worldShelf, itemShelf } from './Storage';

jest.mock('../../features/character-builder/utils/CharacterStorage', () => {
    const actual = jest.requireActual('../../features/character-builder/utils/CharacterStorage');
    const mem = jest.requireActual('./Storage');
    return {
        CharacterStorage: {
            ...mem.characterShelf,
            createBaseCharacter: actual.CharacterStorage.createBaseCharacter
                .bind(actual.CharacterStorage)
        }
    };
});

jest.mock('../../features/party/utils/PartyStorage', () => ({
    PartyStorage: jest.requireActual('./Storage').partyShelf
}));
jest.mock('../../features/game-map/utils/SessionStorage', () => ({
    SessionStorage: jest.requireActual('./Storage').sessionShelf
}));
jest.mock('../../features/world/utils/WorldStorage', () => ({
    WorldStorage: jest.requireActual('./Storage').worldShelf
}));
jest.mock('../../features/items/utils/EnhancedItemStorage', () => ({
    EnhancedItemStorage: jest.requireActual('./Storage').itemShelf
}));

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { act } from '@testing-library/react';
import { sitDown, Table, wholeCatalogue } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';

void characterShelf; void partyShelf; void sessionShelf;
void worldShelf; void itemShelf;

const MOVES = 'playtest-moves.txt';
const STATE = 'playtest-state.txt';

const out: string[] = [];
const say = (line = ''): void => { out.push(line); };

/* ---- What the screen looks like ------------------------------------------ */

/**
 * The overworld, as characters.
 *
 * A different question from the one the floor map answers. Underground the thing worth
 * seeing is the walls; out here it is **where the places are**, because a settlement four
 * tiles off is the whole reason to pick a direction. So a named location is a letter and
 * everything else is terrain.
 *
 * Told apart by the marker the view draws, not by the tooltip — the old script guessed a
 * place from a tooltip's punctuation and counted two hundred tiles of ocean as somewhere to
 * go. A settlement carries `.overworld-location`, which is not a guess.
 */
const drawWorld = (): string[] => {
    const grid = document.querySelector<HTMLElement>('.overworld-grid');
    if (!grid) return [];

    const tiles = [...grid.querySelectorAll<HTMLElement>('.overworld-tile')];
    const columns = Number(grid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
    if (columns === 0 || tiles.length === 0) return [];

    const named: string[] = [];

    const mark = (tile: HTMLElement): string => {
        if (tile.classList.contains('party-here')) return '@';

        const place = tile.querySelector('.overworld-location');
        if (place) {
            const title = tile.getAttribute('title') ?? '';
            const letter = String.fromCharCode(97 + (named.length % 26));
            named.push(`${letter}: ${title.split(' — ')[0]} `
                + `${title.match(/\(-?\d+, *-?\d+\)/)?.[0] ?? '(?)'}`);
            return letter.toUpperCase();
        }

        if (tile.classList.contains('impassable')) return '~';
        if (tile.classList.contains('reachable')) return '+';
        return '.';
    };

    const rows: string[] = [];
    for (let y = 0; y * columns < tiles.length; y++) {
        rows.push(tiles.slice(y * columns, (y + 1) * columns).map(mark).join(''));
    }

    return named.length > 0 ? [...rows, '', ...named] : rows;
};

/**
 * One dungeon cell, as a character. See `drawMap`.
 *
 * Out of `drawMap` so the notable-cells list can use it too. That list read the cell's text,
 * which printed a blank for a townsperson once they were a portrait.
 */
const markOf = (cell: HTMLElement): string => {
    const has = (what: string) => cell.classList.contains(what);
    if (has('active-entity')) return '@';
    if (has('unseen')) return ' ';
    if (has('void')) return ' ';
    if (has('leads-out')) return 'E';
    if (has('leads-away')) return '>';
    if (has('hazard')) return '^';
    if (cell.querySelector('.entity-token, .entity-figure:not(.party)')) return 'N';
    // A townsperson is a portrait now, with no text to read the glyph from.
    if (cell.querySelector('.person-token')) return '☺';

    /*
     * Something standing on reachable ground — a person, a chest — is drawn as itself.
     * `+` is only for the plain floor you could step onto, or the chest vanishes into
     * the highlight around it.
     *
     * Pictures (doors, stairs, chests, levers) keep their old glyph as hidden text, so the
     * cell's text is still the glyph.
     */
    const glyph = (cell.textContent ?? '').trim();
    const bare = glyph.length === 0 || glyph === '·';
    if (has('reachable')) return bare ? '+' : [...glyph][0];

    // Floor the party remembers but cannot see from here, which the map draws dimmer.
    if (bare && has('remembered')) return ',';
    return glyph.length > 0 ? [...glyph][0] : '.';
};

/**
 * The map, as characters.
 *
 * The single most useful thing to be able to see, and the thing the old script never looked
 * at: it walked blind and could not tell a wall from a corridor. The grid is a flat list of
 * cells in row order and its inline `grid-template-columns` says how wide a row is.
 *
 * Read off the **classes and glyph**, not the tooltip, because that is what a player sees.
 */
const drawMap = (): string[] => {
    const grid = document.querySelector<HTMLElement>('.dungeon-grid');
    if (!grid) return drawWorld();

    const cells = [...grid.querySelectorAll<HTMLElement>('.dungeon-cell')];
    const columns = Number(grid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
    if (columns === 0 || cells.length === 0) return [];

    const rows: string[] = [];
    for (let y = 0; y * columns < cells.length; y++) {
        rows.push(cells.slice(y * columns, (y + 1) * columns).map(markOf).join(''));
    }
    return rows;
};

/** Everything a person would read before deciding what to do next. */
const describe = (table: Table, moves: string[]): void => {
    say(`moves replayed: ${moves.length}`);
    moves.forEach((one, at) => say(`  ${String(at + 1).padStart(3)}. ${one}`));

    say();
    say(`━━━ where ${'━'.repeat(56)}`);
    say(`  ${table.banner().slice(0, 150)}`);
    const date = document.querySelector('.party-date')?.textContent;
    if (date) say(`  date: ${date}`);
    /* The portrait's bar, which is all a player sees without hovering. */
    document.querySelectorAll<HTMLElement>('.party-strip-member').forEach(member => {
        const name = member.querySelector('.party-portrait')?.getAttribute('aria-label')
            ?.replace(/^Open (.*)'s sheet$/, '$1');
        const tone = member.querySelector('.party-portrait')?.className.split(' ')[1];
        const fill = member.querySelector<HTMLElement>('.health-fill')?.style.width;
        say(`  party: ${name} — health bar ${fill} (${tone})`);
    });

    const map = drawMap();
    if (map.length > 0) {
        say();
        say(`━━━ the map (@ is the party, ☺ a townsperson, , floor out of sight) ${'━'.repeat(4)}`);
        map.forEach(row => say(`  ${row}`));
    }

    /*
     * What the cells that are not plain floor say when hovered, once each. A letter on the
     * map above is a guess at what a thing is; its tooltip is what the game says it is.
     */
    const grid = document.querySelector<HTMLElement>('.dungeon-grid');
    const columns = Number(grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
    const notable = [...document.querySelectorAll<HTMLElement>('.dungeon-grid .dungeon-cell')]
        .map((cell, at) => ({ cell, at }))
        .filter(({ cell }) => !cell.classList.contains('unseen')
            && !cell.classList.contains('void'))
        .map(({ cell, at }) => ({
            title: (cell.getAttribute('title') ?? '').replace(/\s+/g, ' ').trim(),
            where: columns > 0 ? `${at % columns},${Math.floor(at / columns)}` : '?',
            glyph: markOf(cell).trim()
        }))
        .filter(({ title }) => title.length > 0 && !/^(Floor|Wall)\b/.test(title));
    if (notable.length > 0) {
        say();
        say(`━━━ notable cells, as hovered (x,y from the map's top left) ${'━'.repeat(8)}`);
        const seen = new Set<string>();
        notable.filter(({ title }) => !seen.has(title) && seen.add(title))
            .slice(0, 30)
            .forEach(({ title, where, glyph }) =>
                say(`  ${where.padEnd(6)} ${glyph || ' '}  ${title.slice(0, 140)}`));
    }

    say();
    say(`━━━ can press ${'━'.repeat(52)}`);
    /*
     * Map cells are controls too, and there are hundreds of them named `█` or `·`.
     * Counted rather than listed: the interesting thing about them is the map above.
     */
    const all = table.options();
    const named = all.filter(one => one.trim().length > 2);
    named.forEach(one => say(`  ${one.slice(0, 110)}`));
    say(`  (and ${all.length - named.length} map cells)`);

    const no = table.refusals();
    if (no.length > 0) {
        say();
        say(`━━━ refused, and why ${'━'.repeat(45)}`);
        no.forEach(one => say(`  ${one.slice(0, 150)}`));
    }

    /* Every open card but the log, which has its own section below. */
    document.querySelectorAll('.panel-flyout').forEach(card => {
        if (card.querySelector('.log-list')) return;
        say();
        say(`━━━ an open card ${'━'.repeat(48)}`);
        say(`  ${(card.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 1500)}`);
    });

    const log = table.log();
    if (log.length > 0) {
        say();
        say(`━━━ the log, latest last ${'━'.repeat(41)}`);
        log.slice(-10).forEach(one => say(`  ${one.slice(0, 140)}`));
    }

    /*
     * A dialog covers the map, so what it says is the whole screen while it is open.
     * Trimmed hard: this is a prompt to decide from, not a transcript.
     */
    const dialog = document.querySelector('[role="dialog"]');
    if (dialog) {
        say();
        say(`━━━ the dialog on screen ${'━'.repeat(41)}`);
        say(`  ${(dialog.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 3000)}`);
    }
};

/* ---- Doing what the moves file says --------------------------------------- */

/** One line of the moves file, done. Returns what happened, for the trace. */
const doMove = async (table: Table, line: string): Promise<string> => {
    const [verb, ...rest] = line.trim().split(/\s+/);
    const argument = rest.join(' ');

    const pattern = (raw: string): string | RegExp =>
        raw.startsWith('/') && raw.endsWith('/')
            ? new RegExp(raw.slice(1, -1))
            : raw;

    switch (verb) {
        case 'press':
            return (await table.press(pattern(argument), line, 1_500))
                ? 'pressed' : 'NOT OFFERED';
        case 'key':
            await table.key(argument, line);
            return 'pressed the key';
        case 'tile':
            return (await table.pressTile(pattern(argument), line))
                ? 'clicked the tile' : 'NO SUCH TILE';
        case 'cell': {
            /* A map cell by its x,y from the top left, the numbers the state file prints. */
            const [x, y] = argument.split(',').map(Number);
            const grid = document.querySelector<HTMLElement>('.dungeon-grid');
            const columns = Number(
                grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
            const cell = grid?.querySelectorAll<HTMLElement>('.dungeon-cell')[y * columns + x];
            if (!cell) return 'NO SUCH CELL';
            await table.user.click(cell);
            await act(async () => { await Promise.resolve(); });
            table.look(line);
            return `clicked ${cell.getAttribute('title') ?? 'a cell'}`;
        }
        case 'wait':
            return (await table.settle(pattern(argument), 8_000))
                ? 'appeared' : 'never appeared';
        case 'look':
            table.look(line);
            return 'looked';
        default:
            return `UNKNOWN MOVE — expected press | key | tile | wait | look`;
    }
};

jest.setTimeout(240_000);

it('plays the moves it is given', async () => {
    const moves = existsSync(MOVES)
        ? readFileSync(MOVES, 'utf8').split('\n')
            .map(one => one.replace(/#.*$/, '').trim())
            .filter(one => one.length > 0)
        : [];

    /*
     * Pin the two things a new game reaches for outside its own seed. See the note above.
     *
     * Installed before `sitDown` and never restored: everything after this point is the run,
     * and a clock that started moving halfway through would be worse than one that never did.
     */
    let state = 0x9e3779b9;
    Math.random = () => {
        state = (state + 0x6d2b79f5) | 0;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
    Date.now = () => 1_772_000_000_000;

    /*
     * A `localStorage` that keeps what it is given. The unit-test setup stubs it with
     * `jest.fn()`s that remember nothing, so a pinned card was forgotten the moment the
     * panel menu remounted on the way out of a town — a fault of the stub, not the game.
     */
    const kept = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: {
            getItem: (key: string) => kept.get(key) ?? null,
            setItem: (key: string, value: string) => { kept.set(key, String(value)); },
            removeItem: (key: string) => { kept.delete(key); },
            clear: () => { kept.clear(); },
            key: (at: number) => [...kept.keys()][at] ?? null,
            get length() { return kept.size; }
        }
    });

    /*
     * Made the way the Character Builder makes one, not by the unit tests' factory.
     *
     * The factory builds a bare record — no kit, no coin — which is right for a test that
     * wants nothing in the way and wrong for a playthrough: the first session on it found
     * a purse of 0c and a pack weighing nothing, and nearly reported it as the game's.
     */
    const hero = {
        ...CharacterStorage.createBaseCharacter(
            'Wren', 'user', 'human', 'fighter', 'soldier', 'folk_hero', 'human_warrior'),
        id: 'hero'
    };
    const table = await sitDown({ characters: [hero], items: wholeCatalogue() });

    await table.settle(/Begin|Party|Set out|Stranger/, 20_000);

    /*
     * And re-pinned at every move, from where the move sits in the file.
     *
     * One stream from boot was not enough: something in the UI draws from `Math.random` a
     * number of times that depends on timing, so by the time *Set out* made the party id the
     * stream was somewhere different each run — the same eight moves met a woman called
     * Ceolwen one run and Vig the next. Restarting the stream per move bounds that drift to
     * within a single move, and a party id is made by the first draw of its move.
     */
    const done: string[] = [];
    for (const [at, line] of moves.entries()) {
        state = (0x9e3779b9 ^ Math.imul(at + 1, 0x85ebca6b)) | 0;
        const what = await doMove(table, line);
        done.push(`${line}  →  ${what}`);
    }

    describe(table, done);

    writeFileSync(STATE, out.join('\n'), 'utf8');
});
