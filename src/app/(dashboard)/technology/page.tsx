import { BreakdownReport } from '@/components/dashboard/BreakdownReport';

const tabs = [
  { key: 'browsers', label: 'Browsers', dimension: 'browser' },
  { key: 'operatingSystems', label: 'Operating systems', dimension: 'os' },
  { key: 'devices', label: 'Devices', dimension: 'device' },
  { key: 'languages', label: 'Languages', dimension: 'language' },
];

export default function TechnologyPage() {
  return (
    <BreakdownReport
      title="Technology"
      report="technology"
      description="Compare the browsers, devices, and languages your visitors use."
      tabs={tabs}
    />
  );
}
