import { whereToGather } from '../utils/Gathering';

describe('where the things of a gathering job come from', () => {
    it('says it for a job that takes anything of a kind', () => {
        expect(whereToGather({ kind: 'collect', itemCategory: 'Food' })).toMatch(/berries.*market/);
        expect(whereToGather({ kind: 'collect', itemCategory: 'General Gear' })).toMatch(/chests.*market/);
    });
    it('is silent where the job names its place, and for other steps', () => {
        expect(whereToGather({ kind: 'collect', itemCategory: 'Food', sourceName: 'Wolfhaven' })).toBeNull();
        expect(whereToGather({ kind: 'defeat' })).toBeNull();
    });
});
