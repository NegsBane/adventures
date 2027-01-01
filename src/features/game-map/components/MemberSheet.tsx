/**
 * One party member, in full, without leaving the map.
 *
 * The party card showed a name, a health bar and a load. Everything else about a companion —
 * what they are good at, what they are carrying, what is still wrong with them after the
 * last fight — lived in the Character Builder, which is a different screen and a different
 * mode of play. So the answer to "who should open this lock" was a context switch.
 *
 * This is the same information where the decision is made. It is deliberately **read-only
 * about the character** and **read-write about what they carry**: levelling and respec belong
 * in the builder, where there is room to think about them, but handing the rope to whoever is
 * standing next to the pit is a thing you do mid-dungeon.
 *
 * ## And putting it on, which is the same argument one step further
 *
 * Passing a sword to somebody who cannot then draw it is half a feature. Equipping lived in
 * the Character Builder — a different screen, reached by leaving the map — so the answer to
 * "the torch has gone out, who has the spare lantern" was a context switch in the middle of a
 * dungeon. The decision is made here, so it is made here.
 *
 * ## Why handing things over lives here
 *
 * ADR-006 keeps inventory per character rather than pooling it, which is right — who is
 * carrying the lantern matters. The cost of that decision is that there has to be a way to
 * pass something along, and until now there was not: whatever the leader picked up stayed
 * with the leader for the rest of the run.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, EquipmentSlot } from '../../character-builder/types/Character';
import { Item, Price, formatPrice } from '../../items/types/Item';
import { summariseItem } from '../../items/utils/Describe';
import { toolBonusFor } from '../../items/utils/Tools';
import { synergiesFor, Applied } from '../../character-builder/utils/Circumstance';
import { isUsable, refusalForItem, applyItem } from '../../magic/utils/MagicalItems';
import { isScribable, refusalToScribe, scribe } from '../../magic/utils/Learning';
import { chargesOf, gearAttributeBonus } from '../../magic/utils/Gear';
import { usesLeft } from '../../items/utils/Wear';
import { focusOf, maxFocusOf } from '../../magic/utils/Casting';
import { calculateArmorBonus, calculateWeaponBonus } from '../utils/Combat';
import { concealmentOf, describeConcealment, noticeRange } from '../utils/Stealth';
import { spellById, spellsFor } from '../../magic/data/Spellbook';
import { conditionById } from '../../magic/data/Conditions';
import {
    hasOffer, learnOffered, declineOffer, raisableFor, raiseOffered
} from '../../magic/utils/Advancement';
import { empower, powerOf, spellOfItem } from '../../magic/utils/Power';
import { traitsOf, describeTraits } from '../../character-builder/utils/Abilities';
import { describeSpell, spellFacts } from '../../magic/utils/Describe';
import { SKILLS } from '../../character-builder/types/Skills';
import { useHoverTip } from '../../../shared/components/HoverTip/HoverTip';
import { Attribute, attributeRules, baseJobsOf, nextPointGains, skillsOf } from '../utils/AttributeEffects';
import { hasLooks, withSex } from '../../character-builder/utils/Appearances';
import { Mirror } from '../../character-builder/components/looks/Mirror';
import { calculateWeightLoad, getWeightLoadDisplay } from '../../character-builder/utils/WeightSystem';
import { activeInjuries, scars, tallyScars } from '../../character-builder/utils/Injuries';
import { canSwap, shootsNow } from '../../character-builder/utils/Hands';
import {
    getEquippedEntries, equipItem, unequipSlot, getPreferredSlot, getValidSlotsForItem,
    removeFromInventory, getInventoryQuantity
} from '../../character-builder/utils/EquipmentManager';
import { dressBest } from '../../character-builder/utils/BestArmor';
import {
    awardExperience, applyAttributePoints, calculateLevelFromExperience,
    calculateTotalExperienceRequired, AttributePointAllocation
} from '../../character-builder/utils/ExperienceSystem';
import { transferItem, TransferResult } from '../../party/utils/Sharing';
import type { Tracked } from '../../gathering/utils/Tracking';
import { isCoin, coinWorth, asPrice } from '../../items/utils/Coin';
import { Button, useEscape } from '../../../shared';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';
import { figureOf, figureSexOf } from '../../sprites/utils/Figures';
import { CraftingTab } from '../../crafting/components/CraftingTab';
import { readItem } from '../../crafting/utils/ItemReading';
import {
    consume, describeFood, isConsumable, nourishmentFrom, recipeFor, refusalToEat
} from '../../crafting/utils/Kitchen';
import { describeBonuses, fedAttributeBonus } from '../../crafting/utils/Fed';
import { containerCapacity } from '../../items/utils/Containers';
import { socialBonusFor } from '../../items/utils/SocialItems';
import { partyCamp } from '../../items/utils/CampGear';
import { partyStealth, stealthAvoidance, wornStealth } from '../../items/utils/StealthGear';
import { counted, capital } from '../../../shared/utils/Words';

interface MemberSheetProps {
    member: Character;
    /** Everyone, so the pack can be passed along. */
    party: Character[];
    items: Item[];
    /**
     * The shared purse, when there is a party to have one.
     *
     * Optional because the sheet is a view of a *character*, and a character can exist
     * outside a party. Shown rather than edited here: ADR-006 pools money and splits
     * inventory, so "how much have we got" belongs on every member’s sheet and "who
     * spends it" belongs to whatever is doing the spending.
     */
    purse?: Price;
    onCharacterChange: (character: Character) => void;
    /**
     * Put coin in the shared purse.
     *
     * The one thing about money this sheet *does* rather than shows, and it is here
     * for a specific reason: coins found before `items/utils/Coin.ts` existed went
     * into a pack as line items, and a run carries them still. Without a way to bank
     * them the only route out of the pack would be **Drop**, which destroys things —
     * and destroying money to tidy a list is not a choice anybody should be offered.
     */
    onCoinFound?: (copper: number) => void;
    onClose: () => void;
    /**
     * A fight is on. *Use* is refused here then, and says where to do it instead: the
     * fight's own Carried bar spends the turn's action and writes to the log, and this
     * button did neither — a potion drunk from the sheet mid-fight was free and unrecorded.
     */
    inCombat?: boolean;
    /**
     * What the party owns that is not in anybody's pack — boats, mounts, carts — and how a cart
     * built on the Crafting tab joins it. Optional: a sheet with neither simply cannot build one.
     */
    conveyances?: string[];
    onConveyance?: (id: string) => void;
    /**
     * The resource marked on the overworld minimap, and how to mark one — only on the road,
     * where there is a minimap of the overworld to mark. A recipe's *Gathered* badge uses it.
     */
    trackedResource?: Tracked | null;
    onTrackResource?: (tracked: Tracked | null) => void;
    /**
     * The base's store as one more pack for the Crafting tab, while the party is at a base
     * (`bases/utils/StoreHolder.ts`). A change to it is handed to `onChange`, not saved as a member.
     */
    craftingStore?: { holder: Character; onChange: (holder: Character) => void };
    /** Writes how a piece of work went into the log, where it can still be read once this is closed. */
    onSay?: (text: string, succeeded: boolean) => void;
    /**
     * They have stepped to the mirror, or away from it. There is only one stage in the page: while the
     * mirror shows them on it, the place around the party has to give it up (`GameMap`).
     */
    onMirror?: (open: boolean) => void;
}

const ATTRIBUTE_LABELS: Array<[keyof Character['attributes'], string]> = [
    ['strength', 'Strength'],
    ['dexterity', 'Dexterity'],
    ['constitution', 'Constitution'],
    ['intuition', 'Intuition'],
    ['knowledge', 'Knowledge'],
    ['charisma', 'Charisma']
];

/**
 * The slots, in the order the paperdoll lays them out.
 *
 * Written here rather than derived from `EquipmentSlot` because the *order* is the point —
 * head at the top, feet at the bottom, hands either side — and a union has no order. The
 * grid areas in `GameMap.css` do the actual placing.
 */
const PAPERDOLL_SLOTS = [
    'head', 'neck', 'back',
    'chest', 'main_hand', 'off_hand', 'ranged',
    'hands', 'ring_1', 'ring_2',
    'legs', 'feet', 'ammunition', 'utility', 'container', 'gathering', 'camping', 'social',
    'exploration'
] as const;

const SLOT_LABELS: Record<string, string> = {
    head: 'Head', chest: 'Chest', legs: 'Legs', feet: 'Feet', hands: 'Hands',
    main_hand: 'Main hand', off_hand: 'Off hand', ranged: 'Ranged', ring_1: 'Ring', ring_2: 'Ring',
    neck: 'Neck', back: 'Back', ammunition: 'Ammunition', utility: 'Tool', container: 'Container',
    gathering: 'Gathering', camping: 'Camping', social: 'Social', exploration: 'Exploration'
};

/**
 * Where something in the pack is worn — *Main hand*, *Chest*, *Ring* — or a dash for what is only
 * carried. Every place it fits, where there is more than one (a dagger in either hand).
 */
const wornOn = (item: Item): string => {
    const labels = [...new Set(getValidSlotsForItem(item).map(slot => SLOT_LABELS[slot] ?? slot))];
    return labels.length > 0 ? labels.join(' / ') : '—';
};

/** A bin: throwing something away, for good. */
const TrashIcon: React.FC = () => (
    <svg className="trash-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path d="M6 1.5h4M2.5 3.5h11M4 3.5l.7 10.2c.05.7.6 1.3 1.3 1.3h4c.7 0 1.25-.6 1.3-1.3L12 3.5M6.6 6.5v5.5M9.4 6.5v5.5"
              fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

type Tab = 'sheet' | 'pack' | 'skills' | 'spells' | 'crafting';

const TABS: Array<[Tab, string]> = [
    ['sheet', 'Sheet'], ['pack', 'Pack'], ['skills', 'Skills'], ['spells', 'Spells'], ['crafting', 'Crafting']
];

/* An item, in full — see `crafting/utils/ItemReading.ts`, which the recipes share. */

export const MemberSheet: React.FC<MemberSheetProps> = ({
    member, party, items, purse, onCharacterChange, onCoinFound, onClose, inCombat = false,
    conveyances, onConveyance, trackedResource, onTrackResource, craftingStore, onSay, onMirror
}) => {
    useEscape(onClose);
    /** At the mirror, changing how they look. */
    const [mirror, setMirror] = useState(false);
    const stepTo = (open: boolean) => {
        setMirror(open);
        onMirror?.(open);
    };
    /* However the sheet is closed, the world around the party gets its stage back. */
    const leaveMirror = useRef(onMirror);
    leaveMirror.current = onMirror;
    useEffect(() => () => leaveMirror.current?.(false), []);
    const [tab, setTab] = useState<Tab>('sheet');
    const [notice, setNotice] = useState<string | null>(null);

    /** The paperdoll slot whose candidates are open, if any. */
    const [choosing, setChoosing] = useState<EquipmentSlot | null>(null);

    /** Whether the attribute points from a level are being spent. */
    const [spending, setSpending] = useState(false);

    const byId = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);
    const load = calculateWeightLoad(member, items);
    const loadDisplay = getWeightLoadDisplay(load.category);

    const hurt = activeInjuries(member);
    const healed = scars(member);

    /** Skills worth showing: trained ones. A list of twenty zeroes is not information. */
    /**
     * What is on the belt, for the skills column below.
     *
     * One lookup rather than one per skill: a character wears a single tool and twenty-six
     * rows asking the catalogue the same question is twenty-six answers to one question.
     */
    const tool = useMemo(
        () => items.find(item => item.id === member.equipment?.utility) ?? null,
        [items, member.equipment?.utility]
    );

    /** What is in the social slot, for the skills column. See `SocialItems.ts`. */
    const socialItem = useMemo(
        () => items.find(item => item.id === member.equipment?.social) ?? null,
        [items, member.equipment?.social]
    );

    /** What they carry everything in, for the Carrying line. */
    const container = byId.get(member.equipment?.container ?? '') ?? null;

    /**
     * Everything that moves a skill and is **true of the character** rather than of the
     * moment.
     *
     * That distinction is the whole design of this column. `modifiersFor` folds in the
     * circumstances as well — *in the dark*, *with somebody swinging at you* — and those are
     * exactly right at the moment of a roll and exactly wrong on a sheet, where there is no
     * moment: a player reading this in a quiet inn would be shown the penalties of a fight
     * they are not in. What belongs here is what they are carrying and what they already
     * know, both of which are still true tomorrow.
     */
    const modifiersOn = useCallback((skillId: string): Applied[] => [
        ...synergiesFor(member, skillId),
        ...(tool && toolBonusFor(tool, skillId) !== 0
            ? [{ because: tool.name, by: toolBonusFor(tool, skillId) }]
            : []),
        ...(socialItem && socialBonusFor(socialItem, skillId) !== 0
            ? [{ because: socialItem.name, by: socialBonusFor(socialItem, skillId) }]
            : [])
    ], [member, tool, socialItem]);

    const trained = useMemo(
        () => Object.entries(member.skills ?? {})
            .filter(([, skill]) => skill.level > 0 || skill.bonus !== 0)
            .map(([id, skill]) => ({
                id,
                name: SKILLS[id]?.name ?? id,
                total: skill.level + skill.bonus,
                level: skill.level,
                bonus: skill.bonus,
                modifiers: modifiersOn(id)
            }))
            .sort((a, b) => b.total - a.total),
        [member.skills, modifiersOn]
    );

    const pack = useMemo(
        () => (member.inventory?.items ?? [])
            .map(slot => ({ slot, item: byId.get(slot.itemId) }))
            .filter((entry): entry is { slot: { itemId: string; quantity: number }; item: Item } =>
                entry.item !== undefined),
        [member.inventory, byId]
    );

    /** What would be better on somebody, out of all the packs — see `BestArmor.ts`. */
    const best = useMemo(() => dressBest(party.some(one => one.id === member.id) ? party : [member], items), [party, member, items]);
    const equipped = useMemo(
        () => getEquippedEntries(member)
            .map(([slot, itemId]) => ({ slot: slot as string, item: byId.get(itemId) }))
            .filter((entry): entry is { slot: string; item: Item } => entry.item !== undefined),
        [member, byId]
    );

    const others = useMemo(() => party.filter(candidate => candidate.id !== member.id), [party, member.id]);

    /**
     * Everything in every pack in the party, theirs first, each with whose pack it is in.
     *
     * For the slot chooser and the food chooser: the boots or the stew that would do are often
     * in somebody else's bag, and finding them meant opening each sheet in turn. Packs only —
     * what the others are wearing stays on them.
     */
    const partyPacks = useMemo(
        () => [member, ...others].flatMap(holder => (holder.inventory?.items ?? [])
            .map(slot => ({ holder, quantity: slot.quantity, item: byId.get(slot.itemId) }))
            .filter((entry): entry is { holder: Character; quantity: number; item: Item } =>
                entry.item !== undefined)),
        [member, others, byId]
    );

    /** Whose pack, for a chooser row. */
    const whosePack = (holder: Character): string =>
        holder.id === member.id ? 'Own pack' : `${holder.name}’s pack`;

    /**
     * Take one of something out of somebody else's pack and into theirs, then do `then` with
     * it. Saved only when both halves work, the giver first and this character last, so the
     * open sheet is the version that lands in state — see `handOver`.
     */
    const fromPack = (
        holder: Character,
        item: Item,
        then: (taker: Character) => { character: Character; entry: string } | { refusal: string }
    ): void => {
        const handed: TransferResult = holder.id === member.id
            ? { ok: true, from: member, to: member }
            : transferItem(holder, member, item.id);
        if (!handed.ok) {
            setNotice(handed.reason ?? `${holder.name} cannot hand it over.`);
            return;
        }

        const done = then(handed.to);
        if ('refusal' in done) {
            setNotice(done.refusal);
            return;
        }

        if (holder.id !== member.id) onCharacterChange(handed.from);
        onCharacterChange(done.character);
        setNotice(done.entry + (holder.id === member.id ? '' : ` (From ${holder.name}’s pack.)`));
    };

    /**
     * Throw it away, for good.
     *
     * Asked for, and the warning is the whole of the design. Nothing else in this game
     * destroys a thing the player owns without something in return — a scroll is scribed, a
     * potion is drunk, an essence is bound — so this is the one control that can leave a run
     * worse off with nothing to show. The confirmation names the item and says *permanently*,
     * and it names the quantity, because dropping a stack of twelve is not the same decision
     * as dropping one.
     *
     * One at a time. A stack of arrows is thinned rather than emptied, which is the behaviour
     * somebody clearing space actually wants and the one that is hardest to regret.
     */
    const drop = (item: Item) => {
        const carried = getInventoryQuantity(member, item.id);
        const left = Math.max(0, carried - 1);

        const warning = `Throw away one ${item.name}?`
            + (left > 0 ? ` ${left} would be left.` : ' It is the last one.')
            + ' This is permanent — it is gone, not dropped on the floor.';

        if (!window.confirm(warning)) return;

        onCharacterChange(removeFromInventory(member, item.id, 1));
        setNotice(`${item.name} — gone.`);
    };

    /**
     * And the opposite, for the one kind of thing that should never have been in a pack.
     *
     * See `items/utils/Coin.ts`. Coin found on the floor goes straight to the purse now;
     * this is how a run that predates that gets its money out of somebody's bag.
     */
    const bank = (item: Item) => {
        const carried = getInventoryQuantity(member, item.id);
        const worth = coinWorth(item) * carried;
        if (worth <= 0 || !onCoinFound) return;

        onCharacterChange(removeFromInventory(member, item.id, carried));
        onCoinFound(worth);
        setNotice(`${formatPrice(asPrice(worth))} into the purse.`);
    };

    /** Whatever the pointer or the keyboard is on, for the detail strip. */
    /* Read under the paperdoll or under the pack, wherever it is pointed at. */
    const [hovered, readWorn] = useState<Item | null>(null);
    const [hoveredInPack, readPacked] = useState<Item | null>(null);

    /*
     * Wear it, or take it off.
     *
     * Both go through `EquipmentManager`, which already handles the awkward half: anything
     * displaced from the slot goes back to the pack rather than vanishing, and an item that
     * does not fit is refused with a reason rather than silently ignored.
     *
     * The refusal is shown. A button that does nothing when pressed is the worst of the three
     * possible behaviours — worse than not offering it, because the player concludes the game
     * is broken rather than that the boots are not a hat.
     */
    const wear = (item: Item, slot?: EquipmentSlot, holder: Character = member): void => {
        fromPack(holder, item, wearer => {
            const result = equipItem(wearer, item, slot);
            if (!result.ok) return { refusal: result.reason ?? `${item.name} cannot be worn.` };

            const displaced = result.displacedItemId
                ? ` ${byId.get(result.displacedItemId)?.name ?? 'What was there'} goes back in the pack.`
                : '';

            setChoosing(null);
            return { character: result.character, entry: `${member.name} takes up the ${item.name}.${displaced}` };
        });
    };

    /*
     * What could go in this slot, from the pack — anybody's in the party.
     *
     * An empty box on the paperdoll asks a question — *what could I be wearing here* —
     * and until now answering it meant opening the Pack tab and reading every line to
     * work out which ones were boots. The slot knows what fits it; it should say so.
     *
     * `getValidSlotsForItem` is the same rule `canEquip` enforces, so nothing offered
     * here can be refused when pressed. A list that includes things that will not work
     * is worse than no list.
     */
    /** What pointing at a piece of gear says beside the piece itself: how it stands to what is worn there now. */
    const comparedWithWorn = (item: Item): string => {
        const slot = getPreferredSlot(item, member);
        const worn = slot ? byId.get(member.equipment[slot] ?? '') : undefined;
        if (!worn || worn.id === item.id) return '';
        if (item.damage && worn.damage) return ` In place of the ${worn.name}: ${item.damage} damage instead of ${worn.damage}.`;
        if (item.armorValue !== undefined || worn.armorValue !== undefined) {
            const more = (item.armorValue ?? 0) - (worn.armorValue ?? 0);
            return ` In place of the ${worn.name}: ${more === 0 ? 'the same armor' : `${Math.abs(more)} ${more > 0 ? 'more' : 'less'} armor`}.`;
        }
        return ` In place of the ${worn.name}.`;
    };

    const candidatesFor = (slot: EquipmentSlot) =>
        partyPacks.filter(entry => getValidSlotsForItem(entry.item).includes(slot));

    /*
     * A level that has been earned but not yet taken.
     *
     * Experience is applied where it is won, so the *level* is normally already granted
     * by the time anybody opens this. What waits is the attribute point. The second
     * clause is a repair for characters whose experience outran their level — a save
     * from before levelling recomputed health, say — and costs one comparison.
     */
    const pendingLevels = Math.max(
        0, calculateLevelFromExperience(member.experience ?? 0) - member.level
    );
    const unspentPoints = member.availableAttributePoints ?? 0;
    const canLevel = pendingLevels > 0 || unspentPoints > 0;

    /** Take the level itself: the number, the health, and the point to spend. */
    const levelUp = (): void => {
        const result = awardExperience(member, 0);
        onCharacterChange(member);
        setSpending(true);
        setNotice(result.levelsGained > 0
            ? `${member.name} reaches level ${result.newLevel}. `
                + `${counted(result.availableAttributePoints, 'point')} to spend.`
            : `${counted(unspentPoints, 'point')} to spend.`);
    };

    /*
     * Spend one, on the spot.
     *
     * One point at a time rather than an allocation form with a Confirm: there is only
     * ever a handful to place, and a point spent is a point spent either way — the form
     * would add a step without adding a decision. `applyAttributePoints` mutates and
     * does its own bounds checking, including the maximum, so a refusal is shown rather
     * than a button that quietly does nothing.
     */
    /*
     * Take one of the spells a level put in front of them.
     *
     * The offer is on the character, so it survives closing this panel, walking away,
     * and reloading the save — a decision the player is not ready to make should not be
     * a decision the game makes for them by timing out.
     */
    const learnSpell = (spellId: string): void => {
        const result = learnOffered(member, spellId);
        onCharacterChange(member);
        setNotice(result.entry);
    };

    const raiseKnown = (spellId: string): void => {
        const result = raiseOffered(member, spellId);
        onCharacterChange(member);
        setNotice(result.entry);
    };

    const decline = (): void => {
        declineOffer(member);
        onCharacterChange(member);
        setNotice('None of them, then. Another will come.');
    };

    const spend = (key: keyof Character['attributes']): void => {
        /*
         * Every attribute named, five of them zero. `applyAttributePoints` reads
         * `allocation.constitution` directly to decide whether health needs
         * recomputing, so a partial object would reach that line as `undefined > 0`
         * — false, quietly, and a point in constitution would buy nothing.
         */
        const allocation: AttributePointAllocation = {
            strength: 0, dexterity: 0, constitution: 0,
            intuition: 0, knowledge: 0, charisma: 0,
            [key]: 1
        };

        const result = applyAttributePoints(member, allocation);
        if (!result.success) {
            setNotice(result.message);
            return;
        }

        onCharacterChange(member);
        const left = member.availableAttributePoints ?? 0;
        if (left === 0) setSpending(false);
        setNotice(`${capital(key)} rises. ${counted(left, 'point')} left.`);
    };

    /**
     * What using it will do, said before it is pressed.
     *
     * From `describeSpell`, so the sentence on this button is the sentence in the spell book
     * and the sentence in the fight. And it says plainly when the thing will be destroyed —
     * a potion is gone afterwards and a player should not have to find that out by losing one.
     */
    /** Why *Use* is refused here, if it is. See `inCombat`. */
    const refusalToUse = (who: Character, item: Item): string | null =>
        inCombat
            ? 'Not from here in a fight — use it from the Carried bar, where it takes the turn’s action.'
            : refusalForItem(who, item);

    const describeUse = (who: Character, item: Item): string => {
        const refusal = refusalToUse(who, item);
        if (refusal) return refusal;

        const spell = spellOfItem(item);
        const what = spell ? describeSpell(spell) : 'Nothing happens.';
        const cost = item.magic?.use === 'consumed'
            ? ' Using it destroys it.'
            : ` ${chargesOf(who, item)} charges left; a night\u2019s rest puts one back.`;

        return what + cost;
    };

    /**
     * Use it on themselves.
     *
     * `useItem` mutates the member — their pack, their charges — and the target, who here is
     * the same person. `onCharacterChange` then persists exactly what the rest of the combat
     * path persists, which is why this is four lines rather than a second healing routine.
     */
    const use = (item: Item): void => {
        const refused = refusalToUse(member, item);
        if (refused) {
            setNotice(refused);
            return;
        }

        const result = applyItem({
            user: member,
            item,
            targets: [{ character: member, friendly: true }],
            items
        });

        if (!result.ok) {
            setNotice(result.refusal ?? 'Nothing happens.');
            return;
        }

        onCharacterChange(member);
        setNotice(result.entries.join(' '));
    };

    /** *Eat* for a meal, *Drink* for a drink. */
    const eatVerb = (item: Item): string =>
        recipeFor(item.name)?.kind === 'drink' ? 'Drink' : 'Eat';

    /** Refused in a fight for the reason *Use* is: from here it would be free and unrecorded. */
    const refusalToConsume = (item: Item): string | null =>
        inCombat ? 'Not in the middle of a fight.' : refusalToEat(member, item);

    /**
     * Eat or drink it, replacing the last meal or drink — see `crafting/utils/Kitchen.ts`. From
     * their own pack, or out of somebody else's when picked from the food chooser.
     */
    const eat = (item: Item, holder: Character = member): void => {
        if (inCombat) {
            setNotice('Not in the middle of a fight.');
            return;
        }
        fromPack(holder, item, eater => {
            const result = consume(eater, item);
            setFeeding(null);
            return result ?? { refusal: refusalToEat(eater, item) ?? `${item.name} cannot be eaten.` };
        });
    };

    /** The Meal or Drink line whose choices are open, if either. */
    const [feeding, setFeeding] = useState<'meal' | 'drink' | null>(null);

    /** Meals or drinks in anybody's pack, for the food chooser. */
    const foodFor = (kind: 'meal' | 'drink') =>
        partyPacks.filter(entry => isConsumable(entry.item) && recipeFor(entry.item.name)?.kind === kind);

    /** Copy a scroll into memory. Destroys the scroll; see `Learning.ts`. */
    const learn = (item: Item): void => {
        const result = scribe(member, item);
        if (result.ok) onCharacterChange(member);
        setNotice(result.entry);
    };

    const takeOff = (slot: string, item: Item): void => {
        const result = unequipSlot(member, slot as EquipmentSlot);
        if (!result.ok) {
            setNotice(result.reason ?? 'That cannot come off.');
            return;
        }

        onCharacterChange(result.character);
        setNotice(`${item.name} goes back in the pack.`);
    };

    const handOver = (itemId: string, toId: string) => {
        const to = party.find(candidate => candidate.id === toId);
        if (!to) return;

        const result = transferItem(member, to, itemId);
        if (!result.ok) {
            setNotice(result.reason ?? 'They cannot take it.');
            return;
        }

        // Both ends of the transfer are saved; the giver last, so the open sheet is the
        // version that lands in state.
        onCharacterChange(result.to);
        onCharacterChange(result.from);
        setNotice(`${byId.get(itemId)?.name ?? 'It'} goes to ${to.name}.`);
    };

    /** The mechanical reading of their race’s abilities. */
    const traits = useMemo(
        () => describeTraits(traitsOf(member), id => conditionById(id)?.name ?? id, 'someone'),
        [member]
    );

    /*
     * The experience the next level needs, in total, on the same scale levelling uses.
     *
     * This was `level × 1000`, a second scale nothing else used: a level-4 character read
     * *6285 / 4000* here and *6285 / 10000* on their card, and looked owed a level they were
     * not. The card reads the same number off the character (`nextLevelExperience`).
     */
    const nextLevel = calculateTotalExperienceRequired(member.level + 1);

    /*
     * What each attribute does, on hover: the rules it feeds, what one more point would change
     * for this character, and the skills and base jobs it carries (`utils/AttributeEffects.ts`).
     * Asked for so a player spending a point can tell which one raises focus.
     */
    const attributeTip = useHoverTip<Attribute>(attribute => attribute, attribute => {
        const label = ATTRIBUTE_LABELS.find(([key]) => key === attribute)?.[1] ?? attribute;
        const skills = skillsOf(attribute);
        const jobs = baseJobsOf(attribute);
        return (
            <>
                <strong className="hover-tip-title">{label} {member.attributes[attribute]}</strong>
                <ul className="hover-tip-list">
                    {attributeRules(attribute).map(rule => <li key={rule}>{rule}</li>)}
                </ul>
                <span className="hover-tip-heading">One more point</span>
                {nextPointGains(member, attribute).map(gain => <p key={gain} className="hover-tip-gain">{gain}</p>)}
                {skills.length > 0 && (
                    <>
                        <span className="hover-tip-heading">Skills</span>
                        <p className="hover-tip-text">{skills.join(', ')}</p>
                    </>
                )}
                {jobs.length > 0 && (
                    <>
                        <span className="hover-tip-heading">At a base</span>
                        <p className="hover-tip-text">{jobs.join(', ')}</p>
                    </>
                )}
            </>
        );
    });

    return (
        <div className="npc-overlay" role="dialog" aria-modal="true" aria-label={member.name}>
            <div className="member-sheet">
                <header className="npc-head">
                    {/* A span: the head's own rule stretches the first `div` in it over the whole row. */}
                    <span className="sheet-portrait" aria-hidden="true">
                        <CharacterPortrait character={member} className="portrait-fill" />
                    </span>
                    <div>
                        <h3>{member.name}</h3>
                        <span className="npc-title">
                            Level {member.level} {member.race.name} {member.characterClass.name}
                            {member.profession ? ` · ${member.profession.name}` : ''}
                        </span>
                        {/*
                          * How they are drawn on the map — see `Character.sex`. Here so that anyone
                          * made before figures existed can be given the right one.
                          */}
                        {figureOf(member) && (
                            <span className="member-figure-choice" role="group" aria-label="Figure">
                                <span className="member-figure-label">Figure</span>
                                {(['female', 'male'] as const).map(sex => (
                                    <button
                                        key={sex}
                                        type="button"
                                        className={`member-figure-option${figureSexOf(member) === sex ? ' selected' : ''}`}
                                        aria-pressed={figureSexOf(member) === sex}
                                        onClick={() => onCharacterChange(withSex(member, figureSexOf(member), sex))}
                                    >
                                        {sex === 'female' ? 'Female' : 'Male'}
                                    </button>
                                ))}
                                {hasLooks(member.race.id) && (
                                    <button
                                        type="button"
                                        className="member-figure-option"
                                        disabled={inCombat}
                                        title={inCombat ? 'Not in the middle of a fight' : 'Change how they look: face, hair, body, tattoos and more'}
                                        onClick={() => stepTo(true)}
                                    >
                                        Mirror…
                                    </button>
                                )}
                            </span>
                        )}
                    </div>
                    <Button variant="secondary" size="small" onClick={onClose}>Close</Button>
                </header>

                {mirror && <Mirror character={member} onSave={onCharacterChange} onClose={() => stepTo(false)} />}

                <div className="context-tabs" role="tablist">
                    {TABS.map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            role="tab"
                            aria-selected={tab === id}
                            className={`context-tab ${tab === id ? 'active' : ''}`}
                            onClick={() => setTab(id)}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <div className="member-sheet-body">
                    {tab === 'sheet' && (
                        <>
                            {/*
                              * The reward, offered where the character is.
                              *
                              * A level arrives during a fight and its attribute point
                              * waited in the Character Builder, which is a different
                              * screen reached by leaving the map — so the most satisfying
                              * moment in the game ended in a context switch, or more
                              * often in nothing, because nothing said the point was there.
                              *
                              * This is the one exception to "read-only about the
                              * character" in the note at the top of this file, and it is
                              * deliberate: spending a point is a single irreversible
                              * choice rather than a respec, and it is exactly the sort of
                              * thing that should not need a trip to another screen.
                              */}
                            {/*
                              * What a level offered a caster.
                              *
                              * Three spells and a way to refuse all three. Above the
                              * attribute point rather than below it, because it is the
                              * rarer and more interesting of the two — a point of
                              * strength is a number, and this changes what the
                              * character can do on a turn.
                              */}
                            {hasOffer(member) && (
                                <div className="spell-offer">
                                    <h4>A new spell, or a stronger one</h4>
                                    <p className="panel-note">
                                        Levelling opened something up. Learn one of these, or
                                        raise a spell already known — one choice, and the
                                        rest are gone.
                                    </p>
                                    {(member.spellOffer?.spellIds ?? []).map(id => {
                                        const spell = spellById(id);
                                        if (!spell) return null;

                                        return (
                                            /*
                                              * Stacked, not a row.
                                              *
                                              * `.chooser-row` lays a name beside a two-word tag
                                              * and both halves refuse to wrap, which is right for
                                              * a slot chooser and wrong here: a spell's reading
                                              * is a whole sentence, so it took the width, the
                                              * name was ellipsised to **nothing**, and the panel
                                              * grew a horizontal scrollbar. Reported as not being
                                              * able to see the names of the spells at all.
                                              */
                                            <button
                                                key={id}
                                                type="button"
                                                className="chooser-row spell-choice"
                                                title={describeSpell(spell)}
                                                onClick={() => learnSpell(id)}
                                            >
                                                <span className="shop-name">{spell.name}</span>
                                                <span className="shop-meta">
                                                    {describeSpell(spell)}
                                                </span>
                                            </button>
                                        );
                                    })}
                                    {/*
                                      * And every known spell that can still grow, each
                                      * showing what it would become — the reading of the
                                      * spell one level up, so the choice is between two
                                      * sentences rather than a sentence and a promise.
                                      */}
                                    {raisableFor(member).map(spell => {
                                        const next = powerOf(member, spell.id) + 1;
                                        const raised = empower(spell, next);
                                        return (
                                            <button
                                                key={`raise-${spell.id}`}
                                                type="button"
                                                className="chooser-row spell-choice"
                                                title={describeSpell(raised)}
                                                onClick={() => raiseKnown(spell.id)}
                                            >
                                                <span className="shop-name">
                                                    Raise {spell.name} to power {next}
                                                </span>
                                                <span className="shop-meta">
                                                    {describeSpell(raised)}
                                                </span>
                                            </button>
                                        );
                                    })}
                                    <Button
                                        variant="secondary"
                                        size="small"
                                        onClick={decline}
                                    >
                                        None of them
                                    </Button>
                                </div>
                            )}

                            {canLevel && (
                                <div className="level-up">
                                    <span>
                                        {pendingLevels > 0
                                            ? `${member.name} has earned a level.`
                                            : `${counted(unspentPoints, 'attribute point')} to spend.`}
                                    </span>
                                    {pendingLevels > 0 ? (
                                        <Button variant="primary" size="small" onClick={levelUp}>
                                            Level Up
                                        </Button>
                                    ) : (
                                        <Button
                                            variant="primary"
                                            size="small"
                                            onClick={() => setSpending(!spending)}
                                        >
                                            {spending ? 'Done' : 'Spend'}
                                        </Button>
                                    )}
                                </div>
                            )}

                            {/*
                              * Two columns: what they **have**, and what they **are**.
                              *
                              * The split is not cosmetic. The left column is arithmetic the
                              * player checks — health, experience, the purse, the load, the
                              * six attributes — and the right is prose they read once: what
                              * their race gives them, and what is currently wrong with them.
                              * Numbers scan down a column; sentences do not, and interleaving
                              * the two is why this sheet used to be scrolled rather than read.
                              *
                              * The rewards above sit across both, because a new spell or a
                              * spare attribute point is a thing to *do* rather than a thing to
                              * look up, and burying either in a column is how the last one
                              * went unnoticed.
                              */}
                            <div className="sheet-columns">
                                <div className="sheet-column">
                                    <div className="sheet-row">
                                        <span>Health</span>
                                        <strong>{member.currentHealth} / {member.maxHealth}</strong>
                                    </div>
                                    <div className="sheet-row">
                                        <span>Experience</span>
                                        <strong>{member.experience ?? 0} / {nextLevel}</strong>
                                    </div>
                                    {/*
                                      * What the party has, on every member’s sheet.
                                      *
                                      * ADR-006 pools money and splits inventory, so there is no
                                      * such thing as *this character’s* gold — and the purse was
                                      * therefore only visible at a guild counter. A player asking
                                      * "can we afford it" had to walk somewhere to find out.
                                      *
                                      * Labelled **shared** rather than shown bare, because a
                                      * number on one person’s sheet reads as theirs.
                                      */}
                                    {purse && (
                                        <div className="sheet-row">
                                            <span>Purse (shared)</span>
                                            <strong>{formatPrice(purse)}</strong>
                                        </div>
                                    )}

                                    <div className="sheet-row">
                                        <span>Carrying</span>
                                        <strong className={loadDisplay.cssClass}>
                                            {Math.round(load.currentWeight)}/{load.maxCapacity} lbs · {loadDisplay.text}
                                        </strong>
                                    </div>
                                    {/*
                                      * Where the room comes from, when some of it is the container
                                      * — otherwise a backpack taken off would make the limit drop
                                      * for no reason the sheet gives.
                                      */}
                                    {container && containerCapacity(container) > 0 && (
                                        <p className="panel-note">
                                            The {container.name} adds {containerCapacity(container)} lbs of that.
                                        </p>
                                    )}

                                    <h4>Attributes</h4>
                                    <ul className="attribute-grid">
                                        {ATTRIBUTE_LABELS.map(([key, label]) => {
                                            /*
                                              * Gear is shown as a separate figure, not folded in.
                                              *
                                              * The base is what the character *is* and the bonus is
                                              * what they are wearing, and a player deciding whether to
                                              * keep the ring needs to see which is which. Folding them
                                              * together would also disagree with the Character Builder,
                                              * which knows nothing about equipped magic.
                                              */
                                            const gear = gearAttributeBonus(member, key, items);
                                            /* And what they last ate and drank, apart from both, for the same reason. */
                                            const food = fedAttributeBonus(member, key);

                                            return (
                                                <li key={key} className="has-tip" tabIndex={0} {...attributeTip.targetProps(key)}>
                                                    <span>{label}</span>
                                                    <strong>
                                                        {member.attributes[key]}
                                                        {gear !== 0 && (
                                                            <em className="from-gear">
                                                                {gear > 0 ? ' +' : ' '}{gear}
                                                            </em>
                                                        )}
                                                        {food !== 0 && (
                                                            <em className="from-food" title="From food and drink">
                                                                {food > 0 ? ' +' : ' '}{food}
                                                            </em>
                                                        )}
                                                        {spending && unspentPoints > 0 && (
                                                            <button
                                                                type="button"
                                                                className="spend-point"
                                                                title={`Put a point into ${label}`}
                                                                aria-label={`Put a point into ${label}`}
                                                                onClick={() => spend(key)}
                                                            >
                                                                +
                                                            </button>
                                                        )}
                                                    </strong>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>

                                <div className="sheet-column">
                                    {/*
                                      * What they are, as opposed to what they are carrying.
                                      *
                                      * Race abilities are mechanical now (`utils/Abilities.ts`), and
                                      * the same argument that put Armour on this sheet puts them
                                      * here: a player choosing who opens the door should know which
                                      * of them can see in the dark.
                                      */}
                                    {traits.length > 0 && (
                                        <>
                                            <h4>What they are</h4>
                                            {traits.map(line => (
                                                <p key={line} className="panel-note">{line}</p>
                                            ))}
                                        </>
                                    )}

                                    {/*
                                      * What they last ate and drank, and what it is still doing.
                                      *
                                      * Both lines always, an empty one included: a player planning
                                      * a meal wants to know the drink slot is free as much as that
                                      * the meal slot is taken.
                                      */}
                                    {/*
                                      * Each line opens what the party has to replace it with, from
                                      * anybody's pack, as a paperdoll slot does.
                                      */}
                                    <h4>Food and drink</h4>
                                    {(['meal', 'drink'] as const).map(kind => {
                                        const had = member.fed?.[kind];
                                        const label = kind === 'meal' ? 'Meal' : 'Drink';
                                        const choices = feeding === kind ? foodFor(kind) : [];
                                        return (
                                            <React.Fragment key={kind}>
                                                <button
                                                    type="button"
                                                    className={['sheet-row', 'sheet-fed', 'fed-choose', feeding === kind ? 'choosing' : ''].join(' ').trim()}
                                                    aria-expanded={feeding === kind}
                                                    title={`${label} — what the party has to ${kind === 'meal' ? 'eat' : 'drink'}`}
                                                    onClick={() => setFeeding(feeding === kind ? null : kind)}
                                                >
                                                    <span>{label}</span>
                                                    {had ? (
                                                        <strong>
                                                            {had.name} · {describeBonuses(had.bonuses)}
                                                        </strong>
                                                    ) : (
                                                        <span className="panel-note">Nothing yet</span>
                                                    )}
                                                </button>
                                                {feeding === kind && (
                                                    <div className="slot-chooser">
                                                        <h5>{kind === 'meal' ? 'Meals' : 'Drinks'} in the party’s packs</h5>
                                                        {choices.length === 0 ? (
                                                            <p className="panel-empty">
                                                                Nobody is carrying {kind === 'meal' ? 'a meal' : 'a drink'}.
                                                            </p>
                                                        ) : choices.map(entry => (
                                                            <button
                                                                key={`${entry.holder.id} ${entry.item.id}`}
                                                                type="button"
                                                                className="chooser-row"
                                                                disabled={inCombat}
                                                                title={inCombat ? 'Not in the middle of a fight.' : describeFood(entry.item) ?? entry.item.name}
                                                                onClick={() => eat(entry.item, entry.holder)}
                                                            >
                                                                <span className="shop-name">
                                                                    {entry.item.name}{entry.quantity > 1 ? ` ×${entry.quantity}` : ''}
                                                                </span>
                                                                <span className="shop-meta">
                                                                    {describeBonuses(nourishmentFrom(recipeFor(entry.item.name)!).bonuses)}
                                                                </span>
                                                                <span className="chooser-holder">{whosePack(entry.holder)}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                            </React.Fragment>
                                        );
                                    })}
                                    <p className="panel-note">
                                        One meal and one drink at a time. Each lasts until the next
                                        of its kind; dishes are made on the Crafting tab. Click a
                                        line to eat or drink from anybody’s pack.
                                    </p>

                                    {(hurt.length > 0 || healed.length > 0) && <h4>Condition</h4>}
                                    {hurt.map(injury => (
                                        <p key={injury.id} className="sheet-injury">
                                            <strong>{injury.name}</strong> — {injury.description}
                                        </p>
                                    ))}
                                    {healed.length > 0 && (
                                        <p className="panel-note">
                                            Scars: {tallyScars(member)}. Healed, and kept.
                                        </p>
                                    )}
                                </div>
                            </div>
                        </>
                    )}

                    {tab === 'pack' && (
                        <div className="sheet-columns">
                            {/*
                              * What they are wearing, beside what they are carrying.
                              *
                              * These were on different tabs, which made the one question the
                              * pack exists to answer — *should this go on* — a matter of
                              * remembering what was on the other screen. The paperdoll and the
                              * fighting numbers it changes are now a click away from the item
                              * that would change them, and **In a fight** is here rather than
                              * on the sheet for the same reason: armour and attack are what a
                              * swap is being judged against.
                              */}
                            <div className="sheet-column">
                                {/*
                                  * Equipped, as a paperdoll rather than a list.
                                  *
                                  * A list only shows the slots that are **full**, which makes the
                                  * interesting question — *what could I still be wearing* —
                                  * unanswerable without knowing the slot list by heart. Eleven
                                  * boxes laid out roughly like a person answer it at a glance,
                                  * and an empty one is an invitation rather than an absence.
                                  *
                                  * Laid out by CSS grid areas, so the shape is in the stylesheet
                                  * and this stays a list of slots in a fixed order.
                                  */}
                                <h4>Equipped</h4>
                                {best.said.length > 0 && !inCombat && (
                                    <Button
                                        variant="secondary" size="small" title={best.said.join(' · ')}
                                        onClick={() => {
                                            best.changed.forEach(onCharacterChange);
                                            onSay?.(`Put on: ${best.said.join(', ')}.`, true);
                                        }}
                                    >
                                        Put the best armor on everybody ({best.said.length})
                                    </Button>
                                )}
                                <div className="paperdoll">
                                    {PAPERDOLL_SLOTS.map(slot => {
                                        const worn = equipped.find(entry => entry.slot === slot);

                                        const fits = candidatesFor(slot).length;

                                        return (
                                            <button
                                                key={slot}
                                                type="button"
                                                className={[
                                                    'doll-slot', `slot-${slot}`,
                                                    worn ? 'filled' : 'empty',
                                                    choosing === slot ? 'choosing' : ''
                                                ].join(' ')}
                                                title={worn
                                                    ? `${worn.item.name} — what else fits here`
                                                    : `${SLOT_LABELS[slot] ?? slot} — ${fits} in the party’s packs fit`}
                                                aria-expanded={choosing === slot}
                                                onMouseEnter={() => readWorn(worn?.item ?? null)}
                                                onFocus={() => readWorn(worn?.item ?? null)}
                                                onMouseLeave={() => readWorn(null)}
                                                onBlur={() => readWorn(null)}
                                                onClick={() => setChoosing(choosing === slot ? null : slot)}
                                            >
                                                <span className="doll-label">
                                                    {SLOT_LABELS[slot] ?? slot}
                                                    {canSwap(member) && slot === (shootsNow(member) ? 'ranged' : 'main_hand') && ' · in hand'}
                                                </span>
                                                <span className="doll-item">
                                                    {worn ? worn.item.name : '—'}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/*
                                  * What could go here, asked of the slot rather than the pack.
                                  *
                                  * Clicking a slot used to take off whatever was in it and do
                                  * nothing at all when it was empty — so the interesting half
                                  * of the paperdoll, the empty boxes, was inert. It now asks
                                  * the question the box implies and answers it from the pack.
                                  *
                                  * Taking off is the first entry rather than a separate
                                  * gesture, because "wear the other one" and "wear nothing"
                                  * are the same decision about the same slot, and a click
                                  * that sometimes undresses you is a click nobody trusts.
                                  */}
                                {choosing && (
                                    <div className="slot-chooser">
                                        <h5>{SLOT_LABELS[choosing] ?? choosing}</h5>

                                        {equipped.find(entry => entry.slot === choosing) && (
                                            <button
                                                type="button"
                                                className="chooser-row"
                                                onClick={() => {
                                                    const worn = equipped.find(e => e.slot === choosing);
                                                    if (worn) takeOff(choosing, worn.item);
                                                    setChoosing(null);
                                                }}
                                            >
                                                <span className="shop-name">Take it off</span>
                                                <span className="shop-meta">Back into the pack</span>
                                            </button>
                                        )}

                                        {candidatesFor(choosing).length === 0 ? (
                                            <p className="panel-empty">
                                                Nothing in the party’s packs fits here.
                                            </p>
                                        ) : candidatesFor(choosing).map(entry => (
                                            <button
                                                key={`${entry.holder.id} ${entry.item.id}`}
                                                type="button"
                                                className="chooser-row"
                                                onMouseEnter={() => readWorn(entry.item)}
                                                onFocus={() => readWorn(entry.item)}
                                                onMouseLeave={() => readWorn(null)}
                                                onBlur={() => readWorn(null)}
                                                onClick={() => wear(entry.item, choosing, entry.holder)}
                                            >
                                                <span className="shop-name">{entry.item.name}</span>
                                                <span className="shop-meta">
                                                    {summariseItem(entry.item)}
                                                </span>
                                                <span className="chooser-holder">{whosePack(entry.holder)}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/*
                                  * What the pointer is over, said in full.
                                  *
                                  * A strip rather than a native tooltip. A `title` is invisible
                                  * until somebody suspects there is something to find, which is
                                  * the objection this project has already recorded against
                                  * tooltips once — so the detail has a fixed place on the sheet
                                  * and the `title` stays as a second way in for touch.
                                  *
                                  * `onFocus` as well as `onMouseEnter`, so tabbing through the
                                  * paperdoll reads it out too.
                                  */}
                                <p className="sheet-detail" aria-live="polite">
                                    {hovered
                                        ? `${readItem(hovered)}${comparedWithWorn(hovered)}`
                                        : 'Point at a slot or an item to read it.'}
                                </p>

                                {/*
                                  * The two numbers that decide every fight and were shown nowhere.
                                  *
                                  * Armour has always been read **twice** by `resolveAttack` — once
                                  * to make a blow miss and again to reduce what gets through — and
                                  * `calculateArmorBonus` had exactly one caller in the repository:
                                  * the resolver. A player choosing between two breastplates was
                                  * choosing blind, which is the hidden stat the charter rules out.
                                  * Reported in `Bugs.md`; closed here because this is where the
                                  * numbers were already being computed.
                                  */}
                                <h4>In a fight</h4>
                                <ul className="attribute-grid">
                                    <li>
                                        <span>Armor</span>
                                        <strong>{calculateArmorBonus(member, items)}</strong>
                                    </li>
                                    <li>
                                        <span>Attack</span>
                                        <strong>{calculateWeaponBonus(member, items)}</strong>
                                    </li>
                                    <li>
                                        <span>Focus</span>
                                        <strong>
                                            {focusOf(member)} / {maxFocusOf(member)}
                                        </strong>
                                    </li>
                                    {/*
                                      * How close something gets before it notices them.
                                      *
                                      * Shown as the **range** rather than as a bonus,
                                      * because the range is the thing a player can act on:
                                      * it is a number of cells on the map in front of them.
                                      * A hidden modifier would be the hidden stat the
                                      * charter rules out twice over.
                                      */}
                                    <li>
                                        <span>Noticed at</span>
                                        <strong>
                                            {/* Asked, not recomputed — one answer, one place. */}
                                            {noticeRange(undefined, member, items)} cells
                                        </strong>
                                    </li>
                                </ul>
                                <p className="panel-note">
                                    {describeConcealment(concealmentOf(member, items))}
                                    {' '}The party is noticed at its loudest member’s range.
                                </p>
                                {/*
                                  * Out on the road it is the whole party's stealth that counts, and
                                  * that adds up rather than taking the worst — see `StealthGear.ts`.
                                  * Said with this member's share, so a player can see what moving
                                  * the hood from one pack to another would do.
                                  */}
                                <p className="panel-note">
                                    {partyStealth(party, items) > 0 ? (
                                        <>
                                            Party stealth {partyStealth(party, items)}
                                            {wornStealth(member, items) > 0 ? ` (${wornStealth(member, items)} from ${member.name})` : ''}:
                                            {' '}{Math.round(stealthAvoidance(partyStealth(party, items)) * 100)}% fewer encounters
                                            on the road and in camp.
                                        </>
                                    ) : (
                                        'No party stealth. A dark hood, soft slippers or a plain cloak, worn by'
                                        + ' anybody, makes encounters on the road and in camp rarer.'
                                    )}
                                    {partyCamp(party, items).from.length > 0 && (
                                        <>
                                            {' '}Camp gear: +{Math.round(partyCamp(party, items).rest * 100)}% health a night,
                                            {' '}{Math.round(partyCamp(party, items).watch * 100)}% fewer nights interrupted.
                                        </>
                                    )}
                                </p>
                                <p className="panel-note">
                                    Armor makes a blow miss and reduces what gets through — and
                                    buys nothing against a blast you were meant to dodge. Attack is
                                    what your weapon and any worn magic add to a swing.
                                </p>
                            </div>

                            <div className="sheet-column">
                                {tab === 'pack' && (
                                                        pack.length === 0 ? (
                                <p className="panel-empty">Their pack is empty.</p>
                                                        ) : (
                                <ul className="sheet-list pack-list">
                                    {/* The columns' heads; hidden from a reader, which has each row's own labels. */}
                                    <li className="pack-head" aria-hidden="true">
                                        <span className="shop-name">Item</span>
                                        <span className="pack-slot">Slot</span>
                                        <span />
                                    </li>
                                    {pack.map(entry => (
                                        <li
                                            key={entry.slot.itemId}
                                            className="pack-row"
                                            onMouseEnter={() => readPacked(entry.item)}
                                            onMouseLeave={() => readPacked(null)}
                                        >
                                            <span className="shop-name">{entry.item.name}</span>
                                            <span className="pack-slot" title="Where it is worn">{wornOn(entry.item)}</span>
                                            <span className="pack-actions">
                                            {/*
                                              * Only how many, and only when there is more than
                                              * one. What it is lives in the strip below, which
                                              * changes as each row is pointed at
                                              * (`describeItem`): a short line here as well ran
                                              * over the name beside it and made some unreadable.
                                              */}
                                            {entry.slot.quantity > 1 && (
                                                <span className="shop-meta">×{entry.slot.quantity}</span>
                                            )}
                                            {/* A crude tool's uses left on the one in use (`items/utils/Wear.ts`). */}
                                            {usesLeft(member, entry.item) !== null && (
                                                <span className="shop-meta" title="A crude tool: it breaks when its uses run out.">
                                                    {usesLeft(member, entry.item)} of {entry.item.wearsOut} uses left
                                                </span>
                                            )}

                                            {/*
                                              * Offered only for what can actually be worn, which
                                              * is most of what a pack is not. A "Wear" button on a
                                              * loaf of bread teaches the player to stop reading
                                              * the buttons.
                                              */}
                                            {getPreferredSlot(entry.item, member) && (
                                                <Button
                                                    variant="secondary"
                                                    size="small"
                                                    aria-label={`Wear ${entry.item.name}`}
                                                    onClick={() => wear(entry.item)}
                                                >
                                                    Wear
                                                </Button>
                                            )}

                                            {/*
                                              * Use it, when it is something that can be used.
                                              *
                                              * Says what it will do and whether it will be
                                              * destroyed **before** it is pressed, from
                                              * `describeSpell` — the same sentence the spell book
                                              * shows, because it is the same spell.
                                              *
                                              * On themselves, here. A potion drunk from a menu
                                              * has no target to pick; using one *at* somebody is
                                              * a fight, and the fight has its own bar.
                                              */}
                                            {/*
                                              * Copy it out instead of using it.
                                              *
                                              * Offered beside **Use** rather than instead of it,
                                              * because both are real choices for the same scroll:
                                              * cast the Fireball now, or keep the Fireball for
                                              * ever and cast it badly. The scroll is destroyed
                                              * either way, which is what makes it a decision.
                                              */}
                                            {isScribable(entry.item) && (
                                                <Button
                                                    variant="secondary"
                                                    size="small"
                                                    disabled={refusalToScribe(member, entry.item) !== null}
                                                    title={refusalToScribe(member, entry.item)
                                                        ?? 'Learn it permanently. The scroll is used up.'}
                                                    onClick={() => learn(entry.item)}
                                                    aria-label={`Scribe ${entry.item.name}`}
                                                >
                                                    Scribe
                                                </Button>
                                            )}

                                            {/*
                                              * Eat it or drink it, for a dish. Not for an
                                              * ingredient: a raw onion is not a meal, and a button
                                              * that says so when pressed is worse than no button.
                                              */}
                                            {isConsumable(entry.item) && (
                                                <Button
                                                    variant="primary"
                                                    size="small"
                                                    disabled={refusalToConsume(entry.item) !== null}
                                                    title={refusalToConsume(entry.item) ?? describeFood(entry.item) ?? ''}
                                                    onClick={() => eat(entry.item)}
                                                    aria-label={`${eatVerb(entry.item)} ${entry.item.name}`}
                                                >
                                                    {eatVerb(entry.item)}
                                                </Button>
                                            )}

                                            {isUsable(entry.item) && (
                                                <Button
                                                    variant="primary"
                                                    size="small"
                                                    disabled={refusalToUse(member, entry.item) !== null}
                                                    title={describeUse(member, entry.item)}
                                                    onClick={() => use(entry.item)}
                                                    aria-label={`Use ${entry.item.name}${entry.item.magic?.use === 'charges' ? ` (${chargesOf(member, entry.item)} left)` : ''}`}
                                                >
                                                    {entry.item.magic?.use === 'charges'
                                                        ? `Use (${chargesOf(member, entry.item)})`
                                                        : 'Use'}
                                                </Button>
                                            )}

                                            {/*
                                              * Money out of a bag and into the purse.
                                              *
                                              * Only for coin, and only where there is a purse to
                                              * put it in. Coin found on the floor now goes
                                              * straight there (`items/utils/Coin.ts`); this is
                                              * the way out for a run that predates the rule and
                                              * is carrying a Silver Coin around as luggage.
                                              */}
                                            {isCoin(entry.item) && onCoinFound && (
                                                <Button
                                                    variant="primary"
                                                    size="small"
                                                    title={`Put ${entry.slot.quantity} in the`
                                                        + ' shared purse. Money is not luggage.'}
                                                    onClick={() => bank(entry.item)}
                                                    aria-label={`Bank ${entry.item.name}`}
                                                >
                                                    Bank it
                                                </Button>
                                            )}

                                            {/*
                                              * Handing over is one control, not a drag target: a
                                              * select naming the receiver says exactly what will
                                              * happen before it happens.
                                              */}
                                            {others.length > 0 && (
                                                <select
                                                    aria-label={`Give ${entry.item.name} to`}
                                                    value=""
                                                    onChange={event => {
                                                        if (event.target.value) {
                                                            handOver(entry.item.id, event.target.value);
                                                        }
                                                    }}
                                                >
                                                    <option value="">Give to…</option>
                                                    {others.map(other => (
                                                        <option key={other.id} value={other.id}>
                                                            {other.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}

                                            {/*
                                              * And throwing it away, which is the one control
                                              * here that gives nothing back.
                                              *
                                              * Last in the row on purpose: every other button
                                              * on this line is something you might mean to press,
                                              * and this is the one you would regret pressing by
                                              * accident. It asks first, and it says *permanent*
                                              * in the asking — there is no floor to pick it back
                                              * up off.
                                              *
                                              * Never offered for coin, which has `Bank it`
                                              * instead. Destroying money to tidy a list is not a
                                              * choice worth putting in front of anybody.
                                              */}
                                            {!isCoin(entry.item) && (
                                                <Button
                                                    variant="danger"
                                                    size="small"
                                                    title={`Throw away one ${entry.item.name}.`
                                                        + ' Permanent — it is destroyed, not'
                                                        + ' dropped on the floor.'}
                                                    onClick={() => drop(entry.item)}
                                                    aria-label={`Drop ${entry.item.name}`}
                                                    className="pack-drop"
                                                >
                                                    <TrashIcon />
                                                </Button>
                                            )}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                                        )
                                                    )}

                                                    {tab === 'pack' && pack.length > 0 && (
                                                        <p className="sheet-detail" aria-live="polite">
                                {hoveredInPack
                                    ? `${readItem(hoveredInPack)}${comparedWithWorn(hoveredInPack)}`
                                    : 'Point at an item to read it.'}
                                                        </p>
                                                    )}
                            </div>
                        </div>
                    )}

                    {/*
                      * What they can cast, out of a fight as well as in one.
                      *
                      * The spells showed only on the fight bar, and only the utility ones out of
                      * it, so a hired sorcerer's whole repertoire was invisible: the 2026-10-10
                      * playtest learnt Gwenllian already knew Flame Dart when a teacher refused to
                      * teach it, after paying for a lesson she did not need.
                      */}
                    {/*
                      * One card a spell: the name and what it costs on the top line, then where it
                      * reaches, what it does and what stops it, each under its own label.
                      *
                      * It was a row with the name beside the whole paragraph, and a long paragraph
                      * took the row's width and squeezed the name out — half the spells in a
                      * warlock's book had no name showing at all. Reported as *a bit of a mess*.
                      * Cheapest first, so the ones that can be cast every turn are at the top.
                      */}
                    {tab === 'spells' && (
                        spellsFor(member).length === 0 ? (
                            <p className="panel-empty">{member.name} knows no spells.</p>
                        ) : (
                            <>
                                <p className="panel-note spell-book-head">
                                    Focus {focusOf(member)} / {maxFocusOf(member)}. A night’s rest
                                    fills it; spells that cost none can be cast every turn.
                                </p>
                                <ul className="spell-book">
                                    {[...spellsFor(member)]
                                        .sort((a, b) => a.focus - b.focus || a.name.localeCompare(b.name))
                                        .map(spell => {
                                            const power = powerOf(member, spell.id);
                                            const shown = power > 0 ? empower(spell, power) : spell;
                                            const facts = spellFacts(shown);
                                            const skill = SKILLS[spell.skillId];
                                            return (
                                                <li key={spell.id} className="spell-card">
                                                    <div className="spell-card-head">
                                                        <span className="spell-name">{spell.name}</span>
                                                        {power > 0 && (
                                                            <span className="spell-chip" title="Raised on levelling up">
                                                                Power {power}
                                                            </span>
                                                        )}
                                                        {skill && (
                                                            <span className="spell-chip" title="The skill it is cast with">
                                                                {skill.name} {member.skills?.[spell.skillId]?.level ?? 0}
                                                            </span>
                                                        )}
                                                        <span className={`spell-chip spell-cost${shown.focus <= 0 ? ' free' : ''}`}>
                                                            {shown.focus <= 0 ? 'At will' : `${shown.focus} focus`}
                                                        </span>
                                                    </div>
                                                    <dl className="spell-facts">
                                                        <dt>Reach</dt>
                                                        <dd>{facts.where}</dd>
                                                        <dt>Effect</dt>
                                                        <dd>{facts.effects}</dd>
                                                        <dt>Defense</dt>
                                                        <dd>{facts.defence}</dd>
                                                    </dl>
                                                </li>
                                            );
                                        })}
                                </ul>
                            </>
                        )
                    )}

                    {tab === 'crafting' && (
                        <CraftingTab
                            conveyances={conveyances}
                            onConveyance={onConveyance}
                            trackedResource={trackedResource}
                            onTrackResource={onTrackResource}
                            crafter={member}
                            party={craftingStore ? [...party, craftingStore.holder] : party}
                            items={items}
                            onCharacterChange={changed => (craftingStore && changed.id === craftingStore.holder.id
                                ? craftingStore.onChange(changed)
                                : onCharacterChange(changed))}
                            onSay={onSay}
                            inCombat={inCombat}
                        />
                    )}

                    {tab === 'skills' && (
                        trained.length === 0 ? (
                            <p className="panel-empty">Nothing trained yet. Skills rise by being used.</p>
                        ) : (
                            <>
                            <ul className="sheet-list skill-list">
                                {/*
                                  * A header row, because there are three columns now and the
                                  * third is a number with no unit on it. `aria-hidden` and a
                                  * `<li>` rather than a table: the list is still a list of
                                  * skills, and a screen reader gets each row's own label.
                                  */}
                                <li className="skill-head" aria-hidden="true">
                                    <span className="shop-name">Skill</span>
                                    <span className="shop-meta">Level</span>
                                    <span className="skill-mods">What moves it</span>
                                </li>

                                {trained.map(skill => (
                                    <li key={skill.id}>
                                        <span className="shop-name">{skill.name}</span>
                                        <span className="shop-meta">
                                            {skill.total}
                                            {skill.bonus !== 0
                                                ? ` (${skill.level} ${skill.bonus > 0 ? '+' : ''}${skill.bonus})`
                                                : ''}
                                        </span>
                                        {/*
                                          * Named rather than totalled, which is the rule this
                                          * whole family of modifiers is written to: *Lockpicks
                                          * +3* is a sentence a player can act on and `+3` is a
                                          * number they have to go and find the cause of.
                                          */}
                                        <span
                                            className="skill-mods"
                                            title={skill.modifiers.length > 0
                                                ? skill.modifiers
                                                    .map(one => `${one.because} ${one.by > 0 ? '+' : ''}${one.by}`)
                                                    .join(', ')
                                                : 'Nothing they carry or know moves this one.'}
                                        >
                                            {skill.modifiers.length === 0
                                                ? <span className="skill-mod-none">—</span>
                                                : skill.modifiers.map(one => (
                                                    <span key={one.because} className="skill-mod">
                                                        {one.because} {one.by > 0 ? '+' : ''}{one.by}
                                                    </span>
                                                ))}
                                        </span>
                                    </li>
                                ))}
                            </ul>

                            {/*
                              * Said once, under the list, rather than implied by the column.
                              *
                              * What is *not* in it matters as much: the dark, a blade in your
                              * face and the weather all move a check too, and none of them is
                              * true while the player is reading this.
                              */}
                            <p className="panel-note">
                                What they carry and what else they know. Where they are
                                standing moves a check as well, and that is said when they try
                                it rather than here.
                            </p>
                            </>
                        )
                    )}
                </div>

                {notice && <p className="npc-notice" role="status">{notice}</p>}
            </div>
            {attributeTip.tip}
        </div>
    );
};
