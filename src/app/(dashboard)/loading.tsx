export default function DashboardLoading() {
  return (
    <div role="status" className="pulse-empty-state">
      <span className="pulse-spinner" aria-hidden="true" />
      Loading workspace…
    </div>
  );
}
