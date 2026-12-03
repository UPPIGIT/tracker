import React, { useState, useMemo } from 'react';
import {
  StickyNote,
  Plus,
  Search,
  Pin,
  Trash2,
  Edit3,
  Copy,
  Download,
  Upload,
  X,
  Folder,
  Tag,
  CheckCircle2
} from 'lucide-react';

const COLOR_STYLES = {
  white: { card: 'bg-white border-slate-200', dot: 'bg-slate-200 border-slate-400', label: 'Clean White' },
  blue: { card: 'bg-blue-50/60 border-blue-200', dot: 'bg-blue-400 border-blue-600', label: 'Blue' },
  amber: { card: 'bg-amber-50/70 border-amber-200', dot: 'bg-amber-400 border-amber-600', label: 'Amber' },
  emerald: { card: 'bg-emerald-50/60 border-emerald-200', dot: 'bg-emerald-400 border-emerald-600', label: 'Emerald' },
  purple: { card: 'bg-purple-50/60 border-purple-200', dot: 'bg-purple-400 border-purple-600', label: 'Purple' },
  rose: { card: 'bg-rose-50/60 border-rose-200', dot: 'bg-rose-400 border-rose-600', label: 'Rose' }
};

export default function NotesPage({
  notes,
  config,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onBulkImportNotes
}) {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('ALL');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [editingNote, setEditingNote] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const foldersList = useMemo(() => {
    const defaults = ['General', 'Standup Minutes', '1:1 Notes', 'Architecture', 'Release Notes', 'Retrospective'];
    const set = new Set(config?.noteFolders?.length ? config.noteFolders : defaults);
    notes.forEach((n) => n.folder && set.add(n.folder));
    return Array.from(set);
  }, [config, notes]);

  const teamsList = useMemo(() => {
    const set = new Set((config?.teams || []).map((t) => t.name));
    notes.forEach((n) => n.team && set.add(n.team));
    return Array.from(set);
  }, [config, notes]);

  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => {
        if (folderFilter !== 'ALL' && n.folder !== folderFilter) return false;
        if (teamFilter !== 'ALL' && n.team !== teamFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hay = [n.title, n.content, n.folder, n.team, ...(n.tags || [])].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
      });
  }, [notes, folderFilter, teamFilter, search]);

  const openNewNote = () => {
    setEditingNote({
      title: '',
      content: '',
      folder: folderFilter !== 'ALL' ? folderFilter : foldersList[0] || 'General',
      team: teamFilter !== 'ALL' ? teamFilter : '',
      tagsText: '',
      color: 'white',
      isPinned: false
    });
  };

  const openEditNote = (note) => {
    setEditingNote({
      ...note,
      tagsText: (note.tags || []).join(', ')
    });
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!editingNote.title.trim()) return;
    const payload = {
      ...editingNote,
      tags: String(editingNote.tagsText || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    };
    delete payload.tagsText;

    if (editingNote._id) {
      await onUpdateNote(editingNote._id, payload);
    } else {
      await onCreateNote(payload);
    }
    setEditingNote(null);
  };

  const handleCopyNote = async (note) => {
    try {
      await navigator.clipboard.writeText(`${note.title}\n\n${note.content || ''}`);
      setCopiedId(note._id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      alert('Copy failed: ' + err.message);
    }
  };

  const handleDownloadSingleMd = (note) => {
    const md = `# ${note.title}\n\n- **Folder:** ${note.folder || 'General'}\n- **Team:** ${note.team || 'General'}\n- **Tags:** ${(note.tags || []).join(', ')}\n\n---\n\n${note.content || ''}\n`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.replace(/[^a-z0-9_-]/gi, '_').slice(0, 40)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAllJson = () => {
    const blob = new Blob([JSON.stringify(filteredNotes, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tech_lead_notes_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const list = Array.isArray(parsed) ? parsed : [];
        if (list.length > 0) await onBulkImportNotes(list);
      } catch (err) {
        alert('Invalid JSON file: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-2xl border-l-4 border-l-amber-400 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/30 shrink-0">
            <StickyNote className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">Tech Lead Notes & Meeting Scratchpad</h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Organize 1:1 notes, standup minutes, architecture decisions, and release checklists by dynamic folders & tags
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openNewNote}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            New Note
          </button>

          <button
            onClick={handleExportAllJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Backup JSON ({filteredNotes.length})
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            Import JSON
            <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
          </label>
        </div>
      </div>

      {/* Folder Pills + Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes by title, content, folder, or tag..."
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-300"
            />
          </div>

          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium"
          >
            <option value="ALL">All Teams / General</option>
            {teamsList.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          <button
            onClick={() => setFolderFilter('ALL')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
              folderFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Folder className="w-3.5 h-3.5" />
            All Folders ({notes.length})
          </button>
          {foldersList.map((f) => {
            const cnt = notes.filter((n) => n.folder === f).length;
            return (
              <button
                key={f}
                onClick={() => setFolderFilter(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  folderFilter === f
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f} ({cnt})
              </button>
            );
          })}
        </div>
      </div>

      {/* Notes Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredNotes.map((note) => {
          const style = COLOR_STYLES[note.color] || COLOR_STYLES.white;
          const updatedLabel = note.updatedAt
            ? new Date(note.updatedAt).toLocaleDateString()
            : '';

          return (
            <div
              key={note._id}
              className={`rounded-2xl border p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-3 ${style.card}`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-white/80 border border-slate-200 text-[10px] font-bold text-slate-700">
                        {note.folder || 'General'}
                      </span>
                      {note.team && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-100/80 text-[10px] font-bold text-blue-800">
                          {note.team}
                        </span>
                      )}
                    </div>
                    <h3
                      onClick={() => openEditNote(note)}
                      className="font-bold text-slate-900 text-sm leading-snug cursor-pointer hover:text-blue-700"
                    >
                      {note.title}
                    </h3>
                  </div>

                  <button
                    onClick={() => onUpdateNote(note._id, { isPinned: !note.isPinned })}
                    title={note.isPinned ? 'Unpin' : 'Pin Note'}
                    className={`p-1.5 rounded-lg shrink-0 ${
                      note.isPinned
                        ? 'bg-amber-200/80 text-amber-900'
                        : 'text-slate-400 hover:text-slate-700 hover:bg-white/70'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div
                  onClick={() => openEditNote(note)}
                  className="text-xs text-slate-700 whitespace-pre-line line-clamp-6 leading-relaxed cursor-pointer bg-white/60 rounded-xl p-3 border border-slate-200/60"
                >
                  {note.content || <span className="text-slate-400 italic">Click to write note content...</span>}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 min-w-0">
                  {(note.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/80 border border-slate-200 text-[10px] text-slate-600 font-medium"
                    >
                      <Tag className="w-2.5 h-2.5" /> {tag}
                    </span>
                  ))}
                  {updatedLabel && (
                    <span className="text-[10px] text-slate-400 ml-1">{updatedLabel}</span>
                  )}
                </div>

                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleCopyNote(note)}
                    title="Copy note text"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-white/80"
                  >
                    {copiedId === note._id ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDownloadSingleMd(note)}
                    title="Download as .md"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-white/80"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => openEditNote(note)}
                    title="Edit note"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-white/80"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDeleteNote(note._id)}
                    title="Delete note"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-white/80"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {filteredNotes.length === 0 && (
          <div className="md:col-span-2 xl:col-span-3 bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
            <StickyNote className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <div className="font-semibold text-slate-700">No notes found</div>
            <p className="text-xs mt-1">Click "New Note" to jot down meeting minutes, 1:1 notes, or architecture thoughts.</p>
          </div>
        )}
      </div>

      {/* Add / Edit Note Modal */}
      {editingNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">{editingNote._id ? 'Edit Note' : 'Create New Note'}</h3>
              <button onClick={() => setEditingNote(null)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNote} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Note Title *</label>
                <input
                  type="text"
                  required
                  value={editingNote.title}
                  onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })}
                  placeholder="e.g. Architecture Decision — Redis Rate Limiter"
                  className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Folder</label>
                  <input
                    list="note-folders-datalist"
                    value={editingNote.folder || ''}
                    onChange={(e) => setEditingNote({ ...editingNote, folder: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <datalist id="note-folders-datalist">
                    {foldersList.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Team (Optional)</label>
                  <select
                    value={editingNote.team || ''}
                    onChange={(e) => setEditingNote({ ...editingNote, team: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">General / All</option>
                    {teamsList.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={editingNote.tagsText || ''}
                    onChange={(e) => setEditingNote({ ...editingNote, tagsText: e.target.value })}
                    placeholder="standup, prod, 1on1"
                    className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Content</label>
                <textarea
                  rows={10}
                  value={editingNote.content || ''}
                  onChange={(e) => setEditingNote({ ...editingNote, content: e.target.value })}
                  placeholder="Write meeting notes, bullet points, checklists, or code snippets..."
                  className="w-full text-xs font-mono rounded-xl border border-slate-300 p-3 leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">Card Color:</span>
                  {Object.entries(COLOR_STYLES).map(([key, cfg]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEditingNote({ ...editingNote, color: key })}
                      title={cfg.label}
                      className={`w-5 h-5 rounded-full border-2 transition ${cfg.dot} ${
                        editingNote.color === key ? 'ring-2 ring-slate-900 scale-110' : ''
                      }`}
                    />
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingNote.isPinned)}
                    onChange={(e) => setEditingNote({ ...editingNote, isPinned: e.target.checked })}
                    className="rounded text-amber-600 w-4 h-4"
                  />
                  Pin Note to Top
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm"
                >
                  {editingNote._id ? 'Save Note' : 'Create Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
