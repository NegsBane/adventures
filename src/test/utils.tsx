import { render, RenderOptions } from '@testing-library/react';
import { ReactElement } from 'react';

// Custom render function that can be extended with providers
const customRender = (
    ui: ReactElement,
    options?: Omit<RenderOptions, 'wrapper'>
) => {
    return render(ui, {
        // Add global providers here when needed (Redux, Context, etc.)
        // wrapper: ({ children }) => <Providers>{children}</Providers>,
        ...options,
    });
};

// Re-export everything
export * from '@testing-library/react';
export { customRender as render };
