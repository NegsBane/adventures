/**
 * A conversation with somebody in a town.
 *
 * Every person in a settlement used to be one line in the event log — the innkeeper
 * mentioned the room at the back and there was no room, the smith offered to look at your
 * edges and there was nothing to hand him. This is where a trade becomes something you can
 * actually use.
 *
 * Four shapes of conversation, decided by `Services.ts`:
 *
 * - **rest** — a bed. Coin, one night, everyone whole again.
 * - **care** — a chapel. Free, three days, the same result. The charter-safe road.
 * - **shop** — gear, bought and sold, from a shelf that turns over weekly.
 * - **commodities** — bulk goods, which is what the Market tab has been pricing all along.
 * - **teaching** — a spell, for coin and for days. See `magic/utils/Teaching.ts`.
 *
 * Teaching is drawn separately from the four rather than as a fifth, because it is not
 * exclusive with them: a hedgewitch keeps a shelf **and** will sit down with you, the
 * same way an ostler has a tack room and a stable.
 *
 * Anyone else simply says their line and is thanked for it. A town where every single
 * person is a vendor is a shopping list rather than a place.
 */

import React, { ComponentProps, useEffect, useMemo, useState } from 'react';
import {
    Quest, canHandIn, describeStep, describeHandIn, isQuestDone, isStepDone, thingsAskedFor
} from '../../quests/types/Quest';
import { asCarried, givenSaid, handOver, leavesShort } from '../../quests/utils/HandOver';
import { recordSpoken } from '../../quests/utils/QuestProgress';
import { GuildPanel } from '../../guild/components/GuildPanel';
import { CraftingPanel } from '../../crafting/components/CraftingPanel';
import { Character } from '../../character-builder/types/Character';
import { Item, Price, formatPrice } from '../../items/types/Item';
import { Button, useEscape } from '../../../shared';
import { createRng } from '../../../shared/utils/Rng';
import { withArticle } from '../../../shared/utils/Words';
import { TownService, alsoSmith } from '../utils/Services';
import { CONVEYANCES, isMadeOnly } from '../../party/types/Conveyance';
import { ANIMALS, AnimalKind } from '../../bases/data/Animals';
import { conveyancePicture } from '../../party/utils/ConveyancePictures';
import { npcPortrait } from '../../game-map/utils/NpcPortraits';
import { saidOf } from '../../game-map/data/Pronouns';
import { TalkContext } from '../../game-map/data/Answers';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';
import { TalkPanel } from './TalkPanel';
import { Picture } from '../../game-map/components/Picture';
import { Biome } from '../../world/types/Biome';
import { PricingContext, toCopper, fromCopper, priceFor, LEARNING_TAG } from '../utils/Pricing';
import {
    shopStock, offerPriceFor, willBuy, canPay, pay, receive, StockEntry
} from '../utils/Shops';
import {
    COMMODITIES, buyPrice, salePrice, buyCargo, sellCargo,
    cargoSpace, loadsOf, cargoCapacity, Cargo
} from '../utils/Cargo';
import {
    addToInventory, removeFromInventory, getInventoryQuantity
} from '../../character-builder/utils/EquipmentManager';
import {
    lessonsFrom, priceOfLesson, refusalToLearn, teach, LESSON_DAYS
} from '../../magic/utils/Teaching';
import { describeSpell } from '../../magic/utils/Describe';
import { isClaimedElsewhere } from '../../../shared/utils/KeyTargets';
import { useItemTip } from './ItemTip';
import { maxFocusOf } from '../../magic/utils/Casting';

/** Everything a town conversation needs that the map itself does not know. */
export interface TownContext {
    members: Character[];
    items: Item[];
    purse: Price;
    setPurse: (purse: Price) => void;
    cargo: Cargo;
    commitTrade: (next: { cargo: Cargo; purse: Price }) => void;
    onCharacterChange: (character: Character) => void;
    restParty: (options: { days: number; cost?: Price }) => boolean;
    pricing: PricingContext;
    /** Day of the run. Shelves turn over weekly, like guild rosters. */
    day: number;
    /** How established the settlement is; a hamlet stocks less than a city. */
    difficulty: number;
    /** Boats and mounts the party already owns, by id. */
    conveyances: string[];
    /** On the coast or beside it (`WorldLocation.shore`); absent inland. */
    shore?: 'on' | 'beside';
    /** The trade that sells arms here for want of a smith (`Services.smithsStandIn`). */
    standsInForSmith?: string | null;
    /** Whether the open sea is near enough to haul a hull to (`ChunkGeneration.seaWithinReach`). */
    nearSea?: boolean;
    /** Buy one for the party. False when the purse is short or they have it already. */
    buyConveyance: (id: string) => boolean;
    /** A farm animal bought for the party, to pen at a base (`bases/data/Animals.ts`). Says what happened. */
    buyAnimal?: (kind: AnimalKind) => string;
    /** Where the party is standing, for deciding what work can be settled here. */
    locationId: string | null;
    /**
     * Every job the settlement knows about, in whatever state.
     *
     * The whole list rather than a filtered one, because the filtering is about *this*
     * person — what they are offering and what they are owed — and the panel is the
     * only place that knows who is being spoken to.
     */
    quests: Quest[];
    acceptQuest: (questId: string) => void;
    completeQuest: (questId: string, here: { locationId: string | null; roles: string[] }) => void;
    /** Credit this conversation against any job that asked for it. */
    recordConversation?: (role?: string) => void;
    /**
     * The guild’s business, for the one conversation that has a guild behind it.
     *
     * Passed as the panel’s own props rather than as a dozen fields, because that is
     * what it is: the Guild tab used to render this and the tab is gone. Absent
     * outside a settlement the party can be recruited in.
     */
    guild?: ComponentProps<typeof GuildPanel>;
    /**
     * Whether this settlement has a guildhall anywhere in it. Without one, whoever keeps the
     * beds keeps word of who is looking for work — see `GuildPanel.hireOnly`.
     */
    guildhallHere?: boolean;
    /** And the forge, for the same reason. The Forge tab is gone the same way. */
    crafting?: ComponentProps<typeof CraftingPanel>;
    /** What this person can be asked, and everything their answers are made of. Null where there is no town. */
    talk?: (conversation: Pick<NpcConversation, 'name' | 'title' | 'role' | 'at' | 'recruit'>) => TalkContext | null;
    /** Whether somebody of this name plies a trade in this town: a job is theirs, and not any other's of the trade. */
    isHere?: (name: string) => boolean;
}

export interface NpcConversation {
    markerId: string;
    name: string;
    title: string;
    line: string;
    role?: string;
    service: TownService | null;
    /** Somebody who would come with the party, if asked. */
    recruit?: { name: string; race: string; className: string; character?: Character };
    /** The cell they stand on. */
    at?: { x: number; y: number };
}

interface NpcPanelProps {
    conversation: NpcConversation;
    town: TownContext;
    onClose: () => void;
    /** Take them up on `conversation.recruit`. */
    onRecruit?: () => void;
}

const priceLabel = (price: Price) => formatPrice(price);

/**
 * What goes out of the packs with a job that asked for something, before it is given: which things, and
 * which other job then has too few. Nothing for a job that asked for nothing to be brought.
 */
const HandingOver: React.FC<{ quest: Quest; town: Pick<TownContext, 'members' | 'items' | 'quests'> }> = ({ quest, town }) => {
    const { given } = handOver(quest, town.members, town.items);
    if (given.length === 0) return null;
    return (
        <p className="offer-gives">
            They take: <strong>{givenSaid(given)}</strong>.
            {leavesShort(quest, town.quests, town.members, town.items).map(one => (
                <span key={one.title} className="offer-short"> “{one.title}” needs such things too, and is left with {one.have} of {one.required}.</span>
            ))}
        </p>
    );
};

/** Whether days of care would do anybody any good. */
const needsCare = (who: Character): boolean => who.currentHealth < who.maxHealth
    || (who.injuries ?? []).length > 0 || (who.focus ?? maxFocusOf(who)) < maxFocusOf(who);

/**
 * What ends a conversation, from the keyboard.
 *
 * `Done` was the only way out of a town conversation and it had to be found with the mouse,
 * which is a nuisance in a game whose whole tactical layer is driven from the keys — and
 * `Enter` and `Space` are what anybody presses to end a dialogue without thinking about it.
 *
 * The guards are the whole of the difficulty. This panel is mostly *buttons* — buy, sell,
 * learn, take it on, hand it in — and a focused button is already activated by both of these
 * keys by the browser. Firing here as well would buy the thing **and** close the shop on one
 * press. The selectors for who carries what are `select` elements, which own their own keys
 * outright. `isClaimedElsewhere` is exactly that pair of questions, and it lives in `shared`
 * rather than here because the tactical map learned the same lesson first.
 */
const useDoneKeys = (onDone: () => void): void => {
    useEscape(onDone);
    useEffect(() => {
        const handle = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            if (isClaimedElsewhere(event)) return;

            event.preventDefault();
            onDone();
        };

        window.addEventListener('keydown', handle);
        return () => window.removeEventListener('keydown', handle);
    }, [onDone]);
};

export const NpcPanel: React.FC<NpcPanelProps> = ({ conversation, town, onClose, onRecruit }) => {
    useDoneKeys(onClose);

    const forSmith = conversation.role !== undefined && conversation.role === town.standsInForSmith;
    const service = conversation.service && forSmith ? alsoSmith(conversation.service) : conversation.service;

    /* A shop, or a house with beds and a kitchen. A trader has loads and no shelf, but for the smith's things where there is no smith. */
    const sells = service?.kind === 'shop' || (service !== null && forSmith) || (service?.kind === 'rest' && service.deals.length > 0);

    /*
     * The two panels a conversation can open inside itself.
     *
     * Named here rather than tested inline twice, because the closing note below has to
     * ask the same question the renderer does — and when it asked a different one it
     * told a guildmaster standing in their own guildhall that they had nowhere to be.
     */
    const keepsWord = (conversation.role === 'host' || conversation.role === 'innkeeper')
        && town.guildhallHere === false;
    const hasGuild = (conversation.role === 'guildmaster' || keepsWord) && town.guild !== undefined;

    const hasForge = (conversation.role === 'smith' || conversation.role === 'armourer')
        && town.crafting !== undefined;

    /**
     * Whether this settlement has water a boat could be launched into.
     *
     * Read off the biome rather than from a harbour building, because a quay is a town
     * part with nobody standing on it — there is no harbourmaster to ask. The coast is
     * where hulls are, which is also why a factor is the one who sells them: he is the
     * person who knows whose boat is whose.
     */
    /*
     * And a town *beside* the coast has the water at the end of its street — the one in the
     * report had the sea on two sides of its tile and was inland by the old rule.
     */
    /* And one whose sea is an hour's haul away: an island's only town had a boatwright and no boats. */
    const waterside = town.shore !== undefined || town.nearSea === true
        || town.pricing.biome === Biome.Coast || town.pricing.biome === Biome.Ocean;

    /** Everything true of standing here, for the hand-in rule. */
    const here = useMemo(
        () => ({
            locationId: town.locationId, roles: conversation.role ? [conversation.role] : [], name: conversation.name, isHere: town.isHere
        }),
        [town.locationId, conversation.role, conversation.name, town.isHere]
    );

    /**
     * What this person has going, and what they are waiting on.
     *
     * Matched on the **trade**, because a settlement’s people are derived from its seed and a
     * job bound to one of them by id would break the moment the town grew a quarter — and, of two
     * of a trade, on the name: the job is that one’s, as long as they are about.
     */
    const { isHere } = town;
    const offers = useMemo(
        () => town.quests.filter(quest =>
            quest.status === 'offered'
            && quest.giver.locationId === town.locationId
            && quest.giver.role === conversation.role
            && (quest.giver.name === conversation.name || !isHere?.(quest.giver.name))),
        [town.quests, town.locationId, conversation.role, conversation.name, isHere]
    );

    const talk = town.talk?.(conversation) ?? null;

    const owed = useMemo(
        () => town.quests.filter(quest => canHandIn(quest, here)),
        [town.quests, here]
    );
    /** Jobs of theirs that go on, and that want something brought: what is still missing is said here too. */
    const awaited = useMemo(
        () => town.quests.filter(quest => quest.status === 'active' && !isQuestDone(quest) && thingsAskedFor(quest) !== null
            && canHandIn({ ...quest, at: quest.steps.length }, here)),
        [town.quests, here]
    );
    const [notice, setNotice] = useState<string | null>(null);
    /* Whether everything a job asks to be brought is in the packs, and is owed to this one: it could be handed over as soon as it is taken. */
    const couldGive = (quest: Quest): boolean => thingsAskedFor(quest) !== null && canHandIn(
        recordSpoken([asCarried(quest, town.members, town.items)], { role: conversation.role, locationId: town.locationId })[0], here);
    /* How many jobs were taken on in this conversation. */
    const [takenOn, setTakenOn] = useState(0);

    /*
     * A job that asked the party to go and see somebody has been answered by their
     * standing here. Nothing has to be said back: this is a game about arriving, and an
     * errand that also required a dialogue tree would be a different game.
     *
     * ## Once per person, not once per render
     *
     * This depended on `town`, which `GameMap` rebuilds on every render — deliberately, and
     * it says why. So the effect ran on every render, and crediting a step is a `setSession`,
     * and a `setSession` is another render. The only thing standing between that and an
     * infinite loop was `recordConversation`'s identity guard, and `Array.map` allocates
     * unconditionally, so the guard was never true. React counted fifty and threw *Maximum
     * update depth exceeded*, which unmounts the root: **a white page**.
     *
     * `QuestProgress` has been fixed to report *nothing changed* honestly, which breaks the
     * loop at the root. This is the other half, and it is the half that is about meaning
     * rather than about safety: walking up to somebody is **one** arrival. On a step wanting
     * three of them, a per-render effect would have counted all three off the first person
     * the party spoke to.
     *
     * Keyed on the marker, so it fires once per person the panel is opened on. The callback
     * is deliberately not a dependency — it closes over the session and changes whenever
     * anything does, which is the thing being fixed.
     */
    useEffect(
        () => town.recordConversation?.(conversation.role),
        /*
         * And once more for a job just taken from them. One that says to bring something and speak to the
         * guildmaster, taken from the guildmaster with it in the packs, waited for the party to go out and
         * come in again.
         */
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [conversation.markerId, takenOn]
    );

    /**
     * Who is doing the carrying.
     *
     * ADR-006 keeps inventory per character, so a purchase has to land in *somebody's* pack.
     * The leader by default, changeable here — which is also the only place it matters.
     */
    const [holderId, setHolderId] = useState<string>(town.members[0]?.id ?? '');
    const holder = town.members.find(member => member.id === holderId) ?? town.members[0] ?? null;

    const week = Math.floor(town.day / 7);

    /*
     * The shelf.
     *
     * Seeded on the marker and the week (see `Shops.ts`): the same shop shows the same
     * stock all week and something different next week, so coming back is worth it and
     * re-entering the building is not.
     */
    const stock: StockEntry[] = useMemo(() => {
        if (!service || !sells) return [];
        return shopStock({
            rng: createRng(conversation.markerId),
            catalog: town.items,
            service,
            context: town.pricing,
            week,
            difficulty: town.difficulty
        });
    }, [service, sells, conversation.markerId, town.items, town.pricing, week, town.difficulty]);

    /** Bought items are marked here rather than removed, so the shelf shows what is gone. */
    const [sold, setSold] = useState<Record<string, number>>({});
    /* Point at a shelf's item, or one they will buy, to read it; the shop's price is on its button. */
    const itemTip = useItemTip({ price: false });
    /* What buying an animal said. */
    const [livestockSaid, setLivestockSaid] = useState<string | null>(null);

    /*
     * And what this one will teach, which turns over on the same clock the shelf does.
     *
     * Seeded on the marker and the week for the three reasons `shopStock` gives: a
     * teacher who cannot teach Fireball today cannot teach it all week, coming back
     * costs the days it takes, and a save reloaded offers what it offered before.
     */
    const lessons = useMemo(() => {
        if (!service?.teaches) return [];
        return lessonsFrom({
            rng: createRng(conversation.markerId),
            week,
            difficulty: town.difficulty
        });
    }, [service?.teaches, conversation.markerId, week, town.difficulty]);

    /**
     * What this teacher is asking, here, of these people.
     *
     * The same road every other price in the panel takes. `LEARNING_TAG` names nothing any
     * biome produces, so the land has no view on a spell and the faction levy and the
     * party's standing are what is left — a Crown city is dearer than a Consortium one, and
     * a party the holder thinks well of is asked less.
     *
     * One function rather than the figure worked out twice, because the shown price and the
     * charged price disagreeing is the single worst way this could be wrong.
     */
    const lessonCost = (spell: Parameters<typeof priceOfLesson>[0]): Price =>
        priceFor(priceOfLesson(spell), LEARNING_TAG, town.pricing);

    const buy = (entry: StockEntry) => {
        if (!holder) return;
        const left = entry.quantity - (sold[entry.item.id] ?? 0);
        if (left <= 0) return;

        const result = pay(town.purse, entry.price);
        if (!result.ok) {
            setNotice(result.reason ?? 'Not enough coin.');
            return;
        }

        town.setPurse(result.purse);
        town.onCharacterChange(addToInventory(holder, entry.item.id, 1));
        setSold(previous => ({ ...previous, [entry.item.id]: (previous[entry.item.id] ?? 0) + 1 }));
        setNotice(`Bought ${entry.item.name} for ${priceLabel(entry.price)}.`);
    };

    /** What the party is carrying that this shopkeeper has any use for. */
    const sellable = useMemo(() => {
        if (!service || service.kind !== 'shop' || !holder) return [];
        const byId = new Map(town.items.map(item => [item.id, item]));

        return (holder.inventory?.items ?? [])
            .map(slot => byId.get(slot.itemId))
            .filter((item): item is Item => item !== undefined && willBuy(item, service))
            .map(item => ({
                item,
                quantity: getInventoryQuantity(holder, item.id),
                offer: offerPriceFor(item, town.pricing)
            }))
            .filter(entry => entry.quantity > 0);
    }, [service, holder, town.items, town.pricing]);

    const sell = (item: Item, offer: Price) => {
        if (!holder) return;
        town.onCharacterChange(removeFromInventory(holder, item.id, 1));
        town.setPurse(receive(town.purse, offer));
        setNotice(`Sold ${item.name} for ${priceLabel(offer)}.`);
    };

    const rest = () => {
        if (!service) return;
        const cost = service.copperEach > 0
            ? { gold: 0, silver: 0, copper: service.copperEach * Math.max(1, town.members.length) }
            : undefined;

        if (cost && !canPay(town.purse, cost)) {
            setNotice('Not enough coin for beds. The chapel will do it for nothing, given the days.');
            return;
        }

        const ok = town.restParty({ days: service.days, cost });
        setNotice(ok
            ? `Everyone is whole again. ${service.days === 1 ? 'A night passes' : `${service.days} days pass`}.`
            : 'Not enough coin.');
    };

    /**
     * Pay for a lesson, sit through it, and come out knowing something.
     *
     * Through `restParty` rather than through a path of its own, and that is the honest
     * model rather than a shortcut: two days pass and the party is put up while they
     * pass. It also means the purse, the calendar and everything else a day costs are
     * handled in the one place that already knows how — a second road to *spend days*
     * would be a second road to get the season wrong.
     *
     * Charged **before** anything is learnt, because `restParty` is the step that can
     * fail. Teaching first and discovering the purse was short would hand the spell over
     * for nothing.
     */
    const takeLesson = (spell: Parameters<typeof teach>[1]) => {
        if (!holder) return;

        const refusal = refusalToLearn(holder, spell);
        if (refusal) {
            setNotice(refusal);
            return;
        }

        const cost = lessonCost(spell);
        if (!town.restParty({ days: LESSON_DAYS, cost })) {
            setNotice('Not enough coin for the lesson.');
            return;
        }

        const result = teach(holder, spell);
        if (result.ok) town.onCharacterChange(holder);
        setNotice(result.entry);
    };

    const restCost: Price = {
        gold: 0,
        silver: 0,
        copper: (service?.copperEach ?? 0) * Math.max(1, town.members.length)
    };

    const trade = (tag: string, loads: number) => {
        const commodity = COMMODITIES.find(good => good.tag === tag);
        if (!commodity) return;

        const result = loads > 0
            ? buyCargo({
                cargo: town.cargo, purse: town.purse, commodity, loads, context: town.pricing,
                capacity: cargoCapacity(town.conveyances)
            })
            : sellCargo({ cargo: town.cargo, purse: town.purse, commodity, loads: -loads, context: town.pricing });

        if (!result.ok) {
            setNotice(result.reason ?? 'No deal.');
            return;
        }

        town.commitTrade({ cargo: result.cargo, purse: result.purse });
        setNotice(loads > 0
            ? `Loaded ${loads} of ${commodity.name.toLowerCase()}.`
            : `Sold ${-loads} of ${commodity.name.toLowerCase()}.`);
    };

    return (
        <div className="npc-overlay" role="dialog" aria-modal="true" aria-label={conversation.name}>
            <div className="npc-panel">
                <header className="npc-head">
                    {/* Whoever might come along has their own face already, the one they keep in the party. */}
                    {conversation.recruit?.character
                        ? <CharacterPortrait character={conversation.recruit.character} className="member-avatar large" />
                        : <Picture svg={npcPortrait(conversation.name, conversation.role)} className="member-avatar large" />}
                    <div>
                        <h3>{conversation.name}</h3>
                        <span className="npc-title">{conversation.title}</span>
                    </div>
                    <span className="npc-purse" title="The party's purse">
                        Your purse {priceLabel(town.purse)}
                    </span>
                    <Button variant="secondary" size="small" onClick={onClose}>Done</Button>
                </header>

                <p className="npc-line">&ldquo;{conversation.line}&rdquo;</p>

                {talk && <TalkPanel key={conversation.markerId} talk={talk} />}

                {/*
                  * An offer, never a fact. Somebody used to join the moment the conversation
                  * ended, unasked — and, if they kept a shop, again every time after.
                  */}
                {conversation.recruit && onRecruit && (
                    <div className="npc-work npc-recruit">
                        <p>
                            {conversation.recruit.name} would come with you:
                            {' '}{withArticle(`${conversation.recruit.race} ${conversation.recruit.className}`.toLowerCase())}.
                        </p>
                        <Button variant="primary" size="small" onClick={onRecruit}>
                            Ask {conversation.recruit.name} to join you
                        </Button>
                    </div>
                )}

                {/*
                  * What they are owed, before what they are selling.
                  *
                  * A party who has finished a job wants to close it, and burying that
                  * under the shop shelf would make the person they walked across the
                  * world to find look like a vendor who happens to know them.
                  */}
                {owed.length > 0 && (
                    <div className="npc-work settle">
                        <h4>What you are owed</h4>
                        <ul className="quest-offers">
                            {owed.map(quest => (
                                <li key={quest.id}>
                                    <div className="offer-head">
                                        <strong>{quest.title}</strong>
                                        <span className="offer-reward">
                                            {quest.experienceReward} XP · {quest.goldReward}g
                                        </span>
                                    </div>
                                    <p className="offer-outcome">{quest.motivator.successOutcome}</p>
                                    <HandingOver quest={quest} town={town} />
                                    <Button
                                        variant="primary"
                                        size="small"
                                        onClick={() => {
                                            town.completeQuest(quest.id, here);
                                            setNotice(`${quest.title} — settled.`);
                                        }}
                                    >
                                        {thingsAskedFor(quest) ? 'Hand it over' : 'Hand it in'}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* What they still wait for: asked of the party once, and easily forgotten on the way. */}
                {awaited.length > 0 && (
                    <div className="npc-work">
                        <h4>What they are waiting for</h4>
                        <ul className="quest-offers">
                            {awaited.map(quest => (
                                <li key={quest.id}>
                                    <div className="offer-head"><strong>{quest.title}</strong></div>
                                    <ol className="offer-steps">
                                        {quest.steps.filter(step => step.kind === 'collect' || !isStepDone(step)).map((step, at) => (
                                            <li key={at}>{describeStep(step)}</li>
                                        ))}
                                    </ol>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/*
                  * And what they want doing.
                  *
                  * This is where work comes from now. It used to be a panel listing every
                  * job in the settlement with a button beside each, which meant a quest
                  * arrived without anybody having asked for it — the giver was a name in a
                  * paragraph rather than somebody the party had met. Every step is shown
                  * before it is accepted, so taking one on is a decision.
                  */}
                {offers.length > 0 && (
                    <div className="npc-work">
                        <h4>Work they want doing</h4>
                        <ul className="quest-offers">
                            {offers.map(quest => (
                                <li key={quest.id}>
                                    <div className="offer-head">
                                        <strong>{quest.title}</strong>
                                        <span className="offer-reward">
                                            {quest.experienceReward} XP · {quest.goldReward}g
                                        </span>
                                    </div>
                                    <p className="offer-why">{quest.motivator.summary}</p>
                                    <ol className="offer-steps">
                                        {asCarried(quest, town.members, town.items).steps.map((step, at) => (
                                            <li key={at}>{describeStep(step)}</li>
                                        ))}
                                    </ol>
                                    <p className="offer-terms">{describeHandIn(quest)}</p>
                                    {couldGive(quest) && (
                                        <p className="offer-carried">You carry what they ask for. Take it on, and you can hand it over right here.</p>
                                    )}
                                    <Button
                                        variant="primary"
                                        size="small"
                                        onClick={() => {
                                            town.acceptQuest(quest.id);
                                            setTakenOn(taken => taken + 1);
                                            setNotice(`Taken on: ${quest.title}.${couldGive(quest) ? ' You can hand it over now.' : ''}`);
                                        }}
                                    >
                                        Take it on
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {service && <p className="npc-note">{saidOf(service.note, conversation)}</p>}

                {/* Who carries what is bought. Only shown when there is a choice to make. */}
                {service && sells && town.members.length > 1 && (
                    <label className="npc-holder">
                        Carried by{' '}
                        <select value={holderId} onChange={event => setHolderId(event.target.value)}>
                            {town.members.map(member => (
                                <option key={member.id} value={member.id}>{member.name}</option>
                            ))}
                        </select>
                    </label>
                )}

                {service?.kind === 'care' && !town.members.some(needsCare) && (
                    <p className="npc-note">Nobody in the party is hurt or worn out.</p>
                )}

                {(service?.kind === 'rest' || (service?.kind === 'care' && town.members.some(needsCare))) && (
                    <div className="npc-service">
                        <Button variant="primary" onClick={rest}>
                            {service.offer}
                            {service.copperEach > 0 ? ` — ${priceLabel(restCost)}` : ' — free'}
                        </Button>
                    </div>
                )}

                {/*
                  * The stable, or the hull the factor has a share in.
                  *
                  * Rendered alongside whatever else this person does rather than instead
                  * of it — an ostler has a tack room **and** a stable, and making
                  * conveyances their own service kind would have meant choosing one.
                  *
                  * Bought for the **party**, which is why there is no "carried by"
                  * selector here: nobody carries a horse.
                  */}
                {/* Farm animals, tame, for a base's coop or pen (`bases/utils/Animals.ts`). */}
                {service?.livestock && town.buyAnimal && (
                    <div className="npc-shop">
                        <h4>Livestock</h4>
                        <p className="npc-note">Tame, and walked to wherever you pen them: a coop for hens, a fenced pen with a gate for the rest, and a barn in it for cattle.</p>
                        <ul className="shop-list">
                            {service.livestock.map(kind => {
                                const def = ANIMALS[kind];
                                const afford = toCopper(town.purse) >= def.price;
                                return (
                                    <li key={kind} className="shop-row">
                                        <span className="shop-name">
                                            {def.name}{' '}
                                            <span className="shop-note">{def.home === 'coop' ? 'Kept in a coop' : def.barn ? 'Kept in a pen with a barn' : 'Kept in a pen'}</span>
                                        </span>
                                        <span className="shop-meta">{formatPrice(fromCopper(def.price))}</span>
                                        <Button variant="secondary" size="small" disabled={!afford}
                                            title={afford ? undefined : 'More than the party has.'}
                                            onClick={() => setLivestockSaid(town.buyAnimal!(kind))}>
                                            Buy {def.one.replace(/^an? /, '')}
                                        </Button>
                                    </li>
                                );
                            })}
                        </ul>
                        {livestockSaid && <p className="npc-note" role="status">{livestockSaid}</p>}
                    </div>
                )}

                {service?.sells && (
                    <div className="npc-shop">
                        <h4>{service.sells === 'boat' ? 'Hulls' : 'The stable'}</h4>

                        {/*
                          * A warehouse in the hills has no hull to sell, and saying so is
                          * better than not appearing: a player who never sees the heading
                          * has no way to learn that boats are bought at the coast. The
                          * charter asks for in-game clarity, and this is the sentence that
                          * stops "where do I get a boat" being a question for a wiki.
                          */}
                        {service.sells === 'boat' && !waterside ? (
                            <p className="panel-empty">
                                Nothing afloat this far from the sea. Ask a boatwright in
                                a town on the coast.
                            </p>
                        ) : (
                        <ul className="shop-list">
                            {CONVEYANCES
                                .filter(one => one.kind === service.sells && !isMadeOnly(one))
                                .map(one => {
                                    const owned = town.conveyances.includes(one.id);
                                    const price = fromCopper(one.price);
                                    const afford = toCopper(town.purse) >= one.price;

                                    return (
                                        /*
                                         * `shop-row` is what makes this a row.
                                         *
                                         * Left off, the two spans and the button ran
                                         * inline: `.shop-meta` is `nowrap` and a
                                         * conveyance carries a whole sentence rather
                                         * than the two-word tag a shop shelf does, so
                                         * the description ran out under the name and
                                         * the button sat wherever the text left it.
                                         *
                                         * The sentence goes *under* the name in the
                                         * flexible column, which is the one place it
                                         * can wrap without pushing the price off the
                                         * right edge.
                                         */
                                        <li key={one.id} className="shop-row conveyance-row">
                                            <Picture
                                                svg={conveyancePicture(one.id, one.kind)}
                                                className="conveyance-picture large"
                                            />
                                            <span className="shop-name">
                                                {one.name}
                                                <span className="shop-note">{one.description}</span>
                                            </span>
                                            <Button
                                                variant="primary"
                                                size="small"
                                                disabled={owned || !afford}
                                                title={owned
                                                    ? 'You have one already.'
                                                    : afford
                                                        ? one.description
                                                        : 'Not enough coin.'}
                                                onClick={() => {
                                                    const bought = town.buyConveyance(one.id);
                                                    setNotice(bought
                                                        ? `${one.name} are yours.`
                                                        : 'That is beyond the purse.');
                                                }}
                                            >
                                                {owned ? 'Owned' : `Buy ${priceLabel(price)}`}
                                            </Button>
                                        </li>
                                    );
                                })}
                        </ul>
                        )}
                    </div>
                )}

                {service && sells && (
                    <div className="npc-shop">
                        <h4>For sale</h4>
                        {stock.length === 0 ? (
                            <p className="panel-empty">The shelves are bare this week.</p>
                        ) : (
                            <ul className="shop-list">
                                {stock.map(entry => {
                                    const left = entry.quantity - (sold[entry.item.id] ?? 0);
                                    return (
                                        <li key={entry.item.id} className="shop-row has-tip" {...itemTip.rowProps(entry.item)}>
                                            <span className="shop-name">{entry.item.name}</span>
                                            <span className="shop-meta">
                                                {entry.item.category} · {left} left
                                            </span>
                                            <Button
                                                variant="primary"
                                                size="small"
                                                disabled={left <= 0 || !canPay(town.purse, entry.price)}
                                                onClick={() => buy(entry)}
                                            >
                                                Buy {priceLabel(entry.price)}
                                            </Button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}

                        {/* A host has a kitchen to sell from, and no use for a spare helmet. */}
                        {service.kind === 'shop' && <h4>They will buy</h4>}
                        {service.kind !== 'shop' ? null : sellable.length === 0 ? (
                            <p className="panel-empty">
                                Nothing {holder?.name ?? 'you'} is carrying is any use to them.
                            </p>
                        ) : (
                            <ul className="shop-list">
                                {sellable.map(entry => (
                                    <li key={entry.item.id} className="shop-row has-tip" {...itemTip.rowProps(entry.item)}>
                                        <span className="shop-name">{entry.item.name}</span>
                                        <span className="shop-meta">{entry.quantity} carried</span>
                                        <Button
                                            variant="secondary"
                                            size="small"
                                            onClick={() => sell(entry.item, entry.offer)}
                                        >
                                            Sell {priceLabel(entry.offer)}
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                {/*
                  * The guildhall, in the guildhall.
                  *
                  * This was a tab in the sidebar, available from anywhere in the world
                  * including the middle of a field — so the guild was a screen rather
                  * than a building, and the guildmaster standing in front of you had
                  * nothing to do with it.
                  */}
                {hasGuild && town.guild && (
                    <div className="npc-guild">
                        <GuildPanel {...town.guild} hireOnly={keepsWord} />
                    </div>
                )}

                {/*
                  * And the forge at the smithy, which is where a forge is.
                  */}
                {(conversation.role === 'smith' || conversation.role === 'armourer')
                    && town.crafting && (
                    <div className="npc-forge">
                        <CraftingPanel {...town.crafting} />
                    </div>
                )}

                {/*
                  * What they will teach.
                  *
                  * Drawn after the shelf rather than instead of it — a hedgewitch sells
                  * charms and teaches, and this is the half of her that is not stock.
                  *
                  * The whole reading is shown before anything is spent: what the spell
                  * does, what it costs to cast, what the lesson costs and how many days
                  * it takes. Nothing in this game is bought blind, and a spell is the
                  * most durable thing a character can be given.
                  */}
                {service?.teaches && (
                    <div className="npc-shop npc-teaching">
                        <h4>
                            What they will teach
                            <span className="shop-meta">
                                {' '}· {LESSON_DAYS} days each
                            </span>
                        </h4>

                        {/*
                          * Who sits the lesson, said as that. It was the shelf's *"Carried by"*
                          * picker, which reads as being about the pack, so the 2026-10-10 playtest
                          * taught the paladin twice when the sorcerer was meant. The same choice,
                          * so the two never disagree.
                          */}
                        {town.members.length > 1 && (
                            <label className="npc-holder">
                                Who learns{' '}
                                <select
                                    value={holderId}
                                    onChange={event => setHolderId(event.target.value)}
                                >
                                    {town.members.map(member => (
                                        <option key={member.id} value={member.id}>{member.name}</option>
                                    ))}
                                </select>
                            </label>
                        )}

                        {lessons.length === 0 ? (
                            <p className="panel-empty">
                                Nothing they are willing to pass on this week.
                            </p>
                        ) : (
                            <ul className="shop-list">
                                {lessons.map(spell => {
                                    const cost = lessonCost(spell);
                                    const refusal = holder
                                        ? refusalToLearn(holder, spell)
                                        : 'Nobody here to teach.';

                                    return (
                                        <li key={spell.id} className="shop-row lesson-row">
                                            <span className="shop-name">
                                                {spell.name}
                                                <span className="shop-note">
                                                    {describeSpell(spell)}
                                                </span>
                                            </span>
                                            <Button
                                                variant="primary"
                                                size="small"
                                                disabled={refusal !== null
                                                    || !canPay(town.purse, cost)}
                                                title={refusal
                                                    ?? (canPay(town.purse, cost)
                                                        ? `Learn ${spell.name} — `
                                                            + `${priceLabel(cost)} and `
                                                            + `${LESSON_DAYS} days`
                                                        : 'Not enough coin.')}
                                                onClick={() => takeLesson(spell)}
                                            >
                                                Learn {priceLabel(cost)}
                                            </Button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}

                        {/*
                          * Who is being taught, wherever there is a choice.
                          *
                          * The shop block has the same selector and shows it only for a
                          * shop; a teacher who sells nothing would otherwise have no way
                          * to say *which of us*, and the lesson would always go to
                          * whoever happened to be first in the file.
                          */}
                        {service.kind !== 'shop' && town.members.length > 1 && (
                            <label className="npc-holder">
                                Taught to{' '}
                                <select
                                    value={holderId}
                                    onChange={event => setHolderId(event.target.value)}
                                >
                                    {town.members.map(member => (
                                        <option key={member.id} value={member.id}>
                                            {member.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}

                        {/*
                          * Said rather than left to be noticed, because the price moving
                          * between towns is only a reason to look for another teacher if the
                          * player knows it moves. No figures — the two prices are on the
                          * buttons, and the sentence is there to make comparing them worth
                          * doing.
                          */}
                        <p className="panel-note">
                            Knowing a spell and being good at it are different things.
                            Anybody can be taught; casting rolls against what they
                            actually are. What a teacher asks depends on who holds the town
                            and what they make of you — the next one along may want less.
                        </p>
                    </div>
                )}

                {service?.kind === 'commodities' && (
                    <div className="npc-shop">
                        <h4>
                            Bulk goods
                            <span className="shop-meta">
                                {' '}· {cargoCapacity(town.conveyances) - cargoSpace(town.cargo, cargoCapacity(town.conveyances))}/{cargoCapacity(town.conveyances)} loads carried
                            </span>
                        </h4>

                        <ul className="shop-list">
                            {COMMODITIES.map(commodity => {
                                const held = loadsOf(town.cargo, commodity.tag);
                                const cost = buyPrice(commodity, town.pricing);
                                const offer = salePrice(commodity, town.pricing);

                                return (
                                    <li key={commodity.tag} className="shop-row commodity-row">
                                        <span className="shop-name" title={commodity.description}>
                                            {commodity.name}
                                        </span>
                                        <span className="shop-meta">
                                            {held > 0 ? `${held} carried` : '—'}
                                        </span>
                                        <Button
                                            variant="primary"
                                            size="small"
                                            disabled={
                                                cargoSpace(town.cargo, cargoCapacity(town.conveyances)) < 1 ||
                                                toCopper(town.purse) < toCopper(cost)
                                            }
                                            title={`Buy one load for ${priceLabel(cost)}`}
                                            onClick={() => trade(commodity.tag, 1)}
                                        >
                                            Buy {priceLabel(cost)}
                                        </Button>
                                        <Button
                                            variant="secondary"
                                            size="small"
                                            disabled={held < 1}
                                            title={`Sell one load for ${priceLabel(offer)}`}
                                            onClick={() => trade(commodity.tag, -1)}
                                        >
                                            Sell {priceLabel(offer)}
                                        </Button>
                                    </li>
                                );
                            })}
                        </ul>

                        <p className="panel-note">
                            Buy where a thing is plentiful and sell where it is not. The Market
                            card shows which is which before you commit to carrying anything.
                        </p>
                    </div>
                )}

                {/*
                  * Said only to somebody who genuinely has nothing going.
                  *
                  * The test was `!service`, which is one of four reasons to be standing
                  * here: a guildmaster with a full guildhall on the screen below them was
                  * told they had *nowhere to be*, and so was a smith with a forge open.
                  * A line that contradicts the panel it is printed on is worse than no
                  * line, because it teaches the player to stop reading them.
                  */}
                {!talk && !service && !hasGuild && !hasForge && offers.length === 0
                    && owed.length === 0 && (
                    <p className="panel-note">
                        They have nothing to sell and nowhere to be. Worth the greeting all the
                        same — people talk.
                    </p>
                )}

                {notice && <p className="npc-notice" role="status">{notice}</p>}
            </div>
            {itemTip.tip}
        </div>
    );
};
