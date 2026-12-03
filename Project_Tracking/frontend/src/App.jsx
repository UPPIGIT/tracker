import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Layers,
  Rocket,
  Settings,
  Mail,
  Database,
  RefreshCw,
  CheckSquare,
  StickyNote,
  Link2
} from 'lucide-react';
import { api } from './services/api';
import OverviewDashboardPage from './pages/OverviewDashboardPage';
import ProjectTrackingPage from './pages/ProjectTrackingPage';
import DeploymentTrackingPage from './pages/DeploymentTrackingPage';
import TodosPage from './pages/TodosPage';
import NotesPage from './pages/NotesPage';
import ImportantLinksPage from './pages/ImportantLinksPage';
import SettingsConfigPage from './pages/SettingsConfigPage';
import EmailReportStudio from './components/EmailReportStudio';

export default function App() {
  const [activeTab, setActiveTab] = useState('projects'); // dashboard | projects | deployments | todos | notes | links | settings
  const [config, setConfig] = useState(null);
  const [workItems, setWorkItems] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [todos, setTodos] = useState([]);
  const [notes, setNotes] = useState([]);
  const [links, setLinks] = useState([]);
  const [dbHealth, setDbHealth] = useState({ dbState: 'connecting' });
  const [loading, setLoading] = useState(true);
  const [isEmailStudioOpen, setIsEmailStudioOpen] = useState(false);
  const [emailStudioPreset, setEmailStudioPreset] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const openEmailStudioWithPreset = (preset = null) => {
    setEmailStudioPreset(preset);
    setIsEmailStudioOpen(true);
  };

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [healthRes, cfgRes, itemsRes, depsRes, todosRes, notesRes, linksRes] = await Promise.all([
        api.getHealth().catch(() => ({ dbState: 'disconnected' })),
        api.getConfig(),
        api.getWorkItems(),
        api.getDeployments(),
        api.getTodos().catch(() => []),
        api.getNotes().catch(() => []),
        api.getLinks().catch(() => [])
      ]);
      setDbHealth(healthRes);
      setConfig(cfgRes);
      setWorkItems(itemsRes);
      setDeployments(depsRes);
      setTodos(todosRes);
      setNotes(notesRes);
      setLinks(linksRes);
    } catch (err) {
      showToast(`Error loading data: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // WorkItem CRUD handlers
  const handleCreateWorkItem = async (payload) => {
    const created = await api.createWorkItem(payload);
    setWorkItems((prev) => [created, ...prev]);
    const refreshedCfg = await api.getConfig();
    setConfig(refreshedCfg);
    showToast(`Added ${created.externalId}`);
  };

  const handleUpdateWorkItem = async (id, payload) => {
    const updated = await api.updateWorkItem(id, payload);
    setWorkItems((prev) => prev.map((i) => (i._id === id ? updated : i)));
    showToast(`Updated ${updated.externalId}`);
  };

  const handleDeleteWorkItem = async (id) => {
    await api.deleteWorkItem(id);
    setWorkItems((prev) => prev.filter((i) => i._id !== id));
    showToast('Work item deleted');
  };

  const handleBulkDeleteWorkItems = async (ids) => {
    await api.bulkDeleteWorkItems(ids);
    setWorkItems((prev) => prev.filter((i) => !ids.includes(i._id)));
    showToast(`Deleted ${ids.length} items`);
  };

  const handleBulkUpdateWorkItems = async (ids, updates) => {
    const res = await api.bulkUpdateWorkItems(ids, updates);
    const updatedMap = new Map((res.updatedItems || []).map((i) => [i._id, i]));
    setWorkItems((prev) => prev.map((i) => updatedMap.get(i._id) || i));
    const refreshedCfg = await api.getConfig();
    setConfig(refreshedCfg);
    showToast(res.message || `Updated ${ids.length} items`);
  };

  const handleBulkImportWorkItems = async (items, mode) => {
    const res = await api.bulkImportWorkItems(items, mode);
    await loadAllData();
    showToast(res.message);
  };

  // Deployment CRUD handlers
  const handleCreateDeployment = async (payload) => {
    const created = await api.createDeployment(payload);
    setDeployments((prev) => [...prev, created]);
    showToast(`Scheduled deployment ${created.releaseVersion}`);
  };

  const handleUpdateDeployment = async (id, payload) => {
    const updated = await api.updateDeployment(id, payload);
    setDeployments((prev) => prev.map((d) => (d._id === id ? updated : d)));
    showToast(`Updated deployment ${updated.releaseVersion}`);
  };

  const handleDeleteDeployment = async (id) => {
    await api.deleteDeployment(id);
    setDeployments((prev) => prev.filter((d) => d._id !== id));
    showToast('Deployment deleted');
  };

  const handleBulkImportDeployments = async (items) => {
    const res = await api.bulkImportDeployments(items);
    const deps = await api.getDeployments();
    setDeployments(deps);
    showToast(res.message);
  };

  // To-Do CRUD handlers
  const handleCreateTodo = async (payload) => {
    const created = await api.createTodo(payload);
    setTodos((prev) => [created, ...prev]);
    const refreshedCfg = await api.getConfig();
    setConfig(refreshedCfg);
    showToast('To-Do added');
  };

  const handleUpdateTodo = async (id, payload) => {
    const updated = await api.updateTodo(id, payload);
    setTodos((prev) => prev.map((t) => (t._id === id ? updated : t)));
    showToast('To-Do updated');
  };

  const handleDeleteTodo = async (id) => {
    await api.deleteTodo(id);
    setTodos((prev) => prev.filter((t) => t._id !== id));
    showToast('To-Do deleted');
  };

  const handleBulkDeleteTodos = async (ids) => {
    await api.bulkDeleteTodos(ids);
    setTodos((prev) => prev.filter((t) => !ids.includes(t._id)));
    showToast(`Cleared ${ids.length} completed to-dos`);
  };

  // Notes CRUD handlers
  const handleCreateNote = async (payload) => {
    const created = await api.createNote(payload);
    setNotes((prev) => [created, ...prev]);
    const refreshedCfg = await api.getConfig();
    setConfig(refreshedCfg);
    showToast('Note saved');
  };

  const handleUpdateNote = async (id, payload) => {
    const updated = await api.updateNote(id, payload);
    setNotes((prev) => prev.map((n) => (n._id === id ? updated : n)));
    showToast('Note updated');
  };

  const handleDeleteNote = async (id) => {
    await api.deleteNote(id);
    setNotes((prev) => prev.filter((n) => n._id !== id));
    showToast('Note deleted');
  };

  const handleBulkImportNotes = async (items) => {
    const res = await api.bulkImportNotes(items);
    const updatedNotes = await api.getNotes();
    setNotes(updatedNotes);
    showToast(res.message);
  };

  // Important Links CRUD handlers
  const handleCreateLink = async (payload) => {
    const created = await api.createLink(payload);
    setLinks((prev) => [created, ...prev]);
    const refreshedCfg = await api.getConfig();
    setConfig(refreshedCfg);
    showToast('Link added');
  };

  const handleUpdateLink = async (id, payload) => {
    const updated = await api.updateLink(id, payload);
    setLinks((prev) => prev.map((l) => (l._id === id ? updated : l)));
    showToast('Link updated');
  };

  const handleDeleteLink = async (id) => {
    await api.deleteLink(id);
    setLinks((prev) => prev.filter((l) => l._id !== id));
    showToast('Link deleted');
  };

  const handleBulkImportLinks = async (items) => {
    const res = await api.bulkImportLinks(items);
    const updatedLinks = await api.getLinks();
    setLinks(updatedLinks);
    showToast(res.message);
  };

  // Dynamic Settings handlers
  const handleSaveConfig = async (newConfig) => {
    const updated = await api.updateConfig(newConfig);
    setConfig(updated);
    showToast('Dynamic configuration saved to MongoDB');
  };

  const handleResetConfigDefaults = async () => {
    const reset = await api.resetConfigDefaults();
    setConfig(reset);
    showToast('Settings reset to defaults');
  };

  const pendingTodoCount = todos.filter((t) => t.status !== 'Done').length;

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, activeClass: 'bg-blue-700 text-white shadow-sm', iconColor: 'text-sky-400' },
    { id: 'projects', label: 'Projects', icon: Layers, badge: workItems.length, activeClass: 'bg-blue-700 text-white shadow-sm', iconColor: 'text-blue-400' },
    { id: 'deployments', label: 'Deployments', icon: Rocket, badge: deployments.length, activeClass: 'bg-blue-700 text-white shadow-sm', iconColor: 'text-rose-400' },
    { id: 'todos', label: 'My To-Dos', icon: CheckSquare, badge: pendingTodoCount, activeClass: 'bg-blue-700 text-white shadow-sm', iconColor: 'text-indigo-400' },
    { id: 'notes', label: 'Notes', icon: StickyNote, badge: notes.length, activeClass: 'bg-blue-700 text-white shadow-sm', iconColor: 'text-amber-400' },
    { id: 'links', label: 'Imp Links', icon: Link2, badge: links.length, activeClass: 'bg-blue-700 text-white shadow-sm', iconColor: 'text-teal-400' },
    { id: 'settings', label: 'Settings', icon: Settings, activeClass: 'bg-blue-700 text-white shadow-sm', iconColor: 'text-slate-400' }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-700/80 shadow-md">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-slate-700 flex items-center justify-center font-black text-xs text-white shadow-sm ring-1 ring-white/15">
              TL
            </div>
            <div className="hidden xl:block">
              <div className="font-bold text-sm tracking-tight flex items-center gap-2 text-slate-100">
                {config?.organizationName || 'Tech Lead Hub'}
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold ${
                    dbHealth.dbState === 'connected'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  <Database className="w-2.5 h-2.5" />
                  {dbHealth.dbState === 'connected' ? 'DB' : 'Local'}
                </span>
              </div>
            </div>
          </div>

          {/* Center Navigation Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto py-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? item.activeClass
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : item.iconColor}`} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        isActive ? 'bg-blue-900/70 text-blue-100' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => openEmailStudioWithPreset(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold shadow-sm transition"
            >
              <Mail className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Status Email</span>
            </button>
            <button
              onClick={loadAllData}
              title="Refresh from MongoDB"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl shadow-lg text-white text-xs font-bold border flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-red-900 border-red-700'
              : 'bg-slate-900 border-slate-700'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              toast.type === 'error' ? 'bg-red-400' : 'bg-emerald-400'
            }`}
          />
          {toast.msg}
        </div>
      )}

      {/* MongoDB Disconnected Warning Banner (Helpful on Fresh Machine Setup) */}
      {dbHealth.dbState === 'disconnected' && (
        <div className="bg-amber-50 border-b border-amber-300 px-4 sm:px-6 py-2.5 text-xs text-amber-900">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong>MongoDB is not connected.</strong> Start your local MongoDB service (
              <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">net start MongoDB</code> on Windows or{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">docker compose up -d</code>) and click Refresh.
            </div>
            <button
              onClick={loadAllData}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <OverviewDashboardPage
            workItems={workItems}
            deployments={deployments}
            todos={todos}
            notes={notes}
            links={links}
            config={config}
            onNavigate={setActiveTab}
            onOpenEmailStudio={() => openEmailStudioWithPreset(null)}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectTrackingPage
            workItems={workItems}
            config={config}
            onSaveConfig={handleSaveConfig}
            onCreateItem={handleCreateWorkItem}
            onUpdateItem={handleUpdateWorkItem}
            onDeleteItem={handleDeleteWorkItem}
            onBulkDelete={handleBulkDeleteWorkItems}
            onBulkUpdate={handleBulkUpdateWorkItems}
            onBulkImport={handleBulkImportWorkItems}
            onOpenEmailStudio={openEmailStudioWithPreset}
          />
        )}

        {activeTab === 'deployments' && (
          <DeploymentTrackingPage
            deployments={deployments}
            workItems={workItems}
            config={config}
            onCreateDeployment={handleCreateDeployment}
            onUpdateDeployment={handleUpdateDeployment}
            onDeleteDeployment={handleDeleteDeployment}
            onBulkImportDeployments={handleBulkImportDeployments}
            onOpenEmailStudio={openEmailStudioWithPreset}
          />
        )}

        {activeTab === 'todos' && (
          <TodosPage
            todos={todos}
            config={config}
            onCreateTodo={handleCreateTodo}
            onUpdateTodo={handleUpdateTodo}
            onDeleteTodo={handleDeleteTodo}
            onBulkDeleteTodos={handleBulkDeleteTodos}
          />
        )}

        {activeTab === 'notes' && (
          <NotesPage
            notes={notes}
            config={config}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onBulkImportNotes={handleBulkImportNotes}
          />
        )}

        {activeTab === 'links' && (
          <ImportantLinksPage
            links={links}
            config={config}
            onCreateLink={handleCreateLink}
            onUpdateLink={handleUpdateLink}
            onDeleteLink={handleDeleteLink}
            onBulkImportLinks={handleBulkImportLinks}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsConfigPage
            config={config}
            onSaveConfig={handleSaveConfig}
            onResetDefaults={handleResetConfigDefaults}
          />
        )}
      </main>

      {/* Executive Status & Owner Follow-up Email Studio Modal */}
      <EmailReportStudio
        isOpen={isEmailStudioOpen}
        onClose={() => setIsEmailStudioOpen(false)}
        workItems={workItems}
        deployments={deployments}
        config={config}
        preset={emailStudioPreset}
      />
    </div>
  );
}
