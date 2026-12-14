import AccentCard from '../../components/ui/AccentCard';

/**
 * Placeholder for an admin panel owned by a later ticket (FE-10/FE-11).
 * Replaced by the real panel when it registers in `adminPanels.js`.
 */
export default function AdminPanelStub({ title, ticket }) {
  return (
    <AccentCard title={title}>
      <p className="page-subtitle">Coming in {ticket}.</p>
    </AccentCard>
  );
}
