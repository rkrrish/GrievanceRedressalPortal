/**
 * FE-12 accessibility proof: the shared Modal traps focus, closes on Escape and
 * restores focus to the element that opened it.
 */
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Modal from '../components/ui/Modal';

function Harness() {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open dialog
      </button>
      <Modal
        open={open}
        title="Focus trap"
        onClose={() => setOpen(false)}
        footer={<button type="button">Save</button>}
      >
        <input aria-label="First field" />
        <input aria-label="Second field" />
      </Modal>
    </div>
  );
}

describe('Modal focus management (FE-12 AC-4)', () => {
  it('[AC-4] traps Tab/Shift+Tab, closes on Escape and restores focus', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const trigger = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(trigger);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close dialog' })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole('textbox', { name: 'First field' })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Second field' })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();

    // Forward wrap: last → first.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close dialog' })).toHaveFocus();

    // Backward wrap: first → last.
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
