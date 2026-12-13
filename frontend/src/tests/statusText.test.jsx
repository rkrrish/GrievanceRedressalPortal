import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatusText from '../components/ui/StatusText';
import { STATUS_LABELS, TICKET_STATUSES } from '../constants/statuses';
import statusCss from '../components/ui/StatusText.module.css?raw';

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

describe('Status text (AC-06)', () => {
  it('[AC-06] renders every status as high-contrast text without emoji', () => {
    render(
      <div>
        {TICKET_STATUSES.map((status) => (
          <StatusText key={status} status={status} />
        ))}
      </div>
    );

    for (const status of TICKET_STATUSES) {
      const element = screen.getByText(STATUS_LABELS[status]);
      expect(element).toHaveAttribute('data-status', status);
      expect(element.textContent).not.toMatch(EMOJI_PATTERN);
    }
  });

  it('[AC-06] does not use pill/badge decoration (no background, border or radius)', () => {
    expect(statusCss).not.toMatch(/border-radius/);
    expect(statusCss).not.toMatch(/background/);
    expect(statusCss).toContain('font-weight: var(--text-button-weight);');
    expect(statusCss).toContain('color: var(--color-navy-primary);');
  });

  it('[AC-06] falls back safely for an unknown status', () => {
    render(<StatusText status="SOMETHING_NEW" />);
    expect(screen.getByText('SOMETHING_NEW')).toBeInTheDocument();
  });
});
