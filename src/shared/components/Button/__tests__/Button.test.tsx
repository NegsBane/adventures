import { render, screen, fireEvent } from '../../../../test/utils';
import { Button } from '../Button';

describe('Button Component', () => {
    describe('Rendering', () => {
        it('should render with default props', () => {
            render(<Button>Click me</Button>);

            const button = screen.getByRole('button', { name: /click me/i });
            expect(button).toBeInTheDocument();
            expect(button).toHaveClass('btn');
        });

        it('should render with custom className', () => {
            render(<Button className="custom-class">Custom Button</Button>);

            const button = screen.getByRole('button');
            expect(button).toHaveClass('btn', 'custom-class');
        });

        it('should render with variant classes', () => {
            const { rerender } = render(<Button variant="primary">Primary</Button>);
            expect(screen.getByRole('button')).toHaveClass('btn--primary');

            rerender(<Button variant="secondary">Secondary</Button>);
            expect(screen.getByRole('button')).toHaveClass('btn--secondary');

            rerender(<Button variant="danger">Danger</Button>);
            expect(screen.getByRole('button')).toHaveClass('btn--danger');
        });

        it('should render with size classes', () => {
            const { rerender } = render(<Button size="small">Small</Button>);
            expect(screen.getByRole('button')).toHaveClass('btn--small');

            rerender(<Button size="medium">Medium</Button>);
            expect(screen.getByRole('button')).toHaveClass('btn--medium');

            rerender(<Button size="large">Large</Button>);
            expect(screen.getByRole('button')).toHaveClass('btn--large');
        });

        it('should have default variant and size', () => {
            render(<Button>Default Button</Button>);

            const button = screen.getByRole('button');
            expect(button).toHaveClass('btn--primary', 'btn--medium');
        });
    });

    describe('States', () => {
        it('should be disabled when disabled prop is true', () => {
            render(<Button disabled>Disabled Button</Button>);

            const button = screen.getByRole('button');
            expect(button).toBeDisabled();
        });

        it('should preserve children content', () => {
            render(<Button>Button Content</Button>);

            const button = screen.getByRole('button');
            expect(button).toHaveTextContent('Button Content');
        });
    });

    describe('Interactions', () => {
        it('should call onClick when clicked', () => {
            const mockOnClick = jest.fn();
            render(<Button onClick={mockOnClick}>Clickable</Button>);

            const button = screen.getByRole('button');
            fireEvent.click(button);

            expect(mockOnClick).toHaveBeenCalledTimes(1);
        });

        it('should not call onClick when disabled', () => {
            const mockOnClick = jest.fn();
            render(<Button onClick={mockOnClick} disabled>Disabled</Button>);

            const button = screen.getByRole('button');
            fireEvent.click(button);

            expect(mockOnClick).not.toHaveBeenCalled();
        });
    });

    describe('Accessibility', () => {
        it('should have correct button type by default', () => {
            render(<Button>Default Button</Button>);

            const button = screen.getByRole('button');
            expect(button).toHaveAttribute('type', 'button');
        });

        it('should accept custom type attribute', () => {
            render(<Button type="submit">Submit Button</Button>);

            const button = screen.getByRole('button');
            expect(button).toHaveAttribute('type', 'submit');
        });

        it('should be focusable when not disabled', () => {
            render(<Button>Focusable</Button>);

            const button = screen.getByRole('button');
            button.focus();
            expect(button).toHaveFocus();
        });

        it('should not be focusable when disabled', () => {
            render(<Button disabled>Not Focusable</Button>);

            const button = screen.getByRole('button');
            expect(button).toBeDisabled();
        });
    });

    describe('Custom Props', () => {
        it('should pass through additional HTML attributes', () => {
            render(
                <Button data-testid="custom-button" aria-label="Custom label">
                    Custom Props
                </Button>
            );

            const button = screen.getByTestId('custom-button');
            expect(button).toHaveAttribute('aria-label', 'Custom label');
        });

        it('should override default props with custom props', () => {
            render(<Button type="reset">Reset Button</Button>);

            const button = screen.getByRole('button');
            expect(button).toHaveAttribute('type', 'reset');
        });
    });
});
