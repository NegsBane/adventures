import { render, screen, fireEvent } from '@testing-library/react';
import { PanelMenu, ContextTab } from '../PanelMenu';

const tab = (id: string, label: string, count?: number): ContextTab => ({
    id,
    label,
    count,
    render: () => <p>{label} contents</p>
});

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Panels' }));
const choose = (name: RegExp) => {
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name }));
};

describe('PanelMenu', () => {
    /*
     * The global setup stubs `localStorage` with bare mocks that remember nothing. Pinning is
     * a remembered preference, so these tests give the stub somewhere to keep it.
     */
    beforeEach(() => {
        const stored = new Map<string, string>();
        const storage = window.localStorage as unknown as Record<string, jest.Mock>;
        storage.getItem.mockImplementation((key: string) => stored.get(key) ?? null);
        storage.setItem.mockImplementation((key: string, value: string) => stored.set(key, value));
    });

    it('renders nothing when there is nothing to show', () => {
        const { container } = render(<PanelMenu tabs={[]} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('shows no card until one is picked', () => {
        render(<PanelMenu tabs={[tab('work', 'Work'), tab('travel', 'Travel')]} />);
        expect(screen.queryByText('Work contents')).not.toBeInTheDocument();
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    it('lists every card in the menu', () => {
        render(<PanelMenu tabs={[tab('work', 'Work'), tab('travel', 'Travel')]} />);
        openMenu();

        expect(screen.getByRole('menuitem', { name: /work/i })).toBeInTheDocument();
        expect(screen.getByRole('menuitem', { name: /travel/i })).toBeInTheDocument();
    });

    it('flies a card out when it is picked, and closes the menu', () => {
        render(<PanelMenu tabs={[tab('work', 'Work'), tab('travel', 'Travel')]} />);
        choose(/travel/i);

        expect(screen.getByRole('region', { name: 'Travel' })).toHaveTextContent('Travel contents');
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    it('replaces an unpinned card with the next one picked', () => {
        render(<PanelMenu tabs={[tab('work', 'Work'), tab('travel', 'Travel')]} />);
        choose(/work/i);
        choose(/travel/i);

        expect(screen.getByText('Travel contents')).toBeInTheDocument();
        expect(screen.queryByText('Work contents')).not.toBeInTheDocument();
    });

    it('closes an unpinned card on a click back on the map', () => {
        render(<><div data-testid="map" /><PanelMenu tabs={[tab('work', 'Work')]} /></>);
        choose(/work/i);

        fireEvent.mouseDown(screen.getByTestId('map'));
        expect(screen.queryByText('Work contents')).not.toBeInTheDocument();
    });

    it('keeps a pinned card open through clicks on the map and beside another card', () => {
        render(<><div data-testid="map" /><PanelMenu tabs={[tab('work', 'Work'), tab('travel', 'Travel')]} /></>);
        choose(/work/i);
        fireEvent.click(screen.getByRole('button', { name: /pin work open/i }));

        fireEvent.mouseDown(screen.getByTestId('map'));
        expect(screen.getByText('Work contents')).toBeInTheDocument();

        choose(/travel/i);
        expect(screen.getByText('Work contents')).toBeInTheDocument();
        expect(screen.getByText('Travel contents')).toBeInTheDocument();
    });

    it('remembers a pinned card across a remount', () => {
        const { unmount } = render(<PanelMenu tabs={[tab('work', 'Work')]} />);
        choose(/work/i);
        fireEvent.click(screen.getByRole('button', { name: /pin work open/i }));
        unmount();

        render(<PanelMenu tabs={[tab('work', 'Work')]} />);
        expect(screen.getByText('Work contents')).toBeInTheDocument();
    });

    it('closes and unpins a card from its own close button', () => {
        render(<PanelMenu tabs={[tab('work', 'Work')]} />);
        choose(/work/i);
        fireEvent.click(screen.getByRole('button', { name: /pin work open/i }));
        fireEvent.click(screen.getByRole('button', { name: /close work/i }));

        expect(screen.queryByText('Work contents')).not.toBeInTheDocument();
        expect(window.localStorage.getItem('adventures.panels.pinned')).toBe('[]');
    });

    it('shows a count when there is something waiting, and hides a count of zero', () => {
        render(<PanelMenu tabs={[tab('work', 'Work', 3), tab('travel', 'Travel', 0)]} />);
        openMenu();

        expect(screen.getByRole('menuitem', { name: /work/i })).toHaveTextContent('3');
        expect(screen.getByRole('menuitem', { name: /travel/i })).not.toHaveTextContent('0');
    });

    /**
     * Walking off the road takes Camp with it. The open list is filtered through the tabs
     * that exist, so a card that disappears stops being drawn — and comes back if it was
     * pinned and its tab returns.
     */
    it('drops a card whose tab disappears, and restores it if it was pinned', () => {
        const { rerender } = render(<PanelMenu tabs={[tab('work', 'Work'), tab('camp', 'Camp')]} />);
        choose(/camp/i);
        fireEvent.click(screen.getByRole('button', { name: /pin camp open/i }));

        rerender(<PanelMenu tabs={[tab('work', 'Work')]} />);
        expect(screen.queryByText('Camp contents')).not.toBeInTheDocument();

        rerender(<PanelMenu tabs={[tab('work', 'Work'), tab('camp', 'Camp')]} />);
        expect(screen.getByText('Camp contents')).toBeInTheDocument();
    });
});

describe('PanelMenu, from elsewhere and from the keyboard', () => {
    const tabs = [tab('work', 'Work'), tab('travel', 'Travel')];

    it('opens a card that is asked for from outside, each time it is asked for', () => {
        const view = render(<PanelMenu tabs={tabs} />);
        view.rerender(<PanelMenu tabs={tabs} wanted={{ id: 'work', at: 1 }} />);
        expect(screen.getByText('Work contents')).toBeInTheDocument();
        fireEvent.mouseDown(document.body);
        expect(screen.queryByText('Work contents')).not.toBeInTheDocument();
        view.rerender(<PanelMenu tabs={tabs} wanted={{ id: 'work', at: 2 }} />);
        expect(screen.getByText('Work contents')).toBeInTheDocument();
    });

    it('closes the menu with Escape, and a card that is not pinned', () => {
        render(<PanelMenu tabs={tabs} />);
        openMenu();
        fireEvent.keyDown(document.body, { key: 'Escape' });
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
        choose(/work/i);
        fireEvent.keyDown(document.body, { key: 'Escape' });
        expect(screen.queryByText('Work contents')).not.toBeInTheDocument();
    });

    it('never has its list over an open card', () => {
        render(<PanelMenu tabs={tabs} />);
        choose(/work/i);
        openMenu();
        expect(screen.queryByText('Work contents')).not.toBeInTheDocument();
        expect(screen.getByRole('menu')).toBeInTheDocument();
    });

    /* The live world keeps a press on it for itself, and the browser makes no `mousedown` of it. */
    it('closes the menu when the world is pressed', () => {
        render(<PanelMenu tabs={tabs} />);
        openMenu();
        fireEvent.pointerDown(document.body);
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
});
