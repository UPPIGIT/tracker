import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Upload,
  Download,
  Trash2,
  Edit3,
  AlertOctagon,
  Clock,
  Layers,
  X,
  RotateCcw,
  Mail,
  UserPlus,
  Users,
  History,
  Send,
  Table,
  Columns3,
  Check
} from 'lucide-react';
import { downloadCsv } from '../utils/csvHelper';
import CsvImportModal from '../components/CsvImportModal';
import ProjectTechNotesPanel from '../components/ProjectTechNotesPanel';

export default function ProjectTrackingPage({
  workItems,
  config,
  onSaveConfig,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  onBulkDelete,
  onBulkUpdate,
  onBulkImport,
  onOpenEmailStudio
}) {
  const todayStr = new Date().toISOString().split('T')[0];

  // Search & dynamic filter states
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [releaseFilter, setReleaseFilter] = useState('ALL');
  const [sprintFilter, setSprintFilter] = useState('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [workTypeFilter, setWorkTypeFilter] = useState('ALL');
  const [ownerFilter, setOwnerFilter] = useState('ALL');
  const [blockedOnly, setBlockedOnly] = useState(false);

  // Enhancement #1: Daily Standup Focus Mode & History Drawer
  const [standupFocusMode, setStandupFocusMode] = useState(false);
  const [historyItem, setHistoryItem] = useState(null);
  const [newHistoryNote, setNewHistoryNote] = useState('');

  // View Mode (Table vs Kanban Board) & Bulk Sprint Actions
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'kanban'
  const [kanbanGroupBy, setKanbanGroupBy] = useState('state'); // 'state' | 'category'
  const [bulkSprint, setBulkSprint] = useState('');
  const [bulkRelease, setBulkRelease] = useState('');
  const [bulkState, setBulkState] = useState('');
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkApplying, setBulkApplying] = useState(false);

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState([]);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [customOwnerInput, setCustomOwnerInput] = useState('');

  // Helper to get owners array from item (backward-compatible with legacy assignees)
  const getItemOwners = (item) => {
    if (Array.isArray(item.owners) && item.owners.length > 0) {
      return item.owners;
    }
    const legacy = [item.assignees?.dev, item.assignees?.qa, item.assignees?.ba]
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    return Array.from(new Set(legacy));
  };

  const isItemDone = (item) => /done|complete|closed|prod/i.test(String(item.state || ''));
  const isItemOverdue = (item) => Boolean(item.eta && item.eta < todayStr && !isItemDone(item));

  // Dynamic dropdown options from config + existing items
  const teamsList = useMemo(() => {
    const set = new Set((config?.teams || []).map((t) => t.name));
    workItems.forEach((i) => i.team && set.add(i.team));
    return Array.from(set);
  }, [config, workItems]);

  const categoriesList = useMemo(() => {
    const defaults = ['Dev', 'QA', 'BA', 'Others'];
    const set = new Set((config?.categories || []).map((c) => c.name));
    if (set.size === 0) defaults.forEach((d) => set.add(d));
    workItems.forEach((i) => i.category && set.add(i.category));
    return Array.from(set);
  }, [config, workItems]);

  const releasesList = useMemo(() => {
    const set = new Set(config?.releases || []);
    workItems.forEach((i) => i.release && set.add(i.release));
    return Array.from(set);
  }, [config, workItems]);

  const sprintsList = useMemo(() => {
    const set = new Set(config?.sprints || []);
    workItems.forEach((i) => i.sprint && set.add(i.sprint));
    return Array.from(set);
  }, [config, workItems]);

  const statesList = useMemo(() => {
    const set = new Set((config?.states || []).map((s) => s.name));
    workItems.forEach((i) => i.state && set.add(i.state));
    return Array.from(set);
  }, [config, workItems]);

  const prioritiesList = useMemo(() => {
    const set = new Set((config?.priorities || []).map((p) => p.name));
    workItems.forEach((i) => i.priority && set.add(i.priority));
    return Array.from(set);
  }, [config, workItems]);

  const workTypesList = useMemo(() => {
    const set = new Set((config?.workTypes || []).map((w) => w.name));
    workItems.forEach((i) => i.workType && set.add(i.workType));
    return Array.from(set);
  }, [config, workItems]);

  // All roster members + any owner names on items with active item counts
  const allOwnersList = useMemo(() => {
    const map = new Map();
    (config?.teams || []).forEach((t) => {
      (t.members || []).forEach((m) => {
        if (m.name) {
          map.set(m.name, {
            name: m.name,
            role: m.role || 'Member',
            team: t.name,
            email: m.email || '',
            count: 0,
            blockedCount: 0
          });
        }
      });
    });
    workItems.forEach((item) => {
      getItemOwners(item).forEach((o) => {
        if (!map.has(o)) {
          map.set(o, {
            name: o,
            role: item.category || 'Owner',
            team: item.team,
            email: '',
            count: 0,
            blockedCount: 0
          });
        }
        const entry = map.get(o);
        entry.count += 1;
        if (item.isBlocked || /block/i.test(item.state)) {
          entry.blockedCount += 1;
        }
      });
    });
    return Array.from(map.values());
  }, [config, workItems]);

  // Filtered work items
  const filteredItems = useMemo(() => {
    return workItems.filter((item) => {
      const owners = getItemOwners(item);
      const itemCat = item.category || 'Dev';

      if (teamFilter !== 'ALL' && item.team !== teamFilter) return false;
      if (categoryFilter !== 'ALL' && itemCat !== categoryFilter) return false;
      if (releaseFilter !== 'ALL' && item.release !== releaseFilter) return false;
      if (sprintFilter !== 'ALL' && item.sprint !== sprintFilter) return false;
      if (stateFilter !== 'ALL' && item.state !== stateFilter) return false;
      if (priorityFilter !== 'ALL' && item.priority !== priorityFilter) return false;
      if (workTypeFilter !== 'ALL' && item.workType !== workTypeFilter) return false;
      if (blockedOnly && !item.isBlocked && !String(item.state).toLowerCase().includes('block')) return false;

      if (ownerFilter !== 'ALL') {
        if (!owners.some((o) => o.toLowerCase() === ownerFilter.toLowerCase())) {
          return false;
        }
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchId = String(item.externalId || '').toLowerCase().includes(q);
        const matchTitle = String(item.title || '').toLowerCase().includes(q);
        const matchNotes = String(item.dailyNotes || '').toLowerCase().includes(q);
        const matchLeadComments = String(item.leadComments || '').toLowerCase().includes(q);
        const matchTechStack = String(item.techStack || '').toLowerCase().includes(q);
        const matchExtraNotes = String(item.notes || '').toLowerCase().includes(q);
        const matchCategory = String(itemCat).toLowerCase().includes(q);
        const matchOwners = owners.join(' ').toLowerCase().includes(q);
        if (!matchId && !matchTitle && !matchNotes && !matchLeadComments && !matchTechStack && !matchExtraNotes && !matchCategory && !matchOwners) return false;
      }

      return true;
    });
  }, [
    workItems,
    teamFilter,
    categoryFilter,
    releaseFilter,
    sprintFilter,
    stateFilter,
    priorityFilter,
    workTypeFilter,
    ownerFilter,
    blockedOnly,
    search
  ]);

  const resetFilters = () => {
    setSearch('');
    setTeamFilter('ALL');
    setCategoryFilter('ALL');
    setReleaseFilter('ALL');
    setSprintFilter('ALL');
    setStateFilter('ALL');
    setPriorityFilter('ALL');
    setWorkTypeFilter('ALL');
    setOwnerFilter('ALL');
    setBlockedOnly(false);
  };

  // Trigger Email Studio for a single row's Owner(s)
  const handleEmailRowOwners = (item) => {
    const owners = getItemOwners(item);
    onOpenEmailStudio({
      owners,
      itemIds: [item._id]
    });
  };

  // Trigger Email Studio for all selected rows and their Owners
  const handleEmailSelectedOwners = () => {
    const chosenItems = workItems.filter((i) => selectedIds.includes(i._id));
    const ownerSet = new Set();
    chosenItems.forEach((i) => getItemOwners(i).forEach((o) => ownerSet.add(o)));
    onOpenEmailStudio({
      owners: Array.from(ownerSet),
      itemIds: selectedIds
    });
  };

  // Trigger Email Studio for the currently focused Standup Owner
  const handleEmailFocusedOwner = (ownerName) => {
    onOpenEmailStudio({
      owners: [ownerName],
      itemIds: []
    });
  };

  // Export currently filtered items to CSV
  const handleExportCsv = () => {
    const rows = filteredItems.map((i) => ({
      id: i.externalId,
      release: i.release,
      sprint: i.sprint,
      state: i.state,
      priority: i.priority,
      team: i.team,
      category: i.category || 'Dev',
      owners: getItemOwners(i).join(', '),
      title: i.title,
      type: i.workType,
      isBlocked: i.isBlocked ? 'Yes' : 'No',
      blockerReason: i.blockerReason || '',
      eta: i.eta || '',
      techStack: i.techStack || '',
      dailyNotes: i.dailyNotes || '',
      leadComments: i.leadComments || '',
      extraNotes: i.notes || ''
    }));
    downloadCsv(rows, `project_tracking_export_${todayStr}.csv`);
  };

  const getStateBadgeStyle = (stateName) => {
    const found = (config?.states || []).find((s) => s.name.toLowerCase() === String(stateName).toLowerCase());
    const col = found?.color || '#2563eb';
    return {
      backgroundColor: `${col}15`,
      color: col,
      borderColor: `${col}40`
    };
  };

  const getCategoryBadgeStyle = (catName) => {
    const found = (config?.categories || []).find((c) => c.name.toLowerCase() === String(catName).toLowerCase());
    let col = found?.color;
    if (!col) {
      const lower = String(catName || '').toLowerCase();
      if (lower === 'dev') col = '#2563eb';
      else if (lower === 'qa') col = '#7c3aed';
      else if (lower === 'ba') col = '#059669';
      else col = '#d97706';
    }
    return {
      backgroundColor: `${col}15`,
      color: col,
      borderColor: `${col}40`
    };
  };

  const getPriorityBadgeStyle = (prioName) => {
    const found = (config?.priorities || []).find((p) => p.name.toLowerCase() === String(prioName).toLowerCase());
    const col = found?.color || '#475569';
    return { color: col };
  };

  const openNewItemModal = (defaultType = 'Sprint Story') => {
    setCustomOwnerInput('');
    setEditingItem({
      externalId:
        defaultType === 'Ad-hoc Request'
          ? `ADHOC-${Math.floor(100 + Math.random() * 900)}`
          : `ST-${Math.floor(1000 + Math.random() * 9000)}`,
      title: '',
      workType: defaultType,
      category: categoriesList[0] || 'Dev',
      owners: ownerFilter !== 'ALL' ? [ownerFilter] : [],
      team: teamsList[0] || 'Core Platform',
      release: releasesList[0] || 'R2026.11',
      sprint: sprintsList[0] || 'Sprint 42',
      state: 'New',
      priority: 'Medium',
      storyPoints: 3,
      eta: todayStr,
      isBlocked: false,
      blockerReason: '',
      dailyNotes: '',
      leadComments: '',
      techStack: '',
      notes: ''
    });
  };

  const openEditItemModal = (item) => {
    setCustomOwnerInput('');
    setEditingItem({
      ...item,
      category: item.category || 'Dev',
      owners: getItemOwners(item)
    });
  };

  const toggleOwnerInModal = (ownerName) => {
    if (!editingItem) return;
    const current = editingItem.owners || [];
    const exists = current.includes(ownerName);
    const updated = exists ? current.filter((o) => o !== ownerName) : [...current, ownerName];
    setEditingItem({ ...editingItem, owners: updated });
  };

  const addCustomOwnerInModal = () => {
    const clean = customOwnerInput.trim();
    if (!clean || !editingItem) return;
    const current = editingItem.owners || [];
    if (!current.includes(clean)) {
      setEditingItem({ ...editingItem, owners: [...current, clean] });
    }
    setCustomOwnerInput('');
  };

  const handleSaveModalItem = async (e) => {
    e.preventDefault();
    if (!editingItem.title.trim()) return;
    if (editingItem._id) {
      await onUpdateItem(editingItem._id, editingItem);
    } else {
      await onCreateItem(editingItem);
    }
    setEditingItem(null);
  };

  const handleAddStandupHistoryNote = async (e) => {
    e.preventDefault();
    if (!historyItem || !newHistoryNote.trim()) return;
    await onUpdateItem(historyItem._id, { dailyNotes: newHistoryNote.trim() });
    const updatedLogs = [
      { date: todayStr, note: newHistoryNote.trim() },
      ...(historyItem.historyLogs || [])
    ];
    setHistoryItem({
      ...historyItem,
      dailyNotes: newHistoryNote.trim(),
      historyLogs: updatedLogs
    });
    setNewHistoryNote('');
  };

  const toggleSelectAll = (checked) => {
    if (checked) {
      setSelectedIds(filteredItems.map((i) => i._id));
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleApplyBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    const updates = {};
    if (bulkSprint) updates.sprint = bulkSprint;
    if (bulkRelease) updates.release = bulkRelease;
    if (bulkState) updates.state = bulkState;
    if (bulkCategory) updates.category = bulkCategory;
    if (Object.keys(updates).length === 0) return;

    setBulkApplying(true);
    try {
      await onBulkUpdate(selectedIds, updates);
      setBulkSprint('');
      setBulkRelease('');
      setBulkState('');
      setBulkCategory('');
      setSelectedIds([]);
    } finally {
      setBulkApplying(false);
    }
  };

  // Kanban columns grouped dynamically by State or Category
  const kanbanColumns = useMemo(() => {
    const columnNames = kanbanGroupBy === 'state' ? statesList : categoriesList;
    return columnNames.map((colName) => ({
      name: colName,
      items: filteredItems.filter((item) => {
        const val = kanbanGroupBy === 'state' ? item.state || 'New' : item.category || 'Dev';
        return val === colName;
      })
    }));
  }, [filteredItems, kanbanGroupBy, statesList, categoriesList]);

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white rounded-2xl border-l-4 border-l-blue-500 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-blue-500/15 border border-blue-400/30 shrink-0">
            <Layers className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              Daily Project, Sprint Story & Ad-hoc Tracking
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Track daily progress by Category (Dev, QA, BA, Others) & Owner(s) • Standup Focus Mode • 1-Click Email to Owner(s)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setStandupFocusMode(!standupFocusMode)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition ${
              standupFocusMode
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {standupFocusMode ? 'Exit Standup Focus' : 'Daily Standup Focus'}
          </button>
          <button
            onClick={() => openNewItemModal('Sprint Story')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Sprint Story
          </button>
          <button
            onClick={() => openNewItemModal('Ad-hoc Request')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Ad-hoc
          </button>
          <button
            onClick={() => setIsCsvModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition"
          >
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            Import CSV
          </button>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export ({filteredItems.length})
          </button>
          <button
            onClick={() => onOpenEmailStudio(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold shadow-sm transition"
          >
            <Mail className="w-3.5 h-3.5" />
            Status Email
          </button>
        </div>
      </div>

      {/* Project / Team Tech Stack & Persistent Notes Panel */}
      <ProjectTechNotesPanel
        config={config}
        teamsList={teamsList}
        selectedTeamFilter={teamFilter}
        onSaveConfig={onSaveConfig}
      />

      {/* Enhancement #1: Daily Standup Person-by-Person Focus Bar */}
      {standupFocusMode && (
        <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-4 shadow-md border border-indigo-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-300">
                Daily Standup Walk-Through Mode
              </span>
              <h3 className="text-sm font-bold">
                Click an Owner below to filter their active stories, update standup notes, or send them a direct follow-up email
              </h3>
            </div>
            {ownerFilter !== 'ALL' && (
              <button
                onClick={() => handleEmailFocusedOwner(ownerFilter)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold shadow transition shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Email {ownerFilter}'s Assigned Items ({filteredItems.length})
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => setOwnerFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                ownerFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              All Team Members ({workItems.length})
            </button>

            {allOwnersList.map((member) => {
              const active = ownerFilter === member.name;
              return (
                <button
                  key={member.name}
                  onClick={() => setOwnerFilter(member.name)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'bg-blue-600 text-white border-blue-400 shadow-md scale-[1.02]'
                      : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <span>{member.name}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-900/70 text-blue-300">
                    {member.role}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/15 text-white">
                    {member.count}
                  </span>
                  {member.blockedCount > 0 && (
                    <span className="w-2 h-2 rounded-full bg-red-500" title={`${member.blockedCount} Blocked`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Category & KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          {
            label: 'Filtered Items',
            value: filteredItems.length,
            sub: `of ${workItems.length} total`,
            color: 'border-l-4 border-l-slate-700'
          },
          {
            label: 'Dev Category',
            value: filteredItems.filter((i) => (i.category || 'Dev').toLowerCase() === 'dev').length,
            sub: 'Development tasks',
            color: 'border-l-4 border-l-blue-600'
          },
          {
            label: 'QA Category',
            value: filteredItems.filter((i) => (i.category || '').toLowerCase() === 'qa').length,
            sub: 'Testing & validation',
            color: 'border-l-4 border-l-purple-600'
          },
          {
            label: 'BA & Others',
            value: filteredItems.filter((i) => !['dev', 'qa'].includes((i.category || 'Dev').toLowerCase())).length,
            sub: 'Analysis & Misc',
            color: 'border-l-4 border-l-emerald-600'
          },
          {
            label: 'Overdue ETA',
            value: filteredItems.filter((i) => isItemOverdue(i)).length,
            sub: 'Past target date',
            color: 'border-l-4 border-l-amber-500'
          },
          {
            label: 'Active Blockers',
            value: filteredItems.filter((i) => i.isBlocked || /block/i.test(i.state)).length,
            sub: 'Needs Lead attention',
            color: 'border-l-4 border-l-red-600 bg-red-50/40'
          }
        ].map((stat) => (
          <div key={stat.label} className={`bg-white rounded-xl p-3.5 border border-slate-200 shadow-sm ${stat.color}`}>
            <div className="text-xs font-semibold text-slate-500">{stat.label}</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-0.5">{stat.value}</div>
            <div className="text-[11px] text-slate-400">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Multi-Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          {/* Search Input */}
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, Title, Category, Owner(s), Notes, or Lead Comments..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 cursor-pointer">
              <input
                type="checkbox"
                checked={blockedOnly}
                onChange={(e) => setBlockedOnly(e.target.checked)}
                className="rounded text-red-600 focus:ring-red-500"
              />
              <AlertOctagon className="w-3.5 h-3.5" />
              Blocked Only
            </label>

            {selectedIds.length > 0 && (
              <>
                <button
                  onClick={handleEmailSelectedOwners}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-sm"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email Owner(s) of Selected ({selectedIds.length})
                </button>
                <button
                  onClick={async () => {
                    await onBulkDelete(selectedIds);
                    setSelectedIds([]);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete ({selectedIds.length})
                </button>
              </>
            )}

            {/* Table vs Kanban View Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-100">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Table className="w-3.5 h-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" /> Kanban
              </button>
            </div>

            {viewMode === 'kanban' && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2 py-1 text-xs">
                <span className="text-[11px] font-bold text-blue-800">Group:</span>
                <button
                  type="button"
                  onClick={() => setKanbanGroupBy('state')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    kanbanGroupBy === 'state' ? 'bg-blue-600 text-white' : 'text-blue-700 hover:bg-blue-100'
                  }`}
                >
                  State
                </button>
                <button
                  type="button"
                  onClick={() => setKanbanGroupBy('category')}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    kanbanGroupBy === 'category' ? 'bg-blue-600 text-white' : 'text-blue-700 hover:bg-blue-100'
                  }`}
                >
                  Category
                </button>
              </div>
            )}

            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        {/* Bulk Sprint Actions Bar (Shown when 1+ rows are checked) */}
        {selectedIds.length > 0 && (
          <div className="bg-slate-900 text-white rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white">{selectedIds.length} Selected</span>
              <span className="text-slate-300 hidden sm:inline">Bulk Sprint Actions:</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkSprint}
                onChange={(e) => setBulkSprint(e.target.value)}
                className="text-xs rounded-lg bg-slate-800 text-white border border-slate-700 px-2.5 py-1.5"
              >
                <option value="">Move to Sprint...</option>
                {sprintsList.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={bulkRelease}
                onChange={(e) => setBulkRelease(e.target.value)}
                className="text-xs rounded-lg bg-slate-800 text-white border border-slate-700 px-2.5 py-1.5"
              >
                <option value="">Change Release...</option>
                {releasesList.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>

              <select
                value={bulkState}
                onChange={(e) => setBulkState(e.target.value)}
                className="text-xs rounded-lg bg-slate-800 text-white border border-slate-700 px-2.5 py-1.5"
              >
                <option value="">Change State...</option>
                {statesList.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>

              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="text-xs rounded-lg bg-slate-800 text-white border border-slate-700 px-2.5 py-1.5"
              >
                <option value="">Change Category...</option>
                {categoriesList.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <button
                type="button"
                disabled={bulkApplying || (!bulkSprint && !bulkRelease && !bulkState && !bulkCategory)}
                onClick={handleApplyBulkUpdate}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-bold transition"
              >
                <Check className="w-3.5 h-3.5" />
                {bulkApplying ? 'Applying...' : 'Apply Changes'}
              </button>

              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Dynamic Dropdown Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 pt-1">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Team</label>
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All Teams</option>
              {teamsList.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Category</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All (Dev/QA/BA/Others)</option>
              {categoriesList.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Owner(s)</label>
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All Owners</option>
              {allOwnersList.map((m, idx) => (
                <option key={`${m.name}-${idx}`} value={m.name}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Release</label>
            <select
              value={releaseFilter}
              onChange={(e) => setReleaseFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All Releases</option>
              {releasesList.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Sprint</label>
            <select
              value={sprintFilter}
              onChange={(e) => setSprintFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All Sprints</option>
              {sprintsList.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">State</label>
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All States</option>
              {statesList.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Priority</label>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All Priorities</option>
              {prioritiesList.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Work Type</label>
            <select
              value={workTypeFilter}
              onChange={(e) => setWorkTypeFilter(e.target.value)}
              className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">Sprint + Ad-hoc</option>
              {workTypesList.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Interactive Tracking Table */}
      {viewMode === 'table' && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-3 py-3 text-left w-8">
                  <input
                    type="checkbox"
                    checked={filteredItems.length > 0 && selectedIds.length === filteredItems.length}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                </th>
                <th className="px-3 py-3 text-left">ID / Type</th>
                <th className="px-3 py-3 text-left">Team & Sprint</th>
                <th className="px-3 py-3 text-left">Category</th>
                <th className="px-3 py-3 text-left min-w-[230px]">Story / Ad-hoc Title</th>
                <th className="px-3 py-3 text-left">State (Quick Edit)</th>
                <th className="px-3 py-3 text-left">Priority</th>
                <th className="px-3 py-3 text-left min-w-[185px]">Owner(s)</th>
                <th className="px-3 py-3 text-left min-w-[180px]">Tech Stack (Inline Save)</th>
                <th className="px-3 py-3 text-left min-w-[230px]">Daily Standup Note (Inline Save)</th>
                <th className="px-3 py-3 text-left min-w-[220px]">Lead Comments (Inline Save)</th>
                <th className="px-3 py-3 text-left min-w-[220px]">Notes (Inline Save)</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredItems.map((item) => {
                const isAdhoc = String(item.workType || '').toLowerCase().includes('ad-hoc');
                const owners = getItemOwners(item);
                const itemCategory = item.category || 'Dev';
                const overdue = isItemOverdue(item);

                return (
                  <tr
                    key={item._id}
                    className={`hover:bg-slate-50/90 transition ${
                      item.isBlocked ? 'bg-red-50/40' : overdue ? 'bg-amber-50/30' : ''
                    }`}
                  >
                    <td className="px-3 py-3 align-top">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item._id)}
                        onChange={() => toggleSelectOne(item._id)}
                        className="rounded border-slate-300"
                      />
                    </td>

                    {/* ID & WorkType Badge */}
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="font-mono font-bold text-blue-700 text-xs flex items-center gap-1">
                        {item.externalId}
                        {item.isBlocked && (
                          <span title={item.blockerReason || 'Blocked'} className="text-red-600">
                            <AlertOctagon className="w-3.5 h-3.5 inline" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                          isAdhoc
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {item.workType || 'Sprint Story'}
                      </span>
                    </td>

                    {/* Team, Release, Sprint */}
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="font-bold text-slate-800">{item.team}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {item.sprint || 'No Sprint'} {item.release ? `• ${item.release}` : ''}
                      </div>
                    </td>

                    {/* Quick Inline Category Selector (Dev / QA / BA / Others) */}
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <select
                        value={itemCategory}
                        onChange={(e) => onUpdateItem(item._id, { category: e.target.value })}
                        style={getCategoryBadgeStyle(itemCategory)}
                        className="text-xs font-bold rounded-lg px-2.5 py-1 border cursor-pointer focus:outline-none"
                      >
                        {categoriesList.map((cat) => (
                          <option key={cat} value={cat} className="bg-white text-slate-900">
                            {cat}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Title & Blocker / Overdue Banner */}
                    <td className="px-3 py-3 align-top">
                      <div className="font-semibold text-slate-900 leading-snug">{item.title}</div>
                      {item.isBlocked && (
                        <div className="mt-1.5 text-[11px] bg-red-100/80 text-red-800 px-2 py-1 rounded border border-red-200 font-medium">
                          <strong>Blocker:</strong> {item.blockerReason || 'Flagged as blocked'}
                        </div>
                      )}
                      {item.eta && (
                        <div
                          className={`mt-1 text-[10px] flex items-center gap-1 font-medium ${
                            overdue ? 'text-red-600 font-bold' : 'text-slate-400'
                          }`}
                        >
                          <Clock className="w-3 h-3" /> ETA: {item.eta}
                          {overdue && (
                            <span className="px-1.5 py-0.2 rounded bg-red-100 text-red-700 text-[9px] font-extrabold uppercase">
                              Overdue
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Quick Inline State Selector */}
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <select
                        value={item.state}
                        onChange={(e) => onUpdateItem(item._id, { state: e.target.value })}
                        style={getStateBadgeStyle(item.state)}
                        className="text-xs font-bold rounded-full px-2.5 py-1 border cursor-pointer focus:outline-none"
                      >
                        {statesList.map((st) => (
                          <option key={st} value={st} className="bg-white text-slate-900">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Inline Priority Selector */}
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <select
                        value={item.priority}
                        onChange={(e) => onUpdateItem(item._id, { priority: e.target.value })}
                        style={getPriorityBadgeStyle(item.priority)}
                        className="text-xs font-bold bg-transparent border border-transparent hover:border-slate-200 rounded px-1.5 py-1 cursor-pointer"
                      >
                        {prioritiesList.map((p) => (
                          <option key={p} value={p} className="text-slate-900">
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Owner(s) Column (Inline Editable + Quick Email Owner Button) */}
                    <td className="px-3 py-3 align-top">
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <div className="flex flex-wrap gap-1">
                          {owners.length > 0 ? (
                            owners.map((ownerName, idx) => (
                              <span
                                key={`${ownerName}-${idx}`}
                                onClick={() => setOwnerFilter(ownerName)}
                                title="Click to filter by this owner"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 border border-slate-200 text-slate-800 font-semibold text-[11px] cursor-pointer"
                              >
                                {ownerName}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                          )}
                        </div>
                        {owners.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleEmailRowOwners(item)}
                            title={`Send email to ${owners.join(', ')} about ${item.externalId}`}
                            className="p-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        list="all-owners-datalist"
                        defaultValue={owners.join(', ')}
                        key={`${item._id}-${owners.join(',')}`}
                        placeholder="Owner(s) comma-separated..."
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          const nextOwners = val
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          if (nextOwners.join(', ') !== owners.join(', ')) {
                            onUpdateItem(item._id, { owners: nextOwners });
                          }
                        }}
                        className="w-full text-[11px] rounded border border-slate-200 hover:border-slate-300 focus:border-blue-500 bg-slate-50/70 focus:bg-white px-2 py-1 text-slate-700"
                      />
                    </td>

                    {/* Inline Editable Tech Stack Column */}
                    <td className="px-3 py-3 align-top">
                      {item.techStack && (
                        <div className="flex flex-wrap gap-1 mb-1.5">
                          {String(item.techStack)
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean)
                            .map((tech, idx) => (
                              <span
                                key={`${tech}-${idx}`}
                                className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-semibold text-[10px]"
                              >
                                {tech}
                              </span>
                            ))}
                        </div>
                      )}
                      <input
                        type="text"
                        defaultValue={item.techStack || ''}
                        key={`${item._id}-tech-${item.techStack || ''}`}
                        placeholder="e.g. React, Java 17, Redis..."
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (item.techStack || '').trim()) {
                            onUpdateItem(item._id, { techStack: val });
                          }
                        }}
                        className="w-full text-[11px] rounded border border-slate-200 hover:border-slate-300 focus:border-blue-500 bg-slate-50/70 focus:bg-white px-2 py-1 text-slate-700"
                      />
                    </td>

                    {/* Inline Editable Daily Standup Notes + History Timeline Trigger */}
                    <td className="px-3 py-3 align-top">
                      <textarea
                        rows={2}
                        defaultValue={item.dailyNotes || ''}
                        key={`${item._id}-${item.dailyNotes || ''}`}
                        placeholder="Click to type today's standup update (auto-saves on blur)..."
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (item.dailyNotes || '').trim()) {
                            onUpdateItem(item._id, { dailyNotes: val });
                          }
                        }}
                        className="w-full text-xs rounded-lg border border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white bg-slate-50/60 p-1.5 text-slate-700 leading-snug resize-none"
                      />
                      <div className="flex items-center justify-between mt-1">
                        <button
                          type="button"
                          onClick={() => setHistoryItem(item)}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-blue-600"
                        >
                          <History className="w-3 h-3" />
                          Standup History ({(item.historyLogs || []).length})
                        </button>
                      </div>
                    </td>

                    {/* Inline Editable Lead Comments */}
                    <td className="px-3 py-3 align-top">
                      <textarea
                        rows={2}
                        defaultValue={item.leadComments || ''}
                        key={`${item._id}-lead-${item.leadComments || ''}`}
                        placeholder="Add Tech Lead comments / action items (auto-saves on blur)..."
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (item.leadComments || '').trim()) {
                            onUpdateItem(item._id, { leadComments: val });
                          }
                        }}
                        className="w-full text-xs rounded-lg border border-indigo-200 hover:border-indigo-300 focus:border-indigo-500 focus:bg-white bg-indigo-50/40 p-1.5 text-slate-800 leading-snug resize-none"
                      />
                    </td>

                    {/* Inline Editable General / Technical Notes Column */}
                    <td className="px-3 py-3 align-top">
                      <textarea
                        rows={2}
                        defaultValue={item.notes || ''}
                        key={`${item._id}-extra-notes-${item.notes || ''}`}
                        placeholder="Add technical / reference notes (auto-saves on blur)..."
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (item.notes || '').trim()) {
                            onUpdateItem(item._id, { notes: val });
                          }
                        }}
                        className="w-full text-xs rounded-lg border border-amber-200 hover:border-amber-300 focus:border-amber-500 focus:bg-white bg-amber-50/40 p-1.5 text-slate-800 leading-snug resize-none"
                      />
                    </td>

                    {/* Actions */}
                    <td className="px-3 py-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleEmailRowOwners(item)}
                          title="Email Owner(s) about this item"
                          className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
                        >
                          <Mail className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditItemModal(item)}
                          title="Edit full details"
                          className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDeleteItem(item._id)}
                          title="Delete item"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={13} className="px-6 py-12 text-center text-slate-500">
                    <Layers className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <div className="font-semibold text-slate-700">No matching work items found</div>
                    <p className="text-xs mt-1">
                      Try clearing a filter, adding a new Sprint Story / Ad-hoc request, or importing a Sprint CSV.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <datalist id="all-owners-datalist">
            {allOwnersList.map((m, i) => (
              <option key={i} value={m.name}>
                {m.role} • {m.team}
              </option>
            ))}
          </datalist>
        </div>
      </div>
      )}

      {/* Kanban Board View (Grouped by State or Category) */}
      {viewMode === 'kanban' && (
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-4 min-w-max">
            {kanbanColumns.map((col) => (
              <div
                key={col.name}
                className="w-80 shrink-0 bg-slate-200/70 rounded-2xl border border-slate-300/80 flex flex-col max-h-[75vh]"
              >
                {/* Column Header */}
                <div className="px-4 py-3 bg-slate-900 text-white rounded-t-2xl flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide truncate">{col.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-extrabold">
                    {col.items.length}
                  </span>
                </div>

                {/* Column Cards */}
                <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
                  {col.items.map((item) => {
                    const owners = getItemOwners(item);
                    const overdue = isItemOverdue(item);
                    const isAdhoc = String(item.workType || '').toLowerCase().includes('ad-hoc');
                    return (
                      <div
                        key={item._id}
                        className={`bg-white rounded-xl border p-3.5 shadow-sm hover:shadow-md transition space-y-2.5 text-xs ${
                          item.isBlocked
                            ? 'border-red-300 bg-red-50/40'
                            : overdue
                            ? 'border-amber-300'
                            : 'border-slate-200'
                        }`}
                      >
                        {/* Top Row: Checkbox, ID, Priority & Actions */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(item._id)}
                              onChange={() => toggleSelectOne(item._id)}
                              className="rounded border-slate-300"
                            />
                            <span className="font-mono font-bold text-blue-700">{item.externalId}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                isAdhoc ? 'bg-amber-100 text-amber-800' : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {isAdhoc ? 'Ad-hoc' : 'Story'}
                            </span>
                          </div>
                          <span style={getPriorityBadgeStyle(item.priority)} className="text-[11px] font-bold">
                            {item.priority}
                          </span>
                        </div>

                        {/* Title */}
                        <div className="font-bold text-slate-900 leading-snug">{item.title}</div>

                        {/* Team / Sprint / Category */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                            {item.team}
                          </span>
                          {item.sprint && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                              {item.sprint}
                            </span>
                          )}
                          {kanbanGroupBy === 'state' ? (
                            <span
                              style={getCategoryBadgeStyle(item.category || 'Dev')}
                              className="px-2 py-0.5 rounded font-bold border"
                            >
                              {item.category || 'Dev'}
                            </span>
                          ) : (
                            <span
                              style={getStateBadgeStyle(item.state)}
                              className="px-2 py-0.5 rounded-full font-bold border"
                            >
                              {item.state}
                            </span>
                          )}
                        </div>

                        {/* Blocker or Daily Note Snippet */}
                        {item.isBlocked && (
                          <div className="p-2 rounded-lg bg-red-100/80 border border-red-200 text-[11px] text-red-800 font-medium">
                            <strong>Blocked:</strong> {item.blockerReason || 'Needs attention'}
                          </div>
                        )}
                        {item.dailyNotes && (
                          <div className="text-[11px] text-slate-600 line-clamp-2 bg-slate-50 p-2 rounded-lg border border-slate-200/70">
                            {item.dailyNotes}
                          </div>
                        )}
                        {item.leadComments && (
                          <div className="text-[11px] text-indigo-900 line-clamp-2 bg-indigo-50/70 p-2 rounded-lg border border-indigo-200/80">
                            <strong>Lead:</strong> {item.leadComments}
                          </div>
                        )}

                        {/* Owners & ETA */}
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap gap-1">
                            {owners.length > 0 ? (
                              owners.map((o, idx) => (
                                <span
                                  key={o + idx}
                                  className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-800"
                                >
                                  {o}
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">Unassigned</span>
                            )}
                          </div>
                          {item.eta && (
                            <span
                              className={`text-[10px] font-mono shrink-0 ${
                                overdue ? 'text-red-600 font-bold' : 'text-slate-400'
                              }`}
                            >
                              {item.eta}
                            </span>
                          )}
                        </div>

                        {/* Quick Move & Action Footer */}
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <select
                            value={kanbanGroupBy === 'state' ? item.state : item.category || 'Dev'}
                            onChange={(e) =>
                              onUpdateItem(
                                item._id,
                                kanbanGroupBy === 'state'
                                  ? { state: e.target.value }
                                  : { category: e.target.value }
                              )
                            }
                            className="flex-1 text-[11px] font-semibold rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 cursor-pointer"
                          >
                            {(kanbanGroupBy === 'state' ? statesList : categoriesList).map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>

                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => handleEmailRowOwners(item)}
                              title="Email Owner(s)"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => openEditItemModal(item)}
                              title="Edit item"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {col.items.length === 0 && (
                    <div className="p-6 text-center text-[11px] text-slate-400 border-2 border-dashed border-slate-300/70 rounded-xl">
                      No items in {col.name}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Standup History Log Drawer / Modal */}
      {historyItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-blue-400">{historyItem.externalId}</span>
                <h3 className="text-sm font-bold">{historyItem.title}</h3>
              </div>
              <button onClick={() => setHistoryItem(null)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <form onSubmit={handleAddStandupHistoryNote} className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Log New Daily Standup Update ({todayStr})
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newHistoryNote}
                    onChange={(e) => setNewHistoryNote(e.target.value)}
                    placeholder="Type today's standup update..."
                    className="flex-1 text-xs rounded-xl border border-slate-300 px-3 py-2"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    Save Log
                  </button>
                </div>
              </form>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Previous Standup Updates
                </div>
                {(historyItem.historyLogs || []).length > 0 ? (
                  historyItem.historyLogs.map((log, index) => (
                    <div key={index} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-mono font-bold text-blue-700">{log.date || todayStr}</span>
                        <span>{log.updatedBy || 'Standup Update'}</span>
                      </div>
                      <div className="text-slate-800 font-medium">{log.note}</div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 rounded-xl bg-slate-50 text-center text-xs text-slate-500">
                    {historyItem.dailyNotes
                      ? `Current Note: "${historyItem.dailyNotes}"`
                      : 'No standup history logged yet.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Work Item Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingItem._id ? `Edit Work Item (${editingItem.externalId})` : 'Add New Work Item'}
              </h3>
              <button onClick={() => setEditingItem(null)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModalItem} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Story / Ticket ID *</label>
                  <input
                    type="text"
                    required
                    value={editingItem.externalId}
                    onChange={(e) => setEditingItem({ ...editingItem, externalId: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Work Type</label>
                  <select
                    value={editingItem.workType}
                    onChange={(e) => setEditingItem({ ...editingItem, workType: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {workTypesList.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
                  <input
                    list="dynamic-categories-list"
                    value={editingItem.category || 'Dev'}
                    onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                    placeholder="Dev, QA, BA, Others"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-semibold"
                  />
                  <datalist id="dynamic-categories-list">
                    {categoriesList.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Team</label>
                  <input
                    list="dynamic-teams-list"
                    value={editingItem.team}
                    onChange={(e) => setEditingItem({ ...editingItem, team: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <datalist id="dynamic-teams-list">
                    {teamsList.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Title / Summary *</label>
                <input
                  type="text"
                  required
                  value={editingItem.title}
                  onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                  placeholder="Enter story or ad-hoc request title..."
                  className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Release</label>
                  <input
                    list="dynamic-releases-list"
                    value={editingItem.release}
                    onChange={(e) => setEditingItem({ ...editingItem, release: e.target.value })}
                    placeholder="e.g. R2026.11"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <datalist id="dynamic-releases-list">
                    {releasesList.map((r) => (
                      <option key={r} value={r} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Sprint</label>
                  <input
                    list="dynamic-sprints-list"
                    value={editingItem.sprint}
                    onChange={(e) => setEditingItem({ ...editingItem, sprint: e.target.value })}
                    placeholder="e.g. Sprint 42"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <datalist id="dynamic-sprints-list">
                    {sprintsList.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">State</label>
                  <select
                    value={editingItem.state}
                    onChange={(e) => setEditingItem({ ...editingItem, state: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {statesList.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={editingItem.priority}
                    onChange={(e) => setEditingItem({ ...editingItem, priority: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {prioritiesList.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Owner(s) Multi-Select & Custom Input */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Owner(s) — Select one or multiple owners, or add a custom name
                  </label>
                  <span className="text-[11px] font-semibold text-blue-600">
                    {(editingItem.owners || []).length} selected
                  </span>
                </div>

                {/* Selected Owner Pills */}
                <div className="flex flex-wrap gap-1.5 min-h-[28px] p-2 rounded-lg bg-white border border-slate-200">
                  {(editingItem.owners || []).length > 0 ? (
                    editingItem.owners.map((ownerName) => (
                      <span
                        key={ownerName}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-600 text-white text-xs font-semibold"
                      >
                        {ownerName}
                        <button
                          type="button"
                          onClick={() => toggleOwnerInModal(ownerName)}
                          className="hover:text-blue-200 font-bold"
                        >
                          ×
                        </button>
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">
                      No owners assigned yet — click members below or type a name
                    </span>
                  )}
                </div>

                {/* Quick Click Member Pills */}
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                    Click Team Members to Toggle Owner(s):
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {allOwnersList.map((m, idx) => {
                      const active = (editingItem.owners || []).includes(m.name);
                      return (
                        <button
                          key={`${m.name}-${idx}`}
                          type="button"
                          onClick={() => toggleOwnerInModal(m.name)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                            active
                              ? 'bg-blue-50 border-blue-400 text-blue-800 font-bold'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {m.name} <span className="text-[10px] text-slate-400">({m.role})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Add Custom Owner */}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customOwnerInput}
                    onChange={(e) => setCustomOwnerInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomOwnerInModal();
                      }
                    }}
                    placeholder="Type another owner name and click Add..."
                    className="flex-1 text-xs rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    onClick={addCustomOwnerInModal}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Add Owner
                  </button>
                </div>
              </div>

              {/* ETA, Blocker & Daily Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target ETA</label>
                  <input
                    type="date"
                    value={editingItem.eta || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, eta: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2 pt-4">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-red-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingItem.isBlocked)}
                      onChange={(e) => setEditingItem({ ...editingItem, isBlocked: e.target.checked })}
                      className="rounded text-red-600 focus:ring-red-500 w-4 h-4"
                    />
                    Flag this item as Blocked / Escalated
                  </label>
                </div>
              </div>

              {editingItem.isBlocked && (
                <div>
                  <label className="block text-xs font-bold text-red-700 mb-1">Blocker Details / Dependency</label>
                  <input
                    type="text"
                    value={editingItem.blockerReason || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, blockerReason: e.target.value })}
                    placeholder="What is blocking this story and who needs to resolve it?"
                    className="w-full text-xs rounded-lg border border-red-300 bg-red-50/40 px-3 py-2"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Daily Standup Update / Notes</label>
                <textarea
                  rows={3}
                  value={editingItem.dailyNotes || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, dailyNotes: e.target.value })}
                  placeholder="Latest status from standup..."
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-indigo-800 mb-1">Lead Comments</label>
                <textarea
                  rows={2}
                  value={editingItem.leadComments || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, leadComments: e.target.value })}
                  placeholder="Tech Lead review remarks, follow-up notes, or action items..."
                  className="w-full text-xs rounded-lg border border-indigo-200 bg-indigo-50/40 focus:bg-white p-2.5"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-blue-800 mb-1">Tech Stack (comma-separated)</label>
                  <input
                    type="text"
                    value={editingItem.techStack || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, techStack: e.target.value })}
                    placeholder="e.g. React, Node.js, Kafka, MongoDB"
                    className="w-full text-xs rounded-lg border border-blue-200 bg-blue-50/30 focus:bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-amber-800 mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={editingItem.notes || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                    placeholder="Technical notes, architecture links, or references..."
                    className="w-full text-xs rounded-lg border border-amber-200 bg-amber-50/30 focus:bg-white p-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
                >
                  {editingItem._id ? 'Save Changes' : 'Create Work Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      <CsvImportModal
        isOpen={isCsvModalOpen}
        onClose={() => setIsCsvModalOpen(false)}
        onImportSuccess={onBulkImport}
        config={config}
      />
    </div>
  );
}
