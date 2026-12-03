import React, { useState, useEffect, useMemo } from 'react';
import {
  Cpu,
  StickyNote,
  Plus,
  X,
  Save,
  Copy,
  Check,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export default function ProjectTechNotesPanel({
  config,
  teamsList = [],
  selectedTeamFilter = 'ALL',
  onSaveConfig
}) {
  const [isOpen, setIsOpen] = useState(true);
  const [manualTeam, setManualTeam] = useState('');
  const [newTechInput, setNewTechInput] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [savingTech, setSavingTech] = useState(false);
  const [copied, setCopied] = useState(false);

  const availableTeams = useMemo(() => {
    const set = new Set((config?.teams || []).map((t) => t.name).filter(Boolean));
    teamsList.forEach((t) => t && set.add(t));
    return Array.from(set);
  }, [config, teamsList]);

  const activeTeamName = useMemo(() => {
    if (selectedTeamFilter && selectedTeamFilter !== 'ALL') {
      return selectedTeamFilter;
    }
    if (manualTeam && availableTeams.includes(manualTeam)) {
      return manualTeam;
    }
    return availableTeams[0] || '';
  }, [selectedTeamFilter, manualTeam, availableTeams]);

  const activeTeamObj = useMemo(() => {
    return (config?.teams || []).find((t) => t.name === activeTeamName) || null;
  }, [config, activeTeamName]);

  const techStack = useMemo(() => {
    return Array.isArray(activeTeamObj?.techStack) ? activeTeamObj.techStack : [];
  }, [activeTeamObj]);

  const savedNotes = activeTeamObj?.projectNotes || '';
  const isNotesDirty = notesDraft !== savedNotes;

  useEffect(() => {
    setNotesDraft(savedNotes);
  }, [activeTeamName, savedNotes]);

  // Suggestions from other teams' tech stacks (dynamic, zero hardcoding)
  const suggestedTechs = useMemo(() => {
    const existing = new Set(techStack.map((t) => t.toLowerCase()));
    const pool = new Set();
    (config?.teams || []).forEach((team) => {
      (team.techStack || []).forEach((tech) => {
        if (tech && !existing.has(tech.toLowerCase())) {
          pool.add(tech);
        }
      });
    });
    return Array.from(pool).slice(0, 8);
  }, [config, techStack]);

  const saveTeamPatch = async (patch) => {
    if (!config || !activeTeamName || !onSaveConfig) return;
    const currentTeams = Array.isArray(config.teams) ? [...config.teams] : [];
    const idx = currentTeams.findIndex((t) => t.name === activeTeamName);

    if (idx >= 0) {
      currentTeams[idx] = { ...currentTeams[idx], ...patch };
    } else {
      currentTeams.push({
        name: activeTeamName,
        code: activeTeamName.replace(/[^A-Za-z0-9]/g, '').slice(0, 5).toUpperCase() || 'TEAM',
        lead: 'Tech Lead',
        color: '#2563eb',
        members: [],
        emailRecipients: { to: '', cc: '' },
        techStack: [],
        projectNotes: '',
        ...patch
      });
    }

    await onSaveConfig({ ...config, teams: currentTeams });
  };

  const handleAddTech = async (e, directValue = null) => {
    if (e) e.preventDefault();
    const raw = directValue !== null ? directValue : newTechInput;
    const additions = String(raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (additions.length === 0) return;

    const existingLower = new Set(techStack.map((t) => t.toLowerCase()));
    const merged = [...techStack];
    additions.forEach((item) => {
      if (!existingLower.has(item.toLowerCase())) {
        merged.push(item);
        existingLower.add(item.toLowerCase());
      }
    });

    if (merged.length === techStack.length) {
      setNewTechInput('');
      return;
    }

    setSavingTech(true);
    try {
      await saveTeamPatch({ techStack: merged });
      if (directValue === null) setNewTechInput('');
    } finally {
      setSavingTech(false);
    }
  };

  const handleRemoveTech = async (techToRemove) => {
    setSavingTech(true);
    try {
      const updated = techStack.filter((t) => t !== techToRemove);
      await saveTeamPatch({ techStack: updated });
    } finally {
      setSavingTech(false);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      await saveTeamPatch({ projectNotes: notesDraft });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleCopyNotes = async () => {
    const text = `[${activeTeamName}]\nTech Stack: ${techStack.join(', ') || 'Not specified'}\n\nProject Notes:\n${notesDraft || '(None)'}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (availableTeams.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Compact Header Bar */}
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 uppercase tracking-wider">
            <Cpu className="w-4 h-4 text-blue-600" />
            Project Tech Stack & Notes
          </div>

          {selectedTeamFilter !== 'ALL' ? (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
              {activeTeamName}
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {availableTeams.map((team) => {
                const isActive = team === activeTeamName;
                return (
                  <button
                    key={team}
                    type="button"
                    onClick={() => setManualTeam(team)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {team}
                  </button>
                );
              })}
            </div>
          )}

          {!isOpen && (
            <span className="text-xs text-slate-500 hidden md:inline">
              • {techStack.length} tech{techStack.length === 1 ? '' : 's'}
              {savedNotes ? ' • Notes added' : ''}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition"
        >
          {isOpen ? (
            <>
              Hide <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              Show <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      {/* Expandable 2-Column Content */}
      {isOpen && (
        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Tech Stack */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-3 lg:border-r lg:border-slate-100 lg:pr-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-blue-600" />
                  Tech Stack ({techStack.length})
                </h3>
                {savingTech && (
                  <span className="text-[11px] font-medium text-blue-600">Saving...</span>
                )}
              </div>

              {techStack.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-2">
                  No technologies added for {activeTeamName} yet. Add languages, frameworks, databases, or cloud services below.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {techStack.map((tech) => (
                    <span
                      key={tech}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-900 border border-blue-200"
                    >
                      {tech}
                      <button
                        type="button"
                        onClick={() => handleRemoveTech(tech)}
                        disabled={savingTech}
                        title={`Remove ${tech}`}
                        className="text-blue-400 hover:text-rose-600 transition"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Quick-add form */}
              <form onSubmit={handleAddTech} className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newTechInput}
                  onChange={(e) => setNewTechInput(e.target.value)}
                  placeholder="Add tech (e.g. React, Java 17, Kafka, AWS)..."
                  className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
                <button
                  type="submit"
                  disabled={savingTech || !newTechInput.trim()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold transition shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </form>
            </div>

            {suggestedTechs.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Quick-add from other projects:
                </div>
                <div className="flex flex-wrap gap-1">
                  {suggestedTechs.map((tech) => (
                    <button
                      key={tech}
                      type="button"
                      disabled={savingTech}
                      onClick={() => handleAddTech(null, tech)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-800 transition"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      {tech}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Project Notes */}
          <div className="lg:col-span-7 flex flex-col space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5 text-amber-600" />
                Project Notes — {activeTeamName}
                {isNotesDirty && (
                  <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 normal-case">
                    Unsaved
                  </span>
                )}
              </h3>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyNotes}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  disabled={savingNotes || !isNotesDirty}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-600 disabled:opacity-40 text-white shadow-sm transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingNotes ? 'Saving...' : 'Save Notes'}
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder={`Add architecture decisions, deployment windows, repo/environment notes, dependencies, or key risks for ${activeTeamName}...`}
              className="w-full px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 bg-amber-50/30 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 resize-y"
            />
          </div>
        </div>
      )}
    </div>
  );
}
