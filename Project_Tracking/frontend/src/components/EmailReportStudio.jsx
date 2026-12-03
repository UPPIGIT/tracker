import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Mail,
  Copy,
  Send,
  Download,
  CheckCircle2,
  X,
  Filter,
  Users,
  UserPlus,
  ExternalLink,
  LayoutTemplate,
  ChevronDown,
  MessageSquare
} from 'lucide-react';
import { api } from '../services/api';

export default function EmailReportStudio({
  isOpen,
  onClose,
  workItems = [],
  deployments = [],
  config,
  preset = null
}) {
  const emailCfg = config?.emailConfig || {};
  const todayStr = new Date().toISOString().split('T')[0];

  // Template Styles:
  // 'owner_simple'     = Simple Owner Story Follow-up (Greeting + Stories Table)
  // 'team_daily'       = Clean Daily Standup Table (Greeting + Blockers + Stories Table)
  // 'deployments_only' = Separate Prod Deployment Email (Greeting + Prod Deployments Table ONLY)
  // 'full_exec'        = Full Executive Report (Banner + KPIs + Stories + Prod Deployments)
  const [templateStyle, setTemplateStyle] = useState('team_daily');
  const [selectedTeam, setSelectedTeam] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedSprint, setSelectedSprint] = useState('ALL');
  const [selectedRelease, setSelectedRelease] = useState('ALL');
  const [selectedOwners, setSelectedOwners] = useState([]);
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [selectedDeploymentIds, setSelectedDeploymentIds] = useState([]);

  // Fine-grained section toggles
  const [includeBanner, setIncludeBanner] = useState(false);
  const [includeKpis, setIncludeKpis] = useState(false);
  const [includeBlockers, setIncludeBlockers] = useState(false);
  const [includeStories, setIncludeStories] = useState(true);
  const [includeLeadComments, setIncludeLeadComments] = useState(false);
  const [includeDeployments, setIncludeDeployments] = useState(false);

  // Selected To & CC emails as Arrays of email strings + custom typing input
  const [toEmails, setToEmails] = useState([]);
  const [ccEmails, setCcEmails] = useState([]);
  const [toInput, setToInput] = useState('');
  const [ccInput, setCcInput] = useState('');
  const [showToDropdown, setShowToDropdown] = useState(false);
  const [showCcDropdown, setShowCcDropdown] = useState(false);

  const [greetingText, setGreetingText] = useState(
    'Hi Team,\n\nPlease find the current status of the work items below:'
  );
  const [customSubjectOverride, setCustomSubjectOverride] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedChat, setCopiedChat] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState(null);

  const emailPreviewRef = useRef(null);

  // Build unified directory of all saved people with emails (from Team Members + Global Contacts)
  const directoryContacts = useMemo(() => {
    const map = new Map();
    (config?.teams || []).forEach((t) => {
      (t.members || []).forEach((m) => {
        if (m.email && m.email.trim()) {
          const clean = m.email.trim();
          map.set(clean.toLowerCase(), {
            name: m.name,
            email: clean,
            group: t.name,
            role: m.role || 'Member'
          });
        }
      });
    });
    (config?.contacts || []).forEach((c) => {
      if (c.email && c.email.trim()) {
        const clean = c.email.trim();
        map.set(clean.toLowerCase(), {
          name: c.name,
          email: clean,
          group: 'Stakeholder',
          role: c.role || 'Contact',
          defaultType: c.defaultType || 'CC'
        });
      }
    });
    return Array.from(map.values());
  }, [config]);

  const parseCsvEmails = (str) =>
    String(str || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const getEmailDisplayName = (emailStr) => {
    const found = directoryContacts.find((c) => c.email.toLowerCase() === emailStr.toLowerCase());
    return found ? `${found.name} <${found.email}>` : emailStr;
  };

  const getItemOwnersList = (item) => {
    if (Array.isArray(item.owners) && item.owners.length > 0) {
      return item.owners;
    }
    const legacy = [item.assignees?.dev, item.assignees?.qa, item.assignees?.ba]
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    return Array.from(new Set(legacy));
  };

  const getItemOwnersText = (item) => {
    const list = getItemOwnersList(item);
    return list.length > 0 ? list.join(', ') : '-';
  };

  const getDeploymentOwnersList = (dep) => {
    if (Array.isArray(dep.ownerNames) && dep.ownerNames.length > 0) {
      return dep.ownerNames;
    }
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

  const allOwnerNames = useMemo(() => {
    const set = new Set();
    (config?.teams || []).forEach((t) => (t.members || []).forEach((m) => m.name && set.add(m.name)));
    workItems.forEach((i) => getItemOwnersList(i).forEach((o) => set.add(o)));
    deployments.forEach((d) => getDeploymentOwnersList(d).forEach((o) => set.add(o)));
    return Array.from(set);
  }, [config, workItems, deployments]);

  const applyTemplatePreset = (mode, ownersList = selectedOwners) => {
    setTemplateStyle(mode);
    const names = ownersList.length > 0 ? ownersList.join(', ') : 'Team';

    if (mode === 'owner_simple') {
      setIncludeBanner(false);
      setIncludeKpis(false);
      setIncludeBlockers(false);
      setIncludeStories(true);
      setIncludeDeployments(false);
      setGreetingText(
        `Hi ${names},\n\nCould you please review and share a quick update on the following work item(s):`
      );
    } else if (mode === 'team_daily') {
      setIncludeBanner(false);
      setIncludeKpis(false);
      setIncludeBlockers(true);
      setIncludeStories(true);
      setIncludeDeployments(false);
      setGreetingText(
        `Hi ${names},\n\nPlease find below today's engineering work status update (${todayStr}):`
      );
    } else if (mode === 'deployments_only') {
      setIncludeBanner(false);
      setIncludeKpis(false);
      setIncludeBlockers(false);
      setIncludeStories(false);
      setIncludeDeployments(true);
      setGreetingText(
        `Hi ${names},\n\nPlease find below the upcoming Production Deployment details. Could you please review and share the latest readiness / sign-off updates:`
      );
    } else if (mode === 'full_exec') {
      setIncludeBanner(true);
      setIncludeKpis(true);
      setIncludeBlockers(true);
      setIncludeStories(true);
      setIncludeDeployments(true);
      setGreetingText(
        emailCfg.introNote ||
          'Hi Everyone,\n\nPlease find below the daily engineering work status and upcoming production deployments.'
      );
    }
  };

  // Initialize when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setSendFeedback(null);
    setShowToDropdown(false);
    setShowCcDropdown(false);

    // Case 1: Opened from Prod Deployments page (Separate Prod Deployment Email / Ask Owner for Updates)
    if (preset && preset.mode === 'deployments') {
      const targetOwners = preset.owners || [];
      const targetDepIds = preset.deploymentIds || [];
      setSelectedOwners(targetOwners);
      setSelectedDeploymentIds(targetDepIds);
      setSelectedItemIds([]);
      setSelectedTeam(preset.team || 'ALL');
      setSelectedCategory('ALL');
      setSelectedSprint('ALL');
      setSelectedRelease('ALL');

      applyTemplatePreset('deployments_only', targetOwners);

      const ownerLower = new Set(targetOwners.map((o) => o.toLowerCase()));
      const matchedEmails = directoryContacts
        .filter((c) => ownerLower.has(c.name.toLowerCase()))
        .map((c) => c.email);

      setToEmails(matchedEmails.length > 0 ? matchedEmails : parseCsvEmails(emailCfg.defaultTo));
      setCcEmails(parseCsvEmails(emailCfg.defaultCc));

      setCustomSubjectOverride(
        preset.subject ||
          (targetOwners.length > 0
            ? `[Prod Deployment Readiness Update] ${targetOwners.join(', ')} (${todayStr})`
            : `[Upcoming Prod Deployments] Readiness & Sign-off Status (${todayStr})`)
      );
    } else if (preset && (preset.owners?.length > 0 || preset.itemIds?.length > 0)) {
      // Case 2: Opened from Project Tracking for 1 or more Story Owners
      const targetOwners = preset.owners || [];
      const targetIds = preset.itemIds || [];
      setSelectedOwners(targetOwners);
      setSelectedItemIds(targetIds);
      setSelectedDeploymentIds([]);
      setSelectedTeam('ALL');
      setSelectedCategory('ALL');
      setSelectedSprint('ALL');
      setSelectedRelease('ALL');

      applyTemplatePreset('owner_simple', targetOwners);

      const ownerLower = new Set(targetOwners.map((o) => o.toLowerCase()));
      const matchedEmails = directoryContacts
        .filter((c) => ownerLower.has(c.name.toLowerCase()))
        .map((c) => c.email);

      setToEmails(matchedEmails.length > 0 ? matchedEmails : parseCsvEmails(emailCfg.defaultTo));
      setCcEmails(parseCsvEmails(emailCfg.defaultCc));

      setCustomSubjectOverride(
        targetOwners.length > 0
          ? `Status Update / Follow-up: ${targetOwners.join(', ')} (${todayStr})`
          : `Work Item Status Follow-up (${todayStr})`
      );
    } else {
      // Case 3: General Status Email
      setSelectedOwners([]);
      setSelectedItemIds([]);
      setSelectedDeploymentIds([]);
      setCustomSubjectOverride('');
      setToEmails(parseCsvEmails(emailCfg.defaultTo));
      setCcEmails(parseCsvEmails(emailCfg.defaultCc));
      applyTemplatePreset('team_daily', []);
    }
  }, [isOpen, preset, directoryContacts, emailCfg.defaultTo, emailCfg.defaultCc, todayStr]);

  const toggleToEmail = (email) => {
    setToEmails((prev) =>
      prev.some((e) => e.toLowerCase() === email.toLowerCase())
        ? prev.filter((e) => e.toLowerCase() !== email.toLowerCase())
        : [...prev, email]
    );
  };

  const toggleCcEmail = (email) => {
    setCcEmails((prev) =>
      prev.some((e) => e.toLowerCase() === email.toLowerCase())
        ? prev.filter((e) => e.toLowerCase() !== email.toLowerCase())
        : [...prev, email]
    );
  };

  const handleAddCustomTo = () => {
    const items = parseCsvEmails(toInput);
    if (items.length === 0) return;
    setToEmails((prev) => Array.from(new Set([...prev, ...items])));
    setToInput('');
  };

  const handleAddCustomCc = () => {
    const items = parseCsvEmails(ccInput);
    if (items.length === 0) return;
    setCcEmails((prev) => Array.from(new Set([...prev, ...items])));
    setCcInput('');
  };

  const toggleOwnerFilter = (ownerName) => {
    setSelectedItemIds([]);
    setSelectedDeploymentIds([]);
    setSelectedOwners((prev) => {
      const exists = prev.includes(ownerName);
      const next = exists ? prev.filter((o) => o !== ownerName) : [...prev, ownerName];

      const ownerLower = new Set(next.map((o) => o.toLowerCase()));
      const matchedEmails = directoryContacts
        .filter((c) => ownerLower.has(c.name.toLowerCase()))
        .map((c) => c.email);
      if (matchedEmails.length > 0) {
        setToEmails(matchedEmails);
      }

      if (next.length > 0) {
        if (templateStyle === 'deployments_only') {
          setGreetingText(
            `Hi ${next.join(', ')},\n\nPlease find below the upcoming Production Deployment details. Could you please review and share the latest readiness / sign-off updates:`
          );
        } else if (templateStyle === 'owner_simple') {
          setGreetingText(
            `Hi ${next.join(', ')},\n\nCould you please review and share a quick update on the following work item(s):`
          );
        }
      }
      return next;
    });
  };

  // Filter items based on studio selection
  const filteredItems = useMemo(() => {
    return workItems.filter((item) => {
      if (selectedItemIds.length > 0) {
        return selectedItemIds.includes(item._id);
      }
      if (selectedTeam !== 'ALL' && item.team !== selectedTeam) return false;
      if (selectedCategory !== 'ALL' && (item.category || 'Dev') !== selectedCategory) return false;
      if (selectedSprint !== 'ALL' && item.sprint !== selectedSprint) return false;
      if (selectedRelease !== 'ALL' && item.release !== selectedRelease) return false;
      if (selectedOwners.length > 0) {
        const itemOwners = getItemOwnersList(item).map((o) => o.toLowerCase());
        const hasMatch = selectedOwners.some((sel) => itemOwners.includes(sel.toLowerCase()));
        if (!hasMatch) return false;
      }
      return true;
    });
  }, [workItems, selectedItemIds, selectedTeam, selectedCategory, selectedSprint, selectedRelease, selectedOwners]);

  const filteredDeployments = useMemo(() => {
    return deployments.filter((dep) => {
      if (selectedDeploymentIds.length > 0) {
        return selectedDeploymentIds.includes(dep._id);
      }
      if (selectedTeam !== 'ALL' && dep.team !== selectedTeam) return false;
      if (selectedOwners.length > 0 && templateStyle === 'deployments_only') {
        const depOwners = getDeploymentOwnersList(dep).map((o) => o.toLowerCase());
        const hasMatch = selectedOwners.some((sel) => depOwners.includes(sel.toLowerCase()));
        if (!hasMatch) return false;
      }
      return true;
    });
  }, [deployments, selectedDeploymentIds, selectedTeam, selectedOwners, templateStyle]);

  const addActiveFilteredOwnersTo = () => {
    const ownerNames = new Set();
    if (includeStories) {
      filteredItems.forEach((item) => {
        getItemOwnersList(item).forEach((o) => ownerNames.add(o.toLowerCase()));
      });
    }
    if (includeDeployments) {
      filteredDeployments.forEach((dep) => {
        getDeploymentOwnersList(dep).forEach((o) => ownerNames.add(o.toLowerCase()));
      });
    }

    const matchedEmails = directoryContacts
      .filter((c) => ownerNames.has(c.name.toLowerCase()))
      .map((c) => c.email);

    if (matchedEmails.length === 0) return;
    setToEmails((prev) => Array.from(new Set([...prev, ...matchedEmails])));
  };

  // Dynamic Subject Line
  const computedSubject = useMemo(() => {
    if (customSubjectOverride.trim()) return customSubjectOverride.trim();
    if (templateStyle === 'deployments_only') {
      return selectedOwners.length > 0
        ? `[Prod Deployment Readiness Update] ${selectedOwners.join(', ')} (${todayStr})`
        : `[Upcoming Prod Deployments] Schedule & Readiness Status (${todayStr})`;
    }
    if (selectedOwners.length > 0) {
      return `Status Update / Follow-up: ${selectedOwners.join(', ')} (${todayStr})`;
    }
    const tpl = emailCfg.subjectTemplate || '[Daily Status] {{team}} | {{sprint}} | {{date}}';
    return tpl
      .replace('{{team}}', selectedTeam === 'ALL' ? 'All Engineering Teams' : selectedTeam)
      .replace('{{sprint}}', selectedSprint === 'ALL' ? 'Active Sprints' : selectedSprint)
      .replace('{{release}}', selectedRelease === 'ALL' ? 'All Releases' : selectedRelease)
      .replace('{{date}}', todayStr);
  }, [
    customSubjectOverride,
    templateStyle,
    selectedOwners,
    emailCfg.subjectTemplate,
    selectedTeam,
    selectedSprint,
    selectedRelease,
    todayStr
  ]);

  const getStateColor = (stateName) => {
    const found = (config?.states || []).find((s) => s.name.toLowerCase() === String(stateName).toLowerCase());
    return found?.color || '#2563eb';
  };

  const getCategoryColor = (catName) => {
    const found = (config?.categories || []).find((c) => c.name.toLowerCase() === String(catName).toLowerCase());
    if (found?.color) return found.color;
    const lower = String(catName || 'Dev').toLowerCase();
    if (lower === 'dev') return '#2563eb';
    if (lower === 'qa') return '#7c3aed';
    if (lower === 'ba') return '#059669';
    return '#d97706';
  };

  const getPriorityColor = (prioName) => {
    const found = (config?.priorities || []).find((p) => p.name.toLowerCase() === String(prioName).toLowerCase());
    return found?.color || '#475569';
  };

  // KPI metrics
  const stats = useMemo(() => {
    const total = filteredItems.length;
    const doneStates = new Set(
      (config?.states || []).filter((s) => s.category === 'done').map((s) => s.name.toLowerCase())
    );
    const qaStates = new Set(
      (config?.states || []).filter((s) => s.category === 'qa').map((s) => s.name.toLowerCase())
    );

    let done = 0;
    let inQa = 0;
    let inProgress = 0;
    let blocked = 0;
    let adhoc = 0;

    filteredItems.forEach((item) => {
      const st = String(item.state || '').toLowerCase();
      if (item.isBlocked || st.includes('block')) blocked++;
      if (doneStates.has(st) || st === 'done' || st === 'completed') done++;
      else if (qaStates.has(st) || st.includes('qa') || st.includes('uat')) inQa++;
      else inProgress++;

      if (
        String(item.workType || '').toLowerCase().includes('ad-hoc') ||
        String(item.workType || '').toLowerCase().includes('adhoc')
      ) {
        adhoc++;
      }
    });

    return { total, done, inQa, inProgress, blocked, adhoc };
  }, [filteredItems, config]);

  const blockersList = useMemo(
    () => filteredItems.filter((i) => i.isBlocked || String(i.state).toLowerCase().includes('block')),
    [filteredItems]
  );

  if (!isOpen) return null;

  const handleTeamChange = (teamVal) => {
    setSelectedTeam(teamVal);
    setSelectedItemIds([]);
    setSelectedDeploymentIds([]);
    if (teamVal !== 'ALL') {
      const foundTeam = (config?.teams || []).find((t) => t.name === teamVal);
      const memberEmails = (foundTeam?.members || [])
        .map((m) => (m.email || '').trim())
        .filter(Boolean);
      if (foundTeam?.emailRecipients?.to) {
        setToEmails(parseCsvEmails(foundTeam.emailRecipients.to));
      } else if (memberEmails.length > 0) {
        setToEmails(memberEmails);
      }
      if (foundTeam?.emailRecipients?.cc) {
        setCcEmails(parseCsvEmails(foundTeam.emailRecipients.cc));
      }
    } else {
      setToEmails(parseCsvEmails(emailCfg.defaultTo));
      setCcEmails(parseCsvEmails(emailCfg.defaultCc));
    }
  };

  const handleCopyRichEmail = async () => {
    if (!emailPreviewRef.current) return;
    try {
      const htmlContent = emailPreviewRef.current.innerHTML;
      const plainText = emailPreviewRef.current.innerText;
      if (navigator.clipboard && window.ClipboardItem) {
        const blobHtml = new Blob([htmlContent], { type: 'text/html' });
        const blobText = new Blob([plainText], { type: 'text/plain' });
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': blobHtml,
            'text/plain': blobText
          })
        ]);
      } else {
        await navigator.clipboard.writeText(htmlContent);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      alert('Copy failed: ' + err.message);
    }
  };

  const handleOpenMailtoAndCopy = async () => {
    await handleCopyRichEmail();
    const mailtoUrl = `mailto:${encodeURIComponent(toEmails.join(', '))}?cc=${encodeURIComponent(
      ccEmails.join(', ')
    )}&subject=${encodeURIComponent(computedSubject)}`;
    window.location.href = mailtoUrl;
  };

  // Copy clean Markdown / bullet summary formatted for MS Teams & Slack
  const handleCopyForTeamsSlack = async () => {
    try {
      const lines = [];
      lines.push(`**${computedSubject}**`);
      lines.push(`Date: ${todayStr} | Scope: ${selectedTeam === 'ALL' ? 'All Teams' : selectedTeam}`);
      lines.push('');

      if (includeKpis && includeStories) {
        lines.push(
          `📊 **Summary:** Total: ${stats.total} | Done: ${stats.done} | In QA: ${stats.inQa} | In Dev: ${stats.inProgress} | Blocked: ${stats.blocked}`
        );
        lines.push('');
      }

      if (includeBlockers && blockersList.length > 0) {
        lines.push(`🚨 **Active Blockers (${blockersList.length}):**`);
        blockersList.forEach((b) => {
          lines.push(
            `- **${b.externalId}** (${b.team} | ${getItemOwnersText(b)}): ${b.title} — _${b.blockerReason || b.dailyNotes || 'Blocked'}_`
          );
        });
        lines.push('');
      }

      if (includeStories && filteredItems.length > 0) {
        lines.push(`📋 **Work Items Status (${filteredItems.length}):**`);
        filteredItems.forEach((item) => {
          const notePart = item.dailyNotes ? ` — ${item.dailyNotes}` : '';
          const leadPart = includeLeadComments && item.leadComments ? ` | Lead: ${item.leadComments}` : '';
          lines.push(
            `- **${item.externalId}** [${item.state}] (${item.team} • ${item.category || 'Dev'} • ${getItemOwnersText(item)}): ${item.title}${notePart}${leadPart}`
          );
        });
        lines.push('');
      }

      if (includeDeployments && filteredDeployments.length > 0) {
        lines.push(`🚀 **Upcoming Production Deployments (${filteredDeployments.length}):**`);
        filteredDeployments.forEach((dep) => {
          const owners = getDeploymentOwnersList(dep).join(', ') || '-';
          lines.push(
            `- **${dep.releaseVersion}** (${dep.environment} | ${dep.changeTicketId || dep.deploymentId}) — **${dep.team}** | ${dep.scheduledDate} (${dep.deploymentWindow}) | Status: **${dep.status}** | Owners: ${owners} | ${dep.title}`
          );
        });
        lines.push('');
      }

      await navigator.clipboard.writeText(lines.join('\n').trim());
      setCopiedChat(true);
      setTimeout(() => setCopiedChat(false), 3000);
    } catch (err) {
      alert('Copy for Teams/Slack failed: ' + err.message);
    }
  };

  const handleSendViaSmtp = async () => {
    if (!emailPreviewRef.current) return;
    const finalTo = [...toEmails, ...parseCsvEmails(toInput)];
    const finalCc = [...ccEmails, ...parseCsvEmails(ccInput)];

    if (finalTo.length === 0) {
      setSendFeedback({
        type: 'error',
        text: 'Please select at least one "To" recipient email address.'
      });
      return;
    }

    setSending(true);
    setSendFeedback(null);
    try {
      const res = await api.sendEmail({
        to: finalTo.join(', '),
        cc: finalCc.join(', '),
        subject: computedSubject,
        htmlBody: emailPreviewRef.current.innerHTML
      });
      setSendFeedback({
        type: 'success',
        text: res.message,
        previewUrl: res.previewUrl || null
      });
    } catch (err) {
      setSendFeedback({ type: 'error', text: err.message });
    } finally {
      setSending(false);
    }
  };

  const accentColor = emailCfg.headerAccentColor || '#1e3a8a';
  const categoriesList = config?.categories || [{ name: 'Dev' }, { name: 'QA' }, { name: 'BA' }, { name: 'Others' }];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-3 md:p-6">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-7xl h-[93vh] flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-600/20 border border-blue-500/30">
              <Mail className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                {templateStyle === 'deployments_only'
                  ? 'Prod Deployment Readiness & Owner Update Email'
                  : 'Send Status Email Studio'}
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-medium">
                  Select To & CC • Send Directly
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Select To & CC recipients from your saved people directory, customize the table, and click Send Email
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSendViaSmtp}
              disabled={sending}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-md transition"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Sending Email...' : `Send Email (${toEmails.length} To)`}
            </button>

            <button
              onClick={handleCopyRichEmail}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow transition"
            >
              {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy Table'}
            </button>

            <button
              onClick={handleCopyForTeamsSlack}
              title="Copies a clean Markdown bullet summary ready to paste into MS Teams or Slack"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow transition"
            >
              {copiedChat ? <CheckCircle2 className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
              {copiedChat ? 'Copied for Chat!' : 'Copy for Teams / Slack'}
            </button>

            <button
              onClick={handleOpenMailtoAndCopy}
              title="Copies Rich HTML table & opens your default Mail app with To, CC, and Subject pre-filled"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition"
            >
              <ExternalLink className="w-4 h-4" />
              Open in Outlook
            </button>

            <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Split Layout */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Controls Panel */}
          <div className="lg:col-span-4 border-r border-slate-200 bg-slate-50 p-4 overflow-y-auto space-y-4">
            {sendFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-medium space-y-1.5 ${
                  sendFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-300'
                    : 'bg-red-50 text-red-800 border border-red-300'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{sendFeedback.text}</span>
                </div>
                {sendFeedback.previewUrl && (
                  <div>
                    <a
                      href={sendFeedback.previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 font-bold underline"
                    >
                      Open Sent Email Preview in Browser <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* 1. To & CC Multi-Select Email Picker */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-600" />
                  1. Select "To" & "CC" Recipients
                </h3>
                <button
                  type="button"
                  onClick={addActiveFilteredOwnersTo}
                  className="text-[10px] font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                  title="Auto-select emails of all Owners in the current table"
                >
                  <UserPlus className="w-3 h-3" /> + Active Owners
                </button>
              </div>

              {/* TO RECIPIENTS BOX */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    To Recipients ({toEmails.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowToDropdown(!showToDropdown);
                      setShowCcDropdown(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200"
                  >
                    Select from Directory <ChevronDown className="w-3 h-3" />
                  </button>
                </div>

                <div className="min-h-[36px] p-2 rounded-lg bg-slate-50 border border-slate-300 flex flex-wrap gap-1.5 items-center">
                  {toEmails.map((email) => (
                    <span
                      key={email}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-semibold"
                    >
                      {getEmailDisplayName(email)}
                      <button
                        type="button"
                        onClick={() => toggleToEmail(email)}
                        className="hover:text-blue-200 font-bold ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="email"
                    value={toInput}
                    onChange={(e) => setToInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        handleAddCustomTo();
                      }
                    }}
                    onBlur={handleAddCustomTo}
                    placeholder={toEmails.length === 0 ? 'Select from dropdown or type email...' : 'Add another email...'}
                    className="flex-1 min-w-[140px] text-xs bg-transparent focus:outline-none text-slate-800"
                  />
                </div>

                {showToDropdown && (
                  <div className="p-2.5 rounded-xl bg-white border-2 border-blue-500 shadow-lg max-h-48 overflow-y-auto space-y-1">
                    <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-100">
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        Check People to Add/Remove in "To":
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowToDropdown(false)}
                        className="text-[10px] font-bold text-slate-500 hover:text-slate-800"
                      >
                        Done
                      </button>
                    </div>
                    {directoryContacts.map((person) => {
                      const checked = toEmails.some((e) => e.toLowerCase() === person.email.toLowerCase());
                      return (
                        <label
                          key={person.email}
                          className={`flex items-center justify-between p-1.5 rounded-lg cursor-pointer text-xs ${
                            checked ? 'bg-blue-50 font-bold text-blue-900' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleToEmail(person.email)}
                              className="rounded text-blue-600 w-3.5 h-3.5"
                            />
                            <div className="truncate">
                              <span>{person.name}</span>{' '}
                              <span className="text-[10px] text-slate-400">({person.role} • {person.group})</span>
                              <div className="font-mono text-[10px] text-blue-700">{person.email}</div>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* CC RECIPIENTS BOX */}
              <div className="space-y-1.5 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    CC Recipients ({ccEmails.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCcDropdown(!showCcDropdown);
                      setShowToDropdown(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200"
                  >
                    Select CC from Directory <ChevronDown className="w-3 h-3" />
                  </button>
                </div>

                <div className="min-h-[34px] p-2 rounded-lg bg-slate-50 border border-slate-300 flex flex-wrap gap-1.5 items-center">
                  {ccEmails.map((email) => (
                    <span
                      key={email}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[11px] font-semibold"
                    >
                      {getEmailDisplayName(email)}
                      <button
                        type="button"
                        onClick={() => toggleCcEmail(email)}
                        className="hover:text-indigo-200 font-bold ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="email"
                    value={ccInput}
                    onChange={(e) => setCcInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        handleAddCustomCc();
                      }
                    }}
                    onBlur={handleAddCustomCc}
                    placeholder={ccEmails.length === 0 ? 'Select CC or type email...' : 'Add CC...'}
                    className="flex-1 min-w-[140px] text-xs bg-transparent focus:outline-none text-slate-800"
                  />
                </div>

                {showCcDropdown && (
                  <div className="p-2.5 rounded-xl bg-white border-2 border-indigo-500 shadow-lg max-h-48 overflow-y-auto space-y-1">
                    <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-100">
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        Check People to Add/Remove in "CC":
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCcDropdown(false)}
                        className="text-[10px] font-bold text-slate-500 hover:text-slate-800"
                      >
                        Done
                      </button>
                    </div>
                    {directoryContacts.map((person) => {
                      const checked = ccEmails.some((e) => e.toLowerCase() === person.email.toLowerCase());
                      return (
                        <label
                          key={person.email}
                          className={`flex items-center justify-between p-1.5 rounded-lg cursor-pointer text-xs ${
                            checked ? 'bg-indigo-50 font-bold text-indigo-900' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCcEmail(person.email)}
                              className="rounded text-indigo-600 w-3.5 h-3.5"
                            />
                            <div className="truncate">
                              <span>{person.name}</span>{' '}
                              <span className="text-[10px] text-slate-400">({person.role} • {person.group})</span>
                              <div className="font-mono text-[10px] text-indigo-700">{person.email}</div>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Subject & Opening Message */}
              <div className="pt-1 border-t border-slate-100 space-y-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Email Subject</label>
                  <input
                    type="text"
                    value={customSubjectOverride || computedSubject}
                    onChange={(e) => setCustomSubjectOverride(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Opening Greeting / Note</label>
                  <textarea
                    rows={2}
                    value={greetingText}
                    onChange={(e) => setGreetingText(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 p-2"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={sending}
                onClick={handleSendViaSmtp}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm transition"
              >
                <Send className="w-4 h-4" />
                {sending ? 'Sending Email...' : `Send Email Now (${toEmails.length} To, ${ccEmails.length} CC)`}
              </button>
            </div>

            {/* 2. Email Format Presets (Includes "Prod Deployments Only") */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <LayoutTemplate className="w-3.5 h-3.5 text-blue-600" />
                2. Email Mode & Sections
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'owner_simple', label: 'Simple Story Owner' },
                  { id: 'team_daily', label: 'Clean Daily Stories' },
                  { id: 'deployments_only', label: 'Prod Deployments Only' },
                  { id: 'full_exec', label: 'Full Combined Report' }
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => applyTemplatePreset(st.id)}
                    className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border text-center transition ${
                      templateStyle === st.id
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-1.5 text-xs">
                {[
                  { label: 'Prod Deployments Table', state: includeDeployments, setter: setIncludeDeployments },
                  { label: 'Work Items Table', state: includeStories, setter: setIncludeStories },
                  { label: 'Include Lead Comments', state: includeLeadComments, setter: setIncludeLeadComments },
                  { label: `Blockers Box (${blockersList.length})`, state: includeBlockers, setter: setIncludeBlockers },
                  { label: 'KPI Summary Numbers', state: includeKpis, setter: setIncludeKpis },
                  { label: 'Top Header Banner', state: includeBanner, setter: setIncludeBanner }
                ].map((sec) => (
                  <label key={sec.label} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer py-0.5">
                    <input
                      type="checkbox"
                      checked={sec.state}
                      onChange={(e) => sec.setter(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 w-3.5 h-3.5"
                    />
                    <span>{sec.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 3. Scope & Owner Filter */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-blue-600" />
                  3. Filter by Owner(s) or Team
                </h3>
                {(selectedOwners.length > 0 || selectedItemIds.length > 0 || selectedDeploymentIds.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOwners([]);
                      setSelectedItemIds([]);
                      setSelectedDeploymentIds([]);
                      setCustomSubjectOverride('');
                    }}
                    className="text-[10px] font-bold text-red-600 hover:underline"
                  >
                    Clear Filter
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Click Owner(s) to Filter & Auto-Select Their Email:
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-lg bg-slate-50 border border-slate-200">
                  {allOwnerNames.map((ownerName) => {
                    const isSelected = selectedOwners.includes(ownerName);
                    return (
                      <button
                        key={ownerName}
                        type="button"
                        onClick={() => toggleOwnerFilter(ownerName)}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {ownerName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Team</label>
                  <select
                    value={selectedTeam}
                    onChange={(e) => handleTeamChange(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  >
                    <option value="ALL">All Teams</option>
                    {(config?.teams || []).map((t) => (
                      <option key={t.name} value={t.name}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  >
                    <option value="ALL">All Categories</option>
                    {categoriesList.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Right Live HTML Email Preview */}
          <div className="lg:col-span-8 bg-slate-100 p-6 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
              {/* Envelope Header Preview */}
              <div className="mb-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-500 w-14">To:</span>
                  <span className="font-mono text-blue-700 font-semibold">
                    {toEmails.length > 0 ? toEmails.join(', ') : '(Select To recipients on the left)'}
                  </span>
                </div>
                {ccEmails.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-500 w-14">CC:</span>
                    <span className="font-mono text-indigo-700">{ccEmails.join(', ')}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-500 w-14">Subject:</span>
                  <span className="font-bold text-slate-900">{computedSubject}</span>
                </div>
              </div>

              {/* Actual Email Body Copied to Clipboard / Sent */}
              <div
                ref={emailPreviewRef}
                className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"
                style={{
                  fontFamily: "'Segoe UI', Calibri, Arial, sans-serif",
                  color: '#1e293b',
                  backgroundColor: '#ffffff',
                  padding: includeBanner ? '0px' : '24px'
                }}
              >
                {includeBanner && (
                  <div
                    style={{
                      backgroundColor: accentColor,
                      color: '#ffffff',
                      padding: '18px 24px',
                      marginBottom: '16px'
                    }}
                  >
                    <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                      {emailCfg.headerTitle || 'Engineering & Deployment Status Report'}
                    </div>
                    <div style={{ fontSize: '12px', marginTop: '4px', opacity: 0.9 }}>
                      Date: {todayStr} | Scope: {selectedTeam === 'ALL' ? 'All Teams' : selectedTeam}
                    </div>
                  </div>
                )}

                <div style={{ padding: includeBanner ? '0 24px 24px 24px' : '0' }}>
                  {/* Greeting */}
                  {greetingText.trim() && (
                    <p
                      style={{
                        margin: '0 0 16px 0',
                        fontSize: '13.5px',
                        lineHeight: '1.5',
                        color: '#1e293b',
                        whiteSpace: 'pre-line'
                      }}
                    >
                      {greetingText}
                    </p>
                  )}

                  {/* Optional KPI Summary Strip */}
                  {includeKpis && (
                    <table
                      width="100%"
                      cellPadding="8"
                      cellSpacing="0"
                      style={{ borderCollapse: 'collapse', marginBottom: '18px', fontSize: '12px', border: '1px solid #e2e8f0' }}
                    >
                      <tbody>
                        <tr style={{ backgroundColor: '#f8fafc', textAlign: 'center' }}>
                          <td style={{ borderRight: '1px solid #e2e8f0' }}>
                            <strong>Total:</strong> {stats.total}
                          </td>
                          <td style={{ borderRight: '1px solid #e2e8f0', color: '#15803d' }}>
                            <strong>Done:</strong> {stats.done}
                          </td>
                          <td style={{ borderRight: '1px solid #e2e8f0', color: '#b45309' }}>
                            <strong>In QA:</strong> {stats.inQa}
                          </td>
                          <td style={{ borderRight: '1px solid #e2e8f0', color: '#1d4ed8' }}>
                            <strong>In Dev:</strong> {stats.inProgress}
                          </td>
                          <td style={{ color: '#b91c1c' }}>
                            <strong>Blocked:</strong> {stats.blocked}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  )}

                  {/* Optional Blockers Box */}
                  {includeBlockers && blockersList.length > 0 && (
                    <div style={{ marginBottom: '18px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#b91c1c', marginBottom: '6px' }}>
                        Blockers / Escalations ({blockersList.length})
                      </div>
                      <table
                        width="100%"
                        cellPadding="7"
                        cellSpacing="0"
                        style={{ borderCollapse: 'collapse', fontSize: '12px', border: '1px solid #fecaca' }}
                      >
                        <thead>
                          <tr style={{ backgroundColor: '#fef2f2', color: '#991b1b', textAlign: 'left' }}>
                            <th style={{ padding: '6px 8px', border: '1px solid #fecaca' }}>ID</th>
                            <th style={{ padding: '6px 8px', border: '1px solid #fecaca' }}>Title</th>
                            <th style={{ padding: '6px 8px', border: '1px solid #fecaca' }}>Owner(s)</th>
                            <th style={{ padding: '6px 8px', border: '1px solid #fecaca' }}>Blocker Details</th>
                          </tr>
                        </thead>
                        <tbody>
                          {blockersList.map((b) => (
                            <tr key={b._id}>
                              <td style={{ padding: '6px 8px', border: '1px solid #fecaca', fontWeight: 'bold' }}>
                                {b.externalId}
                              </td>
                              <td style={{ padding: '6px 8px', border: '1px solid #fecaca' }}>{b.title}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #fecaca' }}>{getItemOwnersText(b)}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #fecaca', color: '#b91c1c' }}>
                                {b.blockerReason || b.dailyNotes || 'Blocked'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Main Unified Work Items Table */}
                  {includeStories && (
                    <div style={{ marginBottom: '18px' }}>
                      <table
                        width="100%"
                        cellPadding="8"
                        cellSpacing="0"
                        style={{ borderCollapse: 'collapse', fontSize: '12.5px', border: '1px solid #cbd5e1', width: '100%' }}
                      >
                        <thead>
                          <tr style={{ backgroundColor: '#1e293b', color: '#ffffff', textAlign: 'left' }}>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>ID</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Team</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Sprint</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Category</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Title</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>State</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Priority</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Owner(s)</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Status / Notes</th>
                            {includeLeadComments && (
                              <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Lead Comments</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredItems.map((item, idx) => (
                            <tr
                              key={item._id || idx}
                              style={{
                                backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc'
                              }}
                            >
                              <td
                                style={{
                                  padding: '7px 10px',
                                  border: '1px solid #cbd5e1',
                                  fontWeight: 'bold',
                                  color: '#1d4ed8',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {item.externalId}
                              </td>
                              <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', whiteSpace: 'nowrap' }}>
                                {item.team}
                              </td>
                              <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', whiteSpace: 'nowrap', color: '#475569' }}>
                                {item.sprint || '-'}
                              </td>
                              <td
                                style={{
                                  padding: '7px 10px',
                                  border: '1px solid #cbd5e1',
                                  fontWeight: 'bold',
                                  color: getCategoryColor(item.category || 'Dev'),
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {item.category || 'Dev'}
                              </td>
                              <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '500', color: '#0f172a' }}>
                                {item.title}
                              </td>
                              <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', whiteSpace: 'nowrap' }}>
                                <span
                                  style={{
                                    color: getStateColor(item.state),
                                    fontWeight: 'bold'
                                  }}
                                >
                                  {item.state}
                                </span>
                              </td>
                              <td
                                style={{
                                  padding: '7px 10px',
                                  border: '1px solid #cbd5e1',
                                  fontWeight: 'bold',
                                  color: getPriorityColor(item.priority),
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {item.priority}
                              </td>
                              <td
                                style={{
                                  padding: '7px 10px',
                                  border: '1px solid #cbd5e1',
                                  fontWeight: '600',
                                  color: '#1e293b'
                                }}
                              >
                                {getItemOwnersText(item)}
                              </td>
                              <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', color: '#334155' }}>
                                {item.dailyNotes || '-'}
                              </td>
                              {includeLeadComments && (
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', color: '#312e81', backgroundColor: '#eef2ff' }}>
                                  {item.leadComments || '-'}
                                </td>
                              )}
                            </tr>
                          ))}
                          {filteredItems.length === 0 && (
                            <tr>
                              <td colSpan={includeLeadComments ? 10 : 9} style={{ padding: '14px', textAlign: 'center', color: '#64748b' }}>
                                No items match the selected filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Production Deployments Detailed Table (Used for Separate Prod Deployment Email or Combined Report) */}
                  {includeDeployments && (
                    <div style={{ marginBottom: '18px' }}>
                      {includeStories && (
                        <div style={{ fontSize: '13.5px', fontWeight: 'bold', color: '#0f172a', marginBottom: '8px' }}>
                          Upcoming Production Deployments ({filteredDeployments.length})
                        </div>
                      )}
                      <table
                        width="100%"
                        cellPadding="8"
                        cellSpacing="0"
                        style={{ borderCollapse: 'collapse', fontSize: '12.5px', border: '1px solid #cbd5e1', width: '100%' }}
                      >
                        <thead>
                          <tr style={{ backgroundColor: '#0f172a', color: '#ffffff', textAlign: 'left' }}>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Release / Ticket</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Env</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Team</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Deployment Scope & Services</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Schedule Window</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Owner(s) (Dev/QA/BA)</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Readiness / Sign-offs</th>
                            <th style={{ padding: '8px 10px', border: '1px solid #334155' }}>Status & Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredDeployments.map((dep, idx) => {
                            const cl = dep.checklist || {};
                            const ownersList = getDeploymentOwnersList(dep);
                            const masterGates = config?.deploymentChecklistItems || [
                              { key: 'codeFreeze', label: 'Code Freeze' },
                              { key: 'qaSignOff', label: 'QA Sign-off' },
                              { key: 'baSignOff', label: 'BA Sign-off' },
                              { key: 'cabApproved', label: 'CAB Approved' },
                              { key: 'rollbackPlan', label: 'Rollback Plan' },
                              { key: 'monitoringReady', label: 'Monitoring Ready' }
                            ];
                            const reqGates =
                              Array.isArray(dep.requiredChecklistKeys) && dep.requiredChecklistKeys.length > 0
                                ? masterGates.filter((g) => dep.requiredChecklistKeys.includes(g.key))
                                : masterGates;
                            return (
                              <tr
                                key={dep._id || idx}
                                style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}
                              >
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: 'bold', color: '#1e40af', whiteSpace: 'nowrap' }}>
                                  <div>{dep.releaseVersion}</div>
                                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                                    {dep.changeTicketId || dep.deploymentId}
                                  </div>
                                </td>
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: 'bold', color: dep.environment === 'PROD' ? '#dc2626' : '#4f46e5', whiteSpace: 'nowrap' }}>
                                  {dep.environment}
                                </td>
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontWeight: '600' }}>
                                  {dep.team}
                                </td>
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1' }}>
                                  <div style={{ fontWeight: '600', color: '#0f172a' }}>{dep.title}</div>
                                  {(dep.servicesImpacted || []).length > 0 && (
                                    <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>
                                      Services: {dep.servicesImpacted.join(', ')}
                                    </div>
                                  )}
                                  {(dep.linkedItemIds || []).length > 0 && (
                                    <div style={{ fontSize: '11px', color: '#1d4ed8', marginTop: '2px' }}>
                                      Stories: {dep.linkedItemIds.join(', ')}
                                    </div>
                                  )}
                                </td>
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', whiteSpace: 'nowrap' }}>
                                  <div style={{ fontWeight: 'bold' }}>{dep.scheduledDate}</div>
                                  <div style={{ fontSize: '11px', color: '#475569' }}>{dep.deploymentWindow}</div>
                                </td>
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontSize: '11.5px', fontWeight: '600' }}>
                                  {ownersList.length > 0 ? ownersList.join(', ') : '-'}
                                </td>
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontSize: '11px' }}>
                                  {reqGates.map((g) => (
                                    <div key={g.key} style={{ whiteSpace: 'nowrap' }}>
                                      <strong>{g.label}:</strong>{' '}
                                      <span style={{ color: cl[g.key] ? '#15803d' : '#b45309', fontWeight: 'bold' }}>
                                        {cl[g.key] ? 'Done' : 'Pending'}
                                      </span>
                                    </div>
                                  ))}
                                </td>
                                <td style={{ padding: '7px 10px', border: '1px solid #cbd5e1', fontSize: '11.5px' }}>
                                  <div style={{ fontWeight: 'bold', color: '#0f172a' }}>{dep.status}</div>
                                  {dep.releaseNotes && (
                                    <div style={{ color: '#334155', marginTop: '2px' }}>{dep.releaseNotes}</div>
                                  )}
                                  {dep.risksAndDependencies && (
                                    <div style={{ color: '#b45309', marginTop: '2px' }}>
                                      Risk/Dep: {dep.risksAndDependencies}
                                    </div>
                                  )}
                                  {dep.rollbackPlanDetails && (
                                    <div style={{ color: '#475569', marginTop: '2px' }}>
                                      Rollback: {dep.rollbackPlanDetails}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                          {filteredDeployments.length === 0 && (
                            <tr>
                              <td colSpan="8" style={{ padding: '14px', textAlign: 'center', color: '#64748b' }}>
                                No production deployments match the selected filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Clean Sign-off */}
                  <div
                    style={{
                      marginTop: '16px',
                      fontSize: '13px',
                      color: '#334155',
                      whiteSpace: 'pre-line'
                    }}
                  >
                    {emailCfg.footerSignature || 'Thanks & Regards,\nTech Lead'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
