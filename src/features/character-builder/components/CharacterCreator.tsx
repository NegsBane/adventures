import React, { useState } from 'react';
import { Character, ControlType, Avatar } from '../types/Character';
import { RACES } from '../data/Races';
import { MONSTER_RACES } from '../data/MonsterRaces';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { AVATARS, getAvatarsByCategory } from '../data/Avatars';
import { CharacterStorage } from '../utils/CharacterStorage';
import { getStartingEquipmentDescription } from '../utils/StartingEquipment';
import { Button } from '../../../shared';
import './CharacterCreator.css';
import { CharacterFigure } from '../../sprites/components/CharacterFigure';
import { figureOf } from '../../sprites/utils/Figures';

interface CharacterCreatorProps {
    onCharacterCreated: (character: Character) => void;
    onClose: () => void;
}

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
    onCharacterCreated,
    onClose
}) => {
    const [formData, setFormData] = useState({
        name: '',
        controlType: 'user' as ControlType,
        raceId: '',
        classId: '',
        professionId: '',
        backgroundId: '',
        avatarId: '',
        /* The figure drawn for them on the map — see `Character.sex`. */
        sex: 'female' as 'female' | 'male'
    });

    const [currentStep, setCurrentStep] = useState(1);
    const [previewCharacter, setPreviewCharacter] = useState<Partial<Character> | null>(null);

    const handleInputChange = (field: string, value: string) => {
        const newData = { ...formData, [field]: value };

        // If control type changes, reset race selection since available races are different
        if (field === 'controlType') {
            newData.raceId = '';
            newData.avatarId = '';
        }

        // If race changes, auto-select an appropriate avatar
        if (field === 'raceId' && value) {
            const availableRaces = newData.controlType === 'monster' ? MONSTER_RACES : RACES;
            const selectedRace = availableRaces.find(r => r.id === value);

            if (selectedRace) {
                let raceAvatars = [];

                if (newData.controlType === 'monster') {
                    // For monsters, try to get avatar by race ID first
                    raceAvatars = getAvatarsByCategory(selectedRace.id);
                    if (raceAvatars.length === 0) {
                        // Fallback to general monster avatars
                        raceAvatars = getAvatarsByCategory('monster');
                    }
                } else {
                    // For regular characters, get avatars by race category
                    raceAvatars = getAvatarsByCategory(selectedRace.id);
                }

                // Auto-select the first available avatar
                if (raceAvatars.length > 0) {
                    newData.avatarId = raceAvatars[0].id;
                }
            }
        }

        setFormData(newData);
        updatePreview(newData);
    };

    const updatePreview = (data: typeof formData) => {
        if (data.name && data.raceId && data.classId && data.professionId && data.backgroundId) {
            try {
                const character = CharacterStorage.createBaseCharacter(
                    data.name,
                    data.controlType,
                    data.raceId,
                    data.classId,
                    data.professionId,
                    data.backgroundId,
                    data.avatarId || AVATARS[0].id
                );
                setPreviewCharacter(character);
            } catch (error) {
                console.error('Failed to create preview character:', error);
            }
        }
    };

    const handleCreateCharacter = async () => {
        if (!formData.name || !formData.raceId || !formData.classId || !formData.professionId || !formData.backgroundId) {
            alert('Please fill in all required fields');
            return;
        }

        try {
            const character = CharacterStorage.createBaseCharacter(
                formData.name,
                formData.controlType,
                formData.raceId,
                formData.classId,
                formData.professionId,
                formData.backgroundId,
                formData.avatarId || AVATARS[0].id
            );

            // Set proper avatar
            const avatar = AVATARS.find(a => a.id === formData.avatarId) || AVATARS[0];
            character.avatar = avatar;
            character.sex = formData.sex;

            await CharacterStorage.saveCharacter(character);
            onCharacterCreated(character);
            onClose();
        } catch (error) {
            console.error('Failed to create character:', error);
            alert('Failed to create character. Please try again.');
        }
    };

    const availableRaces = formData.controlType === 'monster' ? MONSTER_RACES : RACES;
    const selectedRace = availableRaces.find(r => r.id === formData.raceId);
    const selectedClass = CLASSES.find(c => c.id === formData.classId);
    const selectedProfession = PROFESSIONS.find(p => p.id === formData.professionId);
    const selectedBackground = BACKGROUNDS.find(b => b.id === formData.backgroundId);

    /*
     * Avatars for this race, and **never an empty list**.
     *
     * Step 6 asks the player to pick an avatar and step 6 is the last one, so an empty grid
     * is not a cosmetic problem — it is a character that cannot be created. That is what a
     * gnome, a dragonborn or a tiefling hit: `getAvatarsByCategory` matches the race id
     * against `avatar.category`, and those three had no drawings at all.
     *
     * Drawings for them are the obvious half of the fix and not the important half. Monster
     * races are **authored** now — a player can add one in the Monster Race Editor with any
     * id they like — so there will always be a race with no avatar of its own, and a chain
     * that ends in the whole catalogue is the only version of this that cannot break again.
     */
    const avatarsFor = (categories: string[]): Avatar[] => {
        for (const category of categories) {
            const found = getAvatarsByCategory(category);
            if (found.length > 0) return found;
        }
        return AVATARS;
    };

    const availableAvatars = selectedRace
        ? avatarsFor(formData.controlType === 'monster'
            ? [selectedRace.id, 'monster']
            : [selectedRace.id, 'other'])
        : AVATARS;

    const canProceed = () => {
        switch (currentStep) {
            case 1: return formData.name && formData.controlType;
            case 2: return formData.raceId;
            case 3: return formData.classId;
            case 4: return formData.professionId;
            case 5: return formData.backgroundId;
            case 6: return formData.avatarId;
            default: return false;
        }
    };

    return (
        <div className="character-creator-overlay">
            <div className="character-creator-modal">
                <div className="character-creator-header">
                    <h2>Create New Character</h2>
                    <button className="close-button" onClick={onClose}>✕</button>
                </div>

                <div className="character-creator-content">
                    <div className="creation-steps">
                        <div className="step-indicator">
                            {[1, 2, 3, 4, 5, 6].map(step => (
                                <div
                                    key={step}
                                    className={`step ${currentStep === step ? 'active' : ''} ${currentStep > step ? 'completed' : ''}`}
                                >
                                    {step}
                                </div>
                            ))}
                        </div>

                        <div className="step-content">
                            {currentStep === 1 && (
                                <div className="step-panel">
                                    <h3>Basic Information</h3>
                                    <div className="form-group">
                                        <label>Character Name *</label>
                                        <input
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => handleInputChange('name', e.target.value)}
                                            placeholder="Enter character name"
                                            maxLength={50}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Control Type *</label>
                                        <div className="radio-group">
                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    value="user"
                                                    checked={formData.controlType === 'user'}
                                                    onChange={(e) => handleInputChange('controlType', e.target.value)}
                                                />
                                                User Controlled
                                                <span className="radio-description">You directly control this character</span>
                                            </label>
                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    value="ai"
                                                    checked={formData.controlType === 'ai'}
                                                    onChange={(e) => handleInputChange('controlType', e.target.value)}
                                                />
                                                AI Controlled
                                                <span className="radio-description">Computer controls this character</span>
                                            </label>
                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    value="monster"
                                                    checked={formData.controlType === 'monster'}
                                                    onChange={(e) => handleInputChange('controlType', e.target.value)}
                                                />
                                                Monster/NPC
                                                <span className="radio-description">Non-player character or monster</span>
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {currentStep === 2 && (
                                <div className="step-panel">
                                    <h3>Choose Race</h3>
                                    {formData.controlType === 'monster' && (
                                        <p className="step-description">Select a monster race for your creature</p>
                                    )}
                                    <div className="selection-grid">
                                        {availableRaces.map(race => (
                                            <div
                                                key={race.id}
                                                className={`selection-item ${formData.raceId === race.id ? 'selected' : ''}`}
                                                onClick={() => handleInputChange('raceId', race.id)}
                                            >
                                                <h4>{race.name}</h4>
                                                {race.category && (
                                                    <div className="race-category">{race.category}</div>
                                                )}
                                                <p>{race.description}</p>
                                                <div className="attribute-mods">
                                                    {Object.entries(race.attributeModifiers).map(([attr, mod]) => (
                                                        mod !== 0 && (
                                                            <span key={attr} className={`mod ${mod! > 0 ? 'positive' : 'negative'}`}>
                                                                {attr}: {mod! > 0 ? '+' : ''}{mod}
                                                            </span>
                                                        )
                                                    ))}
                                                </div>
                                                <div className="size-speed">
                                                    Size: {race.size} | Speed: {race.speed}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {currentStep === 3 && (
                                <div className="step-panel">
                                    <h3>Choose Class</h3>
                                    <div className="selection-grid">
                                        {CLASSES.map(cls => (
                                            <div
                                                key={cls.id}
                                                className={`selection-item ${formData.classId === cls.id ? 'selected' : ''}`}
                                                onClick={() => handleInputChange('classId', cls.id)}
                                            >
                                                <h4>{cls.name}</h4>
                                                <p>{cls.description}</p>
                                                <div className="class-info">
                                                    <span>Primary: {cls.primaryAttribute}</span>
                                                    <span>Hit Die: d{cls.hitDieType}</span>
                                                </div>
                                                <div className="abilities">
                                                    {cls.classAbilities?.map(ability => (
                                                        <span key={ability} className="ability">{ability}</span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {currentStep === 4 && (
                                <div className="step-panel">
                                    <h3>Choose Profession</h3>
                                    <div className="selection-grid">
                                        {PROFESSIONS.map(profession => (
                                            <div
                                                key={profession.id}
                                                className={`selection-item ${formData.professionId === profession.id ? 'selected' : ''}`}
                                                onClick={() => handleInputChange('professionId', profession.id)}
                                            >
                                                <h4>{profession.name}</h4>
                                                <p>{profession.description}</p>
                                                <div className="profession-info">
                                                    <span>Starting Gold: {profession.startingGold}</span>
                                                </div>
                                                <div className="proficiencies">
                                                    {profession.proficiencies?.map(prof => (
                                                        <span key={prof} className="proficiency">{prof}</span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {currentStep === 5 && (
                                <div className="step-panel">
                                    <h3>Choose Background</h3>
                                    <div className="selection-grid">
                                        {BACKGROUNDS.map(background => (
                                            <div
                                                key={background.id}
                                                className={`selection-item ${formData.backgroundId === background.id ? 'selected' : ''}`}
                                                onClick={() => handleInputChange('backgroundId', background.id)}
                                            >
                                                <h4>{background.name}</h4>
                                                <p>{background.description}</p>
                                                {background.skillBonuses && (
                                                    <div className="skill-bonuses">
                                                        {Object.entries(background.skillBonuses).map(([skill, bonus]) => (
                                                            <span key={skill} className="bonus">
                                                                {skill}: +{bonus}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                                {background.backgroundFeature && (
                                                    <div className="feature">
                                                        <strong>Feature:</strong> {background.backgroundFeature}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {currentStep === 6 && (
                                <div className="step-panel">
                                    {/*
                                      * The figure they will be on the map — a race's head and a
                                      * class's body, cut female or male (`sprites/`). Shown for the
                                      * races and classes the figures can draw.
                                      */}
                                    {previewCharacter && figureOf(previewCharacter as Character) && (
                                        <div className="figure-choice">
                                            <div className="figure-choice-preview">
                                                <CharacterFigure
                                                    character={{ ...(previewCharacter as Character), sex: formData.sex }}
                                                    tile={72}
                                                />
                                            </div>
                                            <div className="figure-choice-options" role="group" aria-label="Figure">
                                                <h3>Figure</h3>
                                                {(['female', 'male'] as const).map(sex => (
                                                    <button
                                                        key={sex}
                                                        type="button"
                                                        className={`figure-choice-option${formData.sex === sex ? ' selected' : ''}`}
                                                        aria-pressed={formData.sex === sex}
                                                        onClick={() => handleInputChange('sex', sex)}
                                                    >
                                                        {sex === 'female' ? 'Female' : 'Male'}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    <h3>Choose Avatar</h3>
                                    <div className="avatar-grid">
                                        {availableAvatars.map(avatar => (
                                            <div
                                                key={avatar.id}
                                                className={`avatar-item ${formData.avatarId === avatar.id ? 'selected' : ''}`}
                                                onClick={() => handleInputChange('avatarId', avatar.id)}
                                            >
                                                <div
                                                    className="avatar-preview"
                                                    dangerouslySetInnerHTML={{ __html: avatar.imageData }}
                                                />
                                                <span>{avatar.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {previewCharacter && (
                        <div className="character-preview">
                            <h3>Character Preview</h3>
                            <div className="preview-content">
                                <div className="preview-avatar">
                                    {formData.avatarId && (
                                        <div
                                            dangerouslySetInnerHTML={{
                                                __html: AVATARS.find(a => a.id === formData.avatarId)?.imageData || ''
                                            }}
                                        />
                                    )}
                                </div>
                                <div className="preview-info">
                                    <h4>{previewCharacter.name}</h4>
                                    <p>{formData.controlType === 'user' ? 'User Controlled' : formData.controlType === 'ai' ? 'AI Controlled' : 'Monster/NPC'}</p>
                                    {selectedRace && <p>Race: {selectedRace.name}</p>}
                                    {selectedClass && <p>Class: {selectedClass.name}</p>}
                                    {selectedProfession && <p>Profession: {selectedProfession.name}</p>}
                                    {selectedBackground && <p>Background: {selectedBackground.name}</p>}

                                    {previewCharacter.attributes && (
                                        <div className="preview-attributes">
                                            <h5>Attributes</h5>
                                            <div className="attribute-list">
                                                {Object.entries(previewCharacter.attributes).map(([attr, value]) => (
                                                    <span key={attr}>{attr}: {value}</span>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {previewCharacter.maxHealth && (
                                        <p>Health: {previewCharacter.maxHealth}</p>
                                    )}

                                    {selectedClass && selectedProfession && selectedBackground && (
                                        <div className="preview-equipment">
                                            <h5>Starting Equipment</h5>
                                            <div className="equipment-list">
                                                {getStartingEquipmentDescription(selectedClass, selectedProfession, selectedBackground).map((description, index) => (
                                                    <p key={index} className="equipment-line">{description}</p>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="character-creator-actions">
                    <Button
                        variant="secondary"
                        onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
                        disabled={currentStep === 1}
                    >
                        Previous
                    </Button>

                    {currentStep < 6 ? (
                        <Button
                            variant="primary"
                            onClick={() => setCurrentStep(currentStep + 1)}
                            disabled={!canProceed()}
                        >
                            Next
                        </Button>
                    ) : (
                        <Button
                            variant="primary"
                            onClick={handleCreateCharacter}
                            disabled={!canProceed()}
                        >
                            Create Character
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
};
