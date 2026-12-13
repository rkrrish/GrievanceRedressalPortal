import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import DataTable from '../components/ui/DataTable';
import KpiCard, { KpiCardRow } from '../components/ui/KpiCard';

const SEVEN_COLUMNS = Array.from({ length: 7 }, (_, index) => ({
  key: `col${index}`,
  header: `Column ${index + 1}`,
}));

const SIX_COLUMNS = SEVEN_COLUMNS.slice(0, 6);

const FIVE_KPIS = Array.from({ length: 5 }, (_, index) => ({
  key: `kpi${index}`,
  label: `KPI ${index + 1}`,
  value: String(index + 1),
}));

describe('Miller’s Law limits (AC-05)', () => {
  it('[AC-05] DataTable warns in development when more than 6 columns are supplied', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(<DataTable columns={SEVEN_COLUMNS} rows={[]} />);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[DataTable]'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('at most 6'));
  });

  it('[AC-05] DataTable does not warn for 6 columns and renders every column', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(
      <DataTable
        columns={SIX_COLUMNS}
        rows={[{ id: '1', col0: 'A', col1: 'B', col2: 'C', col3: 'D', col4: 'E', col5: 'F' }]}
      />
    );

    expect(warn).not.toHaveBeenCalled();
    expect(screen.getAllByRole('columnheader')).toHaveLength(6);
    expect(screen.getAllByRole('cell')).toHaveLength(6);
  });

  it('[AC-05] KpiCardRow warns when more than 4 cards are supplied', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(<KpiCardRow items={FIVE_KPIS} />);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[KpiCardRow]'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('at most 4'));
  });

  it('[AC-05] KpiCardRow renders 4 cards without warning and KpiCard shows its value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(
      <div>
        <KpiCardRow items={FIVE_KPIS.slice(0, 4)} />
        <KpiCard label="Single" value="42" />
      </div>
    );

    expect(warn).not.toHaveBeenCalled();
    expect(screen.getByText('KPI 1')).toBeInTheDocument();
    expect(screen.getByText('KPI 4')).toBeInTheDocument();
    expect(screen.queryByText('KPI 5')).not.toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
  });
});
