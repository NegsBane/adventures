import { Order, Report } from '../types';

/**
 * The curtain over the live world: it hides the picture from the moment the game tells the stage
 * of another place until the stage says that all of it is there — ground as far as one sees, the
 * party standing on it, the camera behind them.
 *
 * Without it the player would watch the stage being set: the open sea where the country has yet
 * to rise, a town with nobody in it, seen from where the camera last stood.
 *
 * The stage takes a frame or more to obey, and until then it still speaks of the place before. So
 * "nothing left" counts only after the new place has said that something is on its way. It always
 * does, at once: its party has yet to come.
 */
export const createCurtain = () => {
    let hides = false;
    let begun = false;
    return {
        /** Whether the picture is hidden now. */
        get hides(): boolean { return hides; },
        /** An order goes to the stage. True: the curtain has changed. */
        told(order: Order): boolean {
            if (order.do !== 'place' && order.do !== 'land') return false;
            const before = hides;
            hides = true;
            begun = false;
            return !before;
        },
        /** The stage has said something. True: the curtain has changed. */
        heard(report: Report): boolean {
            if (report.say !== 'loading' || !hides) return false;
            if (report.left > 0) {
                begun = true;
                return false;
            }
            if (!begun) return false;
            hides = false;
            return true;
        }
    };
};
