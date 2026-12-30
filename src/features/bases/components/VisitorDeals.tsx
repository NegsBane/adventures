/**
 * What can be done with one visitor waiting at a base the party is in (`utils/Visitors.ts`): hear
 * them out, buy, sell, learn a making, take a recruit in, or send them on. Shown for each of them in
 * the base overview, and for the one the party speaks to in a window of its own (`VisitorDialog`).
 */

import React from 'react';
import { Button } from '../../../shared';
import { Character } from '../../character-builder/types/Character';
import { Item, formatPrice } from '../../items/types/Item';
import { fromCopper } from '../../trade/utils/Pricing';
import { Base } from '../types/Base';
import { decorDef } from '../data/Decor';
import { goodsOf } from '../utils/Goods';
import { recruitFor, recruitLine } from '../utils/Recruits';
import { buyingPrice, recipesOffered, RECIPE_PRICE, Visitor, VisitorDeal, visitorName, waresOf } from '../utils/Visitors';

export interface VisitorDealsProps {
    base: Base;
    visitor: Visitor;
    people: Map<string, Character>;
    items: Item[];
    /** Decor recipes the party has bought (`Party.knownRecipes`). */
    knownRecipes: string[];
    /** The party's purse, in copper, for what it can afford. */
    purse: number;
    /** Whether the party has six: a recruit can still be stationed. */
    partyFull: boolean;
    onDeal: (deal: VisitorDeal) => void;
}

/* Coins as the game writes them: 3g 5s (`Item.formatPrice`). */
const copper = (amount: number) => formatPrice(fromCopper(amount));

export const VisitorDeals: React.FC<VisitorDealsProps> = ({ base, visitor, people, items, knownRecipes, purse, partyFull, onDeal }) => {
    const name = visitorName(visitor);
    const wares = waresOf(base, visitor, items, people);
    const recipes = recipesOffered(visitor, knownRecipes);
    const trades = visitor.kind === 'trader' || visitor.kind === 'specialist';
    const held = trades ? Object.entries(goodsOf(base).items)
        .filter(([, count]) => count > 0)
        .map(([id]) => items.find(item => item.id === id))
        .filter((item): item is Item => item !== undefined)
        .sort((a, b) => a.name.localeCompare(b.name)) : [];
    return (
        <div className="base-visitor-deal">
            {/* A recruit: who they are, and whether they will join (`utils/Recruits.ts`). */}
            {visitor.kind === 'recruit' && <p className="npc-note">{recruitLine(recruitFor(base, visitor.id), visitor.joins === true, base)}</p>}
            {visitor.kind === 'recruit' && visitor.joins && (
                <>
                    <Button variant="primary" size="small" disabled={partyFull} title={partyFull ? 'The party has six: they can be stationed here instead.' : undefined}
                        onClick={() => onDeal({ kind: 'join', where: 'party' })}>Join the party</Button>
                    <Button variant="primary" size="small" onClick={() => onDeal({ kind: 'join', where: 'base' })}>Station at {base.name}</Button>
                </>
            )}
            {(visitor.kind === 'envoy' || visitor.kind === 'wanderer') && <Button variant="primary" size="small" onClick={() => onDeal({ kind: 'hear' })}>Hear them out</Button>}
            <Button variant="secondary" size="small" onClick={() => onDeal({ kind: 'send' })}>Send on</Button>
            {wares.length > 0 && (
                <ul className="shop-list" aria-label={`${name}'s wares`}>
                    {wares.map(({ item, price }) => (
                        <li key={item.id} className="shop-row">
                            <span className="shop-name">{item.name}<span className="shop-note">{copper(price)}</span></span>
                            <Button variant="primary" size="small" disabled={purse < price} onClick={() => onDeal({ kind: 'buy', itemId: item.id })}>Buy</Button>
                        </li>
                    ))}
                </ul>
            )}
            {recipes.length > 0 && (
                <ul className="shop-list" aria-label={`${name}'s makings`}>
                    {recipes.map(id => (
                        <li key={id} className="shop-row">
                            <span className="shop-name">The making of a {(decorDef(id)?.name ?? id).toLowerCase()}<span className="shop-note">{copper(RECIPE_PRICE)}</span></span>
                            <Button variant="primary" size="small" disabled={purse < RECIPE_PRICE} onClick={() => onDeal({ kind: 'recipe', recipeId: id })}>Learn</Button>
                        </li>
                    ))}
                </ul>
            )}
            {held.length > 0 && (
                <ul className="shop-list" aria-label={`Sell to the ${name.toLowerCase()}`}>
                    {held.map(item => (
                        <li key={item.id} className="shop-row">
                            <span className="shop-name">Sell {item.name}<span className="shop-note">{copper(buyingPrice(base, item, people))} · {goodsOf(base).items[item.id]} in store</span></span>
                            <Button variant="secondary" size="small" onClick={() => onDeal({ kind: 'sell', itemId: item.id })}>Sell</Button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};
