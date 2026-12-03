import React, { useState, useEffect } from 'react';
import {
  Settings,
  Users,
  Sliders,
  Mail,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Download,
  Upload,
  CheckCircle2,
  AtSign,
  Send
} from 'lucide-react';
import { api } from '../services/api';

export default function SettingsConfigPage({ config, onSaveConfig, onResetDefaults }) {
  const [draft, setDraft] = useState(null);
  const [activeSubTab, setActiveSubTab] = useState('teams'); // teams | workflow | email
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  // Inputs for adding new items
  const [newTeamName, setNewTeamName] = useState('');
  const [newMember, setNewMember] = useState({ teamIndex: 0, name: '', role: 'Dev', email: '' });
  const [newContact, setNewContact] = useState({ name: '', email: '', role: 'Stakeholder', defaultType: 'CC' });
  const [newCategory, setNewCategory] = useState({ name: '', color: '#2563eb' });
  const [newState, setNewState] = useState({ name: '', category: 'active', color: '#2563eb' });
  const [newRelease, setNewRelease] = useState('');
  const [newSprint, setNewSprint] = useState('');
  const [newChecklistItem, setNewChecklistItem] = useState({ key: '', label: '' });
  const [newTodoCategory, setNewTodoCategory] = useState('');
  const [newNoteFolder, setNewNoteFolder] = useState('');
  const [newLinkCategory, setNewLinkCategory] = useState('');
  const [newPriority, setNewPriority] = useState({ name: '', level: 3, color: '#2563eb' });
  const [newWorkType, setNewWorkType] = useState({ name: '', color: '#4f46e5' });
  const [newDepEnv, setNewDepEnv] = useState({ name: '', color: '#0284c7' });
  const [newDepStatus, setNewDepStatus] = useState({ name: '', color: '#2563eb' });
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState(null);

  useEffect(() => {
    if (config) {
      const cloned = JSON.parse(JSON.stringify(config));
      if (!cloned.categories || cloned.categories.length === 0) {
        cloned.categories = [
          { name: 'Dev', color: '#2563eb' },
          { name: 'QA', color: '#7c3aed' },
          { name: 'BA', color: '#059669' },
          { name: 'Others', color: '#d97706' }
        ];
      }
      if (!cloned.contacts) {
        cloned.contacts = [];
      }
      setDraft(cloned);
    }
  }, [config]);

  if (!draft) return null;

  const hasUnsavedChanges = JSON.stringify(draft) !== JSON.stringify(config);

  const handlePersist = async () => {
    setSaving(true);
    try {
      await onSaveConfig(draft);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    const testRecipient = (draft.emailConfig?.defaultTo || draft.emailConfig?.fromEmail || draft.emailConfig?.smtpUser || '').trim();
    if (!testRecipient) {
      setTestEmailResult({ type: 'error', text: 'Enter a Default "To" Recipient or From Email first to send a test email.' });
      return;
    }
    setTestingEmail(true);
    setTestEmailResult(null);
    try {
      // Save current SMTP settings first so backend uses the latest values
      await onSaveConfig(draft);
      const res = await api.sendEmail({
        to: testRecipient,
        subject: `[Test Email] ${draft.organizationName || 'Tech Lead Command Center'} SMTP Check`,
        htmlBody: `<div style="font-family:Segoe UI,Arial,sans-serif;padding:16px;color:#1e293b;"><h3>SMTP Configuration Verified</h3><p>This is a test email from <strong>${draft.organizationName || 'Tech Lead Command Center'}</strong> confirming your outgoing mail settings are working.</p></div>`
      });
      setTestEmailResult({ type: 'success', text: res.message, previewUrl: res.previewUrl || null });
    } catch (err) {
      setTestEmailResult({ type: 'error', text: err.message });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleExportConfigJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tech_lead_hub_settings_backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportConfigJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        setDraft(parsed);
        await onSaveConfig(parsed);
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 3000);
      } catch (err) {
        alert('Invalid JSON config file: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Team helpers
  const addTeam = () => {
    if (!newTeamName.trim()) return;
    setDraft({
      ...draft,
      teams: [
        ...(draft.teams || []),
        {
          name: newTeamName.trim(),
          code: newTeamName.trim().substring(0, 4).toUpperCase(),
          lead: 'Tech Lead',
          color: '#2563eb',
          members: [],
          emailRecipients: { to: '', cc: '' }
        }
      ]
    });
    setNewTeamName('');
  };

  const removeTeam = (idx) => {
    setDraft({
      ...draft,
      teams: draft.teams.filter((_, i) => i !== idx)
    });
  };

  const addMemberToTeam = () => {
    if (!newMember.name.trim()) return;
    const updatedTeams = [...(draft.teams || [])];
    const target = updatedTeams[newMember.teamIndex];
    if (!target) return;
    const cleanEmail = newMember.email.trim();
    target.members = [
      ...(target.members || []),
      { name: newMember.name.trim(), role: newMember.role, email: cleanEmail }
    ];
    // Also auto-append to team's default To list if email is provided
    if (cleanEmail) {
      const currentTo = target.emailRecipients?.to ? target.emailRecipients.to.split(',').map((s) => s.trim()).filter(Boolean) : [];
      if (!currentTo.includes(cleanEmail)) {
        target.emailRecipients = {
          ...(target.emailRecipients || {}),
          to: [...currentTo, cleanEmail].join(', ')
        };
      }
    }
    setDraft({ ...draft, teams: updatedTeams });
    setNewMember({ ...newMember, name: '', email: '' });
  };

  const updateMemberEmail = (teamIdx, memberIdx, emailVal) => {
    const updatedTeams = [...draft.teams];
    updatedTeams[teamIdx].members[memberIdx].email = emailVal;
    setDraft({ ...draft, teams: updatedTeams });
  };

  const removeMemberFromTeam = (teamIdx, memberIdx) => {
    const updatedTeams = [...draft.teams];
    updatedTeams[teamIdx].members = updatedTeams[teamIdx].members.filter((_, i) => i !== memberIdx);
    setDraft({ ...draft, teams: updatedTeams });
  };

  // Global Address Book / Contacts helpers
  const addContactPerson = () => {
    if (!newContact.name.trim() || !newContact.email.trim()) return;
    setDraft({
      ...draft,
      contacts: [
        ...(draft.contacts || []),
        {
          name: newContact.name.trim(),
          email: newContact.email.trim(),
          role: newContact.role.trim() || 'Stakeholder',
          defaultType: newContact.defaultType || 'CC'
        }
      ]
    });
    setNewContact({ name: '', email: '', role: 'Stakeholder', defaultType: 'CC' });
  };

  const removeContactPerson = (idx) => {
    setDraft({
      ...draft,
      contacts: (draft.contacts || []).filter((_, i) => i !== idx)
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-2xl border-l-4 border-l-sky-400 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/30 shrink-0">
            <Settings className="w-5 h-5 text-sky-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              Dynamic Settings, People Directory & Email Configuration
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Add Person Name & Email for Team Members and Stakeholders — Click to use directly when sending Status Emails
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasUnsavedChanges && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
              Unsaved Changes
            </span>
          )}
          <button
            onClick={handlePersist}
            disabled={saving}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-xs font-semibold shadow-sm transition ${
              hasUnsavedChanges
                ? 'bg-amber-600 hover:bg-amber-500'
                : 'bg-blue-600 hover:bg-blue-500'
            }`}
          >
            {savedToast ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Save className="w-3.5 h-3.5" />}
            {savedToast ? 'Saved to MongoDB!' : saving ? 'Saving...' : 'Save All Settings'}
          </button>

          <button
            onClick={handleExportConfigJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            Backup Config
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            Restore Config
            <input type="file" accept=".json" onChange={handleImportConfigJson} className="hidden" />
          </label>

          <button
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'teams', label: 'Teams, Owners & Email Directory', icon: Users },
          { id: 'workflow', label: 'Categories, States, Priorities & Lists', icon: Sliders },
          { id: 'email', label: 'Email Template & SMTP Config', icon: Mail }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TEAMS, OWNERS & EMAIL DIRECTORY */}
      {activeSubTab === 'teams' && (
        <div className="space-y-6">
          {/* Top Row: Add Team + Add Person (Name, Category, Email) to Team */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Create New Engineering Team / Squad</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="e.g. Mobile Squad, Data Team..."
                  className="flex-1 text-xs rounded-xl border border-slate-300 px-3 py-2"
                />
                <button
                  type="button"
                  onClick={addTeam}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                >
                  <Plus className="w-4 h-4" /> Add Team
                </button>
              </div>
            </div>

            <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Add Person to Team (Name, Category & Email for Status Reports)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <select
                  value={newMember.teamIndex}
                  onChange={(e) => setNewMember({ ...newMember, teamIndex: Number(e.target.value) })}
                  className="text-xs rounded-xl border border-slate-300 px-2.5 py-2 bg-white"
                >
                  {(draft.teams || []).map((t, idx) => (
                    <option key={t.name} value={idx}>{t.name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newMember.name}
                  onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                  placeholder="Person Name *"
                  className="text-xs rounded-xl border border-slate-300 px-2.5 py-2"
                />
                <input
                  type="email"
                  value={newMember.email}
                  onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                  placeholder="person@org.com (Email)"
                  className="text-xs rounded-xl border border-slate-300 px-2.5 py-2"
                />
                <select
                  value={newMember.role}
                  onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                  className="text-xs rounded-xl border border-slate-300 px-2.5 py-2 bg-white"
                >
                  {(draft.categories || [{ name: 'Dev' }, { name: 'QA' }, { name: 'BA' }, { name: 'Others' }]).map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addMemberToTeam}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                >
                  <Plus className="w-4 h-4" /> Add Person
                </button>
              </div>
            </div>
          </div>

          {/* Global Stakeholders & Email Contacts Directory */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <AtSign className="w-4 h-4 text-indigo-600" />
                  Global Email Contacts & Stakeholders Directory (Managers, PMO, Leadership, DL)
                </h3>
                <p className="text-xs text-slate-500">
                  Add anyone's Name & Email here so you can select them with 1 click in the Status Email Studio (To / CC)
                </p>
              </div>
            </div>

            {/* Add Global Contact Form */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <input
                type="text"
                value={newContact.name}
                onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                placeholder="Person / Group Name *"
                className="text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
              />
              <input
                type="email"
                value={newContact.email}
                onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                placeholder="Email Address (e.g. lead@org.com) *"
                className="text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
              />
              <input
                type="text"
                value={newContact.role}
                onChange={(e) => setNewContact({ ...newContact, role: e.target.value })}
                placeholder="Role / Group (e.g. Manager, PMO)"
                className="text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
              />
              <select
                value={newContact.defaultType}
                onChange={(e) => setNewContact({ ...newContact, defaultType: e.target.value })}
                className="text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="To">Default: To Recipient</option>
                <option value="CC">Default: CC Recipient</option>
              </select>
              <button
                type="button"
                onClick={addContactPerson}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" /> Add Contact
              </button>
            </div>

            {/* Saved Global Contacts List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(draft.contacts || []).map((c, idx) => (
                <div
                  key={c.email + idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          c.defaultType === 'To'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {c.defaultType || 'CC'}
                      </span>
                      <span className="font-bold text-slate-900 truncate">{c.name}</span>
                      <span className="text-[10px] text-slate-400">({c.role})</span>
                    </div>
                    <div className="font-mono text-[11px] text-blue-700 truncate mt-0.5">{c.email}</div>
                  </div>
                  <button
                    onClick={() => removeContactPerson(idx)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Teams Grid with Editable Member Emails */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(draft.teams || []).map((team, tIdx) => (
              <div key={team.name + tIdx} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{team.name}</h4>
                      <span className="text-[11px] text-slate-400">{(team.members || []).length} team members</span>
                    </div>
                    <button
                      onClick={() => removeTeam(tIdx)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      title="Delete Team"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Roster List with Name, Role & Inline Email */}
                  <div className="mt-3 space-y-2">
                    {(team.members || []).map((m, mIdx) => (
                      <div
                        key={m.name + mIdx}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                m.role === 'Dev'
                                  ? 'bg-blue-100 text-blue-800'
                                  : m.role === 'QA'
                                  ? 'bg-purple-100 text-purple-800'
                                  : m.role === 'BA'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {m.role}
                            </span>
                            <span className="font-bold text-slate-900">{m.name}</span>
                          </div>
                          <button
                            onClick={() => removeMemberFromTeam(tIdx, mIdx)}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <input
                          type="email"
                          value={m.email || ''}
                          onChange={(e) => updateMemberEmail(tIdx, mIdx, e.target.value)}
                          placeholder="Add email (e.g. name@org.com)..."
                          className="w-full text-[11px] font-mono rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-blue-700"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Team Default Email Distribution */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Team Default Email Distribution</span>
                    <button
                      type="button"
                      onClick={() => {
                        const memberEmails = (team.members || [])
                          .map((m) => (m.email || '').trim())
                          .filter(Boolean);
                        if (memberEmails.length === 0) return;
                        const updated = [...draft.teams];
                        updated[tIdx].emailRecipients = {
                          ...(updated[tIdx].emailRecipients || {}),
                          to: memberEmails.join(', ')
                        };
                        setDraft({ ...draft, teams: updated });
                      }}
                      className="text-[10px] font-bold text-blue-600 hover:underline"
                    >
                      Auto-fill from Member Emails
                    </button>
                  </div>
                  <input
                    type="text"
                    value={team.emailRecipients?.to || ''}
                    onChange={(e) => {
                      const updated = [...draft.teams];
                      updated[tIdx].emailRecipients = {
                        ...(updated[tIdx].emailRecipients || {}),
                        to: e.target.value
                      };
                      setDraft({ ...draft, teams: updated });
                    }}
                    placeholder="To: squad@org.local"
                    className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    value={team.emailRecipients?.cc || ''}
                    onChange={(e) => {
                      const updated = [...draft.teams];
                      updated[tIdx].emailRecipients = {
                        ...(updated[tIdx].emailRecipients || {}),
                        cc: e.target.value
                      };
                      setDraft({ ...draft, teams: updated });
                    }}
                    placeholder="CC: managers@org.local"
                    className="w-full text-xs rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORIES, WORKFLOW STATES, RELEASES & SPRINTS */}
      {activeSubTab === 'workflow' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Dynamic Categories (Dev, QA, BA, Others, etc.) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Work Categories (Dev, QA, BA, Others, etc.)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Used to categorize Sprint Stories & Ad-hoc items in Project Tracking
              </p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCategory.name}
                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                placeholder="Add Category (e.g. DevOps, Security, Design)"
                className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
              <input
                type="color"
                value={newCategory.color}
                onChange={(e) => setNewCategory({ ...newCategory, color: e.target.value })}
                className="w-9 h-8 rounded border border-slate-300 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCategory.name.trim()) return;
                  setDraft({
                    ...draft,
                    categories: [...(draft.categories || []), { name: newCategory.name.trim(), color: newCategory.color }]
                  });
                  setNewCategory({ name: '', color: '#2563eb' });
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold"
              >
                Add Category
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {(draft.categories || []).map((cat, idx) => (
                <div
                  key={cat.name + idx}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: cat.color || '#2563eb' }}
                >
                  <span>{cat.name}</span>
                  <button
                    onClick={() =>
                      setDraft({ ...draft, categories: draft.categories.filter((_, i) => i !== idx) })
                    }
                    className="opacity-80 hover:opacity-100"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic Workflow States */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Workflow States & Badge Colors</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newState.name}
                onChange={(e) => setNewState({ ...newState, name: e.target.value })}
                placeholder="State Name (e.g. Perf Testing)"
                className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
              <select
                value={newState.category}
                onChange={(e) => setNewState({ ...newState, category: e.target.value })}
                className="text-xs rounded-lg border border-slate-300 px-2 py-1.5 bg-white"
              >
                <option value="todo">To-Do</option>
                <option value="active">In Dev</option>
                <option value="qa">QA / UAT</option>
                <option value="blocked">Blocked</option>
                <option value="done">Done</option>
              </select>
              <input
                type="color"
                value={newState.color}
                onChange={(e) => setNewState({ ...newState, color: e.target.value })}
                className="w-9 h-8 rounded border border-slate-300 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newState.name.trim()) return;
                  setDraft({ ...draft, states: [...(draft.states || []), { ...newState, name: newState.name.trim() }] });
                  setNewState({ name: '', category: 'active', color: '#2563eb' });
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {(draft.states || []).map((st, idx) => (
                <div
                  key={st.name + idx}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: st.color || '#2563eb' }}
                >
                  <span>{st.name}</span>
                  <button
                    onClick={() =>
                      setDraft({ ...draft, states: draft.states.filter((_, i) => i !== idx) })
                    }
                    className="opacity-80 hover:opacity-100"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Releases & Sprints */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Releases & Sprints</h3>

            {/* Releases */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Active Releases</label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={newRelease}
                  onChange={(e) => setNewRelease(e.target.value)}
                  placeholder="Add Release (e.g. R2027.02)"
                  className="flex-1 text-xs rounded-lg border border-slate-300 px-3 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newRelease.trim()) return;
                    setDraft({ ...draft, releases: [...(draft.releases || []), newRelease.trim()] });
                    setNewRelease('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                >
                  Add Release
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(draft.releases || []).map((r, i) => (
                  <span
                    key={r + i}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-mono font-semibold"
                  >
                    {r}
                    <button
                      onClick={() =>
                        setDraft({ ...draft, releases: draft.releases.filter((_, idx) => idx !== i) })
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Sprints */}
            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-bold text-slate-600 mb-1">Active Sprints</label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={newSprint}
                  onChange={(e) => setNewSprint(e.target.value)}
                  placeholder="Add Sprint (e.g. Sprint 44)"
                  className="flex-1 text-xs rounded-lg border border-slate-300 px-3 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newSprint.trim()) return;
                    setDraft({ ...draft, sprints: [...(draft.sprints || []), newSprint.trim()] });
                    setNewSprint('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                >
                  Add Sprint
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(draft.sprints || []).map((s, i) => (
                  <span
                    key={s + i}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold"
                  >
                    {s}
                    <button
                      onClick={() =>
                        setDraft({ ...draft, sprints: draft.sprints.filter((_, idx) => idx !== i) })
                      }
                      className="text-blue-400 hover:text-red-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Prod Deployment Checklist Gates */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Dynamic Prod Deployment Readiness Gates</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newChecklistItem.label}
                onChange={(e) =>
                  setNewChecklistItem({
                    label: e.target.value,
                    key: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '')
                  })
                }
                placeholder="e.g. Security / InfoSec Sign-off"
                className="flex-1 text-xs rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newChecklistItem.label.trim()) return;
                  setDraft({
                    ...draft,
                    deploymentChecklistItems: [
                      ...(draft.deploymentChecklistItems || []),
                      { key: newChecklistItem.key || `gate_${Date.now()}`, label: newChecklistItem.label.trim() }
                    ]
                  });
                  setNewChecklistItem({ key: '', label: '' });
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
              >
                Add Gate
              </button>
            </div>
            <div className="space-y-1.5">
              {(draft.deploymentChecklistItems || []).map((item, i) => (
                <div
                  key={item.key + i}
                  className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="font-semibold text-slate-800">{item.label}</span>
                  <button
                    onClick={() =>
                      setDraft({
                        ...draft,
                        deploymentChecklistItems: draft.deploymentChecklistItems.filter((_, idx) => idx !== i)
                      })
                    }
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic Workspace Lists: To-Do Categories, Note Folders & Important Link Categories */}
          <div className="md:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Lead Workspace Dynamic Lists (To-Do Categories, Note Folders & Link Categories)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize dropdown options for My To-Dos, Notes & Imp Links — stored dynamically in MongoDB
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* To-Do Categories */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="block text-xs font-bold text-indigo-800">My To-Do Categories</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newTodoCategory}
                    onChange={(e) => setNewTodoCategory(e.target.value)}
                    placeholder="e.g. Hiring, Escalation"
                    className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTodoCategory.trim()) return;
                      setDraft({
                        ...draft,
                        todoCategories: [...(draft.todoCategories || []), newTodoCategory.trim()]
                      });
                      setNewTodoCategory('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(draft.todoCategories || []).map((cat, idx) => (
                    <span
                      key={cat + idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-xs font-semibold"
                    >
                      {cat}
                      <button
                        onClick={() =>
                          setDraft({
                            ...draft,
                            todoCategories: draft.todoCategories.filter((_, i) => i !== idx)
                          })
                        }
                        className="text-indigo-400 hover:text-red-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Note Folders */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="block text-xs font-bold text-amber-800">Note Folders</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newNoteFolder}
                    onChange={(e) => setNewNoteFolder(e.target.value)}
                    placeholder="e.g. Design Docs, Interviews"
                    className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newNoteFolder.trim()) return;
                      setDraft({
                        ...draft,
                        noteFolders: [...(draft.noteFolders || []), newNoteFolder.trim()]
                      });
                      setNewNoteFolder('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(draft.noteFolders || []).map((f, idx) => (
                    <span
                      key={f + idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 text-xs font-semibold"
                    >
                      {f}
                      <button
                        onClick={() =>
                          setDraft({
                            ...draft,
                            noteFolders: draft.noteFolders.filter((_, i) => i !== idx)
                          })
                        }
                        className="text-amber-400 hover:text-red-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Important Link Categories */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="block text-xs font-bold text-emerald-800">Important Link Categories</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newLinkCategory}
                    onChange={(e) => setNewLinkCategory(e.target.value)}
                    placeholder="e.g. Cloud Console, HR"
                    className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newLinkCategory.trim()) return;
                      setDraft({
                        ...draft,
                        linkCategories: [...(draft.linkCategories || []), newLinkCategory.trim()]
                      });
                      setNewLinkCategory('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(draft.linkCategories || []).map((lc, idx) => (
                    <span
                      key={lc + idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold"
                    >
                      {lc}
                      <button
                        onClick={() =>
                          setDraft({
                            ...draft,
                            linkCategories: draft.linkCategories.filter((_, i) => i !== idx)
                          })
                        }
                        className="text-emerald-400 hover:text-red-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Priorities & Work Types */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Priorities & Work Item Types</h3>

            {/* Priorities */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-600">Priorities (Projects & To-Dos)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPriority.name}
                  onChange={(e) => setNewPriority({ ...newPriority, name: e.target.value })}
                  placeholder="e.g. P0 - Blocker, Urgent"
                  className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="color"
                  value={newPriority.color}
                  onChange={(e) => setNewPriority({ ...newPriority, color: e.target.value })}
                  className="w-9 h-8 rounded border border-slate-300 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newPriority.name.trim()) return;
                    setDraft({
                      ...draft,
                      priorities: [...(draft.priorities || []), { ...newPriority, name: newPriority.name.trim() }]
                    });
                    setNewPriority({ name: '', level: 3, color: '#2563eb' });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(draft.priorities || []).map((p, idx) => (
                  <span
                    key={p.name + idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: p.color || '#2563eb' }}
                  >
                    {p.name}
                    <button
                      onClick={() =>
                        setDraft({ ...draft, priorities: draft.priorities.filter((_, i) => i !== idx) })
                      }
                      className="opacity-80 hover:opacity-100"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Work Types */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-xs font-bold text-slate-600">Work Types (Sprint Story, Ad-hoc, etc.)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newWorkType.name}
                  onChange={(e) => setNewWorkType({ ...newWorkType, name: e.target.value })}
                  placeholder="e.g. Security Patch, Spike"
                  className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newWorkType.name.trim()) return;
                    setDraft({
                      ...draft,
                      workTypes: [...(draft.workTypes || []), { name: newWorkType.name.trim(), color: '#4f46e5' }]
                    });
                    setNewWorkType({ name: '', color: '#4f46e5' });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold"
                >
                  Add Type
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(draft.workTypes || []).map((wt, idx) => (
                  <span
                    key={wt.name + idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800"
                  >
                    {wt.name}
                    <button
                      onClick={() =>
                        setDraft({ ...draft, workTypes: draft.workTypes.filter((_, i) => i !== idx) })
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Deployment Environments & Deployment Statuses */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Deployment Environments & Statuses</h3>

            {/* Environments */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-600">Environments (Deployments & Imp Links)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDepEnv.name}
                  onChange={(e) => setNewDepEnv({ ...newDepEnv, name: e.target.value })}
                  placeholder="e.g. DR, SANDBOX, DEV"
                  className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newDepEnv.name.trim()) return;
                    setDraft({
                      ...draft,
                      deploymentEnvironments: [
                        ...(draft.deploymentEnvironments || []),
                        { name: newDepEnv.name.trim(), color: '#0284c7' }
                      ]
                    });
                    setNewDepEnv({ name: '', color: '#0284c7' });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                >
                  Add Env
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(draft.deploymentEnvironments || []).map((env, idx) => (
                  <span
                    key={env.name + idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold"
                  >
                    {env.name}
                    <button
                      onClick={() =>
                        setDraft({
                          ...draft,
                          deploymentEnvironments: draft.deploymentEnvironments.filter((_, i) => i !== idx)
                        })
                      }
                      className="text-rose-400 hover:text-red-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Deployment Statuses */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-xs font-bold text-slate-600">Deployment Statuses</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDepStatus.name}
                  onChange={(e) => setNewDepStatus({ ...newDepStatus, name: e.target.value })}
                  placeholder="e.g. Verification Pending, Cancelled"
                  className="flex-1 text-xs rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newDepStatus.name.trim()) return;
                    setDraft({
                      ...draft,
                      deploymentStatuses: [
                        ...(draft.deploymentStatuses || []),
                        { name: newDepStatus.name.trim(), color: '#2563eb' }
                      ]
                    });
                    setNewDepStatus({ name: '', color: '#2563eb' });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold"
                >
                  Add Status
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(draft.deploymentStatuses || []).map((st, idx) => (
                  <span
                    key={st.name + idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800"
                  >
                    {st.name}
                    <button
                      onClick={() =>
                        setDraft({
                          ...draft,
                          deploymentStatuses: draft.deploymentStatuses.filter((_, i) => i !== idx)
                        })
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EMAIL & SMTP CONFIGURATION */}
      {activeSubTab === 'email' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Email Branding & Template Defaults */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Status Email Branding & Template</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Organization / Header Sub-title</label>
                <input
                  type="text"
                  value={draft.organizationName || ''}
                  onChange={(e) => setDraft({ ...draft, organizationName: e.target.value })}
                  className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Banner Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.emailConfig?.headerAccentColor || '#1e3a8a'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, headerAccentColor: e.target.value }
                      })
                    }
                    className="w-10 h-9 rounded border border-slate-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draft.emailConfig?.headerAccentColor || '#1e3a8a'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, headerAccentColor: e.target.value }
                      })
                    }
                    className="flex-1 text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Subject Line Template (Supports {'{{team}}'}, {'{{sprint}}'}, {'{{release}}'}, {'{{date}}'})
              </label>
              <input
                type="text"
                value={draft.emailConfig?.subjectTemplate || ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    emailConfig: { ...draft.emailConfig, subjectTemplate: e.target.value }
                  })
                }
                className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Banner Main Heading</label>
              <input
                type="text"
                value={draft.emailConfig?.headerTitle || ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    emailConfig: { ...draft.emailConfig, headerTitle: e.target.value }
                  })
                }
                className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Default Greeting / Intro Paragraph</label>
              <textarea
                rows={3}
                value={draft.emailConfig?.introNote || ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    emailConfig: { ...draft.emailConfig, introNote: e.target.value }
                  })
                }
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Signature / Footer</label>
              <textarea
                rows={2}
                value={draft.emailConfig?.footerSignature || ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    emailConfig: { ...draft.emailConfig, footerSignature: e.target.value }
                  })
                }
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5"
              />
            </div>
          </div>

          {/* SMTP & Default Recipients */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Default Recipients & SMTP Server Settings</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Default "To" Recipients</label>
                <input
                  type="text"
                  value={draft.emailConfig?.defaultTo || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      emailConfig: { ...draft.emailConfig, defaultTo: e.target.value }
                    })
                  }
                  placeholder="stakeholders@org.com"
                  className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Default "CC" Recipients</label>
                <input
                  type="text"
                  value={draft.emailConfig?.defaultCc || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      emailConfig: { ...draft.emailConfig, defaultCc: e.target.value }
                    })
                  }
                  placeholder="pmo@org.com"
                  className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="text-xs font-bold text-slate-800">
                Sender Identity & SMTP Outgoing Mail Server (Password Optional for Internal Relays)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">From Display Name</label>
                  <input
                    type="text"
                    value={draft.emailConfig?.fromName || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, fromName: e.target.value }
                      })
                    }
                    placeholder="Engineering Tech Lead"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">From Email Address</label>
                  <input
                    type="email"
                    value={draft.emailConfig?.fromEmail || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, fromEmail: e.target.value }
                      })
                    }
                    placeholder="techlead@org.com"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">SMTP Host</label>
                  <input
                    type="text"
                    value={draft.emailConfig?.smtpHost || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, smtpHost: e.target.value }
                      })
                    }
                    placeholder="smtp.office365.com or internal-relay.org.local"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">SMTP Port</label>
                  <input
                    type="number"
                    value={draft.emailConfig?.smtpPort || 587}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, smtpPort: Number(e.target.value) }
                      })
                    }
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    SMTP Username <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={draft.emailConfig?.smtpUser || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, smtpUser: e.target.value }
                      })
                    }
                    placeholder="Leave blank for open corporate relay"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    SMTP Password / App Password <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="password"
                    value={draft.emailConfig?.smtpPass || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, smtpPass: e.target.value }
                      })
                    }
                    placeholder="Optional for internal SMTP relays"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.emailConfig?.smtpSecure)}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        emailConfig: { ...draft.emailConfig, smtpSecure: e.target.checked }
                      })
                    }
                    className="rounded text-blue-600 w-4 h-4"
                  />
                  Use SSL/TLS (check for Port 465; leave unchecked for Port 25 / 587)
                </label>

                <button
                  type="button"
                  disabled={testingEmail}
                  onClick={handleSendTestEmail}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-400" />
                  {testingEmail ? 'Sending Test...' : 'Save & Send Test Email'}
                </button>
              </div>

              {testEmailResult && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium space-y-1 ${
                    testEmailResult.type === 'success'
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  <div>{testEmailResult.text}</div>
                  {testEmailResult.previewUrl && (
                    <a
                      href={testEmailResult.previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 font-bold underline"
                    >
                      Open Test Email Preview
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
