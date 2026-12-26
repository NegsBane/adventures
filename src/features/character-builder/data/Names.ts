/**
 * Names to suggest when a character is made.
 *
 * A blank name field is the one place in the creator where a new player has nothing to choose
 * from, so the game offers one that sounds like the people chosen. All of them are made up for
 * this game or are plain old given names; none is anybody's from a book.
 */

type Cut = 'female' | 'male';

export const NAMES: Record<string, Record<Cut, string[]>> = {
    human: {
        female: ['Wren', 'Edith', 'Maren', 'Brenna', 'Tamsin', 'Hild', 'Roslin', 'Alys', 'Gerda', 'Joan'],
        male: ['Aldric', 'Tobin', 'Garrick', 'Wilmot', 'Hobb', 'Edric', 'Joss', 'Leofric', 'Piers', 'Osbert']
    },
    elf: {
        female: ['Ilwen', 'Saelith', 'Nimeth', 'Aerlin', 'Thaliel', 'Ysmae', 'Laerwyn', 'Elowen'],
        male: ['Caelir', 'Thandor', 'Ielan', 'Faelar', 'Orrin', 'Sylric', 'Maelis', 'Aenor']
    },
    dwarf: {
        female: ['Brunna', 'Hilda', 'Dagny', 'Thyra', 'Gudrun', 'Ragna', 'Solva', 'Ingrid'],
        male: ['Grimnar', 'Hrolf', 'Thorgil', 'Baldrek', 'Skafti', 'Orm', 'Ulfar', 'Brokk']
    },
    halfling: {
        female: ['Tilly', 'Bramble', 'Nell', 'Hazel', 'Clover', 'Pippa', 'Dot', 'Posy'],
        male: ['Tobble', 'Finch', 'Barnaby', 'Wick', 'Jory', 'Corbin', 'Ned', 'Burdock']
    },
    orc: {
        female: ['Grasha', 'Urzha', 'Mokka', 'Dursha', 'Vrenna', 'Ragda', 'Hulga', 'Skarra'],
        male: ['Grath', 'Urzok', 'Morg', 'Drakh', 'Karrug', 'Thurg', 'Vrosk', 'Hrag']
    },
    gnome: {
        female: ['Pim', 'Wizzle', 'Minna', 'Quilla', 'Bixi', 'Orla', 'Nettie', 'Fenna'],
        male: ['Fenwick', 'Bodkin', 'Wimble', 'Quill', 'Nib', 'Jasper', 'Tock', 'Pindle']
    },
    cinderscale: {
        female: ['Ashka', 'Szera', 'Emberi', 'Kazra', 'Vessa', 'Ignara', 'Suri', 'Tzalla'],
        male: ['Karzan', 'Vorash', 'Emrak', 'Zhul', 'Tarkesh', 'Ashur', 'Rask', 'Sorrak']
    },
    fenhorn: {
        female: ['Reedith', 'Sedge', 'Mirren', 'Wisp', 'Calla', 'Tarn', 'Yarrow', 'Linnet'],
        male: ['Bittern', 'Alder', 'Moss', 'Fenn', 'Rush', 'Heron', 'Brack', 'Quag']
    }
};

/** The names for a people and a cut; a people with no list of its own borrows the humans'. */
export const namesFor = (raceId: string, sex: Cut): string[] => (NAMES[raceId] ?? NAMES.human)[sex];
