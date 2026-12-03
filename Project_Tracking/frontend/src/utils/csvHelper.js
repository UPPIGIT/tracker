import Papa from 'papaparse';

export function downloadCsv(rows, filename = 'export.csv') {
  if (!rows || rows.length === 0) return;
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadSampleSprintCsv() {
  const sampleRows = [
    {
      id: 'ST-2001',
      release: 'R2026.11',
      sprint: 'Sprint 42',
      state: 'In Dev',
      priority: 'High',
      team: 'Core Platform',
      title: 'Implement Multi-Region Failover Health Check Endpoint',
      category: 'Dev',
      owners: 'Arjun Mehta, Priya Nair',
      type: 'Sprint Story',
      notes: 'Health probe endpoint ready; testing latency thresholds.'
    },
    {
      id: 'ST-2002',
      release: 'R2026.11',
      sprint: 'Sprint 42',
      state: 'In QA',
      priority: 'Critical',
      team: 'Payments & Checkout',
      title: 'UPI AutoPay Mandate Cancellation Webhook Handler',
      category: 'QA',
      owners: 'Karthik S, Vikram Singh',
      type: 'Sprint Story',
      notes: 'QA verifying signature validation and idempotency keys.'
    },
    {
      id: 'ADHOC-305',
      release: 'R2026.11',
      sprint: 'Sprint 42',
      state: 'Ready for QA',
      priority: 'High',
      team: 'Customer Portal',
      title: 'Partner Onboarding Bulk CSV Validator Fix',
      category: 'Others',
      owners: 'Rahul Verma',
      type: 'Ad-hoc Request',
      notes: 'Fixed UTF-8 BOM parsing issue reported by Operations team.'
    }
  ];
  downloadCsv(sampleRows, 'sample_sprint_import.csv');
}
