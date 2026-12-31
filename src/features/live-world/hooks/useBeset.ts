/** Whether somebody is after the party in the live world, as the stage last said. */

import { useEffect, useState } from 'react';
import { stage } from '../utils/Stage';

export const useBeset = (live: boolean): boolean => {
    const [beset, setBeset] = useState(false);
    useEffect(() => {
        if (!live) {
            setBeset(false);
            return undefined;
        }
        return stage.listen(report => { if (report.say === 'pose') setBeset(report.fight); });
    }, [live]);
    return beset;
};
