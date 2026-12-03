import React, { useState, useMemo, useRef } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Search,
  Pin,
  Trash2,
  Edit3,
  Download,
  Calendar,
  AlertCircle,
  Clock,
  X,
  RotateCcw,
  Link2
} from 'lucide-react';
import { downloadCsv } from '../utils/csvHelper';

export default function TodosPage({
  todos,
  config,
  onCreateTodo,
  onUpdateTodo,
  onDeleteTodo,
  onBulkDeleteTodos
}) {
  const todayStr = new Date().toISOString().split('T')[0];

  // Quick-add form state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState('Follow-up');
  const [quickPriority, setQuickPriority] = useState('High');
  const [quickDueDate, setQuickDueDate] = useState(todayStr);
  const [quickRef, setQuickRef] = useState('');
  const [quickError, setQuickError] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);
  const quickInputRef = useRef(null);

  // Filters
  const [focusTab, setFocusTab] = useState('active'); // active | today | overdue | completed | all
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [editingTodo, setEditingTodo] = useState(null);

  const categoriesList = useMemo(() => {
    const defaults = ['Follow-up', 'Code Review', '1:1 / People', 'Release / Prod', 'Admin', 'Personal'];
    const set = new Set(config?.todoCategories?.length ? config.todoCategories : defaults);
    todos.forEach((t) => t.category && set.add(t.category));
    return Array.from(set);
  }, [config, todos]);

  const prioritiesList = useMemo(() => {
    const set = new Set((config?.priorities || []).map((p) => p.name));
    if (set.size === 0) ['Critical', 'High', 'Medium', 'Low'].forEach((p) => set.add(p));
    return Array.from(set);
  }, [config]);

  const teamsList = useMemo(() => {
    const set = new Set((config?.teams || []).map((t) => t.name));
    todos.forEach((t) => t.team && set.add(t.team));
    return Array.from(set);
  }, [config, todos]);

  const isOverdue = (todo) => Boolean(todo.dueDate && todo.dueDate < todayStr && todo.status !== 'Done');
  const isDueToday = (todo) => Boolean(todo.dueDate === todayStr && todo.status !== 'Done');

  const counts = useMemo(() => {
    const active = todos.filter((t) => t.status !== 'Done').length;
    const today = todos.filter((t) => isDueToday(t)).length;
    const overdue = todos.filter((t) => isOverdue(t)).length;
    const completed = todos.filter((t) => t.status === 'Done').length;
    return { active, today, overdue, completed, all: todos.length };
  }, [todos, todayStr]);

  const filteredTodos = useMemo(() => {
    return todos
      .filter((t) => {
        if (focusTab === 'active' && t.status === 'Done') return false;
        if (focusTab === 'today' && !isDueToday(t)) return false;
        if (focusTab === 'overdue' && !isOverdue(t)) return false;
        if (focusTab === 'completed' && t.status !== 'Done') return false;

        if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
        if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
        if (teamFilter !== 'ALL' && t.team !== teamFilter) return false;

        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hay = [t.title, t.details, t.category, t.team, t.linkedRef].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Done' && b.status !== 'Done') return 1;
        if (a.status !== 'Done' && b.status === 'Done') return -1;
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      });
  }, [todos, focusTab, categoryFilter, priorityFilter, teamFilter, search, todayStr]);

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!quickTitle.trim()) {
      setQuickError('Please type a To-Do title in the box before clicking + Quick Add.');
      quickInputRef.current?.focus();
      return;
    }
    setQuickError('');
    setQuickSaving(true);
    try {
      await onCreateTodo({
        title: quickTitle.trim(),
        category: quickCategory,
        priority: quickPriority,
        dueDate: quickDueDate,
        linkedRef: quickRef.trim(),
        status: 'Pending'
      });
      setQuickTitle('');
      setQuickRef('');
      if (focusTab === 'completed' || focusTab === 'overdue') {
        setFocusTab('active');
      }
    } catch (err) {
      setQuickError(err.message || 'Failed to add To-Do');
    } finally {
      setQuickSaving(false);
    }
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!editingTodo.title.trim()) return;
    if (editingTodo._id) {
      await onUpdateTodo(editingTodo._id, editingTodo);
    } else {
      await onCreateTodo(editingTodo);
    }
    setEditingTodo(null);
  };

  const handleClearCompleted = async () => {
    const doneIds = todos.filter((t) => t.status === 'Done').map((t) => t._id);
    if (doneIds.length === 0) return;
    await onBulkDeleteTodos(doneIds);
  };

  const handleExportCsv = () => {
    const rows = filteredTodos.map((t) => ({
      title: t.title,
      status: t.status,
      priority: t.priority,
      category: t.category,
      dueDate: t.dueDate || '',
      team: t.team || '',
      linkedRef: t.linkedRef || '',
      pinned: t.isPinned ? 'Yes' : 'No',
      details: t.details || ''
    }));
    downloadCsv(rows, `my_todos_${todayStr}.csv`);
  };

  const getPriorityBadge = (prio) => {
    const lower = String(prio || '').toLowerCase();
    if (lower.includes('crit')) return 'bg-red-100 text-red-700 border-red-200';
    if (lower.includes('high')) return 'bg-orange-100 text-orange-800 border-orange-200';
    if (lower.includes('med')) return 'bg-blue-100 text-blue-800 border-blue-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl border-l-4 border-l-indigo-400 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-400/30 shrink-0">
            <CheckSquare className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">My To-Dos & Action Items</h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Capture follow-ups, code reviews, 1:1 tasks, and release checks in 2 seconds • Link to Story / CHG IDs
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              setEditingTodo({
                title: '',
                details: '',
                status: 'Pending',
                priority: 'High',
                category: categoriesList[0] || 'Follow-up',
                dueDate: todayStr,
                team: '',
                linkedRef: '',
                isPinned: false
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            New Detailed To-Do
          </button>

          {counts.completed > 0 && (
            <button
              onClick={handleClearCompleted}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600/80 hover:bg-red-600 text-white text-xs font-semibold transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Completed ({counts.completed})
            </button>
          )}

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export CSV ({filteredTodos.length})
          </button>
        </div>
      </div>

      {/* 2-Second Quick Add Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-4 shadow-md space-y-2"
      >
        <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center">
          <input
            ref={quickInputRef}
            type="text"
            value={quickTitle}
            onChange={(e) => {
              setQuickTitle(e.target.value);
              if (quickError) setQuickError('');
            }}
            placeholder="Quick add a To-Do... (type title here & click + Quick Add or press Enter)"
            className={`flex-1 text-xs rounded-xl bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 ${
              quickError ? 'ring-2 ring-amber-400' : 'focus:ring-blue-400'
            }`}
          />
          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value)}
            className="text-xs rounded-xl bg-slate-800 text-white border border-slate-700 px-3 py-2.5 font-semibold"
          >
            {categoriesList.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value)}
            className="text-xs rounded-xl bg-slate-800 text-white border border-slate-700 px-3 py-2.5 font-semibold"
          >
            {prioritiesList.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <input
            type="date"
            value={quickDueDate}
            onChange={(e) => setQuickDueDate(e.target.value)}
            className="text-xs rounded-xl bg-slate-800 text-white border border-slate-700 px-3 py-2.5 font-semibold"
          />
          <input
            type="text"
            value={quickRef}
            onChange={(e) => setQuickRef(e.target.value)}
            placeholder="Ref ID (ST-1042)"
            className="lg:w-32 text-xs rounded-xl bg-slate-800 text-white border border-slate-700 px-3 py-2.5 font-mono placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={quickSaving}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white text-xs font-extrabold shadow transition shrink-0"
          >
            <Plus className="w-4 h-4" /> {quickSaving ? 'Adding...' : 'Quick Add'}
          </button>
        </div>
        {quickError && (
          <div className="text-xs text-amber-300 font-semibold pl-1">{quickError}</div>
        )}
      </form>

      {/* Focus Tabs & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'active', label: `Active (${counts.active})` },
              { id: 'today', label: `Due Today (${counts.today})` },
              { id: 'overdue', label: `Overdue (${counts.overdue})`, danger: counts.overdue > 0 },
              { id: 'completed', label: `Completed (${counts.completed})` },
              { id: 'all', label: `All (${counts.all})` }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFocusTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  focusTab === tab.id
                    ? tab.danger
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'bg-slate-900 text-white shadow-sm'
                    : tab.danger
                    ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search to-dos, details, ref ID..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All Categories</option>
              {categoriesList.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All Priorities</option>
              {prioritiesList.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
            >
              <option value="ALL">All Teams</option>
              {teamsList.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <button
              onClick={() => {
                setSearch('');
                setCategoryFilter('ALL');
                setPriorityFilter('ALL');
                setTeamFilter('ALL');
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              title="Reset filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* To-Do List */}
      <div className="space-y-2.5">
        {filteredTodos.map((todo) => {
          const done = todo.status === 'Done';
          const overdue = isOverdue(todo);
          const dueToday = isDueToday(todo);

          return (
            <div
              key={todo._id}
              className={`bg-white rounded-2xl border p-4 shadow-sm transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                done
                  ? 'border-slate-200 opacity-65 bg-slate-50/70'
                  : overdue
                  ? 'border-red-300 bg-red-50/30'
                  : todo.isPinned
                  ? 'border-blue-300 bg-blue-50/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTodo(todo._id, { status: done ? 'Pending' : 'Done' })
                  }
                  className="mt-0.5 text-slate-400 hover:text-blue-600 transition shrink-0"
                  title={done ? 'Mark Pending' : 'Mark Done'}
                >
                  {done ? (
                    <CheckSquare className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Square className="w-5 h-5" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-bold ${
                        done ? 'line-through text-slate-500' : 'text-slate-900'
                      }`}
                    >
                      {todo.title}
                    </span>

                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getPriorityBadge(todo.priority)}`}>
                      {todo.priority}
                    </span>

                    <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-semibold">
                      {todo.category}
                    </span>

                    {todo.team && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-semibold">
                        {todo.team}
                      </span>
                    )}

                    {todo.linkedRef && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 font-mono text-[10px] font-bold">
                        <Link2 className="w-3 h-3" /> {todo.linkedRef}
                      </span>
                    )}
                  </div>

                  {todo.details && (
                    <p className="text-xs text-slate-600 mt-1 whitespace-pre-line">{todo.details}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px]">
                    {todo.dueDate && (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          overdue
                            ? 'text-red-600'
                            : dueToday
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {overdue ? <AlertCircle className="w-3.5 h-3.5" /> : <Calendar className="w-3.5 h-3.5" />}
                        Due: {todo.dueDate}
                        {overdue && ' (Overdue)'}
                        {dueToday && ' (Today)'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Quick Controls */}
              <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                <select
                  value={todo.status}
                  onChange={(e) => onUpdateTodo(todo._id, { status: e.target.value })}
                  className="text-xs font-bold rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 cursor-pointer"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Done">Done</option>
                </select>

                <button
                  onClick={() => onUpdateTodo(todo._id, { isPinned: !todo.isPinned })}
                  title={todo.isPinned ? 'Unpin' : 'Pin to top'}
                  className={`p-1.5 rounded-lg transition ${
                    todo.isPinned
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-slate-400 hover:text-blue-600 hover:bg-blue-50'
                  }`}
                >
                  <Pin className="w-4 h-4" />
                </button>

                <button
                  onClick={() => setEditingTodo({ ...todo })}
                  title="Edit To-Do"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                <button
                  onClick={() => onDeleteTodo(todo._id)}
                  title="Delete To-Do"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}

        {filteredTodos.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
            <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <div className="font-semibold text-slate-700">No To-Dos in this view</div>
            <p className="text-xs mt-1">Use the quick-add bar above to capture your next action item.</p>
          </div>
        )}
      </div>

      {/* Add / Edit To-Do Modal */}
      {editingTodo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">{editingTodo._id ? 'Edit To-Do' : 'New Detailed To-Do'}</h3>
              <button onClick={() => setEditingTodo(null)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  value={editingTodo.title}
                  onChange={(e) => setEditingTodo({ ...editingTodo, title: e.target.value })}
                  className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Details / Notes</label>
                <textarea
                  rows={3}
                  value={editingTodo.details || ''}
                  onChange={(e) => setEditingTodo({ ...editingTodo, details: e.target.value })}
                  placeholder="Optional context, checklist, or links..."
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <input
                    list="todo-categories-datalist"
                    value={editingTodo.category || ''}
                    onChange={(e) => setEditingTodo({ ...editingTodo, category: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <datalist id="todo-categories-datalist">
                    {categoriesList.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={editingTodo.priority}
                    onChange={(e) => setEditingTodo({ ...editingTodo, priority: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {prioritiesList.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={editingTodo.status}
                    onChange={(e) => setEditingTodo({ ...editingTodo, status: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Done">Done</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={editingTodo.dueDate || ''}
                    onChange={(e) => setEditingTodo({ ...editingTodo, dueDate: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Linked Story / CHG</label>
                  <input
                    type="text"
                    value={editingTodo.linkedRef || ''}
                    onChange={(e) => setEditingTodo({ ...editingTodo, linkedRef: e.target.value })}
                    placeholder="ST-1042"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Team (Optional)</label>
                  <select
                    value={editingTodo.team || ''}
                    onChange={(e) => setEditingTodo({ ...editingTodo, team: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">Personal / General</option>
                    {teamsList.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-blue-700 cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={Boolean(editingTodo.isPinned)}
                    onChange={(e) => setEditingTodo({ ...editingTodo, isPinned: e.target.checked })}
                    className="rounded text-blue-600 w-4 h-4"
                  />
                  Pin to top of list
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingTodo(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
                >
                  {editingTodo._id ? 'Save Changes' : 'Create To-Do'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
