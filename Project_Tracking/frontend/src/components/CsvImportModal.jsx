import React, { useState } from 'react';
import Papa from 'papaparse';
import { Upload, X, FileSpreadsheet, CheckCircle2, Download, ArrowRight } from 'lucide-react';
import { downloadSampleSprintCsv } from '../utils/csvHelper';

const SYSTEM_FIELDS = [
  { key: 'externalId', label: 'Story / Ticket ID (id)', required: true, aliases: ['id', 'issue key', 'key', 'story id', 'ticket id', 'externalid'] },
  { key: 'title', label: 'Title / Summary (title)', required: true, aliases: ['title', 'titile', 'summary', 'subject', 'name', 'story title'] },
  { key: 'release', label: 'Release (release)', required: false, aliases: ['release', 'fix version', 'version', 'rel'] },
  { key: 'sprint', label: 'Sprint (sprint)', required: false, aliases: ['sprint', 'iteration', 'sprint name'] },
  { key: 'state', label: 'State / Status (state)', required: false, aliases: ['state', 'status', 'stage', 'workflow'] },
  { key: 'priority', label: 'Priority (priority)', required: false, aliases: ['priority', 'severity', 'prio'] },
  { key: 'team', label: 'Team (team)', required: false, aliases: ['team', 'squad', 'project', 'pod'] },
  { key: 'category', label: 'Category (Dev / QA / BA / Others)', required: false, aliases: ['category', 'role', 'discipline', 'track'] },
  { key: 'owners', label: 'Owner(s) (comma-separated)', required: false, aliases: ['owners', 'owner', 'assignee', 'assignees', 'assigned to'] },
  { key: 'workType', label: 'Work Type (Sprint / Ad-hoc)', required: false, aliases: ['type', 'worktype', 'issue type'] },
  { key: 'dailyNotes', label: 'Daily Notes / Status Comment', required: false, aliases: ['dailynotes', 'daily notes', 'remarks', 'update'] },
  { key: 'leadComments', label: 'Lead Comments', required: false, aliases: ['leadcomments', 'lead comments', 'comments', 'comment', 'lead note'] },
  { key: 'techStack', label: 'Tech Stack', required: false, aliases: ['techstack', 'tech stack', 'stack', 'technologies', 'tech'] },
  { key: 'notes', label: 'Notes (General / Technical)', required: false, aliases: ['notes', 'extranotes', 'extra notes', 'technical notes', 'project notes'] }
];

export default function CsvImportModal({ isOpen, onClose, onImportSuccess, config }) {
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [csvRows, setCsvRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [mapping, setMapping] = useState({});
  const [importMode, setImportMode] = useState('upsert');
  const [defaultWorkType, setDefaultWorkType] = useState('Sprint Story');
  const [defaultCategory, setDefaultCategory] = useState('Dev');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError('');

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const headers = results.meta.fields || [];
        setCsvHeaders(headers);
        setCsvRows(results.data || []);

        const autoMap = {};
        SYSTEM_FIELDS.forEach((field) => {
          const matchedHeader = headers.find((h) => {
            const clean = h.trim().toLowerCase();
            return clean === field.key.toLowerCase() || field.aliases.includes(clean);
          });
          if (matchedHeader) {
            autoMap[field.key] = matchedHeader;
          }
        });
        setMapping(autoMap);
      },
      error: (err) => {
        setError(`Failed to parse CSV: ${err.message}`);
      }
    });
  };

  const handleRunImport = async () => {
    if (csvRows.length === 0) {
      setError('Please upload a CSV file with at least 1 row.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const transformed = csvRows.map((row) => {
        const item = {};
        SYSTEM_FIELDS.forEach((f) => {
          const csvCol = mapping[f.key];
          if (csvCol && row[csvCol] !== undefined) {
            item[f.key] = String(row[csvCol]).trim();
          }
        });
        if (!item.workType) item.workType = defaultWorkType;
        if (!item.category) item.category = defaultCategory;
        return item;
      });

      await onImportSuccess(transformed, importMode);
      onClose();
    } catch (err) {
      setError(err.message || 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  const categoriesList = config?.categories || [
    { name: 'Dev' },
    { name: 'QA' },
    { name: 'BA' },
    { name: 'Others' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-6 h-6 text-blue-400" />
            <div>
              <h2 className="text-lg font-bold">Smart Sprint CSV Import & Column Mapper</h2>
              <p className="text-xs text-slate-300">
                Supports <code className="text-blue-300">id, release, sprint, state, priority, team, title, category, owners</code>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Upload Box & Sample Download */}
          <div className="flex flex-col md:flex-row gap-4 items-stretch">
            <label className="flex-1 border-2 border-dashed border-blue-300 hover:border-blue-500 bg-blue-50/40 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition">
              <Upload className="w-8 h-8 text-blue-600 mb-2" />
              <span className="text-sm font-semibold text-slate-800">
                {fileName ? `Selected: ${fileName} (${csvRows.length} rows)` : 'Click to Upload Sprint CSV File'}
              </span>
              <span className="text-xs text-slate-500 mt-1">
                Auto-maps id, release, sprint, state, priority, team, title, category, owners
              </span>
              <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
            </label>

            <div className="md:w-72 bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Need a Sample CSV?</h4>
                <p className="text-xs text-slate-600 mt-1">
                  Download a pre-formatted CSV with <code className="text-slate-800">id, release, sprint, state, priority, team, title, category, owners</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={downloadSampleSprintCsv}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700"
              >
                <Download className="w-4 h-4 text-blue-600" />
                Download Sample CSV
              </button>
            </div>
          </div>

          {csvHeaders.length > 0 && (
            <>
              {/* Import Options */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Import Mode</label>
                  <select
                    value={importMode}
                    onChange={(e) => setImportMode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="upsert">Smart Upsert (Update existing IDs & keep notes)</option>
                    <option value="insert">Insert All as New Records</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Default Category (if not in CSV)
                  </label>
                  <select
                    value={defaultCategory}
                    onChange={(e) => setDefaultCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  >
                    {categoriesList.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Default Work Type (if not in CSV)
                  </label>
                  <select
                    value={defaultWorkType}
                    onChange={(e) => setDefaultWorkType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  >
                    {(config?.workTypes || [{ name: 'Sprint Story' }, { name: 'Ad-hoc Request' }]).map((wt) => (
                      <option key={wt.name} value={wt.name}>{wt.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Column Mapping Grid */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Dynamic Column Mapping (Map your CSV headers to Tracking fields)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {SYSTEM_FIELDS.map((field) => (
                    <div key={field.key} className="p-3 rounded-lg border border-slate-200 bg-white">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {field.label} {field.required && <span className="text-red-500">*</span>}
                      </label>
                      <select
                        value={mapping[field.key] || ''}
                        onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                        className="w-full text-xs rounded border border-slate-300 px-2.5 py-1.5 bg-slate-50 focus:bg-white"
                      >
                        <option value="">-- Ignore / Not in CSV --</option>
                        {csvHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview Table */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Preview First 5 Rows ({csvRows.length} Total Rows Ready)
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="min-w-full text-xs divide-y divide-slate-200">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        <th className="px-3 py-2 text-left">ID</th>
                        <th className="px-3 py-2 text-left">Category</th>
                        <th className="px-3 py-2 text-left">Team</th>
                        <th className="px-3 py-2 text-left">Sprint / Rel</th>
                        <th className="px-3 py-2 text-left">State</th>
                        <th className="px-3 py-2 text-left">Owner(s)</th>
                        <th className="px-3 py-2 text-left">Title</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {csvRows.slice(0, 5).map((r, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2 font-mono font-semibold text-blue-700">{r[mapping.externalId] || '-'}</td>
                          <td className="px-3 py-2 font-semibold">{r[mapping.category] || defaultCategory}</td>
                          <td className="px-3 py-2">{r[mapping.team] || 'Unassigned'}</td>
                          <td className="px-3 py-2">{r[mapping.sprint] || '-'} ({r[mapping.release] || '-'})</td>
                          <td className="px-3 py-2">{r[mapping.state] || 'New'}</td>
                          <td className="px-3 py-2">{r[mapping.owners] || '-'}</td>
                          <td className="px-3 py-2 max-w-xs truncate">{r[mapping.title] || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            New teams, categories, sprints, releases, or states in your CSV are automatically added to dynamic config.
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={csvRows.length === 0 || loading}
              onClick={handleRunImport}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm"
            >
              {loading ? 'Importing...' : `Import ${csvRows.length} Items`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
