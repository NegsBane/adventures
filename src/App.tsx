/**
 * The game.
 *
 * ## It used to be six things
 *
 * There was a menu across the top: **Game Map**, and beside it Items, Room Editor, Character
 * Builder, Spells and Conditions. Those five were authoring tools kept where they were
 * convenient to write rather than where they belonged — a player could open a screen that
 * edits monster races, and the catalogue they wrote to was the **browser's own database**,
 * which meant content authored on one machine existed nowhere else.
 *
 * They are a separate project now (`../../Adventures-Editor`), which writes asset files; the
 * game reads those files and writes none of them. With the five gone the menu had one entry
 * left, so the menu went too. This component is the game, and the game is the map.
 *
 * ## What is left here
 *
 * Two things that have to happen before the first map is drawn, and one that has to be
 * reachable from anywhere:
 *
 * - **the catalogue**, loaded from files. A dungeon generated against one roster and then
 *   regenerated against another is two different dungeons from the same seed, so this cannot
 *   be left to whichever screen happens to want it first.
 * - **migrations** of saves written by older builds.
 * - **help**, on F1, which is here because the key has to work everywhere and one listener
 *   beats six racing to call `preventDefault`.
 */

import { useState, useEffect } from 'react';
import { GameMap } from './features';
import { ErrorBoundary, HelpPanel } from './shared';
import { EnhancedItemStorage } from './features/items/utils/EnhancedItemStorage';
import {
  migrateCharacterRaceModifiers,
  logRaceModifierMigrationResult
} from './features/character-builder/utils/RaceModifierMigration';
import { BUILT_IN_RACES } from './features/character-builder/data/BuiltInRaces';
import { setRoster, allMonsterRaces } from './features/character-builder/data/Roster';
import { BUILT_IN_VOICES, setVoices } from './features/game-map/data/TownVoices';
import { BUILT_IN_SPELLS } from './features/magic/data/BuiltInSpells';
import { setSpellbook, spellbook } from './features/magic/data/Spellbook';
import { BUILT_IN_CONDITIONS } from './features/magic/data/BuiltInConditions';
import { setConditions, conditionCatalogue } from './features/magic/data/Conditions';
import { catalogueProblems, describeProblem } from './shared/utils/Catalogue';
import { loadCatalogue } from './shared/utils/Assets';
import {
  hasRunShieldMerge, mergeDuplicateShields, logShieldMergeResult
} from './features/items/utils/ShieldMerge';
import './App.css';

function App() {
  /**
   * Help, on F1, opened at wherever you are.
   *
   * F1 is the browser's own help key, so preventing the default is the whole of what makes
   * this reachable at all.
   */
  const [helpOpen, setHelpOpen] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'F1') return;
      event.preventDefault();
      setHelpOpen(open => !open);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        /*
         * The authored catalogue, read from asset files.
         *
         * It used to be seeded into IndexedDB from the shipped tables and read back out, so
         * that the in-app editors could write over it. The editors are a development tool in
         * a project of their own now, and this is the half of that decision the game sees:
         * files in, nothing written, and storage left holding only what a *run* produces.
         * See `shared/utils/Assets.ts`.
         *
         * Each falls back to its shipped table rather than failing, because a missing asset
         * file is a content problem — the game runs, slightly out of date — and refusing to
         * start over one would be the hard fail the charter rules out.
         */
        const [races, voices, spells, ailments] = await Promise.all([
          loadCatalogue('races.json', () => BUILT_IN_RACES),
          loadCatalogue('voices.json', () => BUILT_IN_VOICES),
          loadCatalogue('spells.json', () => BUILT_IN_SPELLS),
          /*
           * Conditions before spells would be tidier and is not necessary: a spell names a
           * condition by id and looks it up at the moment it lands, so the order these two
           * load in cannot matter.
           */
          loadCatalogue('conditions.json', () => BUILT_IN_CONDITIONS)
        ]);

        setRoster(races);
        setVoices(voices);
        setSpellbook(spells);
        setConditions(ailments);

        console.log(
          `📖 Catalogue: ${spells.length} spells, ${ailments.length} conditions, `
          + `${races.length} races, ${voices.length} voices`
        );

        /*
         * One-time corrections to saves written by older builds. Idempotent, and a failure
         * must not block a startup — a run that will not open is worse than a run with an
         * old number in it.
         */
        try {
          logRaceModifierMigrationResult(await migrateCharacterRaceModifiers());
        } catch (error) {
          console.error('❌ Race modifier migration failed:', error);
        }

        /*
         * The five shields that were in the catalogue twice.
         *
         * Before the audit below, so a save carrying the old ids is repaired rather than
         * reported. It rewrites every reference — pack, hands, catalogue — and is a no-op on
         * a save that never had one.
         */
        try {
          if (!hasRunShieldMerge()) {
            logShieldMergeResult(await mergeDuplicateShields());
          }
        } catch (error) {
          console.error('❌ Shield merge failed:', error);
        }

        /*
         * And a look at what we are about to play with.
         *
         * Every one of these is a list of records read by id, and a **duplicate id is
         * silent** in all of them: `find` takes whichever came first and `filter` takes
         * both. `sap_strength` shipped twice for a day and was caught by somebody counting a
         * warlock's spells.
         *
         * Over the **loaded** lists rather than the shipped ones, which is the whole reason
         * it is here and not in a test: an asset file synced from the editor can carry a
         * duplicate that no source file has. The editor's own sync refuses one, so this is
         * the second of two nets rather than the only one.
         *
         * Reports and carries on. A duplicate is a content fault, not a broken engine.
         */
        const problems = catalogueProblems([
          { name: 'spells', records: spellbook() },
          { name: 'conditions', records: conditionCatalogue() },
          { name: 'monster races', records: allMonsterRaces() },
          { name: 'items', records: await EnhancedItemStorage.loadItemsWithValidation() }
        ]);

        problems.forEach(problem => console.error(`⚠️ ${describeProblem(problem)}`));
      } catch (error) {
        console.error('❌ Failed to initialize:', error);
      } finally {
        /*
         * Started either way. Every step above has its own fallback, so the worst case is a
         * game running on its shipped tables — and that is a game.
         */
        setIsInitialized(true);
      }
    };

    initializeApp();
  }, []);

  if (!isInitialized) {
    return (
      <div className="app-container">
        <div className="app-loading">
          <h1>Adventures</h1>
          <p>Loading…</p>
        </div>
      </div>
    );
  }

  return (
    /*
     * Fixed rather than scrolling: the map is a viewport onto a larger world, so a page
     * scrollbar would be the wrong way to see more of it.
     */
    <div className="app-container app-container--fixed">
      <div className="section-container">
        <ErrorBoundary section="The Game Map">
          {/*
            * Help is reachable without the keyboard as well — a button on the map's title
            * bar. A help system that could only be opened by knowing which key opens it is a
            * help system for people who did not need it.
            */}
          <GameMap onOpenHelp={() => setHelpOpen(true)} />
        </ErrorBoundary>
      </div>

      {helpOpen && <HelpPanel scope="map" onClose={() => setHelpOpen(false)} />}
    </div>
  );
}

export default App;
