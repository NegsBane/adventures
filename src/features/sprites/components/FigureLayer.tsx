/**
 * The figures over a map — the party's and the townsfolk's — in their own layer rather than in the
 * cells they stand on.
 *
 * Drawn in the cells, a figure was a new element each time it stepped into another cell, so it
 * could only be slid there by an animation restarted every step, which shook on quick steps; and
 * the cell it stood in had to be lifted over its neighbours so its head was not cut off, which
 * took that cell out from under the lamplight (a bright square under every figure) and let the
 * lifted cell of the figure behind paint over one stepping past it.
 *
 * Here each figure keeps its element from step to step, moved to its cell in the map's world
 * (`useCamera`), and glides to the next with a plain transition — retargeted, not restarted,
 * when a step comes mid-glide. Lower on the map is drawn in front, so a head overlaps the figure
 * behind rather than the other way round. The layer takes no clicks: they go to the cells.
 */

import React from 'react';
import { Position } from '../../room-editor/types/Room';
import { Facing, SpriteAnimationName } from '../types';
import { Figure } from '../utils/Figures';
import { StandingFigure } from './CharacterFigure';
import { MountedFigure } from './MountedFigure';

export interface PlacedFigure {
    id: string;
    /**
     * A party member's (`figureOf`) or a townsperson's (`game-map/utils/NpcFigures.ts`). Null only
     * for a rider the figures cannot draw, whose horse or boat is drawn without them.
     */
    figure: Figure | null;
    at: Position;
    animation: SpriteAnimationName;
    facing: Facing;
    /** How long its latest move glides, in ms; 0 snaps. See `useCamera.useGlides`. */
    glideMs: number;
    /** Lit, when its face on the turn strip is pointed at. */
    hovered?: boolean;
    /**
     * Whose turn it is, or who is being steered: the ring that used to be drawn on their cell.
     * Drawn here, it glides with them instead of jumping a cell ahead each step.
     */
    ring?: 'active' | 'turn';
    /** See `Sprite.phase`. */
    phase?: number;
    /**
     * Dimmed with the ground under it: a figure is drawn over the map rather than in its cell, so
     * it does not share the cell's dimming and has to be told. Only townsfolk need it — wherever
     * the party stands is lit and in sight.
     */
    dim?: 'unlit' | 'night' | 'remembered';
    /**
     * What they are riding, on the overworld: a horse, a mule or a boat (`MountedFigure`), seen
     * side-on facing `side`, under way while `animation` is `travel`.
     */
    riding?: { id: string; kind: 'boat' | 'mount' };
    side?: 'left' | 'right';
    /**
     * A creature's health, as a bar along its feet: the share left, and its tone
     * (`game-map/utils/Health.healthTone`). The party's is on their portraits.
     */
    health?: { share: number; tone: string };
    /**
     * Cells a side, for a creature bigger than one (`MapEntity.span`): drawn across the whole
     * square from `at`, its top-left. Absent is one.
     */
    span?: number;
}

export const FigureLayer: React.FC<{ figures: PlacedFigure[]; tile: number }> = ({ figures, tile }) => (
    <div className="figure-layer" aria-hidden="true">
        {figures.map(figure => (
            <span
                key={figure.id}
                className={`figure-slot${figure.hovered ? ' hovered' : ''}${figure.ring ? ` ring-${figure.ring}` : ''}${
                    figure.dim ? ` dim-${figure.dim}` : ''}`}
                style={{
                    /*
                     * Moved, not placed: the camera glides by a transform, which the browser runs
                     * apart from the page and starts a frame or two after it is set. Gliding by
                     * left and top, the figure set off that much sooner and ran up to a fifth of a
                     * cell ahead of the map on every step — the figure followed shimmied to and
                     * fro on a screen that should hold it still.
                     */
                    transform: `translate(${figure.at.x * tile}px, ${figure.at.y * tile}px)`,
                    width: tile * (figure.span ?? 1),
                    height: tile * (figure.span ?? 1),
                    /* In front of whatever stands on the rows it covers, by its lowest one. */
                    zIndex: 1000 + figure.at.y + (figure.span ?? 1) - 1,
                    transition: figure.glideMs > 0 ? `transform ${figure.glideMs}ms linear` : 'none'
                }}
            >
                {figure.riding ? (
                    <MountedFigure
                        conveyance={figure.riding}
                        rider={figure.figure}
                        tile={tile}
                        moving={figure.animation === 'travel'}
                        side={figure.side ?? 'left'}
                        phase={figure.phase}
                    />
                ) : figure.figure && (
                    <StandingFigure
                        figure={figure.figure}
                        tile={tile * (figure.span ?? 1)}
                        animation={figure.animation}
                        facing={figure.facing}
                        phase={figure.phase}
                    />
                )}
                {figure.health && (
                    <span className={`token-health member-health figure-health ${figure.health.tone}`}>
                        <span className="health-fill" style={{ width: `${Math.round(figure.health.share * 100)}%` }} />
                    </span>
                )}
            </span>
        ))}
    </div>
);
