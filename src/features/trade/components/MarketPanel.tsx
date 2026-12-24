/**
 * What the local market makes of the goods it deals in.
 *
 * The vision's ecology, made visible: *"a region that produces timber should sell it cheaply
 * and pay well for grain."* This is the panel that lets a player see the spread before
 * carrying anything anywhere, so trade is a decision rather than a guess.
 *
 * This card remains the *readout*. The goods it quotes are bought and sold from a market
 * trader or a warehouse factor inside a town — walk up to one and the same prices are what
 * they deal at. The card's job is to let a player see the spread before committing to carry
 * anything anywhere, which is what makes trade a decision instead of a guess.
 *
 * It used to be a price list for goods that existed nowhere, which invited exactly the
 * question it could not answer. It now says where the dealing happens, and shows what the
 * party is already hauling and what that load is worth right here.
 */

import React from 'react';
import { Biome, BIOMES } from '../../world/types/Biome';
import { FactionId, FACTIONS, StandingRecord } from '../../factions/types/Faction';
import { priceMultiplier, describeMarket } from '../utils/Pricing';
import { formatPrice } from '../../items/types/Item';
import {
    COMMODITY_BY_TAG, cargoLoad, cargoValueHere, cargoCapacity, Cargo
} from '../utils/Cargo';

interface MarketPanelProps {
    biome: Biome;
    faction: FactionId;
    standings: StandingRecord;
    placeName?: string;
    /** Loads the party is hauling, keyed by trade tag. */
    cargo?: Cargo;
    /** True where there is somebody to deal with — a trader or a factor, so, a town. */
    dealerHere?: boolean;
    /** What the party owns that carries things — a cart adds to how much it can haul. */
    conveyances?: string[];
}

/** Every good the region has an opinion about, abundant first. */
const tradedGoods = (biome: Biome): Array<{ tag: string; kind: 'abundant' | 'scarce' }> => [
    ...BIOMES[biome].resources.map(tag => ({ tag, kind: 'abundant' as const })),
    ...BIOMES[biome].scarcities.map(tag => ({ tag, kind: 'scarce' as const }))
];

export const MarketPanel: React.FC<MarketPanelProps> = ({
    biome,
    faction,
    standings,
    placeName,
    cargo = {},
    dealerHere = false,
    conveyances
}) => {
    const goods = tradedGoods(biome);
    const context = { biome, faction, standings };
    const carried = cargoLoad(cargo);

    if (goods.length === 0) {
        return <p className="panel-empty">Nothing is traded here worth remarking on.</p>;
    }

    return (
        <section className="market-panel" aria-label="Market">
            <p className="market-head">
                {placeName ? <strong>{placeName}</strong> : 'Here'}
                {' — '}{BIOMES[biome].name}, {FACTIONS[faction].adjective} held.
            </p>

            {/* What the party is already hauling, and what it would fetch on this spot. */}
            {carried > 0 && (
                <div className="market-cargo">
                    <p className="market-cargo-head">
                        Carrying <strong>{carried}</strong> of {cargoCapacity(conveyances)} loads —
                        worth <strong>{formatPrice(cargoValueHere(cargo, context))}</strong> here.
                    </p>
                    <ul className="market-cargo-list">
                        {Object.entries(cargo)
                            .filter(([, loads]) => loads > 0)
                            .map(([tag, loads]) => (
                                <li key={tag}>
                                    {COMMODITY_BY_TAG.get(tag)?.name ?? tag} ×{loads}
                                </li>
                            ))}
                    </ul>
                </div>
            )}

            <ul className="market-list">
                {goods.map(({ tag, kind }) => {
                    const multiplier = priceMultiplier(tag, { biome, faction, standings });
                    const percent = Math.round((multiplier - 1) * 100);

                    return (
                        <li key={tag} className={`market-entry ${kind}`}>
                            <div className="market-row">
                                <strong>{tag}</strong>
                                <span className={`market-delta ${percent < 0 ? 'cheap' : 'dear'}`}>
                                    {percent === 0 ? 'par' : `${percent > 0 ? '+' : ''}${percent}%`}
                                </span>
                            </div>
                            <span className="market-note">{describeMarket(tag, { biome, faction, standings })}</span>
                        </li>
                    );
                })}
            </ul>

            <p className="panel-note">
                Buy where a thing is plentiful, sell where it is not. Who holds the ground and
                what they make of you both move the price.
            </p>

            {/*
              * The card is a readout; the dealing happens in the street. Saying so is the
              * whole difference between a price list and a market.
              */}
            <p className="panel-note">
                {dealerHere
                    ? 'Find the market trader or the warehouse factor in this town to buy and sell by the load — the notice board says which way.'
                    : 'Loads change hands in a town — look for a market trader or a warehouse factor.'}
            </p>
        </section>
    );
};
