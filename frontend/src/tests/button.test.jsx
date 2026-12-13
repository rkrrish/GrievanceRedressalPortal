import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Button from '../components/ui/Button';
import buttonStyles from '../components/ui/Button.module.css';
import buttonCss from '../components/ui/Button.module.css?raw';
import globalCss from '../styles/global.css?raw';
import tokensCss from '../styles/tokens.css?raw';

describe('Buttons (AC-04)', () => {
  it('[AC-04] renders all four variants with a 44px x 140px primary target', () => {
    render(
      <div>
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="danger">Danger</Button>
        <Button variant="success">Success</Button>
      </div>
    );

    expect(screen.getByRole('button', { name: 'Primary' })).toHaveClass(buttonStyles.primary);
    expect(screen.getByRole('button', { name: 'Secondary' })).toHaveClass(buttonStyles.secondary);
    expect(screen.getByRole('button', { name: 'Danger' })).toHaveClass(buttonStyles.danger);
    expect(screen.getByRole('button', { name: 'Success' })).toHaveClass(buttonStyles.success);

    expect(tokensCss).toMatch(/--button-min-height:\s*44px;/);
    expect(tokensCss).toMatch(/--button-min-width:\s*140px;/);
    expect(buttonCss).toContain('min-height: var(--button-min-height);');
    expect(buttonCss).toContain('min-width: var(--button-min-width);');
  });

  it('[AC-04] exposes a ≥16px destructive spacing utility', () => {
    expect(tokensCss).toMatch(/--destructive-gap:\s*16px;/);
    expect(globalCss).toContain('.destructive-spacing');
    expect(globalCss).toContain('margin-inline-start: var(--destructive-gap);');

    const { container } = render(
      <div>
        <Button>Submit</Button>
        <Button variant="danger" className="destructive-spacing">
          Reopen
        </Button>
      </div>
    );

    expect(container.querySelector('.destructive-spacing')).toBeInTheDocument();
  });

  it('[AC-04] forwards click handlers and disabled state', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();

    render(
      <div>
        <Button onClick={onClick}>Trigger</Button>
        <Button disabled>Blocked</Button>
      </div>
    );

    await user.click(screen.getByRole('button', { name: 'Trigger' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Blocked' })).toBeDisabled();
  });
});
