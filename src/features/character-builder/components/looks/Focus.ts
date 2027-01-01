import React from 'react';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/** Tab stays inside a dialog: from the last thing in it to the first, and back. */
export const keepTabInside = (event: React.KeyboardEvent, dialog: HTMLElement | null): void => {
    if (event.key !== 'Tab' || !dialog) return;
    const stops = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)]
        .filter(one => one.tabIndex >= 0 && !one.closest('[inert]') && (one.offsetParent !== null || one === document.activeElement));
    if (stops.length === 0) return;
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (event.shiftKey && at <= 0) {
        event.preventDefault();
        stops[stops.length - 1].focus();
    } else if (!event.shiftKey && at === stops.length - 1) {
        event.preventDefault();
        stops[0].focus();
    }
};
