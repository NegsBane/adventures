/* Written by tools/customization.cjs: the files of the catalog, in the order in which the engine reads them. */
import people from './people.json';
import lists from './lists.json';
import general from './general.json';
import body from './body.json';
import face from './face.json';
import hair from './hair.json';
import skin from './skin.json';
import eyes from './eyes.json';
import makeup from './makeup.json';
import deco from './deco.json';
import species from './species.json';
import expression from './expression.json';
import rules from './rules.json';
import presets from './presets.json';

export const CATALOG_FILES: readonly unknown[] = [people, lists, general, body, face, hair, skin, eyes, makeup, deco, species, expression, rules, presets];
