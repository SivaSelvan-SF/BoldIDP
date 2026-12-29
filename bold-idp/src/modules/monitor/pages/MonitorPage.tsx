import { UnderDevelopment } from '@/shared/components/UnderDevelopment';

// The sample layout is kept in MonitorPreview.tsx (mock data). Render it here again once monitoring is backed by real data.
export function MonitorPage() {
  return (
    <UnderDevelopment
      title="Monitor"
      subtitle="Live health of every document type and transaction."
      feature="Monitoring is"
      upcoming="Live processing health"
    />
  );
}
