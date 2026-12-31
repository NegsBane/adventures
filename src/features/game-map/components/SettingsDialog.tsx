/**
 * Settings, opened from the Games menu (☰, top left).
 *
 * The switches that used to sit on the map itself — *Encounters* in the overworld's title bar,
 * the movement-range button beside the minimap toggle — gathered in one place, because a
 * setting is something you choose once and a title bar is for what is happening now.
 *
 * Two kinds, and the dialog says which is which, because they are stored differently:
 *
 * - **For this game** — random encounters on the road, and what happens when the whole party
 *   falls. They live on the session, so each run keeps its own answer and switching games
 *   brings that game's back.
 * - **For every game** — the movement-range rings, how fast the enemy's turns play out, and
 *   light or dark. Preferences about how the game is shown, remembered in the browser like the
 *   minimap.
 */

import React from 'react';
import { Button, Modal } from '../../../shared/components';
import { EnemyPace } from './PlayView';
import { ThemeChoice } from '../../../shared/utils/Theme';
import { DefeatRule } from '../types/GameSession';
import { DEFEAT_RULES } from '../data/DefeatRules';
import { LiveSettings } from '../../live-world';
import { APP_VERSION, OTHER_VERSION, VERSION_ONE } from '../../../shared/config/version';

interface SettingsDialogProps {
    isOpen: boolean;
    onClose: () => void;
    /** Whether random encounters happen on the road. `undefined` when there is no game. */
    encountersOn?: boolean;
    onToggleEncounters: () => void;
    /** What a wipe costs in this game — see `GameSession.onDefeat`. `undefined` when there is no game. */
    defeatRule?: DefeatRule;
    onDefeatRule?: (rule: DefeatRule) => void;
    showRange: boolean;
    onShowRange: (shown: boolean) => void;
    /** How the enemy's turns are played out — see `PlayView.enemyPace`. */
    enemyPace?: EnemyPace;
    onEnemyPace?: (pace: EnemyPace) => void;
    /** Light, dark, or as the device is — see `shared/utils/Theme.ts`. */
    theme?: ThemeChoice;
    onTheme?: (theme: ThemeChoice) => void;
    /** The live world's settings; absent where the browser cannot show it. */
    live?: LiveSettings;
    onLive?: (settings: LiveSettings) => void;
    /** Opens the backups — see `features/backup`. */
    onOpenBackup?: () => void;
}

const PACES: Array<{ value: EnemyPace; label: string }> = [
    { value: 'normal', label: 'Normal' },
    { value: 'fast', label: 'Fast' },
    { value: 'instant', label: 'Instant' }
];

const QUALITIES: Array<{ value: LiveSettings['quality']; label: string }> = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'ultra', label: 'Ultra' }
];

const STYLES: Array<{ value: LiveSettings['style']; label: string }> = [
    { value: 'anime', label: 'Anime' },
    { value: 'pixelArt', label: 'Pixel Art' },
    { value: 'realistic', label: 'Realistic' }
];

const THEMES: Array<{ value: ThemeChoice; label: string }> = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'Match my device' }
];

export const SettingsDialog: React.FC<SettingsDialogProps> = ({
    isOpen, onClose, encountersOn, onToggleEncounters, defeatRule, onDefeatRule, showRange,
    onShowRange, enemyPace, onEnemyPace, theme, onTheme, live, onLive, onOpenBackup
}) => (
    <Modal isOpen={isOpen} onClose={onClose} title="Settings" size="small">
        <div className="settings-dialog">
            {encountersOn !== undefined && (
                <fieldset className="settings-group">
                    <legend>For this game</legend>
                    <label className="settings-option">
                        <input
                            type="checkbox"
                            checked={encountersOn}
                            onChange={onToggleEncounters}
                        />
                        <span>
                            <strong>Random encounters</strong>
                            <small>
                                Something may find the party as it travels the road. Off,
                                walking is safe — though a night&rsquo;s camp can still be found.
                            </small>
                        </span>
                    </label>
                    {defeatRule && onDefeatRule && (
                        <div className="settings-option">
                            <span>
                                <strong>When the whole party falls</strong>
                                <small>
                                    The journey ends and goes into the hall of fame — or the
                                    party is dragged to a gaol with everything they carried, and
                                    has to break out.
                                </small>
                                <span className="settings-choices" role="radiogroup" aria-label="When the whole party falls">
                                    {DEFEAT_RULES.map(rule => (
                                        <label key={rule.value}>
                                            <input
                                                type="radio"
                                                name="defeat-rule"
                                                value={rule.value}
                                                checked={defeatRule === rule.value}
                                                onChange={() => onDefeatRule(rule.value)}
                                            />
                                            {rule.label}
                                        </label>
                                    ))}
                                </span>
                            </span>
                        </div>
                    )}
                </fieldset>
            )}

            {live && onLive && (
                <fieldset className="settings-group">
                    <legend>The world</legend>
                    <label className="settings-option">
                        <input type="checkbox" checked={live.on} onChange={event => onLive({ ...live, on: event.target.checked })} />
                        <span>
                            <strong>Live, in three dimensions</strong>
                            <small>Off, you play as in version 1: on a flat map, with fights in turns.</small>
                        </span>
                    </label>
                    {live.on && <>
                        <div className="settings-option">
                            <span>
                                <strong>Picture</strong>
                                <small>Lower runs smoother on a modest graphics card.</small>
                                <span className="settings-choices" role="radiogroup" aria-label="Picture">
                                    {QUALITIES.map(one => (
                                        <label key={one.value}>
                                            <input type="radio" name="live-quality" value={one.value} checked={live.quality === one.value}
                                                onChange={() => onLive({ ...live, quality: one.value })} />
                                            {one.label}
                                        </label>
                                    ))}
                                </span>
                            </span>
                        </div>
                        <div className="settings-option">
                            <span>
                                <strong>Art style</strong>
                                <small>The same world, drawn with ink and flat colors, built of small squares, or as a camera sees it.</small>
                                <span className="settings-choices" role="radiogroup" aria-label="Art style">
                                    {STYLES.map(one => (
                                        <label key={one.value}>
                                            <input type="radio" name="live-style" value={one.value} checked={live.style === one.value}
                                                onChange={() => onLive({ ...live, style: one.value })} />
                                            {one.label}
                                        </label>
                                    ))}
                                </span>
                            </span>
                        </div>
                        <label className="settings-option">
                            <span>
                                <strong>Looking around</strong>
                                <small>How far the view turns with the mouse.</small>
                                <input type="range" min={0.3} max={2.5} step={0.1} value={live.sensitivity} aria-label="Looking around"
                                    onChange={event => onLive({ ...live, sensitivity: Number(event.target.value) })} />
                            </span>
                        </label>
                        <label className="settings-option">
                            <input type="checkbox" checked={live.inverted} onChange={event => onLive({ ...live, inverted: event.target.checked })} />
                            <span>
                                <strong>Turn up and down around</strong>
                                <small>Mouse forward looks down, as with a flight stick.</small>
                            </span>
                        </label>
                        <label className="settings-option">
                            <span>
                                <strong>Sounds of the world</strong>
                                <small>Steps, steel, wind and water.</small>
                                <input type="range" min={0} max={1} step={0.05} value={live.volume} aria-label="Sounds of the world"
                                    onChange={event => onLive({ ...live, volume: Number(event.target.value) })} />
                            </span>
                        </label>
                    </>}
                </fieldset>
            )}

            <fieldset className="settings-group">
                <legend>For every game</legend>
                <label className="settings-option">
                    <input
                        type="checkbox"
                        checked={showRange}
                        onChange={event => onShowRange(event.target.checked)}
                    />
                    <span>
                        <strong>Show movement range</strong>
                        <small>
                            Ring every cell the active character can reach, inside towns and
                            dungeons. In a fight the rings are always shown.
                        </small>
                    </span>
                </label>
                {enemyPace && onEnemyPace && (
                    <div className="settings-option">
                        <span>
                            <strong>Enemy turns</strong>
                            <small>
                                How fast the other side&rsquo;s moves are played out. Any key or
                                click skips to the end.
                            </small>
                            <span className="settings-choices" role="radiogroup" aria-label="Enemy turns">
                                {PACES.map(pace => (
                                    <label key={pace.value}>
                                        <input
                                            type="radio"
                                            name="enemy-pace"
                                            value={pace.value}
                                            checked={enemyPace === pace.value}
                                            onChange={() => onEnemyPace(pace.value)}
                                        />
                                        {pace.label}
                                    </label>
                                ))}
                            </span>
                        </span>
                    </div>
                )}
                {theme && onTheme && (
                    <div className="settings-option">
                        <span>
                            <strong>Theme</strong>
                            <small>
                                Light or dark around the map. The map and its people look the same
                                in either.
                            </small>
                            <span className="settings-choices" role="radiogroup" aria-label="Theme">
                                {THEMES.map(one => (
                                    <label key={one.value}>
                                        <input
                                            type="radio"
                                            name="theme"
                                            value={one.value}
                                            checked={theme === one.value}
                                            onChange={() => onTheme(one.value)}
                                        />
                                        {one.label}
                                    </label>
                                ))}
                            </span>
                        </span>
                    </div>
                )}
            </fieldset>
            {onOpenBackup && (
                <fieldset className="settings-group">
                    <legend>Your games</legend>
                    <div className="settings-option">
                        <span>
                            <strong>Back up and restore</strong>
                            <small>
                                Games are kept in this browser only. A backup is a file: a copy to keep, and
                                the way to another computer.
                            </small>
                            <Button variant="secondary" size="small" onClick={onOpenBackup}>Back up / Restore…</Button>
                        </span>
                    </div>
                </fieldset>
            )}
            <p className="settings-version">
                Adventures {VERSION_ONE ? `version 1 (${APP_VERSION})` : `v${APP_VERSION}`}
                {OTHER_VERSION && <> · <a href={OTHER_VERSION}>
                    {VERSION_ONE ? 'Play version 2, in three dimensions' : 'Play version 1, on a flat map'}
                </a></>}
            </p>
        </div>
    </Modal>
);
