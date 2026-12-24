/**
 * Getting about the recipes: which one is open, going to the recipe for an ingredient, and the
 * one recipe the player is working towards.
 *
 * Owned by `CraftingTab` and handed to whichever bench is showing, because a link can cross
 * benches — the Bireme is in Tools & Gear and its nails are forged in Tools & Gear, but a
 * Lantern's iron is smelted in Materials — and only the tab can switch bench.
 */

import React from 'react';
import { gatheredFrom } from '../utils/Sources';

export interface RecipeNav {
    /** The recipe open on this bench, by name. */
    chosen: string | null;
    choose: (name: string | null) => void;
    /** Whether any bench makes this. */
    makes: (name: string) => boolean;
    /** Open the recipe that makes this, on whichever bench it is on. */
    goTo: (name: string) => void;
    /** Whether this recipe, on this bench, is the focused one. */
    isFocused: (name: string) => boolean;
    /** Make this the focused recipe, or stop focusing on it. */
    toggleFocus: (name: string) => void;
    /** Whether this ingredient is the resource marked on the overworld minimap. */
    isTracked: (name: string) => boolean;
    /**
     * Mark it on the overworld minimap, or stop. Only on the road, where there is a minimap of
     * the overworld; absent anywhere else, and the *Gathered* badge is only a badge.
     */
    track?: (name: string) => void;
}

/**
 * Where an ingredient comes from, at the end of its row: *Gathered* when a node on the map
 * yields it (which ones, on hover), and *Recipe ›* to open the recipe when a bench makes it.
 *
 * `maker` is what the link opens when it is not the row's own name: a tool row names a role,
 * *A saw*, and the link goes to the Handsaw.
 */
export const IngredientSource: React.FC<{ name: string; nav: RecipeNav; maker?: string }> = ({ name, nav, maker }) => {
    const nodes = gatheredFrom(name);
    const made = maker ?? name;
    if (nodes.length === 0 && !nav.makes(made)) return null;

    return (
        <span className="ingredient-sources">
            {nodes.length > 0 && !nav.track && (
                <span className="ingredient-gathered" title={`Gathered on the map: ${nodes.join(', ')}`}>
                    Gathered
                </span>
            )}
            {/* On the road, the badge marks every node that gives it on the minimap. */}
            {nodes.length > 0 && nav.track && (
                <button
                    type="button"
                    className={`ingredient-gathered${nav.isTracked(name) ? ' tracked' : ''}`}
                    aria-pressed={nav.isTracked(name)}
                    aria-label={nav.isTracked(name)
                        ? `Stop marking ${name} on the minimap`
                        : `Mark ${name} on the minimap`}
                    title={nav.isTracked(name)
                        ? `Marked on the minimap: ${nodes.join(', ')}. Click to stop.`
                        : `Gathered from ${nodes.join(', ')}. Click to mark them on the minimap.`}
                    onClick={() => nav.track?.(name)}
                >
                    {nav.isTracked(name) ? '◎ Marked' : 'Gathered'}
                </button>
            )}
            {nav.makes(made) && (
                <button
                    type="button"
                    className="ingredient-recipe"
                    title={`Go to the recipe for ${made}`}
                    aria-label={`Go to the recipe for ${made}`}
                    onClick={() => nav.goTo(made)}
                >
                    Recipe ›
                </button>
            )}
        </span>
    );
};

/** The star beside a recipe's name: focus on it, or stop. */
export const FocusToggle: React.FC<{ name: string; nav: RecipeNav }> = ({ name, nav }) => {
    const on = nav.isFocused(name);
    return (
        <button
            type="button"
            className={`recipe-focus${on ? ' on' : ''}`}
            aria-pressed={on}
            aria-label={on ? `Stop focusing on ${name}` : `Focus on ${name}`}
            title={on
                ? 'Focused — the bar above brings you back here from any recipe. Click to stop.'
                : 'Focus on this recipe: a bar above brings you back here from any other.'}
            onClick={() => nav.toggleFocus(name)}
        >
            {on ? '★' : '☆'} {on ? 'Focused' : 'Focus'}
        </button>
    );
};
