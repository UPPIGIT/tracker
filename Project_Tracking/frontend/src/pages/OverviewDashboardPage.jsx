import React, { useMemo } from 'react';
import {
  Layers,
  Rocket,
  AlertOctagon,
  CheckCircle2,
  Mail,
  Users,
  ArrowRight,
  Calendar,
  CheckSquare,
  StickyNote,
  Link2,
  ExternalLink
} from 'lucide-react';

export default function OverviewDashboardPage({
  workItems,
  deployments,
  todos = [],
  notes = [],
  links = [],
  config,
  onNavigate,
  onOpenEmailStudio
}) {
  const todayStr = new Date().toISOString().split('T')[0];
  const pendingTodos = useMemo(() => todos.filter((t) => t.status !== 'Done'), [todos]);
  const overdueTodos = useMemo(
    () => pendingTodos.filter((t) => t.dueDate && t.dueDate < todayStr),
    [pendingTodos, todayStr]
  );
  const pinnedLinks = useMemo(() => links.filter((l) => l.isPinned).slice(0, 6), [links]);
  const getOwnersText = (item) => {
    if (Array.isArray(item.owners) && item.owners.length > 0) {
      return item.owners.join(', ');
    }
    const legacy = [item.assignees?.dev, item.assignees?.qa, item.assignees?.ba]
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    return legacy.length > 0 ? Array.from(new Set(legacy)).join(', ') : 'Unassigned';
  };

  const teamSummaries = useMemo(() => {
    const teams = (config?.teams || []).map((t) => t.name);
    workItems.forEach((i) => {
      if (i.team && !teams.includes(i.team)) teams.push(i.team);
    });

    return teams.map((teamName) => {
      const items = workItems.filter((i) => i.team === teamName);
      const stories = items.filter((i) => !String(i.workType).toLowerCase().includes('ad-hoc')).length;
      const adhoc = items.filter((i) => String(i.workType).toLowerCase().includes('ad-hoc')).length;
      const devCat = items.filter((i) => (i.category || 'Dev').toLowerCase() === 'dev').length;
      const qaCat = items.filter((i) => (i.category || '').toLowerCase() === 'qa').length;
      const baOthersCat = items.filter((i) => !['dev', 'qa'].includes((i.category || 'Dev').toLowerCase())).length;
      const done = items.filter((i) => /done|complete|prod/i.test(i.state)).length;
      const blocked = items.filter((i) => i.isBlocked || /block/i.test(i.state)).length;
      const teamConfig = (config?.teams || []).find((t) => t.name === teamName);

      return {
        teamName,
        total: items.length,
        stories,
        adhoc,
        devCat,
        qaCat,
        baOthersCat,
        done,
        blocked,
        memberCount: teamConfig?.members?.length || 0
      };
    });
  }, [workItems, config]);

  const upcomingProdDeps = useMemo(
    () => deployments.filter((d) => d.status !== 'Completed'),
    [deployments]
  );

  const blockers = useMemo(
    () => workItems.filter((i) => i.isBlocked || /block/i.test(i.state)),
    [workItems]
  );

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-blue-400">
            {config?.organizationName || 'Tech Lead Command Center'}
          </span>
          <h1 className="text-2xl font-extrabold mt-1">
            Multi-Team Engineering & Prod Deployment Overview
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Daily standup tracking across Categories (Dev, QA, BA, Others) & Owner(s) • Sprint Stories & Ad-hoc • Upcoming Prod Releases
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => onNavigate('projects')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow transition"
          >
            <Layers className="w-4 h-4" />
            Open Project Tracking
          </button>
          <button
            onClick={() => onNavigate('deployments')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow transition"
          >
            <Rocket className="w-4 h-4" />
            Open Deployments
          </button>
          <button
            onClick={onOpenEmailStudio}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow transition"
          >
            <Mail className="w-4 h-4" />
            Generate Daily Status Email
          </button>
        </div>
      </div>

      {/* Team-by-Team Matrix */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            Team-Wise Daily Work Breakdown by Category (Dev / QA / BA / Others)
          </h2>
          <button
            onClick={() => onNavigate('projects')}
            className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
          >
            View All Work Items <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {teamSummaries.map((t) => (
            <div
              key={t.teamName}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{t.teamName}</h3>
                  <span className="text-xs text-slate-500">{t.memberCount} Team Members</span>
                </div>
                <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-extrabold">
                  {t.total} Items ({t.done} Done)
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100">
                  <div className="text-lg font-extrabold text-blue-700">{t.devCat}</div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Dev Category</div>
                </div>
                <div className="p-2.5 rounded-xl bg-purple-50/70 border border-purple-100">
                  <div className="text-lg font-extrabold text-purple-700">{t.qaCat}</div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">QA Category</div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                  <div className="text-lg font-extrabold text-emerald-700">{t.baOthersCat}</div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">BA & Others</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1 text-slate-600">
                <span>
                  Stories: <strong>{t.stories}</strong> • Ad-hoc: <strong>{t.adhoc}</strong>
                </span>
                {t.blocked > 0 ? (
                  <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold">
                    {t.blocked} Blocked
                  </span>
                ) : (
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> No Blockers
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Split: Active Blockers & Upcoming Prod Deployments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Active Blockers */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-red-600" />
              Active Blockers & Escalations ({blockers.length})
            </h3>
            <button
              onClick={() => onNavigate('projects')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Manage in Tracker
            </button>
          </div>

          {blockers.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
              Zero active blockers across all teams!
            </div>
          ) : (
            <div className="space-y-2.5">
              {blockers.map((b) => (
                <div
                  key={b._id}
                  className="p-3.5 rounded-xl bg-red-50/60 border border-red-200 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-red-700">
                      {b.externalId} • {b.team} ({b.category || 'Dev'})
                    </span>
                    <span className="font-semibold text-slate-700">
                      Owner(s): {getOwnersText(b)}
                    </span>
                  </div>
                  <div className="font-bold text-slate-900">{b.title}</div>
                  <div className="text-red-800">
                    <strong>Blocker:</strong> {b.blockerReason || b.dailyNotes}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Prod Deployments */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Rocket className="w-4 h-4 text-rose-600" />
              Upcoming Production & Stage Deployments ({upcomingProdDeps.length})
            </h3>
            <button
              onClick={() => onNavigate('deployments')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Open Deployment Hub
            </button>
          </div>

          <div className="space-y-2.5">
            {upcomingProdDeps.map((d) => (
              <div
                key={d._id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px]">
                      {d.environment}
                    </span>
                    <span className="font-mono font-bold text-blue-700">{d.releaseVersion}</span>
                    <span className="text-slate-500 font-semibold">• {d.team}</span>
                  </div>
                  <div className="font-bold text-slate-900 mt-1">{d.title}</div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-bold text-slate-800 flex items-center justify-end gap-1">
                    <Calendar className="w-3.5 h-3.5 text-rose-600" />
                    {d.scheduledDate}
                  </div>
                  <div className="text-[11px] text-slate-500">{d.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Personal Tech Lead Workspace Strip: My To-Dos, Notes & Pinned Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-indigo-600" />
              My Active To-Dos ({pendingTodos.length})
              {overdueTodos.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                  {overdueTodos.length} Overdue
                </span>
              )}
            </h3>
            <button
              onClick={() => onNavigate('todos')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Open To-Dos
            </button>
          </div>
          {pendingTodos.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
              All caught up! No pending to-dos.
            </div>
          ) : (
            <div className="space-y-2">
              {pendingTodos.slice(0, 4).map((t) => (
                <div
                  key={t._id}
                  onClick={() => onNavigate('todos')}
                  className="p-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50/50 border border-slate-200 cursor-pointer flex items-center justify-between gap-2 text-xs"
                >
                  <div className="truncate font-semibold text-slate-800">{t.title}</div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">{t.dueDate || t.priority}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-emerald-600" />
              Pinned Quick-Launch Links ({pinnedLinks.length}) & Notes ({notes.length})
            </h3>
            <div className="flex items-center gap-3">
              <button
                onClick={() => onNavigate('notes')}
                className="text-xs font-semibold text-amber-700 hover:underline inline-flex items-center gap-1"
              >
                <StickyNote className="w-3.5 h-3.5" /> Notes ({notes.length})
              </button>
              <button
                onClick={() => onNavigate('links')}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                All Links ({links.length})
              </button>
            </div>
          </div>

          {pinnedLinks.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
              Pin your favorite Jira, Grafana, or CI/CD URLs in "Imp Links" to launch them here in 1 click.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {pinnedLinks.map((link) => (
                <a
                  key={link._id}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-xl bg-slate-50 hover:bg-emerald-50/60 border border-slate-200 hover:border-emerald-300 flex items-center justify-between gap-2 transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{link.title}</div>
                    <div className="text-[10px] text-slate-500 truncate">{link.category} • {link.environment}</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-emerald-600 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
