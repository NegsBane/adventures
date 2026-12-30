/**
 * A job's skill step is tried where it is about, and a job names the person who gave it.
 */

import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { Quest, placeOfStep } from '../types/Quest';
import { QuestPanel } from '../components/QuestPanel';
import { QuestStep } from '../types/Step';
import { nameGivers } from '../utils/QuestProgress';

const step = (extra: Partial<QuestStep>): QuestStep =>
    ({ description: 'A step', required: 1, progress: 0, ...extra }) as QuestStep;

const wards = (at = 1): Quest => ({
    id: 'q1',
    title: 'The wards are failing',
    giver: {
        id: 'g1', name: 'Dunstan', locationId: 'loc_yewdale', locationName: 'Yewdale',
        role: 'priest'
    },
    motivator: {
        id: 'm1',
        summary: 'Dunstan has been assessed for a levy they cannot possibly meet.',
        successOutcome: 'Dunstan keeps the roof.',
        failureOutcome: 'Dunstan loses it.',
        successDisposition: 1,
        failureDisposition: -1
    },
    steps: [
        step({ kind: 'reach', description: 'Travel to the Black Bastion',
            locationId: 'loc_bastion', locationName: 'the Black Bastion' }),
        step({ kind: 'skill', description: 'Read what is left of the warding', skillId: 'arcana' })
    ],
    at,
    status: 'active',
    turnInAt: 'giver',
    experienceReward: 100,
    goldReward: 10
});

describe('placeOfStep', () => {
    it('ties a skill step to the place the travel before it went', () => {
        expect(placeOfStep(wards())).toEqual({ id: 'loc_bastion', name: 'the Black Bastion' });
    });

    it('uses a place the step names itself', () => {
        const quest = wards();
        quest.steps[1] = { ...quest.steps[1], locationId: 'loc_barrow', locationName: 'the Crooked Barrow' };
        expect(placeOfStep(quest)?.id).toBe('loc_barrow');
    });

    it('has no place for a step that is not a skill', () => {
        expect(placeOfStep(wards(0))).toBeNull();
    });
});

describe('nameGivers', () => {
    it('gives a job the name of the person of that trade in its town, in its story too', () => {
        const [renamed] = nameGivers([wards()], 'loc_yewdale', role => (role === 'priest' ? 'Una Longworth' : undefined));
        expect(renamed.giver.name).toBe('Una Longworth');
        expect(renamed.motivator.summary).toBe('Una Longworth has been assessed for a levy they cannot possibly meet.');
        expect(renamed.motivator.failureOutcome).toBe('Una Longworth loses it.');
    });

    it('leaves jobs from other towns, and returns the same list when nothing changes', () => {
        const quests = [wards()];
        expect(nameGivers(quests, 'loc_elsewhere', () => 'Una Longworth')).toBe(quests);
        expect(nameGivers(quests, 'loc_yewdale', () => undefined)).toBe(quests);
        expect(nameGivers(quests, 'loc_yewdale', () => 'Dunstan')).toBe(quests);
    });
});

describe('trying a step away from its place', () => {
    const panel = (here: string | null) => render(createElement(QuestPanel, {
        quests: [wards()],
        dispositions: {},
        currentLocationId: here,
        onAbandon: jest.fn(),
        onAttempt: jest.fn(),
        wayTo: () => '44 tiles east'
    }));

    it('is not offered, and says where it can be', () => {
        panel('loc_barrow');
        const button = screen.getByRole('button', { name: /^Try it/ });
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute('title', 'Only at the Black Bastion (44 tiles east)');
    });

    it('is offered there', () => {
        panel('loc_bastion');
        expect(screen.getByRole('button', { name: /^Try it/ })).toBeEnabled();
    });
});
