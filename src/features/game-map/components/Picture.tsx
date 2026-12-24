/**
 * One of the game's generated SVG pictures, inline.
 *
 * Inline rather than an `<img>` so it takes the size of whatever holds it, the way the party
 * portraits already do. The markup only ever comes from the game's own picture files
 * (avatars, conveyances, places, portraits), never from anything a player typed.
 *
 * Decorative: whatever holds it carries the name in its own label or title.
 */

import React from 'react';

interface PictureProps {
    svg: string;
    className?: string;
}

export const Picture: React.FC<PictureProps> = ({ svg, className }) => (
    <span
        className={className ? `picture ${className}` : 'picture'}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: svg }}
    />
);
