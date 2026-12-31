/**
 * What can be built at a base, and from what — the construction system's own screen, beside
 * the Crafting tab rather than inside it (`bases/data/TileRecipes.ts`).
 *
 * Every recipe is listed with each material its slot takes: what it uses and how much of that
 * the base's store and the party's packs hold between them, how long it takes, the skill that
 * speeds it, the floor it has to stand on, and the station it is built at, with whether the base
 * has one. Choosing one closes the screen and puts the map into building: each click on cleared
 * ground sets the party to work there, until the player stops. **Take something down** does the
 * same for taking tiles down.
 *
 * Each choice can instead be **planned** as a ghost (`utils/Blueprints.ts`): each click marks
 * one out, with no materials asked for, for Builders or the party to fill in later.
 *
 * Also here:
 *
 * - the **build queue**: every tile planned or started, in the order the Builders take them, with
 *   what each still wants, to move up or down or cancel;
 * - the base's **buildings** — areas its walls and doors close in — each with the purpose it
 *   serves, chosen from those it has the tiles for (`utils/Buildings.ts`), and saved as a
 *   template from here;
 * - the party's **templates**, to stamp down as ghosts at this base.
 */

import { capital, withArticle } from '../../../shared/utils/Words';
import React from 'react';
import { Modal } from '../../../shared/components';
import { Button } from '../../../shared';
import { useRemembered } from '../../../shared/hooks';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import { CELL_TYPES } from '../../room-editor/types/Room';
import { Base, BaseBlueprint } from '../types/Base';
import { costOf } from '../utils/Specializations';
import {
    TILE_RECIPES, TileCategory, TILE_CATEGORY_NAMES, TileRecipe, MaterialChoice, stationTierFor, tileRecipe
} from '../data/TileRecipes';
import { materialOnHand, materialShortfall, REFUND_SHARE, decorRefusal } from '../utils/Construction';
import { BASE_LEVELS, levelOf } from '../utils/Prestige';
import { MASTER_LEVEL, MASTER_TIER, stationsOf } from '../utils/Stations';
import { detectBuildings, purposeRefusal, PURPOSES, PurposeId, barracksSlots, storehouseCapacity, needsSaid } from '../utils/Buildings';
import { WORK } from '../utils/Work';
import { startedBuilds, startedRefusal, planKey } from '../utils/CatchUp';
import { blueprintMaterials } from '../utils/Blueprints';
import { ROOF_RULE } from '../utils/Roofs';

/** How many choices are kept under *Lately*. */
const LATELY = 4;

/** What is good to know of a whole category, once, above its rows. */
const CATEGORY_NOTES: Partial<Record<TileCategory, string>> = {
    walls: ROOF_RULE,
    floors: 'A floor can be laid over another kind, or under furniture that stands there already. What the old one gives back goes into the store. Furniture and stations stand on any floor.'
};

interface BuildPanelProps {
    isOpen: boolean;
    onClose: () => void;
    base: Base;
    members: Character[];
    items: Item[];
    onChoose: (recipe: TileRecipe, choice: MaterialChoice) => void;
    /** Plan a choice as ghosts instead: each click on the map marks one out. */
    onPlan: (recipe: TileRecipe, choice: MaterialChoice) => void;
    onTakeDown: () => void;
    onAssign: (buildingId: string, purpose: PurposeId | null) => string;
    /** The party's templates. */
    blueprints: BaseBlueprint[];
    /** The party's standing with each faction, for a faction's banner (`data/Decor.ts`). */
    standings?: Record<string, number>;
    /** Decor recipes the party has bought from a specialist merchant (`utils/Visitors.ts`). */
    knownRecipes?: string[];
    /** Save a building as a template. Says what happened. */
    onSaveBlueprint: (buildingId: string) => string;
    /** Stamp a template: each click on the map is where its corner goes. */
    onStamp: (blueprint: BaseBlueprint) => void;
    onForgetBlueprint: (blueprintId: string) => void;
    /** The build queue: move a planned tile up (-1) or down (1), or cancel it. */
    onMovePlan: (key: string, by: -1 | 1) => void;
    onCancelPlan: (key: string) => string;
}

export const BuildPanel: React.FC<BuildPanelProps> = ({
    isOpen, onClose, base, members, items, onChoose, onPlan, onTakeDown, onAssign,
    blueprints, standings = {}, knownRecipes = [], onSaveBlueprint, onStamp, onForgetBlueprint, onMovePlan, onCancelPlan
}) => {
    const queue = startedBuilds(base);
    const [notice, setNotice] = React.useState<string | null>(null);
    const source = { base, members, items };
    const categories = [...new Set(TILE_RECIPES.map(recipe => recipe.category))];
    const stations = stationsOf(base);
    const buildings = detectBuildings(base);

    /* Where a choice is built, and whether the base has one of those stations yet. */
    const stationNote = (choice: MaterialChoice): string => {
        if (!choice.station) return '';
        const tier = stationTierFor(choice);
        const name = tileRecipe(choice.station)?.name.toLowerCase() ?? choice.station;
        const have = stations.some(one => one.id === choice.station && one.tier >= tier);
        return ` · at a ${tier > 1 ? 'masterwork ' : ''}${name}${have ? '' : ' (none built yet)'}`;
    };

    /* What was chosen lately, newest first, so that the next wall is two clicks and not a search. */
    const [lately, setLately] = useRemembered<string[]>('adventures.base.lately', []);
    const remember = (recipe: TileRecipe, choice: MaterialChoice) =>
        setLately([`${recipe.id}:${choice.id}`, ...lately.filter(one => one !== `${recipe.id}:${choice.id}`)].slice(0, LATELY));
    const recent = lately.flatMap(key => {
        const [recipeId, choiceId] = key.split(':');
        const recipe = tileRecipe(recipeId);
        const choice = recipe?.materials.find(one => one.id === choiceId);
        return recipe && choice ? [{ recipe, choice }] : [];
    });

    /* Finding one in a long list: by a word of its name or its kind, and by whether there are materials for it. */
    const [find, setFind] = React.useState('');
    const [onlyReady, setOnlyReady] = React.useState(false);
    const wanted = find.trim().toLowerCase();
    const shown = (recipe: TileRecipe, choice: MaterialChoice): boolean =>
        (!wanted || `${choice.name} ${recipe.name} ${TILE_CATEGORY_NAMES[recipe.category]}`.toLowerCase().includes(wanted))
        && (!onlyReady || materialShortfall(choice, source).length === 0);
    const anyShown = TILE_RECIPES.some(recipe => recipe.materials.some(choice => shown(recipe, choice)));

    const choiceRow = (recipe: TileRecipe, choice: MaterialChoice) => {
        const short = materialShortfall(choice, source);
        /* Decor some of which is unlocked (`utils/Construction.decorRefusal`). */
        /*
         * And a master station, a Stronghold's (`utils/Stations.ts`): said here, as decor's
         * locks are, and neither built nor planned below it (the 2026-11-13 playtest found
         * it offered at an Outpost, saying nothing).
         */
        const wants = BASE_LEVELS[MASTER_LEVEL - 1];
        const locked = decorRefusal(source.base, recipe, standings, knownRecipes)
            ?? ((choice.stationTier ?? 0) >= MASTER_TIER && levelOf(source.base).level < MASTER_LEVEL
                ? `${capital(withArticle(choice.name.toLowerCase()))} wants ${withArticle(wants.name)} (level ${wants.level}, ${wants.at} prestige).`
                : null);
        /* What it costs here: a Forge town takes less metal (`utils/Specializations.ts`). */
        const cost = costOf(source.base, choice);
        const uses = cost.length === 0
            ? 'no materials'
            : cost
                .map(one => `${one.count} ${one.item} (${materialOnHand(one.item, source)} to hand)`)
                .join(', ');
        const footing = choice.foundation
            ? ` · on ${choice.foundation.map(cell => CELL_TYPES[cell]?.name.toLowerCase() ?? cell).join(' or ')}`
            : '';
        const wide = (recipe.width ?? 1) > 1 ? ` · ${recipe.width} tiles wide` : '';
        return (
            <li key={`${recipe.id}:${choice.id}`} className="shop-row base-row">
                <span className="shop-name">
                    {choice.name}
                    <span className="shop-note">
                        {uses} · {WORK[recipe.work]} work, faster with {SKILLS[choice.skill]?.name ?? choice.skill}
                        {footing}{stationNote(choice)}{wide}{locked ? ` · ${locked}` : ''}
                    </span>
                </span>
                <Button
                    variant="primary"
                    size="small"
                    disabled={short.length > 0 || locked !== null}
                    title={locked ?? (short.length > 0 ? `Still needed: ${short.join(', ')}.` : `Build ${withArticle(choice.name.toLowerCase())}.`)}
                    onClick={() => { remember(recipe, choice); onChoose(recipe, choice); }}
                >
                    Build
                </Button>
                <Button
                    variant="secondary"
                    size="small"
                    disabled={locked !== null}
                    title={locked ?? `Mark out ${choice.name.toLowerCase()} ghosts: Builders, or the party, fill them in once the materials are there.`}
                    aria-label={`Plan ${choice.name.toLowerCase()}`}
                    onClick={() => { remember(recipe, choice); onPlan(recipe, choice); }}
                >
                    Plan
                </Button>
            </li>
        );
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Build at ${base.name}`} size="large">
            <div className="npc-panel base-build">
                <p className="npc-note">
                    Materials come from the store first, then from the party&rsquo;s packs, and are used up
                    when the work is done. Choose what to build, then cleared ground for it: click it, or
                    look at it and press E. The party works it from beside it, and what you choose further off is planned and built as you come
                    near. Most tiles are built near the station they need, or in the same building as it. In the world, B opens this window, G lays a row from the last one to where you look, and X stops.
                </p>
                <div className="npc-service">
                    <Button
                        variant="secondary"
                        onClick={onTakeDown}
                        title={`Click a built tile to take it down. ${Math.round(REFUND_SHARE * 100)}% of its materials go back into the store, all of them for decor.`}
                    >
                        Take something down
                    </Button>
                </div>
                {notice && <p className="npc-note" role="status">{notice}</p>}

                <div className="npc-shop">
                    <h4>Build queue</h4>
                    {queue.length === 0 ? (
                        <p className="panel-empty">
                            Nothing planned. Plan a tile below, or stamp a template, and it waits here for Builders or the party.
                        </p>
                    ) : (
                        <ul className="shop-list">
                            {queue.map((job, index) => {
                                const key = planKey(job.depth, job.position);
                                const waiting = startedRefusal(base, job, items);
                                const done = Math.round((100 * job.progress) / job.needed);
                                return (
                                    <li key={key} className="shop-row base-row">
                                        <span className="shop-name">
                                            {index + 1}. {job.choice.name}
                                            <span className="shop-note">
                                                At {job.position.x}, {job.position.y}{job.depth > 0 ? `, ${job.depth} down` : ''}
                                                {' · '}{done > 0 ? `${done}% built` : 'a ghost, not begun'}
                                                {waiting ? ` · ${waiting}` : ' · ready for the builders'}
                                            </span>
                                        </span>
                                        <Button variant="secondary" size="small" disabled={index === 0} title="Earlier in the queue." onClick={() => onMovePlan(key, -1)}>↑</Button>
                                        <Button variant="secondary" size="small" disabled={index === queue.length - 1} title="Later in the queue." onClick={() => onMovePlan(key, 1)}>↓</Button>
                                        <Button
                                            variant="secondary"
                                            size="small"
                                            title={`Cancel the ${job.choice.name.toLowerCase()}${done > 0 ? ', and the work in it' : ''}.`}
                                            aria-label={`Cancel the ${job.choice.name.toLowerCase()} at ${job.position.x}, ${job.position.y}`}
                                            onClick={() => setNotice(onCancelPlan(key))}
                                        >
                                            ✕
                                        </Button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                {recent.length > 0 && !wanted && (
                    <div className="npc-shop">
                        <h4>Lately</h4>
                        <ul className="shop-list">{recent.map(({ recipe, choice }) => choiceRow(recipe, choice))}</ul>
                    </div>
                )}

                <div className="npc-service base-build-find">
                    <input
                        type="search"
                        value={find}
                        onChange={event => setFind(event.target.value)}
                        placeholder="Find: wall, bed, forge…"
                        aria-label="Find something to build"
                    />
                    <label>
                        <input type="checkbox" checked={onlyReady} onChange={event => setOnlyReady(event.target.checked)} />
                        {' '}Only what there are materials for
                    </label>
                </div>

                {categories.map(category => {
                    const rows = TILE_RECIPES.filter(recipe => recipe.category === category)
                        .flatMap(recipe => recipe.materials.filter(choice => shown(recipe, choice)).map(choice => choiceRow(recipe, choice)));
                    return rows.length === 0 ? null : (
                        <div key={category} className="npc-shop">
                            <h4>{TILE_CATEGORY_NAMES[category]}</h4>
                            {CATEGORY_NOTES[category] && <p className="npc-note">{CATEGORY_NOTES[category]}</p>}
                            <ul className="shop-list">{rows}</ul>
                        </div>
                    );
                })}
                {!anyShown && <p className="panel-empty">Nothing to build fits that.</p>}

                <div className="npc-shop">
                    <h4>Buildings</h4>
                    {buildings.length === 0 ? (
                        <p className="panel-empty">
                            None yet. Close an area of cleared ground in with walls, with at least one door, and it is a building.
                        </p>
                    ) : (
                        <ul className="shop-list">
                            {buildings.map(building => {
                                const purpose = base.purposes?.[building.id] ?? null;
                                const lapsed = purpose ? purposeRefusal(base, 0, building, purpose) : null;
                                const extra = purpose === 'storehouse' && !lapsed
                                    ? ` · holds ${storehouseCapacity(building)}`
                                    : purpose === 'barracks' && !lapsed ? ` · room for ${barracksSlots(building)} militia` : '';
                                return (
                                    <li key={building.id} className="shop-row base-row">
                                        <span className="shop-name">
                                            {purpose ? PURPOSES[purpose].name : 'A building'}
                                            <span className="shop-note">
                                                {building.interior.length} tile{building.interior.length === 1 ? '' : 's'} inside, {building.doors.length} door{building.doors.length === 1 ? '' : 's'}
                                                {extra}{lapsed ? ` · not working: ${lapsed}` : ''}
                                            </span>
                                        </span>
                                        <select
                                            aria-label={`Purpose of the building at ${building.id}`}
                                            value={purpose ?? ''}
                                            onChange={event => setNotice(onAssign(building.id, (event.target.value || null) as PurposeId | null))}
                                        >
                                            <option value="">No purpose</option>
                                            {(Object.keys(PURPOSES) as PurposeId[]).map(id => {
                                                const refused = purposeRefusal(base, 0, building, id);
                                                return (
                                                    <option key={id} value={id} disabled={refused !== null} title={refused ?? PURPOSES[id].gives}>
                                                        {PURPOSES[id].name}{refused ? ` (needs ${needsSaid(id)})` : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                        <Button
                                            variant="secondary"
                                            size="small"
                                            title="Save it as a template, to stamp down as ghosts at any of the party's bases."
                                            aria-label={`Save the building at ${building.id} as a template`}
                                            onClick={() => setNotice(onSaveBlueprint(building.id))}
                                        >
                                            Save as template
                                        </Button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <div className="npc-shop">
                    <h4>Templates</h4>
                    {blueprints.length === 0 ? (
                        <p className="panel-empty">
                            None yet. Save a finished building as a template, and it can be stamped down as ghosts at any base.
                        </p>
                    ) : (
                        <ul className="shop-list">
                            {blueprints.map(blueprint => (
                                <li key={blueprint.id} className="shop-row base-row">
                                    <span className="shop-name">
                                        {blueprint.name}
                                        <span className="shop-note">
                                            {blueprint.tiles.length} tiles · takes {blueprintMaterials(blueprint).map(one => `${one.count} ${one.item}`).join(', ') || 'no materials'}
                                        </span>
                                    </span>
                                    <Button
                                        variant="primary"
                                        size="small"
                                        title="Click the map where its top-left corner goes: every tile of it is planned as a ghost."
                                        aria-label={`Stamp ${blueprint.name}`}
                                        onClick={() => onStamp(blueprint)}
                                    >
                                        Stamp
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="small"
                                        title="Forget this template. Nothing already planned or built is touched."
                                        aria-label={`Forget ${blueprint.name}`}
                                        onClick={() => onForgetBlueprint(blueprint.id)}
                                    >
                                        Forget
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </Modal>
    );
};
