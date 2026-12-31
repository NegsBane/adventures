import { partOf } from '../MapLabel';

describe('the label under the minimap', () => {
    it('says which floor it is, also of a level that has two', () => {
        expect(partOf('The Silent Keep — level 2')).toBe('level 2');
        expect(partOf('The Silent Keep — level 3, the far side')).toBe('level 3, the far side');
    });

    it('says which quarter of a town it is, and nothing where there is only one map', () => {
        expect(partOf('Hartwell, the North Quarter')).toBe('the North Quarter');
        expect(partOf('Hartwell')).toBeNull();
    });
});
