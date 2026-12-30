/**
 * One visitor, spoken to at the base: what they say, and what can be done (`VisitorDeals`).
 *
 * Speaking to one used to open the whole base overview, where one had to look for them far down
 * the page. The overview still lists everybody who waits.
 */

import React, { useState } from 'react';
import { Modal } from '../../../shared/components';
import { Button } from '../../../shared';
import { formatPrice } from '../../items/types/Item';
import { fromCopper } from '../../trade/utils/Pricing';
import { VisitorDeal, visitorGreeting, visitorName } from '../utils/Visitors';
import { VisitorDeals, VisitorDealsProps } from './VisitorDeals';

interface VisitorDialogProps extends Omit<VisitorDealsProps, 'visitor' | 'onDeal'> {
    visitorId: string;
    /** Today, for how long they have waited. */
    day: number;
    /** Says what happened. */
    onDeal: (visitorId: string, deal: VisitorDeal) => string;
    onClose: () => void;
}

export const VisitorDialog: React.FC<VisitorDialogProps> = ({ visitorId, day, onDeal, onClose, ...rest }) => {
    const [notice, setNotice] = useState<string | null>(null);
    const visitor = (rest.base.visitors ?? []).find(one => one.id === visitorId);
    /* Whoever has been heard or sent on is gone, and what they said stays to be read. */
    const [title] = useState(visitor ? visitorName(visitor) : 'Visitor');
    const since = visitor ? day - visitor.arrivedDay : 0;
    return (
        <Modal isOpen onClose={onClose} title={title} size="small">
            <div className="npc-panel">
                {notice && <p className="npc-note" role="status">{notice}</p>}
                {visitor && !notice && <p className="npc-note">{visitorGreeting(visitor, rest.base)}</p>}
                {visitor && (
                    <p className="npc-note">
                        Waiting {since <= 0 ? 'since today' : `${since} day${since === 1 ? '' : 's'}`}.
                        {visitor.kind === 'trader' || visitor.kind === 'specialist' ? ` The party has ${formatPrice(fromCopper(rest.purse))}. What it buys goes into the store.` : ''}
                    </p>
                )}
                {visitor
                    ? <VisitorDeals {...rest} visitor={visitor} onDeal={deal => setNotice(onDeal(visitor.id, deal))} />
                    : <Button variant="primary" size="small" onClick={onClose}>Close</Button>}
            </div>
        </Modal>
    );
};
