/**
 * The letters on the skill buttons looked like keys and were none, and in the live world the buttons
 * themselves were out of reach, because the world holds the mouse. Now T opens a list, and a number
 * picks from it.
 */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Try, triesOf, useTryList } from '../../hooks/useTryList';
import { TryList } from '../TryList';

const offer = (id: string, skills: Array<[string, number]>) => ({ use: { id, name: `Do ${id}` }, skills: skills.map(([name, level]) => ({ id: name.toLowerCase(), name, level })) });
const tries = triesOf([offer('search', [['Perception', 1], ['Investigation', 4]]), offer('tend', [['Medicine', 0]])], () => ({ glyph: '?' }));

const World: React.FC<{ enabled?: boolean; onPick: (one: Try) => void }> = ({ enabled = true, onPick }) => (
    useTryList({ enabled, tries, onPick }) ? <TryList tries={tries} /> : null
);

it('offers each use once, with the skill that whoever tries it is best at', () => {
    expect(tries.map(one => [one.useId, one.skillId])).toEqual([['search', 'investigation'], ['tend', 'medicine']]);
    expect(triesOf(Array.from({ length: 12 }, (_, at) => offer(`${at}`, [['Tracking', 1]])), () => ({ glyph: '?' }))).toHaveLength(9);
});

it('opens and closes with T, and a number picks from it and from nothing else', () => {
    const onPick = jest.fn();
    /* The spells of the bar listen for the same numbers. */
    const spells = jest.fn();
    window.addEventListener('keydown', spells);
    render(<World onPick={onPick} />);

    fireEvent.keyDown(document.body, { key: '2' });
    expect(onPick).not.toHaveBeenCalled();
    expect(spells).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document.body, { key: 't' });
    expect(screen.getByLabelText('Skills to try')).toHaveTextContent('Do tend');
    spells.mockClear();
    fireEvent.keyDown(document.body, { key: '2' });
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ useId: 'tend' }));
    expect(spells).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Skills to try')).not.toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: 'T' });
    fireEvent.keyDown(document.body, { key: 't' });
    expect(screen.queryByLabelText('Skills to try')).not.toBeInTheDocument();
    window.removeEventListener('keydown', spells);
});

it('keeps out of the way of a dialog, a field and the flat map', () => {
    const onPick = jest.fn();
    const { rerender } = render(<><input aria-label="Name" /><World onPick={onPick} /></>);
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 't' });
    expect(screen.queryByLabelText('Skills to try')).not.toBeInTheDocument();
    rerender(<><div role="dialog" /><World onPick={onPick} /></>);
    fireEvent.keyDown(document.body, { key: 't' });
    expect(screen.queryByLabelText('Skills to try')).not.toBeInTheDocument();
    rerender(<World onPick={onPick} enabled={false} />);
    act(() => { fireEvent.keyDown(document.body, { key: 't' }); });
    expect(screen.queryByLabelText('Skills to try')).not.toBeInTheDocument();
});
