import React, { useState, useMemo } from 'react';
import Papa from 'papaparse';
import {
  Link2,
  ExternalLink,
  Plus,
  Search,
  Pin,
  Copy,
  CheckCircle2,
  Edit3,
  Trash2,
  Download,
  Upload,
  LayoutGrid,
  Table,
  X,
  RotateCcw,
  Star
} from 'lucide-react';
import { downloadCsv } from '../utils/csvHelper';

export default function ImportantLinksPage({
  links,
  config,
  onCreateLink,
  onUpdateLink,
  onDeleteLink,
  onBulkImportLinks
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [envFilter, setEnvFilter] = useState('ALL');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('cards'); // cards | table
  const [editingLink, setEditingLink] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const categoriesList = useMemo(() => {
    const defaults = ['Jira & Boards', 'CI/CD & Repos', 'Monitoring & Logs', 'Docs & Runbooks', 'Environments', 'Tools'];
    const set = new Set(config?.linkCategories?.length ? config.linkCategories : defaults);
    links.forEach((l) => l.category && set.add(l.category));
    return Array.from(set);
  }, [config, links]);

  const envsList = useMemo(() => {
    const set = new Set(['General', ...(config?.deploymentEnvironments || []).map((e) => e.name)]);
    links.forEach((l) => l.environment && set.add(l.environment));
    return Array.from(set);
  }, [config, links]);

  const teamsList = useMemo(() => {
    const set = new Set(['All Teams', ...(config?.teams || []).map((t) => t.name)]);
    links.forEach((l) => l.team && set.add(l.team));
    return Array.from(set);
  }, [config, links]);

  const pinnedLinks = useMemo(() => links.filter((l) => l.isPinned), [links]);

  const filteredLinks = useMemo(() => {
    return links
      .filter((l) => {
        if (categoryFilter !== 'ALL' && l.category !== categoryFilter) return false;
        if (envFilter !== 'ALL' && l.environment !== envFilter) return false;
        if (teamFilter !== 'ALL' && l.team !== teamFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hay = [l.title, l.url, l.description, l.category, l.environment, l.team, ...(l.tags || [])]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.isPinned === b.isPinned ? 0 : a.isPinned ? -1 : 1));
  }, [links, categoryFilter, envFilter, teamFilter, search]);

  const handleCopyUrl = async (link) => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopiedId(link._id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      alert('Copy failed: ' + err.message);
    }
  };

  const openNewLink = () => {
    setEditingLink({
      title: '',
      url: '',
      description: '',
      category: categoryFilter !== 'ALL' ? categoryFilter : categoriesList[0] || 'Tools',
      environment: envFilter !== 'ALL' ? envFilter : 'General',
      team: teamFilter !== 'ALL' ? teamFilter : 'All Teams',
      tagsText: '',
      isPinned: false
    });
  };

  const openEditLink = (link) => {
    setEditingLink({
      ...link,
      tagsText: (link.tags || []).join(', ')
    });
  };

  const handleSaveLink = async (e) => {
    e.preventDefault();
    if (!editingLink.title.trim() || !editingLink.url.trim()) return;
    const payload = {
      ...editingLink,
      tags: String(editingLink.tagsText || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    };
    delete payload.tagsText;

    if (editingLink._id) {
      await onUpdateLink(editingLink._id, payload);
    } else {
      await onCreateLink(payload);
    }
    setEditingLink(null);
  };

  const handleExportCsv = () => {
    const rows = filteredLinks.map((l) => ({
      title: l.title,
      url: l.url,
      description: l.description || '',
      category: l.category,
      environment: l.environment,
      team: l.team,
      tags: (l.tags || []).join(', '),
      isPinned: l.isPinned ? 'true' : 'false'
    }));
    downloadCsv(rows, `important_links_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const handleDownloadSampleCsv = () => {
    downloadCsv(
      [
        {
          title: 'Splunk Prod Error Logs',
          url: 'https://splunk.example.org/app/prod-errors',
          description: 'Real-time 5xx and timeout alerts for production microservices.',
          category: 'Monitoring & Logs',
          environment: 'PROD',
          team: 'Core Platform',
          tags: 'splunk, logs, prod',
          isPinned: 'true'
        }
      ],
      'sample_important_links.csv'
    );
  };

  const handleImportCsv = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        if (results.data?.length) {
          await onBulkImportLinks(results.data);
        }
      }
    });
    e.target.value = '';
  };

  const getEnvBadge = (env) => {
    if (env === 'PROD') return 'bg-red-600 text-white';
    if (/stage|pre-prod/i.test(env)) return 'bg-amber-600 text-white';
    if (/uat|qa/i.test(env)) return 'bg-purple-600 text-white';
    return 'bg-slate-200 text-slate-700';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 text-white rounded-2xl border-l-4 border-l-teal-400 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-teal-500/15 border border-teal-400/30 shrink-0">
            <Link2 className="w-5 h-5 text-teal-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">Important URLs & Quick-Launch Links Hub</h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Centralize Jira boards, CI/CD pipelines, Grafana/Splunk dashboards, runbooks & environment portals
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openNewLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Important Link
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            Import CSV
            <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
          </label>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export ({filteredLinks.length})
          </button>

          <button
            onClick={handleDownloadSampleCsv}
            className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold"
          >
            Sample CSV
          </button>
        </div>
      </div>

      {/* Pinned Quick-Launch Bar */}
      {pinnedLinks.length > 0 && (
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl p-4 shadow-md space-y-2.5">
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-300 flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 fill-emerald-400 text-emerald-400" />
            Pinned Quick-Launch Favorites ({pinnedLinks.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {pinnedLinks.map((link) => (
              <a
                key={link._id}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-bold transition"
              >
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold ${getEnvBadge(link.environment)}`}>
                  {link.environment}
                </span>
                <span>{link.title}</span>
                <ExternalLink className="w-3.5 h-3.5 text-emerald-300" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row gap-3 items-center justify-between">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search link title, URL, description, or tag..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-300"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium"
          >
            <option value="ALL">All Categories</option>
            {categoriesList.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={envFilter}
            onChange={(e) => setEnvFilter(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium"
          >
            <option value="ALL">All Environments</option>
            {envsList.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </select>

          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium"
          >
            <option value="ALL">All Teams</option>
            {teamsList.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-100">
            <button
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                viewMode === 'cards' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Table className="w-3.5 h-3.5" /> Table
            </button>
          </div>

          <button
            onClick={() => {
              setSearch('');
              setCategoryFilter('ALL');
              setEnvFilter('ALL');
              setTeamFilter('ALL');
            }}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            title="Reset filters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Cards View */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredLinks.map((link) => (
            <div
              key={link._id}
              className={`bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-3 ${
                link.isPinned ? 'border-emerald-300' : 'border-slate-200'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${getEnvBadge(link.environment)}`}>
                      {link.environment}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                      {link.category}
                    </span>
                    <span className="text-[10px] font-semibold text-blue-700">{link.team}</span>
                  </div>

                  <button
                    onClick={() => onUpdateLink(link._id, { isPinned: !link.isPinned })}
                    title={link.isPinned ? 'Unpin' : 'Pin to Quick Launch'}
                    className={`p-1 rounded-lg ${
                      link.isPinned ? 'bg-emerald-100 text-emerald-700' : 'text-slate-400 hover:text-emerald-600'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-sm text-slate-900 hover:text-blue-600 inline-flex items-center gap-1.5"
                  >
                    {link.title}
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 text-blue-500" />
                  </a>
                  <div className="font-mono text-[11px] text-blue-700 truncate mt-0.5">{link.url}</div>
                </div>

                {link.description && (
                  <p className="text-xs text-slate-600 leading-snug">{link.description}</p>
                )}

                {(link.tags || []).length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {link.tags.map((t) => (
                      <span
                        key={t}
                        className="px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200 text-[10px] text-slate-500"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
                  >
                    Open <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    onClick={() => handleCopyUrl(link)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    {copiedId === link._id ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy URL
                      </>
                    )}
                  </button>
                </div>

                <div className="inline-flex items-center gap-1">
                  <button
                    onClick={() => openEditLink(link)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onDeleteLink(link._id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Table View */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-900 text-slate-200 uppercase text-[11px]">
                <tr>
                  <th className="px-3 py-3 text-left">Title & Description</th>
                  <th className="px-3 py-3 text-left">URL</th>
                  <th className="px-3 py-3 text-left">Category</th>
                  <th className="px-3 py-3 text-left">Env</th>
                  <th className="px-3 py-3 text-left">Team</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredLinks.map((link) => (
                  <tr key={link._id} className="hover:bg-slate-50">
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-900">{link.title}</div>
                      {link.description && <div className="text-[11px] text-slate-500">{link.description}</div>}
                    </td>
                    <td className="px-3 py-3 font-mono text-blue-700 max-w-xs truncate">
                      <a href={link.url} target="_blank" rel="noreferrer" className="hover:underline">
                        {link.url}
                      </a>
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-700 whitespace-nowrap">{link.category}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${getEnvBadge(link.environment)}`}>
                        {link.environment}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{link.team}</td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                          title="Open link"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          onClick={() => handleCopyUrl(link)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                          title="Copy URL"
                        >
                          {copiedId === link._id ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => openEditLink(link)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDeleteLink(link._id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filteredLinks.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          <Link2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <div className="font-semibold text-slate-700">No links found</div>
          <p className="text-xs mt-1">Add your frequently used Jira, Grafana, CI/CD, or Runbook URLs.</p>
        </div>
      )}

      {/* Add / Edit Link Modal */}
      {editingLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">{editingLink._id ? 'Edit Link' : 'Add Important URL Link'}</h3>
              <button onClick={() => setEditingLink(null)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLink} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={editingLink.title}
                  onChange={(e) => setEditingLink({ ...editingLink, title: e.target.value })}
                  placeholder="e.g. PROD Grafana Latency Dashboard"
                  className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">URL *</label>
                <input
                  type="text"
                  required
                  value={editingLink.url}
                  onChange={(e) => setEditingLink({ ...editingLink, url: e.target.value })}
                  placeholder="https://..."
                  className="w-full text-xs font-mono rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editingLink.description || ''}
                  onChange={(e) => setEditingLink({ ...editingLink, description: e.target.value })}
                  placeholder="What is this URL used for?"
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <input
                    list="link-categories-datalist"
                    value={editingLink.category || ''}
                    onChange={(e) => setEditingLink({ ...editingLink, category: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                  <datalist id="link-categories-datalist">
                    {categoriesList.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Environment</label>
                  <select
                    value={editingLink.environment}
                    onChange={(e) => setEditingLink({ ...editingLink, environment: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                  >
                    {envsList.map((env) => (
                      <option key={env} value={env}>{env}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Team</label>
                  <select
                    value={editingLink.team}
                    onChange={(e) => setEditingLink({ ...editingLink, team: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                  >
                    {teamsList.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={editingLink.tagsText || ''}
                    onChange={(e) => setEditingLink({ ...editingLink, tagsText: e.target.value })}
                    placeholder="jira, prod, alerts"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={Boolean(editingLink.isPinned)}
                    onChange={(e) => setEditingLink({ ...editingLink, isPinned: e.target.checked })}
                    className="rounded text-emerald-600 w-4 h-4"
                  />
                  Pin to Quick-Launch Bar
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingLink(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                >
                  {editingLink._id ? 'Save Link' : 'Add Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
