import { UnderDevelopment } from '@/shared/components/UnderDevelopment';

// The sample layout is kept in AnalyticsPreview.tsx (mock data). Render it here again once analytics are backed by real data.
export function AnalyticsPage() {
  return (
    <UnderDevelopment
      title="Analytics"
      subtitle="How well automation is working, and where people still fix things."
      feature="Analytics is"
      upcoming="Automation and accuracy insights"
    />
  );
}
