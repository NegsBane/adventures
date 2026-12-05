/**
 * What a town part *is*, as a type.
 *
 * Split out of `TownElements.ts` when the catalogue outgrew one file. The catalogue is now
 * assembled from a module per category — see `town/parts/` — and every one of those modules
 * needs this declaration while `TownElements` needs *them*. A type in the middle is the only
 * arrangement of those three that is not a cycle.
 *
 * `TownElements` re-exports all three names, so nothing that imported them from there had to
 * change.
 */

import { PlacementType } from '../../../room-editor/types/Room';
import { TraitBias } from '../../../world/utils/SettlementTraits';
import { SizeClass } from './Families';
import { PressureMap, Quantity } from './Pressure';

/**
 * What part of town a thing belongs to.
 *
 * Not a label: `town/Districts.ts` places a district centre for each of these and pulls
 * plots of that category toward it, so the category decides *where in a settlement* a part
 * is likely to stand. The tannery ends up on the edge and the market in the middle because
 * of this field and the ring table beside it.
 *
 * `housing` is the exception that proves the rule — it never anchors a district, because
 * people live everywhere and a town with a residential quarter is a suburb.
 */
export type TownCategory =
    | 'housing'
    | 'trade'
    | 'hospitality'
    | 'crafting'
    | 'food'
    | 'civic'
    | 'spiritual'
    | 'defense'
    | 'transport'
    | 'green';

/** What the part does to the plot it occupies. */
export type TownPartKind =
    /** Walls with a hollow interior and a door onto the street. */
    | 'building'
    /** Open ground with something on it — a fountain, a well, a garden. */
    | 'feature';

/** What a part *is*. Its size is not here — see `TownPart` below. */
export interface TownPartSpec {
    id: string;
    name: string;
    kind: TownPartKind;
    /**
     * The NPC found here, if any.
     *
     * Businesses have somebody minding them. That is the point of the request: an inn with
     * nobody in it is scenery.
     */
    role?: string;
    /**
     * Extra markers scattered inside, beyond the occupant.
     *
     * Only used where a design does not place its own. Most now do — a warehouse's crates
     * are drawn where crates belong rather than dropped at random.
     */
    contents?: PlacementType[];
    /**
     * The population at which this part first becomes plausible, on unremarkable ground.
     *
     * Replaced a relative `weight` in Step 5 of the town plan. A weight said how *often* a part
     * appeared; a threshold says when it starts to make sense, which is a claim about the
     * settlement rather than about the dice. See `town/Pressure.ts`.
     */
    threshold: number;
    /**
     * How the land moves that threshold: population units per trait point above an average 2.
     *
     * Negative encourages. An inn's `road: -25` means a settlement on a great road needs
     * seventy-five fewer people before an inn is worth building — and one on no road at all
     * needs fifty more, from the same number read the other way.
     */
    pressures?: PressureMap;
    /**
     * Parts this one would rather already existed. **Soft**: absence raises the threshold.
     *
     * A settlement with no market can still grow a guildhall; it has to be much larger first,
     * which is what the real world does. Never a gate — see the charter.
     */
    prefers?: string[];
    /** Minimum trait values without which this cannot exist. Physical impossibility only. */
    requires?: PressureMap;
    /** One per so many residents, up to a ceiling. What stops a village of eleven taverns. */
    quantity?: Quantity;
    /**
     * What this part grows out of, if it grows out of anything.
     *
     * A temple is not built next to the chapel, it is built **where the chapel was** — on the
     * oldest sacred ground in town, which is the one piece of ground that was always going to
     * end up with the temple on it. §7.4 of the framework.
     *
     * This is also the one kind of change the monotonicity guarantee allows to a building that
     * was already standing: a declared upgrade is what growth *looks like*.
     */
    upgradeOf?: string;
    /**
     * At most one of these per town, whatever `quantity` says.
     *
     * Kept alongside `quantity` rather than folded into it, because "there is one town hall"
     * is a statement about the town and `{ per: 900, max: 1 }` is a statement about arithmetic.
     * The pressure model honours whichever is stricter.
     */
    unique?: boolean;
    /**
     * How the land and the holder change this part's chances.
     *
     * Each entry is **the multiplier when that trait is at its maximum**, which is the
     * number worth writing down: a granary is two and a half times as likely in the best
     * farmland. Below 1 reads the other way — a well biased `river: 0.5` is half as likely
     * beside a river and commoner in dry country. See `SettlementTraits.favourFor`.
     *
     * This is what makes two towns of the same size different places. Absent means the
     * part is equally at home anywhere, which is true of a house and of little else.
     */
    traits?: TraitBias;
    /** Which part of town this belongs to. See `TownCategory` and `town/Districts.ts`. */
    category: TownCategory;
    /**
     * The pool of shapes this part draws from, beyond its own drawings.
     *
     * What makes the catalogue cheap: a manor is a large dwelling and a shrine is a small
     * sacred building, and neither needed a new floor plan. See `town/Families.ts`.
     */
    family?: string;
    /** How large this part is *within its family*. Meaningless without one. */
    sizeClass?: SizeClass;
    /** Prose for the map tooltip and the log. */
    description: string;
}
