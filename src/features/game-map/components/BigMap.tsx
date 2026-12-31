/**
 * The minimap as a button, and the same map in large that it opens.
 *
 * Towns and bases have a whole map of their own (`TownMapDialog`, `BaseMap`). Everywhere else, on
 * the road, in a dungeon and in the square where a run begins, the minimap is the only map there
 * is, so a click on it, or M, shows that one big enough to read.
 */

import React from 'react';
import { createPortal } from 'react-dom';
import { Modal } from '../../../shared/components/Modal/Modal';

/**
 * Whether a minimap is drawn in the dialog that shows it in large, which fills the window. It works out by
 * itself how much it can show and how large, and says what is where (`MiniMap`, `LocalMap`).
 */
export const MapInLarge = React.createContext(false);
/** How many pixels of the window something over the map takes. */
export const TakenAbove = React.createContext(0);

interface BigMapProps {
    minimap: React.ReactNode;
    title: string;
    open: boolean;
    onOpen: (open: boolean) => void;
    /** Over the map in large: the floors to go to. */
    above?: React.ReactNode;
}

export const BigMap: React.FC<BigMapProps> = ({ minimap, title, open, onOpen, above }) => (
    <>
        <div
            className="minimap-opens-town"
            role="button"
            tabIndex={0}
            aria-label="Open the map"
            title="The map, in large (M)"
            onClick={event => {
                /* What is marked is chosen under the minimap: that is not a click on the map. */
                if (!(event.target as HTMLElement).closest('label, select')) onOpen(true);
            }}
            onKeyDown={event => {
                if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                event.preventDefault();
                onOpen(true);
            }}
        >
            {minimap}
        </div>
        {open && createPortal(
            <Modal isOpen onClose={() => onOpen(false)} title={title} size="fullscreen">
                <div className="big-map">{above}<TakenAbove.Provider value={above ? 46 : 0}><MapInLarge.Provider value>{minimap}</MapInLarge.Provider></TakenAbove.Provider></div>
            </Modal>,
            document.body
        )}
    </>
);
