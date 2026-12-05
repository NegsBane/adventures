/**
 * A section-level crash guard.
 *
 * React unmounts the entire tree when a render throws, so without a boundary any single bad
 * value anywhere takes the whole app to a white page with nothing but a console trace — the
 * player is told nothing and can do nothing. That has happened twice in development, most
 * recently when a save written before the calendar existed produced an undefined season.
 *
 * The charter forbids hard-fail states, and a blank window is the hardest fail there is. So
 * each section is wrapped: a crash is contained to that section, says what broke, and offers
 * a retry that remounts the subtree rather than demanding a page reload.
 */

import React from 'react';

interface ErrorBoundaryProps {
    /** Named in the message, so the player knows which part of the game failed. */
    section: string;
    children: React.ReactNode;
}

interface ErrorBoundaryState {
    error: Error | null;
    /** Bumped on retry to force a fresh subtree rather than reusing the broken one. */
    attempt: number;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { error: null, attempt: 0 };

    static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
        return { error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        // Keep the component stack: it is the part a bare console trace loses.
        console.error(`Crash in ${this.props.section}:`, error, info.componentStack);
    }

    private retry = () => {
        this.setState(previous => ({ error: null, attempt: previous.attempt + 1 }));
    };

    render() {
        const { error, attempt } = this.state;

        if (!error) {
            return <React.Fragment key={attempt}>{this.props.children}</React.Fragment>;
        }

        return (
            <div className="error-boundary" role="alert">
                <h3>{this.props.section} could not be shown</h3>
                <p className="error-boundary-message">{error.message}</p>
                <p className="error-boundary-hint">
                    Your saved game has not been changed. Try again, or switch to another
                    section and come back.
                </p>
                <button type="button" className="nav-button" onClick={this.retry}>
                    Try again
                </button>
            </div>
        );
    }
}
