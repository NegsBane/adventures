/**
 * Everybody on the stage, and what they do to one another.
 *
 * Handed who is there, it brings them on, dresses them when they change clothes and takes them
 * off again. When the engine tells of a blow it asks the rules what it did, and tells the engine
 * how much health that leaves.
 */

import { useCallback, useEffect, useRef } from 'react';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { activeConditions, tickConditions } from '../../magic/utils/Conditions';
import { reviveCharacter } from '../../game-map/utils/Combat';
import { focusOf, maxFocusOf } from '../../magic/utils/Casting';
import { Spell } from '../../magic/types/Spell';
import { castableSpellsFor } from '../../magic/utils/Power';
import { Arms, Json, Look, Order, Report, SIDE, WorkKind } from '../types';
import {
    affords, boltOf, castingRest, colorOfSpell, healthPart, isOutward, isThrown, mannerOf, NO_BOLT, reachedBy, ROUND, spellBlow, spellOutward,
    spellToHeal, spellToThrow, strikeBlow, worthDear
} from '../utils/LiveCombat';
import { showOf } from '../utils/SpellLooks';
import { lookOfCharacter } from '../utils/Looks';
import { stage } from '../utils/Stage';

/** Somebody on the stage. */
export interface Player {
    /** The stage's name for them. */
    id: string;
    side: keyof typeof SIDE;
    /** Whoever has a character: fighters, on either side. Townsfolk have only a look. */
    character?: Character;
    name: string;
    look?: Look;
    arms?: Arms;
    /** Where they come on: a cell of the stage, or some meters from the leader. */
    at?: [number, number];
    near?: number;
    /** Their place among those who come on in the same spot. */
    crowd?: number;
    yaw?: number;
    boss?: boolean;
    talks?: boolean;
    roams?: number;
    /** Where they go and stay about, as a cell of the stage, and what they do there: somebody at their work. */
    goes?: [number, number];
    work?: WorkKind;
    /** How far off they notice the party, in meters, where it is not what they are that decides it. */
    sight?: number;
    /** Goes after the party from wherever it is, without having to notice it: raiders, and whatever has seen a camp's fire. */
    hunts?: boolean;
    /** On the party's side, but not of the party the player leads: a base's defender, who holds a post. */
    posted?: boolean;
    /** Armor beside what they wear: a militia's, at its own base. */
    armour?: number;
    /** The first foe of a run: strikes seldom and clumsily, so that there is time to learn what the buttons do. */
    gentle?: boolean;
}

type Tone = 'info' | 'combat' | 'success' | 'danger';

export interface LiveCastOptions {
    /** Whether the stage is up and can be walked onto. */
    standing: boolean;
    players: Player[];
    items: Item[];
    /** The spell each member throws, where the player has chosen one, by character. */
    chosen: Record<string, string>;
    paused: boolean;
    onChange: (character: Character) => void;
    onSay: (text: string, tone: Tone) => void;
    /** A foe is down, by whose hand. */
    onDefeat: (foe: Player, victor: Player | null) => void;
    /** Who of the party lies on the ground, whenever that changes. */
    onDown?: (down: Set<string>) => void;
    onLead?: (id: string) => void;
}

/** A monster that has breathed or let loose around it does not do so again for this long, in ms. */
const BREATH_REST = 9000;

/** Milliseconds in which whatever a cast spell strikes belongs to that one cast: longer than any flies. */
const A_CAST = 2500;
/** How long after a monster draws breath it comes, in ms: time to get out of the way. */
const BREATH_WARNING = 700;
/** How near, in cells, whoever holds a post has to be for a healer of the party to reach them. */
const POST_REACH = 6;

const errandOf = (player: Player): string => (player.goes ? `${player.goes.join(',')}:${player.work ?? ''}` : '');

export const useLiveCast = (options: LiveCastOptions) => {
    const now = useRef(options);
    now.current = options;
    const { standing, players } = options;

    const told = useRef(new Map<string, { words: string; health: number; errand?: string }>());
    const led = useRef<string | null>(null);
    const changed = useRef(new Map<string, Character>());
    const fallen = useRef(new Set<string>());
    /** Which cell everybody stands on, as the stage last said. */
    const where = useRef(new Map<string, [number, number]>());
    /** When each monster last breathed, and what is still on its way. */
    const breathed = useRef(new Map<string, number>());
    const coming = useRef(new Set<ReturnType<typeof setTimeout>>());
    /** Until when each foe casts only what costs nothing, in ms: see `castingRest`. */
    const rests = useRef(new Map<string, number>());
    /** Whether anybody is after the party, as the stage last said. */
    const fights = useRef(false);

    const spellOf = useCallback((who: Character): Spell | null => {
        const wanted = now.current.chosen[who.id];
        const spell = wanted ? castableSpellsFor(who).find(one => one.id === wanted) : undefined;
        return spell && affords(who, spell) ? spell : spellToThrow(who, (rests.current.get(who.id) ?? 0) > Date.now());
    }, []);

    /** All there is to say of somebody but their health. */
    const wordsFor = useCallback((player: Player): { [key: string]: Json } => {
        const who = player.character;
        const dressed = player.look ? { look: player.look, arms: player.arms } : lookOfCharacter(who!);
        const spell = who ? spellOf(who) : null;
        const bolt = spell ? boltOf(spell) : NO_BOLT;
        const { size, ...look } = dressed.look;
        return {
            id: player.id,
            /* A foe's level with its name, over its head: it says how far from home one is (`MonsterLevels.ts`). */
            name: player.side === 'foes' && who ? `${player.name} · level ${who.level}` : player.name,
            ...look,
            size,
            arms: dressed.arms,
            spell: bolt,
            ...(who ? mannerOf(who, now.current.items, spell ? bolt : null) : { peaceful: true }),
            ...(player.boss ? { boss: true } : {}),
            ...(player.talks ? { talks: true } : {}),
            ...(player.roams ? { roams: player.roams } : {}),
            ...(player.sight ? { sight: player.sight } : {}),
            ...(player.hunts !== undefined ? { hunts: player.hunts } : {}),
            ...(player.gentle ? { pace: 0.35, skill: 0.1 } : {})
        };
    }, [spellOf]);

    /** What of them can change while they are there, in a word: the spell they have ready, and whether they hunt. */
    const saysOf = useCallback((player: Player): string =>
        `${player.character ? spellOf(player.character)?.id ?? '' : ''}${player.hunts ? ' hunts' : ''}`, [spellOf]);

    /**
     * What each companion has ready, as the stage was last told. Whoever is led does as the player says; the
     * others look first whether what costs focus is worth it here (`worthDear`), and take what is free if not.
     */
    const ready = useRef(new Map<string, string>());
    const spare = useCallback(() => {
        const foes = now.current.players.filter(one => one.side === 'foes' && one.character)
            .map(one => ({ at: where.current.get(one.id), health: one.character!.currentHealth, boss: one.boss }));
        now.current.players.forEach(player => {
            if (player.side !== 'party' || player.posted || !player.character || !told.current.has(player.id)) return;
            const usual = spellOf(player.character);
            const holds = player.id !== led.current && usual !== null && usual.focus > 0 && !worthDear(where.current.get(player.id), foes);
            const spell = holds ? spellToThrow(player.character, true) : usual;
            const key = spell?.id ?? '';
            if ((ready.current.get(player.id) ?? usual?.id ?? '') === key) return;
            ready.current.set(player.id, key);
            stage.tell({ do: 'stats', id: player.id, spell: spell ? boltOf(spell) : NO_BOLT });
        });
    }, [spellOf]);

    /** Tells the stage when somebody it has already seen has another spell ready, or none. */
    const rearm = useCallback((player: Player) => {
        const before = told.current.get(player.id);
        const says = saysOf(player);
        if (!before || !player.character || (player.side === 'party' && !player.posted) || before.words === says) return;
        before.words = says;
        stage.tell({ do: 'stats', ...wordsFor(player), arms: undefined });
    }, [saysOf, wordsFor]);

    /**
     * Who of the party lies there, told to the game when it is not as before, however it came about: a
     * blow, a trap, and also a skill, a draught or a night that got somebody up again.
     */
    const lies = useCallback(() => {
        const ours = now.current.players.filter(one => one.side === 'party' && one.character);
        const down = new Set(ours.filter(one => one.character!.currentHealth <= 0).map(one => one.id));
        if (!ours.some(one => down.has(one.id) !== fallen.current.has(one.id))) return;
        ours.forEach(one => (down.has(one.id) ? fallen.current.add(one.id) : fallen.current.delete(one.id)));
        now.current.onDown?.(down);
    }, []);

    /* A new stage is an empty one. */
    useEffect(() => {
        if (standing) return;
        told.current.clear();
        fallen.current.clear();
        breathed.current.clear();
        rests.current.clear();
        fights.current = false;
        coming.current.forEach(clearTimeout);
        coming.current.clear();
        led.current = null;
    }, [standing]);

    /* Who should be there, and as what, after every change in the game. */
    useEffect(() => {
        if (!standing) return;
        const orders: Order[] = [];
        const known = told.current;
        const party = players.filter(one => one.side === 'party' && !one.posted);
        const members = party.map(one => ({ words: wordsFor(one), player: one }));
        const partyWords = JSON.stringify(members.map(one => one.words));

        if (known.get('party')?.words !== partyWords) {
            known.set('party', { words: partyWords, health: 1 });
            ready.current.clear();
            orders.push({
                do: 'party',
                led: led.current ?? party.find(one => one.character && one.character.currentHealth > 0)?.id ?? party[0]?.id,
                members: members.map(({ words, player }) => ({ ...words, health: player.character ? healthPart(player.character) : 1 }))
            });
            members.forEach(({ player }) => {
                if (!known.has(player.id)) known.set(player.id, { words: '', health: player.character ? healthPart(player.character) : 1 });
            });
        }

        const here = new Set(players.map(one => one.id));
        [...known.keys()].forEach(id => {
            if (id === 'party' || here.has(id)) return;
            known.delete(id);
            orders.push({ do: 'remove', id });
        });

        players.filter(one => one.side !== 'party' || one.posted).forEach(player => {
            const before = known.get(player.id);
            const health = player.character ? healthPart(player.character) : 1;
            /* The fallen lie where they fell until the stage clears them away, and never come on. One of our own is helped up. */
            if (health <= 0 && !before && !player.posted && !player.talks) return;
            /* Dressing is dear to work out and foes seldom change: once, and again when their spell runs out. */
            if (before && !player.character) return;
            const spell = saysOf(player);
            if (!before) {
                const words = wordsFor(player);
                known.set(player.id, { words: spell, health, errand: errandOf(player) });
                orders.push({
                    /* Whoever holds a post for the party stands with it, and follows nobody. */
                    do: 'spawn', ...words, ...(player.posted ? { side: SIDE.others, defends: true } : { side: SIDE[player.side] }), health,
                    ...(player.near !== undefined ? { near: player.near } : { at: player.at }),
                    crowd: player.crowd ?? 0, ...(player.yaw !== undefined ? { yaw: player.yaw } : {}),
                    ...(player.goes ? { goes: player.goes } : {}), ...(player.work ? { work: player.work } : {})
                });
            } else if (before.words !== spell) {
                before.words = spell;
                orders.push({ do: 'stats', ...wordsFor(player) });
            }
            /* Off to work in the morning, and to the fire at night: they walk there themselves. */
            if (before && player.goes && before.errand !== errandOf(player)) {
                before.errand = errandOf(player);
                orders.push({ do: 'move', id: player.id, goes: player.goes, work: player.work ?? '' });
            }
        });

        /* A draught, a trap, a night's rest: whatever changed their health, the stage shows it. */
        players.forEach(player => {
            const before = known.get(player.id);
            if (!before || !player.character) return;
            const health = healthPart(player.character);
            if (Math.abs(before.health - health) < 0.001) return;
            if (player.side === 'party' && health <= 0 && !fallen.current.has(player.id)) now.current.onSay(`${player.character.name} is down.`, 'danger');
            before.health = health;
            orders.push({ do: 'health', id: player.id, health });
        });
        if (orders.length > 0) stage.tell(...orders);
        lies();
    });

    /* Everybody whose health has changed goes into the save a moment later, not at every blow. */
    const touch = useCallback((who: Character) => { changed.current.set(who.id, who); }, []);
    const flush = useCallback(() => {
        if (changed.current.size === 0) return;
        const latest = new Map(now.current.players.flatMap(one => (one.character ? [[one.character.id, one.character] as const] : [])));
        const all = [...changed.current.values()];
        changed.current.clear();
        all.forEach(who => now.current.onChange(latest.get(who.id) ?? who));
    }, []);

    const find = useCallback((id: string) => now.current.players.find(one => one.id === id) ?? null, []);

    /** Tells the stage how somebody is, with a word over their head, and the game if they fell. */
    const settle = useCallback((player: Player, by: Player | null, note?: { text: string; color: string; size?: number }) => {
        const who = player.character;
        if (!who) return;
        const health = healthPart(who);
        const before = told.current.get(player.id);
        if (before) before.health = health;
        stage.tell({ do: 'health', id: player.id, health, ...(note ? { note: note.text, color: note.color, size: note.size ?? 34 } : {}) });
        touch(who);

        if (player.side === 'party') {
            if (health <= 0 && !fallen.current.has(player.id)) now.current.onSay(`${who.name} is down.`, 'danger');
            lies();
        } else if (health <= 0 && !fallen.current.has(player.id)) {
            fallen.current.add(player.id);
            now.current.onDefeat(player, by);
        }
    }, [touch, lies]);

    /** When each spell of each caster was last told, and those in the air that have struck nobody yet. */
    const spoken = useRef(new Map<string, number>());
    const missing = useRef(new Map<string, number>());
    const applySpell = useCallback((by: Player, spell: Spell, to: Player) => {
        if (!by.character || !to.character) return;
        const friendly = by.side === to.side;
        const before = to.character.currentHealth;
        const result = spellBlow(by.character, spell, to.character, friendly, now.current.items, by.id === to.id, by.side === 'foes');
        if (!result.ok) return;
        const change = to.character.currentHealth - before;
        /* One spell that strikes five is one spell: that it is cast stands in the log once. */
        const key = `${by.id}:${spell.id}`;
        const told = Date.now() - (spoken.current.get(key) ?? 0) < A_CAST;
        spoken.current.set(key, Date.now());
        missing.current.delete(key);
        result.entries.filter(line => !told || line !== `${by.character!.name} casts ${spell.name}.`)
            .forEach(line => now.current.onSay(line, 'combat'));
        const applied = result.outcomes.find(one => one.applied)?.applied;
        const text = [change !== 0 ? `${Math.abs(change)}` : '', applied && applied !== 'light' ? applied : ''].filter(Boolean).join(' ');
        settle(to, by, text ? { text: change > 0 ? `+${text}` : text, color: colorOfSpell(spell) } : undefined);
    }, [settle]);

    /** Casts at oneself or one's own: whoever needs it most, or everybody it reaches. Says whom it reached. */
    const castAmongFriends = useCallback((by: Player, spell: Spell): Player[] => {
        const from = where.current.get(by.id);
        const friends = now.current.players.filter(one => {
            if (one.side !== by.side || !one.character) return false;
            const at = where.current.get(one.id);
            /* A guard at the far end of a base is out of reach. Whoever of the party is not on the stage is close by. */
            return !one.posted || (!!from && !!at && Math.max(Math.abs(at[0] - from[0]), Math.abs(at[1] - from[1])) <= POST_REACH);
        });
        const worst = [...friends].sort((a, b) => healthPart(a.character!) - healthPart(b.character!))[0];
        const reached = spell.delivery.kind === 'self' && spell.shape.kind === 'single' ? [by]
            : spell.shape.kind === 'single' ? [spell.payloads.some(one => one.kind === 'healing') && worst ? worst : by]
                : friends;
        reached.forEach(one => applySpell(by, spell, one));
        return reached;
    }, [applySpell]);

    /**
     * Casts what goes out from the caster: a breath or a gust ahead, a shock all around. It reaches those
     * who stand against them, never their own. Says whom it reached.
     */
    const castOutward = useCallback((by: Player, spell: Spell): Player[] => {
        const from = where.current.get(by.id);
        if (!from || by.side === 'others') return [];
        const against = now.current.players.filter(one =>
            one.character && one.character.currentHealth > 0 && (by.side === 'party' ? one.side === 'foes' : one.side === 'party'));
        const placed = against.flatMap(one => {
            const at = where.current.get(one.id);
            return at ? [{ id: one.id, at }] : [];
        });
        const ids = new Set(reachedBy(spell, from, placed));
        const reached = against.filter(one => ids.has(one.id));
        reached.forEach(one => applySpell(by, spell, one));
        return reached;
    }, [applySpell]);

    const pay = useCallback((who: Character, spell: Spell) => {
        who.focus = Math.max(0, focusOf(who) - spell.focus);
        touch(who);
    }, [touch]);

    /** The player calls for a spell by name: one that is thrown flies where they look, the others happen on the spot. */
    const cast = useCallback((byId: string, spell: Spell): string | null => {
        const by = find(byId);
        if (!by?.character) return null;
        if (!affords(by.character, spell)) return `${by.character.name} has not the focus for ${spell.name}.`;
        /* What goes out at foes is kept, and its focus with it, while there are none to meet it. */
        const against = by.side === 'party' ? 'foes' : 'party';
        if (isOutward(spell) && !now.current.players.some(one => one.side === against && one.character && one.character.currentHealth > 0)) {
            return `There is nobody here to cast ${spell.name} at.`;
        }
        /* It is made ready first, and paid for when it leaves the hand (`cast` below). */
        if (isThrown(spell)) {
            ready.current.set(byId, spell.id);
            stage.tell({ do: 'stats', id: byId, spell: boltOf(spell) }, { do: 'throw' });
            return null;
        }
        pay(by.character, spell);
        stage.tell({ do: 'note', id: byId, note: spell.name, color: colorOfSpell(spell) });
        let reached: Player[] = [];
        /* Out from the caster at those who stand against them, or to their own. */
        if (isOutward(spell)) castOutward(by, spell);
        else reached = castAmongFriends(by, spell);
        /* And it is seen: over them, around the caster, or ahead. */
        stage.tell({ do: 'magic', id: byId, ...showOf(spell, colorOfSpell(spell), reached.map(one => one.id)) });
        flush();
        return null;
    }, [find, pay, castOutward, castAmongFriends, flush]);

    useEffect(() => stage.listen((report: Report) => {
        const { items, onSay, onLead } = now.current;
        switch (report.say) {
            case 'cell':
                where.current.set(report.id, [report.x, report.y]);
                break;
            case 'away':
                /* Whoever is not on the stage stands nowhere: no breath and no blast reaches them. */
                if (report.on) where.current.delete(report.id);
                break;
            case 'pose':
                fights.current = report.fight;
                break;
            case 'led':
                led.current = report.id;
                onLead?.(report.id);
                break;
            case 'strike': {
                const by = find(report.by);
                const to = find(report.to);
                if (!by?.character || !to?.character || to.character.currentHealth <= 0) break;
                const spell = report.spell ? castableSpellsFor(by.character).find(one => one.id === report.spell) : undefined;
                if (spell) {
                    applySpell(by, spell, to);
                    break;
                }
                const blow = strikeBlow({
                    attacker: by.character, defender: to.character, items, byParty: by.side === 'party',
                    heavy: report.heavy, behind: report.behind, shot: report.shot, near: report.near, shaft: report.shaft, armour: to.armour
                });
                blow.lines.forEach(line => onSay(line, by.side === 'party' ? 'combat' : 'danger'));
                settle(to, by, { text: blow.note, color: to.side === 'party' ? '#ff7a66' : '#ffe28a', size: blow.big ? 44 : 34 });
                break;
            }
            case 'cast': {
                const by = find(report.by);
                if (!by?.character) break;
                const spell = castableSpellsFor(by.character).find(one => one.id === report.spell);
                if (!spell) {
                    stage.tell({ do: 'note', id: by.id, note: 'No spell ready', color: '#c8c8d0' });
                    break;
                }
                /* Foes pay as the party does, and then they wait: else a jackalope that has learned two prayers throws both at once, and again. */
                pay(by.character, spell);
                if (by.side === 'foes' && spell.focus > 0) rests.current.set(by.character.id, Date.now() + castingRest(by.character, spell));
                rearm(by);
                spoken.current.delete(`${by.id}:${spell.id}`);
                /* One that flies away and strikes nobody has cost as much, and nothing said so. */
                if (by.side === 'party' && isThrown(spell) && spell.focus > 0) {
                    const key = `${by.id}:${spell.id}`;
                    const flight = Date.now();
                    missing.current.set(key, flight);
                    setTimeout(() => {
                        if (missing.current.get(key) !== flight) return;
                        missing.current.delete(key);
                        now.current.onSay(`${by.character?.name ?? 'Somebody'} casts ${spell.name}, and it hits nobody.`, 'info');
                    }, A_CAST);
                }
                if (isOutward(spell)) {
                    castOutward(by, spell);
                    stage.tell({ do: 'magic', id: by.id, ...showOf(spell, colorOfSpell(spell), []) });
                } else if (!isThrown(spell)) castAmongFriends(by, spell);
                break;
            }
            default: break;
        }
    }), [find, applySpell, castAmongFriends, castOutward, pay, settle, rearm]);

    /* The slow clock: wounds that burn, focus that comes back, a healer who sees who needs them. */
    useEffect(() => {
        if (!standing) return undefined;
        const save = setInterval(flush, 500);
        const look = setInterval(spare, 700);
        const round = setInterval(() => {
            if (now.current.paused) return;
            now.current.players.forEach(player => {
                const who = player.character;
                if (!who || who.currentHealth <= 0) return;
                if (activeConditions(who).length > 0) {
                    /* Once nobody is after the party any more, what is left of the fight hurts, and puts nobody down. */
                    const report = tickConditions(who, undefined, player.side === 'party' && !fights.current ? 1 : 0);
                    if (player.side === 'party') touch(who);
                    /* That it fell is said once, with who has it on their account. */
                    report.entries.filter(line => !(report.downed && line.endsWith(' goes down.'))).forEach(line => now.current.onSay(line, report.damage > 0 ? 'danger' : 'info'));
                    settle(player, null, report.damage > 0 ? { text: `${report.damage}`, color: '#ffa04a' } : undefined);
                }
                /* A foe's comes back as the party's does. It is written down with its next wound, and not every three seconds. */
                if (player.side !== 'others' && focusOf(who) < maxFocusOf(who)) {
                    who.focus = focusOf(who) + 1;
                    if (player.side === 'party') touch(who);
                }
                rearm(player);
            });
            /*
             * A monster that has a breath, a gust or a shock around it uses it when the party is in its way: one
             * of them in a round, and each only now and then. It is seen a moment before it comes.
             */
            const at = Date.now();
            const standingParty = now.current.players.flatMap(one => {
                const cell = where.current.get(one.id);
                return one.side === 'party' && one.character && one.character.currentHealth > 0 && cell ? [{ id: one.id, at: cell }] : [];
            });
            for (const foe of now.current.players) {
                const who = foe.character;
                const from = where.current.get(foe.id);
                if (foe.side !== 'foes' || !who || who.currentHealth <= 0 || !from) continue;
                if (at - (breathed.current.get(foe.id) ?? -BREATH_REST) < BREATH_REST) continue;
                const spell = spellOutward(who);
                if (!spell || reachedBy(spell, from, standingParty).length === 0 || Math.random() < 0.4) continue;
                breathed.current.set(foe.id, at);
                who.focus = Math.max(0, focusOf(who) - spell.focus);
                now.current.onSay(`${who.name} lets loose ${spell.name}!`, 'danger');
                stage.tell(
                    { do: 'note', id: foe.id, note: spell.name, color: colorOfSpell(spell) },
                    { do: 'magic', id: foe.id, ...showOf(spell, colorOfSpell(spell), []) });
                const timer = setTimeout(() => {
                    coming.current.delete(timer);
                    const still = find(foe.id);
                    if (!still?.character || still.character.currentHealth <= 0 || now.current.paused) return;
                    castOutward(still, spell);
                    flush();
                }, BREATH_WARNING);
                coming.current.add(timer);
                break;
            }
            const party = now.current.players.filter(one => one.side === 'party' && one.character && !one.posted);
            const hurt = party.find(one => one.character!.currentHealth > 0 && healthPart(one.character!) < 0.5);
            if (!hurt) return;
            for (const healer of party) {
                const who = healer.character!;
                /* The one the player leads heals when the player says so. */
                if (healer.id === led.current || who.currentHealth <= 0) continue;
                const spell = spellToHeal(who);
                if (!spell) continue;
                pay(who, spell);
                stage.tell({ do: 'note', id: healer.id, note: spell.name, color: colorOfSpell(spell) });
                stage.tell({ do: 'magic', id: healer.id, ...showOf(spell, colorOfSpell(spell), [hurt.id]) });
                applySpell(healer, spell, hurt);
                break;
            }
        }, ROUND * 1000);
        const waiting = coming.current;
        return () => {
            clearInterval(save);
            clearInterval(look);
            clearInterval(round);
            waiting.forEach(clearTimeout);
            waiting.clear();
            flush();
        };
    }, [standing, flush, spare, settle, touch, pay, applySpell, castOutward, find, rearm]);

    /** Helps somebody of the party who is down back to their feet. */
    const helpUp = useCallback((id: string) => {
        const player = find(id);
        if (!player?.character || player.character.currentHealth > 0) return;
        /* And what put them there is over: bleeding on, they would lie there again within seconds. */
        reviveCharacter(player.character, Math.round(player.character.maxHealth * 0.2));
        now.current.onSay(`${player.character.name} is helped to their feet.`, 'success');
        settle(player, null, { text: 'Up!', color: '#8fe0a0' });
        flush();
    }, [find, settle, flush]);

    /** Something of the place hurts somebody, by nobody's hand: a pit at the bottom of which are stakes. */
    const harm = useCallback((id: string, damage: number, note: string) => {
        const player = find(id);
        if (!player?.character || player.character.currentHealth <= 0) return;
        player.character.currentHealth = Math.max(0, player.character.currentHealth - damage);
        settle(player, null, { text: note, color: '#ffe28a' });
        flush();
    }, [find, settle, flush]);

    return { cast, helpUp, harm, where, led };
};
