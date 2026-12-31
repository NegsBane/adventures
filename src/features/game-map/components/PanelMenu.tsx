/**
 * The contextual cards — work, archive, market, powers, camp, travel, party — behind a menu
 * on the map. The log was one of them and is in the corner of the map now (`LogCard`).
 *
 * These were a tabbed sidebar to the right of the map, which cost the map a third of the
 * window in every context whether or not anybody was reading a card. They are a hamburger
 * under the minimap now: pick one and it flies out from the right-hand edge of the map,
 * over the world rather than beside it.
 *
 * ## Pinning
 *
 * A card that has flown out closes again when the player goes back to the map — a click
 * anywhere outside it — because most of these are consulted rather than watched. The
 * exception is the one somebody wants to keep an eye on while playing (the work list on the
 * road), so any card can be **pinned**. A pinned card stays open
 * through clicks on the map, stays open when another card is opened beside it, and is
 * remembered across reloads. Unpinning it makes it an ordinary flyout again.
 *
 * ## What the menu offers is derived, not stored
 *
 * Which cards exist changes with where the party is: camp only on the road, the archive and
 * the market only once there is a world. The open list is filtered through the tabs that exist on
 * every render, so a card whose tab disappears (leaving the road takes Camp with it) simply
 * stops being drawn — no effect, and nothing that can get stuck pointing at a card that is
 * not there. Walk back out and a pinned Camp comes back with it.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useEscape, useRemembered } from '../../../shared';

export interface ContextTab {
    id: string;
    label: string;
    /** Optional count shown alongside the label — unread work, people waiting. */
    count?: number;
    /** `close`: for a card that has done what it was opened for. A pinned one stays. */
    render: (close: () => void) => React.ReactNode;
}

interface PanelMenuProps {
    tabs: ContextTab[];
    /** A card asked for from elsewhere, as the goal's line asks for the work: another `at`, another press. */
    wanted?: { id: string; at: number } | null;
}

export const PanelMenu: React.FC<PanelMenuProps> = ({ tabs, wanted = null }) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const [pinned, setPinned] = useRemembered<string[]>('adventures.panels.pinned', []);

    /**
     * Open cards, in the order they were opened. Starts as whatever was pinned, so a pinned
     * card is still there after a reload — that is most of what pinning is for.
     */
    const [open, setOpen] = useState<string[]>(() => pinned);

    const rootRef = useRef<HTMLDivElement>(null);

    /*
     * Back to the map closes whatever is not pinned.
     *
     * `mousedown` rather than `click`, so the card is already gone by the time the map
     * handles the click — a flyout that closed a frame after the party had already walked
     * would feel like it had been ignored.
     */
    useEffect(() => {
        const onPointerDown = (event: MouseEvent) => {
            if (rootRef.current?.contains(event.target as Node)) return;
            setMenuOpen(false);
            setOpen(current => current.filter(id => pinned.includes(id)));
        };

        /* `pointerdown` as well: the live world keeps a press for itself, and no `mousedown` comes of it. */
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('pointerdown', onPointerDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('pointerdown', onPointerDown);
        };
    }, [pinned]);

    const show = (id: string) => {
        setMenuOpen(false);
        /* Opening one card replaces any other *unpinned* card; pinned ones stay put. */
        setOpen(current => [...current.filter(other => other !== id && pinned.includes(other)), id]);
    };

    const wantedAt = wanted?.at;
    useEffect(() => {
        if (wanted) show(wanted.id);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each press
    }, [wantedAt]);

    /* Escape: the menu first, then the cards that are not pinned. */
    const loose = open.some(id => !pinned.includes(id) && tabs.some(tab => tab.id === id));
    useEscape(() => {
        if (menuOpen) setMenuOpen(false);
        else setOpen(current => current.filter(id => pinned.includes(id)));
    }, menuOpen || loose);

    if (tabs.length === 0) return null;

    const close = (id: string) => {
        setOpen(current => current.filter(other => other !== id));
        if (pinned.includes(id)) setPinned(pinned.filter(other => other !== id));
    };

    const togglePin = (id: string) =>
        setPinned(pinned.includes(id) ? pinned.filter(other => other !== id) : [...pinned, id]);

    const visible = open
        .map(id => tabs.find(tab => tab.id === id))
        .filter((tab): tab is ContextTab => tab !== undefined);

    return (
        <div className="panel-menu" ref={rootRef}>
            <button
                type="button"
                className="hud-button panel-menu-toggle"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Panels"
                title="Work, market, travel and the rest"
                onClick={() => {
                    /* The list would lie over an open card, so the card makes room. A pinned one stays. */
                    if (!menuOpen) setOpen(current => current.filter(id => pinned.includes(id)));
                    setMenuOpen(!menuOpen);
                }}
            >
                ☰
            </button>

            {menuOpen && (
                <ul className="panel-menu-list" role="menu" aria-label="Panels">
                    {tabs.map(tab => (
                        <li key={tab.id} role="none">
                            <button
                                type="button"
                                role="menuitem"
                                className={`panel-menu-item ${open.includes(tab.id) ? 'open' : ''}`}
                                onClick={() => show(tab.id)}
                            >
                                <span>{tab.label}</span>
                                {tab.count !== undefined && tab.count > 0 && (
                                    <span className="context-tab-count">{tab.count}</span>
                                )}
                                {pinned.includes(tab.id) && (
                                    <span className="panel-menu-pinned" title="Pinned">📌</span>
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {visible.length > 0 && (
                <div className="panel-flyouts">
                    {visible.map(tab => {
                        const isPinned = pinned.includes(tab.id);
                        return (
                            <section
                                key={tab.id}
                                className={`panel-flyout ${isPinned ? 'pinned' : ''}`}
                                aria-label={tab.label}
                            >
                                <header className="panel-flyout-header">
                                    <h3>{tab.label}</h3>
                                    <button
                                        type="button"
                                        className="panel-flyout-control"
                                        aria-pressed={isPinned}
                                        aria-label={isPinned ? `Unpin ${tab.label}` : `Pin ${tab.label} open`}
                                        title={isPinned
                                            ? 'Pinned: stays open while you play. Click to unpin.'
                                            : 'Pin open, so it stays while you play'}
                                        onClick={() => togglePin(tab.id)}
                                    >
                                        📌
                                    </button>
                                    <button
                                        type="button"
                                        className="panel-flyout-control"
                                        aria-label={`Close ${tab.label}`}
                                        title="Close"
                                        onClick={() => close(tab.id)}
                                    >
                                        ×
                                    </button>
                                </header>
                                <div className="panel-flyout-body context-body">
                                    {tab.render(() => { if (!pinned.includes(tab.id)) close(tab.id); })}
                                </div>
                            </section>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
