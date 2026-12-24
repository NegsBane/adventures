/**
 * The forge.
 *
 * Two halves of one loop: melt down what you do not want, bind it into what you do. Both are
 * shown together deliberately — the point of salvage is that it feeds the forge, and
 * splitting them across two screens would hide the connection the whole feature rests on.
 *
 * Everything states its cost and its result before it is committed. Salvage destroys an
 * item; the yield is named on the button. Binding names what it will add. The charter's
 * "in-game clarity" rule means neither should need a wiki, and neither should surprise.
 */

import React, { useMemo, useState } from 'react';
import { Item } from '../../items/types/Item';
import { Character } from '../../character-builder/types/Character';
import { Button } from '../../../shared';
import {
    ESSENCES,
    ESSENCE_IDS,
    EssencePouch,
    essenceCount,
    totalEssences,
    describeSalvage,
    SalvageKnowledge
} from '../types/Essence';
import { masterworkChance, canAfford, ForgeResult } from '../utils/Forge';

interface CraftingPanelProps {
    members: Character[];
    items: Item[];
    essences: EssencePouch;
    onSalvage: (holder: Character, item: Item) => boolean;
    onForge: (crafter: Character, base: Item, recipe: EssencePouch) => ForgeResult | null;
    /**
     * What the party has worked out that changes what a thing can be melted into.
     *
     * Passed in rather than read here, because the Archive belongs to the session and a
     * panel that reached for it would be a panel that could not be rendered in a test
     * without one.
     */
    knowledge?: SalvageKnowledge;
}

/** Things worth melting down: gear, not rations. */
const SALVAGEABLE = ['Weapon', 'Armor', 'General Gear'];

export const CraftingPanel: React.FC<CraftingPanelProps> = ({
    members,
    items,
    essences,
    onSalvage,
    onForge,
    knowledge = {}
}) => {
    const [recipe, setRecipe] = useState<EssencePouch>({});
    const [message, setMessage] = useState<string | null>(null);

    const itemsById = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);

    /** Everything the party is carrying that can be melted down, with who has it. */
    const salvageable = useMemo(() => members.flatMap(member =>
        member.inventory.items
            .map(entry => ({ member, item: itemsById.get(entry.itemId), quantity: entry.quantity }))
            .filter((entry): entry is { member: Character; item: Item; quantity: number } =>
                entry.item !== undefined &&
                entry.quantity > 0 &&
                SALVAGEABLE.includes(entry.item.category))
    ), [members, itemsById]);

    /** The most skilled crafter leads the work — the party's best shot at a masterwork. */
    const crafter = useMemo(() => members.reduce<Character | null>((best, member) => {
        const skill = member.skills?.crafting?.level ?? 0;
        const bestSkill = best?.skills?.crafting?.level ?? -1;
        return skill > bestSkill ? member : best;
    }, null), [members]);

    const bind = (id: string, delta: number) => {
        setRecipe(previous => {
            const next = Math.max(0, Math.min(essenceCount(essences, id), (previous[id] ?? 0) + delta));
            return { ...previous, [id]: next };
        });
    };

    const recipeSize = Object.values(recipe).reduce((total, count) => total + count, 0);

    const handleForge = (base: Item) => {
        if (!crafter) return;
        const result = onForge(crafter, base, recipe);
        setMessage(result
            ? result.description
            : 'Not enough of what that would take.');
        if (result) setRecipe({});
    };

    if (members.length === 0) {
        return <p className="panel-empty">Nobody here to do the work.</p>;
    }

    return (
        <section className="crafting-panel" aria-label="Crafting">
            <h4>Essences</h4>
            {totalEssences(essences) === 0 ? (
                <p className="panel-empty">
                    Nothing in the crucible. Melt down gear you do not need — even poor loot
                    leaves something behind.
                </p>
            ) : (
                <ul className="essence-list">
                    {ESSENCE_IDS.filter(id => essenceCount(essences, id) > 0).map(id => (
                        <li key={id} className="essence-entry">
                            <div className="essence-head">
                                <strong>{ESSENCES[id].name}</strong>
                                <span className="essence-held">{essenceCount(essences, id)}</span>
                            </div>
                            <p className="essence-note">{ESSENCES[id].description}</p>
                            <div className="essence-bind">
                                <Button variant="secondary" size="small" onClick={() => bind(id, -1)}>−</Button>
                                <span className="essence-chosen">{recipe[id] ?? 0}</span>
                                <Button variant="secondary" size="small" onClick={() => bind(id, 1)}>+</Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {crafter && (
                <p className="panel-note">
                    {crafter.name} leads the work — masterwork chance{' '}
                    {Math.round(masterworkChance(crafter.skills?.crafting?.level ?? 0) * 100)}%.
                    A poor result still binds everything you put in; nothing is ever wasted.
                </p>
            )}

            <h4>Work the forge</h4>
            {salvageable.length === 0 ? (
                <p className="panel-empty">No gear to melt down or improve.</p>
            ) : (
                <ul className="craft-list">
                    {salvageable.map(({ member, item }) => (
                        <li key={`${member.id}_${item.id}`} className="craft-entry">
                            <div className="craft-head">
                                <strong>{item.name}</strong>
                                <span className="craft-owner">{member.name}</span>
                            </div>

                            <div className="craft-actions">
                                <Button
                                    variant="secondary"
                                    size="small"
                                    title={`Destroys it. Yields ${describeSalvage(item, knowledge)}.`}
                                    onClick={() => {
                                        const done = onSalvage(member, item);
                                        setMessage(done
                                            ? `Melted down: ${describeSalvage(item, knowledge)}.`
                                            : 'They are not carrying that.');
                                    }}
                                >
                                    Melt · {describeSalvage(item, knowledge)}
                                </Button>

                                <Button
                                    variant="primary"
                                    size="small"
                                    disabled={recipeSize === 0 || !canAfford(essences, recipe)}
                                    onClick={() => handleForge(item)}
                                >
                                    Bind {recipeSize > 0 ? `(${recipeSize})` : ''}
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {message && <p className="craft-message" role="status">{message}</p>}
        </section>
    );
};
