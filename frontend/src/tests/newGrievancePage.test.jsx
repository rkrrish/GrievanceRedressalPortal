import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import NewGrievancePage from '../pages/complainant/NewGrievancePage';
import catalogApi from '../api/catalog.api';
import ticketsApi from '../api/tickets.api';

vi.mock('../api/catalog.api');
vi.mock('../api/tickets.api');

const CATEGORIES = [
  {
    id: 'cat-acad',
    name: 'Academic/Exam',
    description: null,
    committeeId: 'comm-acad',
    committee: { id: 'comm-acad', code: 'COMM_ACAD', name: 'Academic & Examination Committee' },
    defaultPriority: 'MEDIUM',
    isActive: true,
  },
  {
    id: 'cat-rag',
    name: 'Ragging',
    description: null,
    committeeId: 'comm-rag',
    committee: { id: 'comm-rag', code: 'COMM_RAG', name: 'Anti-Ragging Committee' },
    defaultPriority: 'URGENT',
    isActive: true,
  },
  {
    id: 'cat-acc',
    name: 'Accounts',
    description: null,
    committeeId: 'comm-acc',
    committee: { id: 'comm-acc', code: 'COMM_ACC', name: 'Accounts & Finance Committee' },
    defaultPriority: 'MEDIUM',
    isActive: true,
  },
];

const SUBJECT_TEXT = 'Lab attendance mismatch';
const DESCRIPTION_TEXT = 'My lab attendance was marked wrong for two weeks in a row.';

function FlashProbe() {
  const location = useLocation();
  return <div>{location.state?.flash?.message ?? 'no flash'}</div>;
}

function renderForm() {
  return render(
    <MemoryRouter initialEntries={['/tickets/new']}>
      <Routes>
        <Route path="/tickets/new" element={<NewGrievancePage />} />
        <Route path="/dashboard" element={<div>Dashboard page</div>} />
        <Route path="/tickets/:ticketId" element={<FlashProbe />} />
      </Routes>
    </MemoryRouter>
  );
}

async function fillValidForm(user) {
  await screen.findByRole('option', { name: 'Academic/Exam' });
  await user.selectOptions(screen.getByLabelText(/^Category/), 'cat-acad');
  await user.type(screen.getByLabelText(/^Subject/), SUBJECT_TEXT);
  await user.type(screen.getByLabelText(/^Description/), DESCRIPTION_TEXT);
}

function apiError({ code = 'VALIDATION_ERROR', message = 'Request failed.', details } = {}) {
  return { response: { status: 400, data: { success: false, error: { code, message, details } } } };
}

beforeEach(() => {
  catalogApi.categories.mockResolvedValue(CATEGORIES);
  ticketsApi.create.mockResolvedValue({ id: 't-99', ticketNumber: 'GRV-2026-00099' });
});

describe('New grievance form (FE-02)', () => {
  it('[AC-4] requires a category, subject and description', async () => {
    renderForm();
    await screen.findByRole('option', { name: 'Academic/Exam' });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Submit Grievance' }));

    expect(await screen.findByText('Select a category.')).toBeInTheDocument();
    expect(screen.getByText('Subject is required.')).toBeInTheDocument();
    expect(screen.getByText('Description is required.')).toBeInTheDocument();
    expect(ticketsApi.create).not.toHaveBeenCalled();
  });

  it('[AC-4] enforces the minimum lengths from spec 03 §3.5', async () => {
    renderForm();
    await screen.findByRole('option', { name: 'Academic/Exam' });

    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText(/^Category/), 'cat-acad');
    await user.type(screen.getByLabelText(/^Subject/), 'short');
    await user.type(screen.getByLabelText(/^Description/), 'too short');
    await user.click(screen.getByRole('button', { name: 'Submit Grievance' }));

    expect(await screen.findByText('Subject must be at least 10 characters.')).toBeInTheDocument();
    expect(screen.getByText('Description must be at least 20 characters.')).toBeInTheDocument();
    expect(ticketsApi.create).not.toHaveBeenCalled();
  });

  it('[AC-4] keeps live character counters for subject and description', async () => {
    renderForm();
    await screen.findByRole('option', { name: 'Academic/Exam' });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/^Subject/), 'abc');

    expect(screen.getByText('3/150')).toBeInTheDocument();
    expect(screen.getByText('0/5000')).toBeInTheDocument();
  });

  it('[AC-4] maps server details[] onto the matching field errors', async () => {
    ticketsApi.create.mockRejectedValue(
      apiError({
        message: 'Request validation failed.',
        details: [{ field: 'subject', message: 'Subject is already in use.' }],
      })
    );

    renderForm();
    const user = userEvent.setup();
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Submit Grievance' }));

    expect(await screen.findByText('Subject is already in use.')).toBeInTheDocument();
  });

  it('[AC-5] preselects Urgent and disables lower priorities for Ragging', async () => {
    renderForm();
    await screen.findByRole('option', { name: 'Ragging' });

    const user = userEvent.setup();
    const priority = screen.getByLabelText(/^Priority/);

    await user.selectOptions(screen.getByLabelText(/^Category/), 'cat-rag');
    expect(priority).toHaveValue('URGENT');
    expect(within(priority).getByRole('option', { name: 'Low' })).toBeDisabled();
    expect(within(priority).getByRole('option', { name: 'Medium' })).toBeDisabled();
    expect(within(priority).getByRole('option', { name: 'High' })).toBeDisabled();
    expect(within(priority).getByRole('option', { name: 'Urgent (Default)' })).toBeEnabled();

    await user.selectOptions(screen.getByLabelText(/^Category/), 'cat-acad');
    expect(priority).toHaveValue('MEDIUM');
    expect(within(priority).getByRole('option', { name: 'Medium (Default)' })).toBeInTheDocument();
    expect(within(priority).getByRole('option', { name: 'Low' })).toBeDisabled();
    expect(within(priority).getByRole('option', { name: 'High' })).toBeEnabled();
  });

  it('[AC-6] navigates to the ticket with a success banner after submit', async () => {
    renderForm();
    const user = userEvent.setup();
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Submit Grievance' }));

    expect(
      await screen.findByText('Grievance GRV-2026-00099 submitted successfully.')
    ).toBeInTheDocument();
    expect(ticketsApi.create).toHaveBeenCalledWith({
      subject: SUBJECT_TEXT,
      description: DESCRIPTION_TEXT,
      categoryId: 'cat-acad',
      priority: 'MEDIUM',
    });
  });

  it('[AC-6] keeps the form and shows the server message when submit fails', async () => {
    ticketsApi.create.mockRejectedValue(
      apiError({ code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong.' })
    );

    renderForm();
    const user = userEvent.setup();
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Submit Grievance' }));

    expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Grievance' })).toBeEnabled();
  });

  it('[AC-7] sends exactly one request when Submit is double-clicked', async () => {
    let resolveCreate;
    ticketsApi.create.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        })
    );

    renderForm();
    const user = userEvent.setup();
    await fillValidForm(user);

    const submit = screen.getByRole('button', { name: 'Submit Grievance' });
    await user.click(submit);
    await user.click(submit);

    expect(ticketsApi.create).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Submitting…' })).toBeDisabled();

    await act(async () => {
      resolveCreate({ id: 't-99', ticketNumber: 'GRV-2026-00099' });
    });

    expect(
      await screen.findByText('Grievance GRV-2026-00099 submitted successfully.')
    ).toBeInTheDocument();
  });

  it('[AC-4] Cancel returns to the dashboard without submitting', async () => {
    renderForm();
    await screen.findByRole('option', { name: 'Academic/Exam' });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(ticketsApi.create).not.toHaveBeenCalled();
  });

  it('[AC-9] keeps exactly one subtitle on the page', () => {
    renderForm();

    expect(document.querySelectorAll('.page-subtitle')).toHaveLength(1);
  });
});
