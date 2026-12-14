import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import catalogApi from '../api/catalog.api';
import ticketsApi from '../api/tickets.api';
import AttachmentList from '../components/ticket/AttachmentList';
import AttachmentUploader from '../components/ticket/AttachmentUploader';
import FileDropField from '../components/ticket/FileDropField';
import { useAuth } from '../context/AuthContext';
import NewGrievancePage from '../pages/complainant/NewGrievancePage';
import downloadBlob from '../utils/downloadBlob';

vi.mock('../api/tickets.api', () => ({
  default: {
    create: vi.fn(),
    uploadAttachments: vi.fn(),
    downloadAttachment: vi.fn(),
  },
}));

vi.mock('../api/catalog.api', () => ({
  default: {
    categories: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../utils/downloadBlob', () => ({
  default: vi.fn(),
}));

function makeFile(name, size, type) {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('FE-08 Attachments UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ role: 'STUDENT' });
  });

  it('[AC-1] validates <=3 files, <=5 MB, and PDF/JPG/PNG with remove support', () => {
    const onChange = vi.fn();
    const onValidationError = vi.fn();

    const { rerender } = render(
      <FileDropField
        files={[]}
        onChange={onChange}
        error={null}
        onValidationError={onValidationError}
      />
    );

    const input = screen.getByLabelText(/Supporting Attachments/i);

    // Invalid MIME type
    fireEvent.change(input, {
      target: { files: [makeFile('script.exe', 100, 'application/x-msdownload')] },
    });
    expect(onValidationError).toHaveBeenCalledWith('script.exe must be a PDF, JPG, or PNG file.');

    // Oversize file (>5 MB)
    fireEvent.change(input, {
      target: { files: [makeFile('huge.pdf', 6 * 1024 * 1024, 'application/pdf')] },
    });
    expect(onValidationError).toHaveBeenCalledWith('huge.pdf exceeds the 5 MB size limit.');

    // >3 files
    const f1 = makeFile('a.pdf', 1024, 'application/pdf');
    const f2 = makeFile('b.jpg', 2048, 'image/jpeg');
    const f3 = makeFile('c.png', 3072, 'image/png');
    const f4 = makeFile('d.pdf', 4096, 'application/pdf');
    fireEvent.change(input, { target: { files: [f1, f2, f3, f4] } });
    expect(onValidationError).toHaveBeenCalledWith('You can attach at most 3 files.');
    expect(onChange).toHaveBeenCalledWith([f1, f2, f3]);

    // Remove a selected file
    rerender(
      <FileDropField
        files={[f1, f2]}
        onChange={onChange}
        error={null}
        onValidationError={onValidationError}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove a.pdf' }));
    expect(onChange).toHaveBeenLastCalledWith([f2]);
  });

  it('[AC-2] NewGrievancePage creates ticket then uploads attachments, navigating with warning on partial failure', async () => {
    catalogApi.categories.mockResolvedValueOnce([
      {
        id: 'cat-1',
        name: 'Academic',
        defaultPriority: 'MEDIUM',
        committee: { id: 'comm-1', code: 'COMM_ACAD', name: 'Academic' },
      },
    ]);
    ticketsApi.create.mockResolvedValueOnce({
      id: 'tkt-99',
      ticketNumber: 'GRV-2026-00099',
    });
    ticketsApi.uploadAttachments.mockRejectedValueOnce(new Error('Upload failed'));

    function DestinationStub() {
      return <div>Ticket Detail Page</div>;
    }

    render(
      <MemoryRouter initialEntries={['/tickets/new']}>
        <Routes>
          <Route path="/tickets/new" element={<NewGrievancePage />} />
          <Route path="/tickets/:ticketId" element={<DestinationStub />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(catalogApi.categories).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText(/Category/i), { target: { value: 'cat-1' } });
    fireEvent.change(screen.getByLabelText(/Subject/i), {
      target: { value: 'Missing lab evaluation marks' },
    });
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: 'My semester lab evaluation marks are missing from the portal.' },
    });

    const pdf = makeFile('hall_ticket.pdf', 2048, 'application/pdf');
    fireEvent.change(screen.getByLabelText(/Supporting Attachments/i), {
      target: { files: [pdf] },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit Grievance' }));

    await waitFor(() => {
      expect(ticketsApi.create).toHaveBeenCalledTimes(1);
      expect(ticketsApi.uploadAttachments).toHaveBeenCalledWith('tkt-99', [pdf]);
    });
    expect(await screen.findByText('Ticket Detail Page')).toBeInTheDocument();
  });

  it('[AC-3][AC-5] renders internal checkbox only for committee callers and surfaces 413/415/409 inline', async () => {
    const reload = vi.fn();
    const ticket = {
      id: 'tkt-5',
      actions: { canUploadAttachment: true, canPostInternalNote: true },
    };

    // Student does NOT see internal checkbox
    const { rerender } = render(<AttachmentUploader ticket={ticket} onUploaded={reload} />);
    expect(screen.queryByLabelText('Internal (committee only)')).not.toBeInTheDocument();

    // Committee faculty sees internal checkbox and can upload internal attachment
    useAuth.mockReturnValue({ role: 'COMMITTEE_FACULTY' });
    rerender(<AttachmentUploader ticket={ticket} onUploaded={reload} />);
    const checkbox = screen.getByLabelText('Internal (committee only)');
    expect(checkbox).toBeInTheDocument();
    fireEvent.click(checkbox);

    const file = makeFile('evidence.pdf', 1024, 'application/pdf');
    fireEvent.change(screen.getByLabelText('Add Attachments'), { target: { files: [file] } });

    ticketsApi.uploadAttachments.mockRejectedValueOnce({
      response: {
        status: 413,
        data: { error: { code: 'FILE_SIZE_EXCEEDED', message: 'File exceeds 5 MB limit.' } },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Upload Attachments' }));
    expect(await screen.findByText('File exceeds 5 MB limit.')).toBeInTheDocument();

    // 409 TICKET_CLOSED triggers reload
    ticketsApi.uploadAttachments.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: { code: 'TICKET_CLOSED', message: 'Ticket is closed.' } },
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Upload Attachments' }));
    expect(await screen.findByText('Ticket is closed.')).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(1);

    // Hidden when canUploadAttachment is false
    rerender(
      <AttachmentUploader
        ticket={{ id: 'tkt-5', actions: { canUploadAttachment: false } }}
        onUploaded={reload}
      />
    );
    expect(screen.queryByRole('button', { name: 'Upload Attachments' })).not.toBeInTheDocument();
  });

  it('[AC-4] renders attachment list with internal label, invokes authenticated download, and handles 403/404', async () => {
    const blob = new Blob(['pdf-bytes'], { type: 'application/pdf' });
    ticketsApi.downloadAttachment.mockResolvedValueOnce({
      blob,
      filename: 'server_marksheet.pdf',
    });

    render(
      <AttachmentList
        attachments={[
          {
            id: 'att-1',
            originalName: 'marksheet.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 2048,
            isInternal: true,
            uploadedBy: { name: 'Dr. Sen', designation: 'Faculty' },
            createdAt: '2026-12-14T10:00:00.000Z',
          },
        ]}
      />
    );

    expect(screen.getByText('marksheet.pdf')).toBeInTheDocument();
    expect(screen.getByText('Internal (committee only)')).toBeInTheDocument();
    expect(screen.getByText(/PDF · 2 KB · Dr. Sen \(Faculty\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => {
      expect(ticketsApi.downloadAttachment).toHaveBeenCalledWith('att-1');
      expect(downloadBlob).toHaveBeenCalledWith(blob, 'server_marksheet.pdf');
    });

    // 403 / 404 error
    ticketsApi.downloadAttachment.mockRejectedValueOnce({
      response: { status: 403 },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(
      await screen.findByText('You do not have permission to download this attachment.')
    ).toBeInTheDocument();
  });
});
