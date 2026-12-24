/**
 * A base's store, opened at its chest: what it holds, what the party carries, and moving goods
 * between the two — see `bases/utils/Goods.ts`.
 *
 * Into the store always works, because capacity is soft: over it, the panel says so, and the
 * base's production slows until goods are moved out or more storage is built. Out of it is as
 * much as there is, and for trade loads as much as the party can carry.
 */

import React, { useMemo, useState } from 'react';
import { Modal } from '../../../shared/components';
import { Button } from '../../../shared';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { COMMODITY_BY_TAG, Cargo, cargoLoad } from '../../trade/utils/Cargo';
import { Base } from '../types/Base';
import { GoodsMove, capacityOf, goodsOf, storesOf, OVER_CAPACITY_RATE, COMMODITY_ITEMS } from '../utils/Goods';
import { hasPurpose } from '../utils/Buildings';

interface BaseStoragePanelProps {
    isOpen: boolean;
    onClose: () => void;
    base: Base;
    members: Character[];
    items: Item[];
    cargo: Cargo;
    cargoCapacity: number;
    onMove: (move: GoodsMove) => string;
    /** Everybody, by id: the base's Quartermasters make more room (`Roles.ts`). */
    people?: Map<string, Character>;
}

export const BaseStoragePanel: React.FC<BaseStoragePanelProps> = ({
    isOpen, onClose, base, members, items, cargo, cargoCapacity, onMove, people
}) => {
    const [whoId, setWhoId] = useState(members[0]?.id ?? '');
    const [notice, setNotice] = useState<string | null>(null);
    const who = members.find(one => one.id === whoId) ?? members[0] ?? null;

    const byId = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);
    const goods = goodsOf(base);
    const room = capacityOf(base, items, people);
    const stores = storesOf(base, people);

    const stored = Object.entries(goods.items)
        .map(([id, quantity]) => ({ item: byId.get(id), quantity }))
        .filter((one): one is { item: Item; quantity: number } => one.item !== undefined && one.quantity > 0)
        .sort((a, b) => a.item.name.localeCompare(b.item.name));

    const carried = (who?.inventory.items ?? [])
        .map(entry => ({ item: byId.get(entry.itemId), quantity: entry.quantity }))
        .filter((one): one is { item: Item; quantity: number } => one.item !== undefined && one.quantity > 0)
        .sort((a, b) => a.item.name.localeCompare(b.item.name));

    const loadsStored = Object.entries(goods.loads).filter(([, count]) => count > 0);
    const loadsCarried = Object.entries(cargo).filter(([, count]) => count > 0);

    const move = (one: GoodsMove) => setNotice(onMove(one));

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`${base.name}'s store`} size="large">
            <div className="npc-panel base-store">
                <p className={room.over ? 'base-store-room hud-alert' : 'base-store-room'} role={room.over ? 'alert' : undefined}>
                    Holding {room.used} of {room.capacity}
                    {' '}({stores.map(store => store.name.toLowerCase()).join(', ')}).
                    {room.over && ` Over capacity by ${room.overBy}: production here runs at`
                        + ` ${Math.round(OVER_CAPACITY_RATE * 100)}% until goods are moved out or more storage is built.`}
                </p>

                {members.length > 1 && (
                    <label className="npc-holder">
                        Carried by{' '}
                        <select value={who?.id ?? ''} onChange={event => setWhoId(event.target.value)}>
                            {members.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                        </select>
                    </label>
                )}

                {notice && <p className="npc-note" role="status">{notice}</p>}

                <div className="sheet-columns">
                    <div className="npc-shop sheet-column">
                        <h4>In the store</h4>
                        {stored.length === 0 ? (
                            <p className="panel-empty">Nothing is stored here yet.</p>
                        ) : (
                            <ul className="shop-list">
                                {stored.map(one => (
                                    <li key={one.item.id} className="shop-row">
                                        <span className="shop-name">{one.item.name}</span>
                                        <span className="shop-meta">{one.quantity}</span>
                                        <Button variant="secondary" size="small" disabled={!who}
                                            onClick={() => who && move({ kind: 'take-item', memberId: who.id, itemId: one.item.id, count: 1 })}>
                                            Take 1
                                        </Button>
                                        <Button variant="secondary" size="small" disabled={!who}
                                            onClick={() => who && move({ kind: 'take-item', memberId: who.id, itemId: one.item.id, count: one.quantity })}>
                                            Take all
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="npc-shop sheet-column">
                        <h4>{who ? `${who.name} carries` : 'Carried'}</h4>
                        {carried.length === 0 ? (
                            <p className="panel-empty">Nothing in {who?.name ?? 'the'} pack.</p>
                        ) : (
                            <ul className="shop-list">
                                {carried.map(one => (
                                    <li key={one.item.id} className="shop-row">
                                        <span className="shop-name">{one.item.name}</span>
                                        <span className="shop-meta">{one.quantity}</span>
                                        <Button variant="primary" size="small"
                                            onClick={() => who && move({ kind: 'store-item', memberId: who.id, itemId: one.item.id, count: 1 })}>
                                            Store 1
                                        </Button>
                                        <Button variant="primary" size="small"
                                            onClick={() => who && move({ kind: 'store-item', memberId: who.id, itemId: one.item.id, count: one.quantity })}>
                                            Store all
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>

                <div className="npc-shop">
                    <h4>Trade loads · the party carries {cargoLoad(cargo)} of {cargoCapacity}</h4>
                    {loadsStored.length === 0 && loadsCarried.length === 0 ? (
                        <p className="panel-empty">No trade loads here or with the party.</p>
                    ) : (
                        <ul className="shop-list">
                            {[...new Set([...loadsStored, ...loadsCarried].map(([tag]) => tag))].sort().map(tag => (
                                <li key={tag} className="shop-row">
                                    <span className="shop-name">{COMMODITY_BY_TAG.get(tag)?.name ?? tag}</span>
                                    <span className="shop-meta">{goods.loads[tag] ?? 0} stored · {cargo[tag] ?? 0} carried</span>
                                    <Button variant="secondary" size="small" disabled={(goods.loads[tag] ?? 0) <= 0}
                                        onClick={() => move({ kind: 'take-load', tag, count: 1 })}>
                                        Take a load
                                    </Button>
                                    <Button variant="primary" size="small" disabled={(cargo[tag] ?? 0) <= 0}
                                        onClick={() => move({ kind: 'store-load', tag, count: 1 })}>
                                        Store a load
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* A working storehouse turns loads into items and back (`utils/Buildings.ts`). */}
                {hasPurpose(base, 'storehouse') && (
                    <div className="npc-shop">
                        <h4>At the storehouse</h4>
                        <ul className="shop-list">
                            {Object.entries(COMMODITY_ITEMS).map(([tag, match]) => {
                                const item = items.find(one => one.name === match.item);
                                const loose = item ? goods.items[item.id] ?? 0 : 0;
                                const loads = goods.loads[tag] ?? 0;
                                return (
                                    <li key={tag} className="shop-row base-row">
                                        <span className="shop-name">
                                            {COMMODITY_BY_TAG.get(tag)?.name ?? tag}
                                            <span className="shop-note">a load is {match.perLoad} {match.item}</span>
                                        </span>
                                        <span className="shop-meta">{loads} loads · {loose} {match.item}</span>
                                        <Button variant="secondary" size="small" disabled={loads <= 0}
                                            onClick={() => move({ kind: 'break-load', tag })}>
                                            Break a load
                                        </Button>
                                        <Button variant="secondary" size="small" disabled={loose < match.perLoad}
                                            onClick={() => move({ kind: 'bundle-load', tag })}>
                                            Bundle a load
                                        </Button>
                                    </li>
                                );
                            })}
                        </ul>
                        <p className="panel-empty">Livestock and Peat stay loads: there is nothing to break them into.</p>
                    </div>
                )}
            </div>
        </Modal>
    );
};
