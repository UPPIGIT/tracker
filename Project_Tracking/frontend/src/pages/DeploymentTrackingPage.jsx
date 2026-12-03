import React, { useState, useMemo } from 'react';
import Papa from 'papaparse';
import {
  Rocket,
  Plus,
  Search,
  Download,
  Upload,
  Calendar,
  Clock,
  CheckSquare,
  Square,
  ShieldCheck,
  AlertTriangle,
  Edit3,
  Trash2,
  X,
  Server,
  Mail,
  LayoutGrid,
  Table,
  RotateCcw,
  Sliders
} from 'lucide-react';
import { downloadCsv } from '../utils/csvHelper';

export default function DeploymentTrackingPage({
  deployments,
  workItems,
  config,
  onCreateDeployment,
  onUpdateDeployment,
  onDeleteDeployment,
  onBulkImportDeployments,
  onOpenEmailStudio
}) {
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [envFilter, setEnvFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [ownerFilter, setOwnerFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('table'); // Default or toggle between 'table' | 'cards'
  const [selectedDepIds, setSelectedDepIds] = useState([]);
  const [editingDep, setEditingDep] = useState(null);
  const [customizingGatesDepId, setCustomizingGatesDepId] = useState(null);

  // Master Readiness Checklist maintained in one place (Settings -> Dynamic Prod Deployment Readiness Gates)
  const masterChecklistConfig = useMemo(
    () =>
      config?.deploymentChecklistItems || [
        { key: 'codeFreeze', label: 'Code Freeze & PR Merged' },
        { key: 'qaSignOff', label: 'QA Sign-off Completed' },
        { key: 'baSignOff', label: 'BA / Product Sign-off' },
        { key: 'cabApproved', label: 'CAB / Change Ticket Approved' },
        { key: 'rollbackPlan', label: 'Rollback Plan Verified' },
        { key: 'monitoringReady', label: 'Runbook & Alerts Ready' }
      ],
    [config]
  );

  // Get only the required checklist items selected for a specific CHG / Deployment
  const getRequiredGatesForDeployment = (dep) => {
    const reqKeys = dep.requiredChecklistKeys;
    if (Array.isArray(reqKeys) && reqKeys.length > 0) {
      const filtered = masterChecklistConfig.filter((c) => reqKeys.includes(c.key));
      if (filtered.length > 0) return filtered;
    }
    return masterChecklistConfig;
  };

  // Extract unified Owner(s) list for a deployment
  const getDeploymentOwners = (dep) => {
    const list = [
      dep.owners?.devLead,
      dep.owners?.qaLead,
      dep.owners?.baOwner,
      dep.owners?.releaseManager
    ]
      .map((x) => String(x || '').trim())
      .filter((x) => x && x.toLowerCase() !== 'tech lead');
    return Array.from(new Set(list));
  };

  const teamsList = useMemo(() => {
    const set = new Set((config?.teams || []).map((t) => t.name));
    deployments.forEach((d) => d.team && set.add(d.team));
    return Array.from(set);
  }, [config, deployments]);

  const envsList = useMemo(() => {
    const set = new Set((config?.deploymentEnvironments || []).map((e) => e.name));
    deployments.forEach((d) => d.environment && set.add(d.environment));
    return Array.from(set);
  }, [config, deployments]);

  const statusesList = useMemo(() => {
    const set = new Set((config?.deploymentStatuses || []).map((s) => s.name));
    deployments.forEach((d) => d.status && set.add(d.status));
    return Array.from(set);
  }, [config, deployments]);

  const allPeopleList = useMemo(() => {
    const set = new Set();
    (config?.teams || []).forEach((t) => (t.members || []).forEach((m) => m.name && set.add(m.name)));
    deployments.forEach((d) => getDeploymentOwners(d).forEach((o) => set.add(o)));
    return Array.from(set);
  }, [config, deployments]);

  const filteredDeployments = useMemo(() => {
    return deployments.filter((d) => {
      if (teamFilter !== 'ALL' && d.team !== teamFilter) return false;
      if (envFilter !== 'ALL' && d.environment !== envFilter) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;

      if (ownerFilter !== 'ALL') {
        const owners = getDeploymentOwners(d).map((o) => o.toLowerCase());
        if (!owners.includes(ownerFilter.toLowerCase())) return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          d.deploymentId,
          d.releaseVersion,
          d.title,
          d.changeTicketId,
          d.releaseNotes,
          d.risksAndDependencies,
          d.rollbackPlanDetails,
          ...getDeploymentOwners(d),
          ...(d.servicesImpacted || []),
          ...(d.linkedItemIds || [])
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deployments, teamFilter, envFilter, statusFilter, ownerFilter, search]);

  const resetFilters = () => {
    setSearch('');
    setTeamFilter('ALL');
    setEnvFilter('ALL');
    setStatusFilter('ALL');
    setOwnerFilter('ALL');
  };

  // Toggle whether a required gate is completed (Checked / Unchecked)
  const toggleChecklistItem = async (dep, key) => {
    const currentMap = dep.checklist || {};
    const updatedChecklist = { ...currentMap, [key]: !currentMap[key] };
    await onUpdateDeployment(dep._id, { checklist: updatedChecklist });
  };

  // Toggle whether a master gate is REQUIRED for this specific CHG / Deployment
  const toggleRequiredGateOnDeployment = async (dep, key) => {
    const currentReq =
      Array.isArray(dep.requiredChecklistKeys) && dep.requiredChecklistKeys.length > 0
        ? [...dep.requiredChecklistKeys]
        : masterChecklistConfig.map((c) => c.key);

    const exists = currentReq.includes(key);
    const nextReq = exists ? currentReq.filter((k) => k !== key) : [...currentReq, key];
    if (nextReq.length === 0) return; // Keep at least 1 required gate
    await onUpdateDeployment(dep._id, { requiredChecklistKeys: nextReq });
  };

  // Send Separate Email for a Single Deployment (Ask Owner(s) for Readiness Updates)
  const handleEmailSingleDeployment = (dep) => {
    const owners = getDeploymentOwners(dep);
    onOpenEmailStudio({
      mode: 'deployments',
      owners,
      deploymentIds: [dep._id],
      subject: `[Prod Deployment Readiness Update] ${dep.releaseVersion} (${dep.changeTicketId || dep.team}) — Scheduled ${dep.scheduledDate}`
    });
  };

  // Send Separate Email for Selected or All Filtered Deployments
  const handleEmailFilteredOrSelectedDeployments = () => {
    const targetDeps =
      selectedDepIds.length > 0
        ? deployments.filter((d) => selectedDepIds.includes(d._id))
        : filteredDeployments;

    const ownerSet = new Set();
    targetDeps.forEach((d) => getDeploymentOwners(d).forEach((o) => ownerSet.add(o)));

    onOpenEmailStudio({
      mode: 'deployments',
      owners: Array.from(ownerSet),
      deploymentIds: targetDeps.map((d) => d._id),
      team: teamFilter
    });
  };

  const handleExportDeploymentsCsv = () => {
    const rows = filteredDeployments.map((d) => {
      const reqGates = getRequiredGatesForDeployment(d);
      const cl = d.checklist || {};
      const readinessSummary = reqGates
        .map((g) => `${g.label}: ${cl[g.key] ? 'Done' : 'Pending'}`)
        .join(' | ');

      return {
        deploymentId: d.deploymentId,
        releaseVersion: d.releaseVersion,
        changeTicketId: d.changeTicketId || '',
        title: d.title,
        team: d.team,
        environment: d.environment,
        status: d.status,
        scheduledDate: d.scheduledDate,
        deploymentWindow: d.deploymentWindow,
        servicesImpacted: (d.servicesImpacted || []).join(', '),
        linkedItemIds: (d.linkedItemIds || []).join(', '),
        devLead: d.owners?.devLead || '',
        qaLead: d.owners?.qaLead || '',
        baOwner: d.owners?.baOwner || '',
        releaseManager: d.owners?.releaseManager || '',
        requiredReadinessGates: readinessSummary,
        releaseNotes: d.releaseNotes || '',
        risksAndDependencies: d.risksAndDependencies || '',
        rollbackPlanDetails: d.rollbackPlanDetails || ''
      };
    });
    const today = new Date().toISOString().split('T')[0];
    downloadCsv(rows, `deployments_schedule_${today}.csv`);
  };

  const handleDownloadSampleDeploymentCsv = () => {
    const sample = [
      {
        deploymentId: 'DEP-2026-12A',
        releaseVersion: 'R2026.12.0',
        title: 'Multi-Currency Settlement & Fraud Circuit Breaker Prod Rollout',
        team: 'Payments & Checkout',
        environment: 'PROD',
        status: 'Planned',
        scheduledDate: '2026-11-25',
        deploymentWindow: '22:30 - 00:30 IST',
        changeTicketId: 'CHG0095102',
        servicesImpacted: 'settlement-engine, fraud-scoring-api',
        linkedItemIds: 'ST-2011, ADHOC-401',
        devLead: 'Vikram Singh',
        qaLead: 'Karthik S',
        baOwner: 'Meera Joshi',
        releaseNotes: 'Deploys real-time fraud scoring circuit breaker and timezone batch fix.',
        risksAndDependencies: 'Verify partner webhook timeout config before rollout.',
        rollbackPlanDetails: 'Revert helm release to previous tag.'
      }
    ];
    downloadCsv(sample, 'sample_deployments_import.csv');
  };

  const handleImportDeploymentsCsv = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        if (results.data?.length) {
          await onBulkImportDeployments(results.data);
        }
      }
    });
    e.target.value = '';
  };

  const openNewDeploymentModal = () => {
    const defaultChecklist = {};
    const allKeys = [];
    masterChecklistConfig.forEach((c) => {
      defaultChecklist[c.key] = false;
      allKeys.push(c.key);
    });

    setEditingDep({
      deploymentId: `DEP-${Math.floor(1000 + Math.random() * 9000)}`,
      releaseVersion: 'R2026.11.4',
      title: '',
      team: teamsList[0] || 'Core Platform',
      environment: 'PROD',
      status: 'Planned',
      scheduledDate: new Date().toISOString().split('T')[0],
      deploymentWindow: '22:00 - 23:30 IST',
      servicesImpactedText: '',
      linkedItemIdsText: '',
      owners: { devLead: '', qaLead: '', baOwner: '', releaseManager: 'Tech Lead' },
      requiredChecklistKeys: allKeys,
      checklist: defaultChecklist,
      changeTicketId: '',
      releaseNotes: '',
      risksAndDependencies: '',
      rollbackPlanDetails: ''
    });
  };

  const openEditDeploymentModal = (dep) => {
    const reqKeys =
      Array.isArray(dep.requiredChecklistKeys) && dep.requiredChecklistKeys.length > 0
        ? [...dep.requiredChecklistKeys]
        : masterChecklistConfig.map((c) => c.key);

    setEditingDep({
      ...dep,
      servicesImpactedText: (dep.servicesImpacted || []).join(', '),
      linkedItemIdsText: (dep.linkedItemIds || []).join(', '),
      owners: { ...(dep.owners || {}) },
      requiredChecklistKeys: reqKeys,
      checklist: { ...(dep.checklist || {}) }
    });
  };

  const toggleRequiredKeyInModal = (key) => {
    if (!editingDep) return;
    const current = editingDep.requiredChecklistKeys || [];
    const exists = current.includes(key);
    const next = exists ? current.filter((k) => k !== key) : [...current, key];
    setEditingDep({ ...editingDep, requiredChecklistKeys: next });
  };

  const handleSaveDeployment = async (e) => {
    e.preventDefault();
    const payload = {
      ...editingDep,
      servicesImpacted: String(editingDep.servicesImpactedText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      linkedItemIds: String(editingDep.linkedItemIdsText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    };
    delete payload.servicesImpactedText;
    delete payload.linkedItemIdsText;

    if (editingDep._id) {
      await onUpdateDeployment(editingDep._id, payload);
    } else {
      await onCreateDeployment(payload);
    }
    setEditingDep(null);
  };

  const toggleSelectDep = (id) => {
    setSelectedDepIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllDeps = (checked) => {
    if (checked) {
      setSelectedDepIds(filteredDeployments.map((d) => d._id));
    } else {
      setSelectedDepIds([]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-2xl border-l-4 border-l-rose-500 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 shrink-0">
            <Rocket className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              Upcoming Production & Release Deployment Tracker
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Select dynamic Readiness Gates per CHG from your master list • Complete Table & Card views • Ask Owners for updates via Email
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openNewDeploymentModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add / Schedule Deployment
          </button>

          <button
            onClick={handleEmailFilteredOrSelectedDeployments}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold shadow-sm transition"
          >
            <Mail className="w-3.5 h-3.5" />
            {selectedDepIds.length > 0
              ? `Email Selected (${selectedDepIds.length})`
              : 'Send Deployment Email'}
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer transition">
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            Import CSV
            <input type="file" accept=".csv" onChange={handleImportDeploymentsCsv} className="hidden" />
          </label>

          <button
            onClick={handleExportDeploymentsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export ({filteredDeployments.length})
          </button>

          <button
            onClick={handleDownloadSampleDeploymentCsv}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold"
            title="Download Sample Deployment CSV"
          >
            Sample CSV
          </button>
        </div>
      </div>

      {/* Deployment KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          {
            label: 'Total Deployments',
            value: filteredDeployments.length,
            sub: 'Tracked releases',
            color: 'border-l-4 border-l-slate-800'
          },
          {
            label: 'PROD Releases',
            value: filteredDeployments.filter((d) => d.environment === 'PROD').length,
            sub: 'Production environment',
            color: 'border-l-4 border-l-rose-600'
          },
          {
            label: 'Planned / Pending Gates',
            value: filteredDeployments.filter((d) => d.status === 'Planned' || d.status.includes('Hold')).length,
            sub: 'Needs sign-off updates',
            color: 'border-l-4 border-l-amber-500'
          },
          {
            label: 'Ready / Approved',
            value: filteredDeployments.filter((d) => /ready|approved/i.test(d.status)).length,
            sub: 'All gates passed',
            color: 'border-l-4 border-l-blue-600'
          },
          {
            label: 'Completed',
            value: filteredDeployments.filter((d) => d.status === 'Completed').length,
            sub: 'Successfully deployed',
            color: 'border-l-4 border-l-emerald-600'
          }
        ].map((stat) => (
          <div key={stat.label} className={`bg-white rounded-xl p-3.5 border border-slate-200 shadow-sm ${stat.color}`}>
            <div className="text-xs font-semibold text-slate-500">{stat.label}</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-0.5">{stat.value}</div>
            <div className="text-[11px] text-slate-400">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Filters, Search & View Mode Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Release, CHG Ticket, Owner, Service, Notes, Rollback..."
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-300"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Table vs Cards View Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-100">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Table className="w-3.5 h-3.5" /> Full Table View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === 'cards' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Cards View
              </button>
            </div>

            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Team</label>
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium"
            >
              <option value="ALL">All Teams</option>
              {teamsList.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Environment</label>
            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium"
            >
              <option value="ALL">All Environments</option>
              {envsList.map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Deployment Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium"
            >
              <option value="ALL">All Statuses</option>
              {statusesList.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Deployment Owner (Dev / QA / BA)
            </label>
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium"
            >
              <option value="ALL">All Owners</option>
              {allPeopleList.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* VIEW 1: COMPLETE TABLE VIEW (SHOWS EVERY SINGLE DEPLOYMENT FIELD & INTERACTIVE DYNAMIC GATES) */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="px-3 py-3 text-left w-8">
                    <input
                      type="checkbox"
                      checked={filteredDeployments.length > 0 && selectedDepIds.length === filteredDeployments.length}
                      onChange={(e) => toggleSelectAllDeps(e.target.checked)}
                      className="rounded border-slate-600"
                    />
                  </th>
                  <th className="px-3 py-3 text-left">Release / CHG Ticket / ID</th>
                  <th className="px-3 py-3 text-left">Env & Team</th>
                  <th className="px-3 py-3 text-left min-w-[230px]">Title, Services & Linked Stories</th>
                  <th className="px-3 py-3 text-left">Schedule Window</th>
                  <th className="px-3 py-3 text-left min-w-[175px]">Owners (Dev / QA / BA / RM)</th>
                  <th className="px-3 py-3 text-left min-w-[260px]">
                    Required Readiness Gates (Click to Toggle / Customize per CHG)
                  </th>
                  <th className="px-3 py-3 text-left min-w-[250px]">
                    Release Notes, Risks & Rollback Plan
                  </th>
                  <th className="px-3 py-3 text-left">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredDeployments.map((dep) => {
                  const cl = dep.checklist || {};
                  const requiredGates = getRequiredGatesForDeployment(dep);
                  const completedGates = requiredGates.filter((c) => cl[c.key]).length;
                  const readinessPct = Math.round((completedGates / Math.max(requiredGates.length, 1)) * 100);
                  const isCustomizing = customizingGatesDepId === dep._id;

                  return (
                    <tr key={dep._id} className="hover:bg-slate-50/90 transition align-top">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selectedDepIds.includes(dep._id)}
                          onChange={() => toggleSelectDep(dep._id)}
                          className="rounded border-slate-300"
                        />
                      </td>

                      {/* Release, CHG Ticket & Deployment ID */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono font-extrabold text-blue-700 text-xs">
                          {dep.releaseVersion}
                        </div>
                        {dep.changeTicketId ? (
                          <div className="mt-1 inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono font-bold text-[11px] text-slate-800">
                            {dep.changeTicketId}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 italic mt-0.5">No CHG Ticket</div>
                        )}
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          ID: {dep.deploymentId}
                        </div>
                      </td>

                      {/* Environment & Team */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                            dep.environment === 'PROD' ? 'bg-red-600 text-white' : 'bg-indigo-600 text-white'
                          }`}
                        >
                          {dep.environment}
                        </span>
                        <div className="font-bold text-slate-900 mt-1.5">{dep.team}</div>
                      </td>

                      {/* Title, Impacted Services & Linked Story IDs */}
                      <td className="px-3 py-3">
                        <div className="font-bold text-slate-900 leading-snug">{dep.title}</div>

                        {/* Impacted Microservices */}
                        <div className="mt-2">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                            Impacted Services:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {(dep.servicesImpacted || []).length > 0 ? (
                              dep.servicesImpacted.map((srv) => (
                                <span
                                  key={srv}
                                  className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px]"
                                >
                                  {srv}
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </div>
                        </div>

                        {/* Linked Stories / Ad-hoc IDs */}
                        <div className="mt-1.5">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                            Linked Stories / Ad-hoc:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {(dep.linkedItemIds || []).length > 0 ? (
                              dep.linkedItemIds.map((id) => (
                                <span
                                  key={id}
                                  className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 font-mono font-bold text-[10px]"
                                >
                                  {id}
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Schedule Date & Time Window */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-bold text-slate-900 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-rose-600" />
                          {dep.scheduledDate}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
                          <Clock className="w-3 h-3" />
                          {dep.deploymentWindow}
                        </div>
                      </td>

                      {/* All 4 Owners (Dev, QA, BA, Release Manager) */}
                      <td className="px-3 py-3 text-[11px] space-y-1 whitespace-nowrap">
                        <div>
                          <span className="font-bold text-blue-700 inline-block w-9">Dev:</span>{' '}
                          <span className="font-semibold text-slate-800">{dep.owners?.devLead || '—'}</span>
                        </div>
                        <div>
                          <span className="font-bold text-purple-700 inline-block w-9">QA:</span>{' '}
                          <span className="font-semibold text-slate-800">{dep.owners?.qaLead || '—'}</span>
                        </div>
                        <div>
                          <span className="font-bold text-emerald-700 inline-block w-9">BA:</span>{' '}
                          <span className="font-semibold text-slate-800">{dep.owners?.baOwner || '—'}</span>
                        </div>
                        <div>
                          <span className="font-bold text-slate-500 inline-block w-9">RM:</span>{' '}
                          <span className="text-slate-700">{dep.owners?.releaseManager || 'Tech Lead'}</span>
                        </div>
                      </td>

                      {/* Dynamic Per-CHG Required Readiness Gates */}
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              readinessPct === 100
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {completedGates}/{requiredGates.length} Ready ({readinessPct}%)
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              setCustomizingGatesDepId(isCustomizing ? null : dep._id)
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline"
                            title="Select which readiness items are required for this CHG"
                          >
                            <Sliders className="w-3 h-3" />
                            {isCustomizing ? 'Done Selecting' : 'Select Required'}
                          </button>
                        </div>

                        {/* Inline Popover to Select Which Gates Are Required for This Specific CHG */}
                        {isCustomizing ? (
                          <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1">
                            <div className="text-[10px] font-bold text-blue-900 mb-1">
                              Check which gates are required for {dep.changeTicketId || dep.releaseVersion}:
                            </div>
                            {masterChecklistConfig.map((gate) => {
                              const isReq = requiredGates.some((rg) => rg.key === gate.key);
                              return (
                                <label
                                  key={gate.key}
                                  className="flex items-center gap-1.5 text-[11px] font-medium text-slate-800 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={isReq}
                                    onChange={() => toggleRequiredGateOnDeployment(dep, gate.key)}
                                    className="rounded text-blue-600 w-3.5 h-3.5"
                                  />
                                  <span>{gate.label}</span>
                                </label>
                              );
                            })}
                          </div>
                        ) : (
                          /* Interactive Clickable Badges for Only the Required Gates of this CHG */
                          <div className="flex flex-wrap gap-1">
                            {requiredGates.map((gate) => {
                              const checked = Boolean(cl[gate.key]);
                              return (
                                <button
                                  key={gate.key}
                                  type="button"
                                  onClick={() => toggleChecklistItem(dep, gate.key)}
                                  title="Click to toggle Completed / Pending"
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition ${
                                    checked
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                  }`}
                                >
                                  {checked ? (
                                    <CheckSquare className="w-3 h-3 text-emerald-600 shrink-0" />
                                  ) : (
                                    <Square className="w-3 h-3 text-slate-400 shrink-0" />
                                  )}
                                  <span>{gate.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      {/* Release Notes, Risks/Dependencies & Rollback Plan */}
                      <td className="px-3 py-3 text-[11px] space-y-1.5">
                        <div>
                          <span className="font-bold text-slate-700">Scope / Notes: </span>
                          <span className="text-slate-600">{dep.releaseNotes || '—'}</span>
                        </div>
                        {dep.risksAndDependencies && (
                          <div className="p-1.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
                            <strong className="font-bold">Risks / Pre-steps: </strong>
                            {dep.risksAndDependencies}
                          </div>
                        )}
                        {dep.rollbackPlanDetails && (
                          <div className="p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-700">
                            <strong className="font-bold text-slate-800">Rollback Plan: </strong>
                            {dep.rollbackPlanDetails}
                          </div>
                        )}
                      </td>

                      {/* Status Selector */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <select
                          value={dep.status}
                          onChange={(e) => onUpdateDeployment(dep._id, { status: e.target.value })}
                          className="text-xs font-bold rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white cursor-pointer"
                        >
                          {statusesList.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </td>

                      {/* Actions */}
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1.5">
                          <button
                            onClick={() => handleEmailSingleDeployment(dep)}
                            title="Send email to Owner(s) asking for readiness update"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm"
                          >
                            <Mail className="w-3 h-3" /> Ask Owner
                          </button>
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openEditDeploymentModal(dep)}
                              title="Edit deployment & select required readiness gates"
                              className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => onDeleteDeployment(dep._id)}
                              title="Delete deployment"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: DEPLOYMENT CARDS WITH DYNAMIC PER-CHG READINESS CHECKLISTS */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredDeployments.map((dep) => {
            const cl = dep.checklist || {};
            const requiredGates = getRequiredGatesForDeployment(dep);
            const completedGates = requiredGates.filter((c) => cl[c.key]).length;
            const readinessPct = Math.round((completedGates / Math.max(requiredGates.length, 1)) * 100);
            const isProd = dep.environment === 'PROD';
            const owners = getDeploymentOwners(dep);
            const isCustomizing = customizingGatesDepId === dep._id;

            return (
              <div
                key={dep._id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {/* Card Top Strip */}
                  <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedDepIds.includes(dep._id)}
                        onChange={() => toggleSelectDep(dep._id)}
                        className="rounded border-slate-600"
                        title="Select for multi-deployment email"
                      />
                      <span
                        className={`px-2.5 py-0.5 rounded text-[11px] font-extrabold uppercase tracking-wider ${
                          isProd ? 'bg-red-600 text-white' : 'bg-indigo-600 text-white'
                        }`}
                      >
                        {dep.environment}
                      </span>
                      <span className="font-mono font-bold text-sm text-blue-300">{dep.releaseVersion}</span>
                      {dep.changeTicketId && (
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
                          {dep.changeTicketId}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEmailSingleDeployment(dep)}
                        title={`Email ${owners.join(', ') || 'Owners'} for deployment readiness update`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Ask Owner(s) for Update
                      </button>

                      <select
                        value={dep.status}
                        onChange={(e) => onUpdateDeployment(dep._id, { status: e.target.value })}
                        className="text-xs font-bold rounded-lg bg-slate-800 text-white border border-slate-700 px-2.5 py-1 cursor-pointer"
                      >
                        {statusesList.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => openEditDeploymentModal(dep)}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
                        title="Edit deployment"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteDeployment(dep._id)}
                        className="p-1.5 rounded-lg hover:bg-red-900/50 text-slate-400 hover:text-red-300"
                        title="Delete deployment"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Main Body */}
                  <div className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-blue-600 uppercase">
                          {dep.team} • ID: {dep.deploymentId}
                        </span>
                        <h3 className="text-base font-bold text-slate-900">{dep.title}</h3>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-right shrink-0">
                        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5 justify-end">
                          <Calendar className="w-3.5 h-3.5 text-rose-600" />
                          {dep.scheduledDate}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 justify-end mt-0.5">
                          <Clock className="w-3 h-3" />
                          {dep.deploymentWindow}
                        </div>
                      </div>
                    </div>

                    {/* Services & Linked Stories */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1 flex items-center gap-1">
                          <Server className="w-3 h-3 text-slate-500" /> Impacted Microservices / Components
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {(dep.servicesImpacted || []).length > 0 ? (
                            dep.servicesImpacted.map((srv) => (
                              <span
                                key={srv}
                                className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-mono text-[11px]"
                              >
                                {srv}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400">None listed</span>
                          )}
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                          Linked Sprint Stories / Ad-hoc IDs
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {(dep.linkedItemIds || []).length > 0 ? (
                            dep.linkedItemIds.map((id) => (
                              <span
                                key={id}
                                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 font-mono font-bold text-[11px]"
                              >
                                {id}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400">No linked story IDs</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Interactive Sign-off & Readiness Gates (Dynamic per CHG) */}
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          Required Readiness Gates for this CHG ({requiredGates.length} selected)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCustomizingGatesDepId(isCustomizing ? null : dep._id)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline"
                          >
                            <Sliders className="w-3 h-3" />
                            {isCustomizing ? 'Done' : 'Customize Required Gates'}
                          </button>
                          <span
                            className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${
                              readinessPct === 100
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {completedGates}/{requiredGates.length} ({readinessPct}%)
                          </span>
                        </div>
                      </div>

                      {isCustomizing && (
                        <div className="mb-3 p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                          <div className="text-[11px] font-bold text-blue-900 mb-1.5">
                            Select which readiness gates from the master list apply to {dep.changeTicketId || dep.releaseVersion}:
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {masterChecklistConfig.map((gate) => {
                              const isReq = requiredGates.some((rg) => rg.key === gate.key);
                              return (
                                <label
                                  key={gate.key}
                                  className="flex items-center gap-1.5 text-xs font-medium text-slate-800 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={isReq}
                                    onChange={() => toggleRequiredGateOnDeployment(dep, gate.key)}
                                    className="rounded text-blue-600 w-3.5 h-3.5"
                                  />
                                  <span className="truncate">{gate.label}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {requiredGates.map((gate) => {
                          const checked = Boolean(cl[gate.key]);
                          return (
                            <button
                              key={gate.key}
                              type="button"
                              onClick={() => toggleChecklistItem(dep, gate.key)}
                              className={`flex items-center gap-2 p-2 rounded-lg border text-left text-xs font-medium transition ${
                                checked
                                  ? 'bg-emerald-50/90 border-emerald-300 text-emerald-900'
                                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {checked ? (
                                <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                              <span className="truncate">{gate.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Owners & Notes */}
                    <div className="text-xs space-y-1.5 text-slate-600">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/70">
                        <div className="flex flex-wrap gap-x-4 gap-y-1">
                          <span>
                            <strong className="text-blue-700">Dev Owner:</strong> {dep.owners?.devLead || '—'}
                          </span>
                          <span>
                            <strong className="text-purple-700">QA Owner:</strong> {dep.owners?.qaLead || '—'}
                          </span>
                          <span>
                            <strong className="text-emerald-700">BA Owner:</strong> {dep.owners?.baOwner || '—'}
                          </span>
                          <span>
                            <strong className="text-slate-700">RM:</strong> {dep.owners?.releaseManager || 'Tech Lead'}
                          </span>
                        </div>
                      </div>

                      {dep.releaseNotes && (
                        <div>
                          <strong className="text-slate-800">Release Scope / Update:</strong> {dep.releaseNotes}
                        </div>
                      )}
                      {dep.risksAndDependencies && (
                        <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>Risks / Pre-steps:</strong> {dep.risksAndDependencies}
                          </span>
                        </div>
                      )}
                      {dep.rollbackPlanDetails && (
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                          <strong className="text-slate-800">Rollback Plan:</strong> {dep.rollbackPlanDetails}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filteredDeployments.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          <Rocket className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <div className="font-semibold text-slate-700">No deployments match your filter</div>
          <p className="text-xs mt-1">Click "Add / Schedule Deployment" or clear your filters.</p>
        </div>
      )}

      {/* Add / Edit Deployment Modal (Includes Dynamic Selection of Required Readiness Gates for this CHG) */}
      {editingDep && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingDep._id ? `Edit Deployment (${editingDep.releaseVersion})` : 'Schedule New Prod Deployment'}
              </h3>
              <button onClick={() => setEditingDep(null)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDeployment} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Release Version *</label>
                  <input
                    type="text"
                    required
                    value={editingDep.releaseVersion}
                    onChange={(e) => setEditingDep({ ...editingDep, releaseVersion: e.target.value })}
                    placeholder="e.g. R2026.11.2"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Environment</label>
                  <select
                    value={editingDep.environment}
                    onChange={(e) => setEditingDep({ ...editingDep, environment: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {envsList.map((env) => (
                      <option key={env} value={env}>{env}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Change Ticket (CAB / CHG)</label>
                  <input
                    type="text"
                    value={editingDep.changeTicketId || ''}
                    onChange={(e) => setEditingDep({ ...editingDep, changeTicketId: e.target.value })}
                    placeholder="e.g. CHG0094120"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Deployment Title / Summary *</label>
                <input
                  type="text"
                  required
                  value={editingDep.title}
                  onChange={(e) => setEditingDep({ ...editingDep, title: e.target.value })}
                  placeholder="e.g. Payments Settlement Queue & Auth Token Refresh Rollout"
                  className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Team</label>
                  <input
                    list="dep-teams-datalist"
                    value={editingDep.team}
                    onChange={(e) => setEditingDep({ ...editingDep, team: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  />
                  <datalist id="dep-teams-datalist">
                    {teamsList.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={editingDep.status}
                    onChange={(e) => setEditingDep({ ...editingDep, status: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {statusesList.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Scheduled Date *</label>
                  <input
                    type="date"
                    required
                    value={editingDep.scheduledDate}
                    onChange={(e) => setEditingDep({ ...editingDep, scheduledDate: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Time Window</label>
                  <input
                    type="text"
                    value={editingDep.deploymentWindow}
                    onChange={(e) => setEditingDep({ ...editingDep, deploymentWindow: e.target.value })}
                    placeholder="22:00 - 23:30 IST"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Impacted Services (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={editingDep.servicesImpactedText || ''}
                    onChange={(e) => setEditingDep({ ...editingDep, servicesImpactedText: e.target.value })}
                    placeholder="auth-service, api-gateway, settlement-worker"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Linked Story / Ad-hoc IDs (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={editingDep.linkedItemIdsText || ''}
                    onChange={(e) => setEditingDep({ ...editingDep, linkedItemIdsText: e.target.value })}
                    placeholder="ST-1041, ADHOC-212"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              {/* Dynamic Required Readiness Gates Selector per CHG */}
              <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-blue-600" />
                      Select Which Readiness Gates Are Required for This CHG
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Master list is maintained in Settings. Uncheck any gate that is not applicable to this deployment.
                    </p>
                  </div>
                  <div className="flex gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingDep({
                          ...editingDep,
                          requiredChecklistKeys: masterChecklistConfig.map((c) => c.key)
                        })
                      }
                      className="text-blue-600 hover:underline"
                    >
                      Select All
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {masterChecklistConfig.map((gate) => {
                    const isRequired = (editingDep.requiredChecklistKeys || []).includes(gate.key);
                    return (
                      <label
                        key={gate.key}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                          isRequired
                            ? 'bg-white border-blue-400 font-bold text-blue-950 shadow-sm'
                            : 'bg-slate-100/70 border-slate-200 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isRequired}
                          onChange={() => toggleRequiredKeyInModal(gate.key)}
                          className="rounded text-blue-600 w-3.5 h-3.5"
                        />
                        <span className="truncate">{gate.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Point of Contact Owners */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-bold text-blue-700 mb-1">Dev Owner / POC</label>
                  <input
                    type="text"
                    list="dep-owners-datalist"
                    value={editingDep.owners?.devLead || ''}
                    onChange={(e) =>
                      setEditingDep({ ...editingDep, owners: { ...editingDep.owners, devLead: e.target.value } })
                    }
                    placeholder="Dev owner"
                    className="w-full text-xs rounded border border-slate-300 px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-purple-700 mb-1">QA Sign-off Owner</label>
                  <input
                    type="text"
                    list="dep-owners-datalist"
                    value={editingDep.owners?.qaLead || ''}
                    onChange={(e) =>
                      setEditingDep({ ...editingDep, owners: { ...editingDep.owners, qaLead: e.target.value } })
                    }
                    placeholder="QA owner"
                    className="w-full text-xs rounded border border-slate-300 px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-emerald-700 mb-1">BA Sign-off Owner</label>
                  <input
                    type="text"
                    list="dep-owners-datalist"
                    value={editingDep.owners?.baOwner || ''}
                    onChange={(e) =>
                      setEditingDep({ ...editingDep, owners: { ...editingDep.owners, baOwner: e.target.value } })
                    }
                    placeholder="BA owner"
                    className="w-full text-xs rounded border border-slate-300 px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Release Manager</label>
                  <input
                    type="text"
                    list="dep-owners-datalist"
                    value={editingDep.owners?.releaseManager || ''}
                    onChange={(e) =>
                      setEditingDep({ ...editingDep, owners: { ...editingDep.owners, releaseManager: e.target.value } })
                    }
                    placeholder="Release Manager"
                    className="w-full text-xs rounded border border-slate-300 px-2.5 py-1.5 bg-white"
                  />
                </div>
                <datalist id="dep-owners-datalist">
                  {allPeopleList.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Release Notes / Readiness Update</label>
                <textarea
                  rows={2}
                  value={editingDep.releaseNotes || ''}
                  onChange={(e) => setEditingDep({ ...editingDep, releaseNotes: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-300 p-2"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-amber-800 mb-1">Risks / Pre-deployment Steps</label>
                  <textarea
                    rows={2}
                    value={editingDep.risksAndDependencies || ''}
                    onChange={(e) => setEditingDep({ ...editingDep, risksAndDependencies: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 p-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Rollback Plan</label>
                  <textarea
                    rows={2}
                    value={editingDep.rollbackPlanDetails || ''}
                    onChange={(e) => setEditingDep({ ...editingDep, rollbackPlanDetails: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 p-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingDep(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm"
                >
                  {editingDep._id ? 'Save Deployment' : 'Create Deployment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
