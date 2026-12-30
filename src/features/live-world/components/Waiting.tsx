import React from 'react';

/** The world holds still because the player has let go of the mouse: what that is good for, and the way back. */
export const Waiting: React.FC = () => (
    <div className="live-hint live-waiting" role="status">
        <strong>The world waits.</strong> Click it to go on.
        <span>The mouse is yours: for the buttons, the panels and the log.</span>
    </div>
);
