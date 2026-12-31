/**
 * A base's production at a glance — the plan's *Passive production* (`bases/utils/Production.ts`).
 *
 * Every production tile the base has built: who works it, about how much it makes a day and why
 * it makes less, what is left in a mine's vein, what has built up to gather by hand, and what a
 * workshop is waiting for. Below them, how much of each workshop input to keep in the store.
 */

import React from 'react';
import { Modal } from '../../../shared/components';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { REFINING } from '../../crafting/data/Smithy';
import { seasonForDay } from '../../world/types/Weather';
import { BIOMES } from '../../world/types/Biome';
import { Base } from '../types/Base';
import { ROLES } from '../data/Roles';
import { capacityOf } from '../utils/Goods';
import { crewsOf, currentNote, dailyRate, fitRate, producersOf, seasonRate, workableForLight, STOCK_CAP } from '../utils/Production';
import { layerName } from '../utils/Layers';
import { withArticle } from '../../../shared/utils/Words';

interface ProductionPanelProps {
    isOpen: boolean;
    onClose: () => void;
    base: Base;
    /** Everybody, by id: the crews, and the Quartermasters' room. */
    people: Map<string, Character>;
    items: Item[];
    day: number;
    /** How much of a material the workshops leave in the store; `null` for no limit. */
    onKeep: (itemName: string, count: number | null) => void;
}

export const ProductionPanel: React.FC<ProductionPanelProps> = ({ isOpen, onClose, base, people, items, day, onKeep }) => {
    const producers = producersOf(base);
    const crews = crewsOf(base, people);
    const over = capacityOf(base, items, people).over;
    const inputs = [...new Set(producers.flatMap(one => (one.def.refines ?? [])
        .flatMap(name => REFINING.find(recipe => recipe.name === name)?.consumes.map(input => input.item) ?? [])))].sort();

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`${base.name}'s production`} size="large">
            <div className="npc-panel base-production">
                <p className="npc-note">
                    Each production tile makes its goods into the store every day, worked by stationed members in the
                    role it needs, two to a tile. With nobody working it, it makes nothing, but a little still builds
                    up for the party to gather by hand. Over the store&rsquo;s capacity, everything runs at half.
                    {over ? ' The store is over capacity now.' : ''}
                </p>

                <div className="npc-shop">
                    <h4>Production</h4>
                    {producers.length === 0 ? (
                        <p className="panel-empty">
                            None yet. Build a quarry, a mine, a lumber yard, a clay pit, a workshop, a well, a fishing pier or a
                            garden plot from the Build screen.
                        </p>
                    ) : (
                        <ul className="shop-list">
                            {producers.map(producer => {
                                const { def, key } = producer;
                                const crew = crews.get(key) ?? [];
                                const state = base.production?.[key];
                                const rate = dailyRate({ base, def, crew, day, over });
                                const parts = [
                                    !workableForLight(base, producer)
                                        ? 'too dark to work: it needs a light within reach'
                                        : crew.length > 0
                                            ? `${crew.map(one => one.name).join(' and ')} work${crew.length === 1 ? 's' : ''} it`
                                            : `it needs ${withArticle(ROLES[def.role].name.toLowerCase())}`,
                                    rate > 0 ? `about ${rate.toFixed(1)} ${def.refines ? 'batches' : 'units'} a day` : null,
                                    fitRate(def, base) < 1
                                        ? `half here: it suits ${def.fits!.map(biome => BIOMES[biome]?.name ?? biome).join(' and ')}`
                                        : null,
                                    seasonRate(def, day) !== 1 ? `${Math.round(seasonRate(def, day) * 100)}% in ${seasonForDay(day)}` : null,
                                    def.deposit
                                        ? `vein: ${Math.floor(state?.deposit ?? def.deposit.size)} of ${def.deposit.size} left`
                                        : null,
                                    def.regrowDays
                                        ? `${Math.floor(state?.stock ?? 0)} of ${STOCK_CAP} ready to gather by hand`
                                        : null,
                                    currentNote(base, producer, crew)
                                ].filter(Boolean);
                                return (
                                    <li key={key} className="shop-row base-row">
                                        <span className="shop-name">
                                            {def.name}
                                            <span className="shop-note">
                                                At {producer.position.x}, {producer.position.y}{producer.depth > 0 ? `, on ${layerName(producer.depth)}` : ''} · {parts.join(' · ')}
                                            </span>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                {inputs.length > 0 && (
                    <div className="npc-shop">
                        <h4>Keep at least</h4>
                        <p className="npc-note">
                            The workshops leave this much of each in the store, for building and for the party.
                        </p>
                        <ul className="shop-list">
                            {inputs.map(name => (
                                <li key={name} className="shop-row base-row">
                                    <span className="shop-name">{name}</span>
                                    <input
                                        type="number"
                                        min={0}
                                        aria-label={`Keep at least this much ${name}`}
                                        value={base.keep?.[name] ?? 0}
                                        onChange={event => onKeep(name, Number(event.target.value) || null)}
                                        style={{ width: '5rem' }}
                                    />
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

            </div>
        </Modal>
    );
};
