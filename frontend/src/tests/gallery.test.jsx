import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import GalleryPage from '../pages/dev/GalleryPage';
import { NAV_BY_ROLE } from '../constants/nav';

const PRIMITIVE_SECTIONS = [
  'Accent cards',
  'Buttons',
  'Segmented switch',
  'Form field',
  'Status text',
  'KPI cards',
  'Data table',
  'Inline alerts',
  'Callout box',
  'Modal',
  'Spinner',
];

function renderGallery() {
  return render(
    <MemoryRouter>
      <AppLayout
        user={{ name: 'Gallery User', role: 'STUDENT' }}
        navItems={NAV_BY_ROLE.STUDENT}
        onLogout={() => {}}
      >
        <GalleryPage />
      </AppLayout>
    </MemoryRouter>
  );
}

describe('Gallery route (AC-07)', () => {
  it('[AC-07] renders every shared primitive inside the institutional shell', () => {
    renderGallery();

    expect(screen.getByTestId('institutional-header')).toBeInTheDocument();
    expect(screen.getByTestId('app-canvas')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Design System Gallery' })).toBeInTheDocument();

    for (const heading of PRIMITIVE_SECTIONS) {
      expect(screen.getByRole('heading', { name: heading }), heading).toBeInTheDocument();
    }

    expect(screen.getByText('Default Accent Card')).toBeInTheDocument();
    expect(screen.getByText('Urgent Accent Card')).toBeInTheDocument();
    expect(screen.getAllByRole('button').length).toBeGreaterThan(8);
    // Eight statuses in the gallery section plus two in the table rows.
    expect(screen.getAllByTestId('status-text')).toHaveLength(10);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
  });

  it('[AC-07] gallery controls are interactive', async () => {
    const user = userEvent.setup();
    renderGallery();

    const resolved = screen.getByRole('button', { name: 'Resolved' });
    await user.click(resolved);
    expect(resolved).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Open Modal' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /close dialog/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
