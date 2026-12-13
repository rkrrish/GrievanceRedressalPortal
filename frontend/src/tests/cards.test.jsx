import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AccentCard from '../components/ui/AccentCard';
import CalloutBox from '../components/ui/CalloutBox';
import SegmentedSwitch from '../components/ui/SegmentedSwitch';
import accentCss from '../components/ui/AccentCard.module.css?raw';
import calloutCss from '../components/ui/CalloutBox.module.css?raw';
import segmentedCss from '../components/ui/SegmentedSwitch.module.css?raw';
import tokensCss from '../styles/tokens.css?raw';
import accentStyles from '../components/ui/AccentCard.module.css';

describe('Cards and switches (AC-03)', () => {
  it('[AC-03] AccentCard is white with a 10px radius, shadow and 4px blue/red top bar', () => {
    const { container: defaultContainer } = render(
      <AccentCard title="Default card">Body copy</AccentCard>
    );
    const { container: urgentContainer } = render(
      <AccentCard title="Urgent card" variant="urgent">
        Urgent body
      </AccentCard>
    );

    expect(screen.getByRole('heading', { name: 'Default card' })).toBeInTheDocument();
    expect(defaultContainer.firstChild).toHaveClass(accentStyles.default);
    expect(urgentContainer.firstChild).toHaveClass(accentStyles.urgent);

    expect(tokensCss).toMatch(/--radius-card:\s*10px;/);
    expect(tokensCss).toMatch(/--accent-bar-height:\s*4px;/);
    expect(tokensCss).toMatch(/--color-surface-card:\s*#ffffff;/i);
    expect(accentCss).toContain('background-color: var(--color-surface-card);');
    expect(accentCss).toContain('border-radius: var(--radius-card);');
    expect(accentCss).toContain('box-shadow: var(--shadow-card);');
    expect(accentCss).toContain(
      'border-top: var(--accent-bar-height) solid var(--color-royal-accent);'
    );
    expect(accentCss).toContain('.urgent');
    expect(accentCss).toContain('border-top-color: var(--color-crimson-accent);');
  });

  it('[AC-03] CalloutBox uses the callout surface and a 3px royal left border', () => {
    render(<CalloutBox title="Official Resolution">Resolved after review.</CalloutBox>);

    expect(screen.getByRole('complementary')).toHaveTextContent('Resolved after review.');
    expect(tokensCss).toMatch(/--color-surface-callout:\s*#f4f6f9;/i);
    expect(tokensCss).toMatch(/--callout-border-width:\s*3px;/);
    expect(calloutCss).toContain('background-color: var(--color-surface-callout);');
    expect(calloutCss).toContain(
      'border-left: var(--callout-border-width) solid var(--color-royal-accent);'
    );
  });

  it('[AC-03] SegmentedSwitch marks the active option as a crimson pill', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const options = [
      { value: 'active', label: 'Active' },
      { value: 'resolved', label: 'Resolved' },
    ];

    const { rerender } = render(
      <SegmentedSwitch options={options} value="active" onChange={onChange} />
    );

    expect(screen.getByRole('button', { name: 'Active' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Resolved' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );

    await user.click(screen.getByRole('button', { name: 'Resolved' }));
    expect(onChange).toHaveBeenCalledWith('resolved');

    rerender(<SegmentedSwitch options={options} value="resolved" onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Resolved' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(segmentedCss).toContain('background-color: var(--color-crimson-accent);');
    expect(segmentedCss).toContain('border-radius: var(--radius-pill);');
  });
});
