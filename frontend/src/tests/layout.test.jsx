import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import tokensCss from '../styles/tokens.css?raw';
import globalCss from '../styles/global.css?raw';
import headerCss from '../components/layout/InstitutionalHeader.module.css?raw';
import footerCss from '../components/layout/InstitutionalFooter.module.css?raw';
import layoutCss from '../components/layout/AppLayout.module.css?raw';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', to: '/dashboard' },
  { key: 'new', label: 'New Grievance', to: '/tickets/new' },
  { key: 'profile', label: 'Profile', to: '/profile' },
];

function renderLayout() {
  return render(
    <MemoryRouter>
      <AppLayout
        user={{ name: 'Asha Rao', role: 'STUDENT' }}
        navItems={NAV_ITEMS}
        onLogout={vi.fn()}
      >
        <p>Canvas content</p>
      </AppLayout>
    </MemoryRouter>
  );
}

describe('Institutional frame (AC-02)', () => {
  it('[AC-02] renders the navy header, role nav bar, canvas and 3-column footer', () => {
    renderLayout();

    expect(screen.getByTestId('institutional-header')).toBeInTheDocument();
    expect(screen.getByText('Resolve-with-0')).toBeInTheDocument();
    expect(screen.getByText('Grievance Redressal Portal')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByTestId('app-canvas')).toHaveTextContent('Canvas content');

    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Portal Guidelines' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Contact Support' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'System Info' })).toBeInTheDocument();
  });

  it('[AC-02] uses the specified 64px header, 44px nav, footer colour and dot grid', () => {
    expect(tokensCss).toMatch(/--color-navy-primary:\s*#163269;/i);
    expect(tokensCss).toMatch(/--color-navy-dark:\s*#0f234a;/i);
    expect(tokensCss).toMatch(/--color-footer-bg:\s*#0b1933;/i);
    expect(tokensCss).toMatch(/--color-canvas-bg:\s*#e8edf3;/i);
    expect(tokensCss).toMatch(/--dot-grid-size:\s*20px;/);
    expect(tokensCss).toMatch(/--header-height:\s*64px;/);
    expect(tokensCss).toMatch(/--nav-height:\s*44px;/);

    expect(headerCss).toContain('height: var(--header-height);');
    expect(headerCss).toContain('height: var(--nav-height);');
    expect(headerCss).toContain('background-color: var(--color-navy-primary);');
    expect(headerCss).toContain('background-color: var(--color-navy-dark);');
    expect(footerCss).toContain('background-color: var(--color-footer-bg);');
    expect(footerCss).toContain('grid-template-columns: repeat(3, minmax(0, 1fr));');
    expect(layoutCss).toContain('background-color: var(--color-canvas-bg);');
    expect(globalCss).toContain('radial-gradient(');
    expect(globalCss).toContain('var(--dot-grid-size)');
  });

  it('[AC-02] shows the username link to /profile and a logout control', async () => {
    const onLogout = vi.fn();
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AppLayout user={{ name: 'Asha Rao' }} navItems={[]} onLogout={onLogout}>
          <p>Content</p>
        </AppLayout>
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: 'Asha Rao' })).toHaveAttribute('href', '/profile');
    await user.click(screen.getByRole('button', { name: /logout/i }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
