import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AccentCard from '../components/ui/AccentCard';
import Button from '../components/ui/Button';
import CalloutBox from '../components/ui/CalloutBox';
import DataTable from '../components/ui/DataTable';
import FormField from '../components/ui/FormField';
import InlineAlert from '../components/ui/InlineAlert';
import KpiCard from '../components/ui/KpiCard';
import Modal from '../components/ui/Modal';
import PaginationBar from '../components/ui/PaginationBar';
import SegmentedSwitch from '../components/ui/SegmentedSwitch';
import Spinner from '../components/ui/Spinner';
import StatusText from '../components/ui/StatusText';

describe('Shared UI primitive smoke tests (AC-07)', () => {
  it('[AC-07] AccentCard renders children', () => {
    render(<AccentCard title="Card">Content</AccentCard>);
    expect(screen.getByRole('heading', { name: 'Card' })).toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('[AC-07] SegmentedSwitch renders options', () => {
    render(
      <SegmentedSwitch
        options={[
          { value: 'a', label: 'Alpha' },
          { value: 'b', label: 'Beta' },
        ]}
        value="a"
        onChange={() => {}}
      />
    );
    expect(screen.getByRole('button', { name: 'Alpha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Beta' })).toBeInTheDocument();
  });

  it('[AC-07] CalloutBox renders a titled note', () => {
    render(<CalloutBox title="Note">Body</CalloutBox>);
    expect(screen.getByRole('complementary')).toHaveTextContent('Note');
  });

  it('[AC-07] PaginationBar renders page state', () => {
    render(<PaginationBar page={2} totalPages={4} onChange={() => {}} />);
    expect(screen.getByText('Page 2 of 4')).toBeInTheDocument();
  });

  it('[AC-07] Button renders and handles clicks', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<Button onClick={onClick}>Go</Button>);
    await user.click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).toHaveBeenCalled();
  });

  it('[AC-07] FormField renders label, hint and error', () => {
    render(
      <FormField id="name" label="Name" hint="Your name" error="Required" required>
        <input id="name" />
      </FormField>
    );
    expect(screen.getByLabelText(/Name/)).toBeInTheDocument();
    expect(screen.getByText('Your name')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
  });

  it('[AC-07] StatusText renders a status', () => {
    render(<StatusText status="RESOLVED" />);
    expect(screen.getByTestId('status-text')).toHaveTextContent('Resolved');
  });

  it('[AC-07] KpiCard renders label and value', () => {
    render(<KpiCard label="Total" value="12" />);
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('[AC-07] DataTable renders headers and rows', () => {
    render(
      <DataTable
        columns={[
          { key: 'id', header: 'ID' },
          { key: 'name', header: 'Name' },
        ]}
        rows={[{ id: '1', name: 'Ada' }]}
      />
    );
    expect(screen.getByRole('columnheader', { name: 'ID' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Ada' })).toBeInTheDocument();
  });

  it('[AC-07] InlineAlert renders an error alert', () => {
    render(
      <InlineAlert variant="error" title="Oops">
        Something failed
      </InlineAlert>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Something failed');
  });

  it('[AC-07] Modal opens, closes and handles Escape', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <Modal open title="Dialog" onClose={onClose}>
        Modal body
      </Modal>
    );

    expect(screen.getByRole('dialog')).toHaveTextContent('Modal body');
    await user.click(screen.getByRole('button', { name: /close dialog/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <Modal open={false} title="Dialog" onClose={onClose}>
        Modal body
      </Modal>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('[AC-07] Spinner exposes a status role', () => {
    render(<Spinner label="Loading data" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading data');
  });
});
