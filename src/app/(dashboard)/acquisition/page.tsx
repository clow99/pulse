import { BreakdownReport } from '@/components/dashboard/BreakdownReport';

const tabs = [
  { key: 'referrers', label: 'Referrers', dimension: 'referrer' },
  { key: 'utmSources', label: 'UTM sources', dimension: 'utmSource' },
  { key: 'utmMediums', label: 'UTM mediums', dimension: 'utmMedium' },
  { key: 'utmCampaigns', label: 'UTM campaigns', dimension: 'utmCampaign' },
  { key: 'sourceGroups', label: 'Source groups', dimension: 'group' },
  { key: 'aiSources', label: 'AI sources', dimension: 'label' },
];

export default function AcquisitionPage() {
  return (
    <BreakdownReport
      title="Acquisition"
      report="acquisition"
      description="See which referrals, campaigns, and AI sources bring traffic to your site."
      tabs={tabs}
    />
  );
}
