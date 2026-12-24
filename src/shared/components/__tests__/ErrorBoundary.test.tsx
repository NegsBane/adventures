/**
 * The crash guard has to work when everything else has failed, so it gets its own tests.
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorBoundary } from '../ErrorBoundary';

/** Throws on first render, then behaves. Models a crash caused by transient bad state. */
const Flaky: React.FC<{ throwNow: boolean }> = ({ throwNow }) => {
    if (throwNow) throw new Error('undefined is not a season');
    return <p>The map</p>;
};

describe('ErrorBoundary', () => {
    // React logs caught render errors; silence it so the suite output stays readable.
    let consoleError: jest.SpyInstance;

    beforeEach(() => {
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => consoleError.mockRestore());

    it('renders its children when nothing goes wrong', () => {
        render(
            <ErrorBoundary section="The Game Map">
                <Flaky throwNow={false} />
            </ErrorBoundary>
        );

        expect(screen.getByText('The map')).toBeInTheDocument();
    });

    it('shows the failing section by name instead of a blank page', () => {
        render(
            <ErrorBoundary section="The Game Map">
                <Flaky throwNow />
            </ErrorBoundary>
        );

        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText(/The Game Map could not be shown/i)).toBeInTheDocument();
    });

    it('surfaces the error message so the fault is diagnosable', () => {
        render(
            <ErrorBoundary section="The Game Map">
                <Flaky throwNow />
            </ErrorBoundary>
        );

        expect(screen.getByText('undefined is not a season')).toBeInTheDocument();
    });

    it('reassures the player that their save is intact', () => {
        render(
            <ErrorBoundary section="The Game Map">
                <Flaky throwNow />
            </ErrorBoundary>
        );

        expect(screen.getByText(/saved game has not been changed/i)).toBeInTheDocument();
    });

    it('recovers on retry once the cause is gone', () => {
        const { rerender } = render(
            <ErrorBoundary section="The Game Map">
                <Flaky throwNow />
            </ErrorBoundary>
        );

        expect(screen.getByRole('alert')).toBeInTheDocument();

        // The underlying problem is fixed, then the player retries.
        rerender(
            <ErrorBoundary section="The Game Map">
                <Flaky throwNow={false} />
            </ErrorBoundary>
        );
        fireEvent.click(screen.getByRole('button', { name: /try again/i }));

        expect(screen.getByText('The map')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
