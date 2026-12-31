/**
 * Live party roster.
 *
 * Shows encumbrance for each member: ADR-001 keeps the weight system, and its binding
 * condition is that the load state is always visible and legible rather than a hidden
 * modifier. This is where that obligation is met during play.
 */

import React from 'react';
import { Character } from '../../character-builder/types/Character';
import { Item, Price, formatPrice } from '../../items/types/Item';
import { PARTY_LIMITS } from '../../party/types/Party';
import { conveyancesOwned, isPulled } from '../../party/types/Conveyance';
import { partyStealth, stealthAvoidance } from '../../items/utils/StealthGear';
import { partyCamp } from '../../items/utils/CampGear';
import { escapeFromGear, partyEscape } from '../../items/utils/ExplorationGear';
import { MemberCard } from './MemberCard';
import { Picture } from './Picture';
import { conveyancePicture } from '../../party/utils/ConveyancePictures';
import { counted } from '../../../shared/utils/Words';

interface PartyPanelProps {
    members: Character[];
    items: Item[];
    /**
     * Open a member's full sheet.
     *
     * The card is the obvious place to click and did nothing, which taught the player that
     * the roster was a readout rather than a way in.
     */
    onOpenMember?: (member: Character) => void;
    /**
     * Boats and mounts the **party** owns, by id.
     *
     * Listed here and nowhere else, because here is the only panel that belongs to the
     * group rather than to a person. A horse is in nobody’s pack (ADR-006 puts every
     * other possession in one), so a player who bought one had no screen that could
     * confirm it and no way to tell a purchase from a misclick.
     */
    conveyances?: string[];
    /**
     * Members named in the marching order that storage could not produce.
     *
     * *Nobody in the party* and *nobody we can find* are different facts and looked
     * identical: a save whose characters had gone came back as a cheerful `0 / 6` with
     * the map, the town and the day all still right, and nothing anywhere said that
     * something was wrong. Reported as *the only available game did not load*.
     */
    lostMembers?: number;
    /**
     * Move somebody up or down the marching order. `-1` is towards the front.
     *
     * The order is not cosmetic: it decides who walks at the head of the file and where
     * everybody stands when a fight starts, so it decides who is in reach of what. It
     * is a tactical decision and there was no way to make it.
     */
    onMove?: (characterId: string, by: -1 | 1) => void;
    /**
     * The party's money: one purse, shared by everybody, spent at any shop.
     *
     * Here because, like the boats and mounts, it is the group's rather than any one person's,
     * and until now it showed only once a shopkeeper was talking — a player could not see what
     * they had before walking into a shop to find out.
     */
    purse?: Price;
}

export const PartyPanel: React.FC<PartyPanelProps> = ({
    members, items, onOpenMember, conveyances, lostMembers = 0, onMove, purse
}) => (
    <aside className="party-panel">
        <header className="party-panel-header">
            <h3>Party</h3>
            <span className="party-count">
                {members.length} / {PARTY_LIMITS.MAX_ACTIVE_MEMBERS}
            </span>
            {purse && (
                <span className="party-purse" title="The party's purse: shared by everybody, spent at any shop">
                    <span className="party-purse-label">Purse</span>
                    <strong>{formatPrice(purse)}</strong>
                </span>
            )}
        </header>

        {lostMembers > 0 && (
            <p className="party-lost" role="alert">
                {counted(lostMembers, 'member')} of this party could not be read from storage.
                Try <strong>Games &rarr; Switch games…</strong>
            </p>
        )}

        {/*
          * Said once, above the list, rather than on every card.
          *
          * Who is in front is the one thing the order means, and a list of people with
          * arrows beside them does not say it.
          */}
        {onMove && members.length > 1 && (
            <p className="party-order-hint">First in the file walks in front.</p>
        )}

        <ul className="party-members">
            {members.map((member, place) => {
                return (
                    <li
                        key={member.id}
                        className={`party-member ${onOpenMember ? 'openable' : ''}`}
                        role={onOpenMember ? 'button' : undefined}
                        tabIndex={onOpenMember ? 0 : undefined}
                        /*
                         * Named, rather than read out.
                         *
                         * A `button` with no label takes its name from everything inside it,
                         * and everything inside this is a card: a screen reader announced
                         * *WrenLevel 1 Human Fighter21 / 21 HP🟢 Light Load0/100 lbs* as one
                         * sixty-character control. A sighted player sees a card with a
                         * health bar on it; this is the same thing said once.
                         *
                         * The detail is not lost — it is still in the document, in order,
                         * for anyone reading the card rather than tabbing between controls.
                         */
                        aria-label={onOpenMember ? `Open ${member.name}'s sheet` : undefined}
                        title={onOpenMember ? `Open ${member.name}'s sheet` : undefined}
                        onClick={onOpenMember ? () => onOpenMember(member) : undefined}
                        onKeyDown={onOpenMember
                            ? event => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    onOpenMember(member);
                                }
                            }
                            : undefined}
                    >
                        {onMove && members.length > 1 && (
                            <div className="member-order">
                                <button
                                    type="button"
                                    className="order-move"
                                    aria-label={`Move ${member.name} forward`}
                                    title="Forward"
                                    disabled={place === 0}
                                    onClick={event => {
                                        /* The card itself opens a sheet. This is not that. */
                                        event.stopPropagation();
                                        onMove(member.id, -1);
                                    }}
                                >
                                    ▲
                                </button>

                                <span className="order-place">{place + 1}</span>

                                <button
                                    type="button"
                                    className="order-move"
                                    aria-label={`Move ${member.name} back`}
                                    title="Back"
                                    disabled={place === members.length - 1}
                                    onClick={event => {
                                        event.stopPropagation();
                                        onMove(member.id, 1);
                                    }}
                                >
                                    ▼
                                </button>
                            </div>
                        )}

                        <MemberCard member={member} items={items} />
                    </li>
                );
            })}
        </ul>

        {conveyancesOwned(conveyances).length > 0 && (
            <div className="party-conveyances">
                <h4>Traveling by</h4>
                <ul>
                    {conveyancesOwned(conveyances).map(one => (
                        <li key={one.id} title={one.description}>
                            <Picture svg={conveyancePicture(one.id, one.kind)} className="conveyance-picture" />
                            {one.name}
                            <span className="conveyance-pace">
                                {one.kind === 'cart'
                                    /* A cart moves nobody faster; it carries trade goods, if it can be pulled. */
                                    ? (isPulled(one, conveyances)
                                        ? `+${one.hold ?? 0} trade loads`
                                        : 'standing idle — needs horses or mules')
                                    : one.kind === 'boat' ? 'at sea' : 'on land'}
                                {one.pace < 1 && ` · ${Math.round((1 - one.pace) * 100)}% faster`}
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        )}

        {/*
          * What the whole party has on for the road: stealth, which adds up across everybody
          * (`StealthGear.ts`), the chance to escape an ambush (`ExplorationGear.ts`), and camp
          * gear, likewise (`CampGear.ts`). Here because both are the
          * party's rather than any one person's — the same reason the conveyances are here.
          */}
        <div className="party-fieldcraft">
            <h4>On the road</h4>
            <p className="party-stealth" title="Everybody's worn stealth gear, added up">
                {partyStealth(members, items) > 0
                    ? <>Stealth <strong>{partyStealth(members, items)}</strong>: {Math.round(stealthAvoidance(partyStealth(members, items)) * 100)}% fewer encounters on the road and in camp.</>
                    : <>Stealth <strong>0</strong>. A dark hood, soft boots or a plain cloak, worn by anybody, makes encounters rarer.</>}
            </p>
            {/*
              * And the chance to break away from an ambush: a small one for anybody, and
              * everybody's exploration slot on top. What would raise it is said only while
              * nothing does.
              */}
            <p className="party-escape" title="A small chance for anybody, and everybody's exploration gear added to it">
                Escape <strong>{Math.round(partyEscape(members, items) * 100)}%</strong>: the chance to
                break away from an ambush, once a round.
                {escapeFromGear(members, items) === 0
                    && ' A compass, a field journal, chalk or snowshoes, carried by anybody, raise it.'}
            </p>
            {partyCamp(members, items).from.length > 0 && (
                <p className="party-camp">
                    Camp: +{Math.round(partyCamp(members, items).rest * 100)}% health a night,
                    {' '}{Math.round(partyCamp(members, items).watch * 100)}% fewer nights interrupted.
                </p>
            )}
        </div>

        {members.length < PARTY_LIMITS.MAX_ACTIVE_MEMBERS && (
            <p className="party-hint">
                {members.length === PARTY_LIMITS.STARTING_ACTIVE_MEMBERS
                    ? 'You travel alone. Companions are found out in the world.'
                    : 'There is room for more companions.'}
            </p>
        )}
    </aside>
);
