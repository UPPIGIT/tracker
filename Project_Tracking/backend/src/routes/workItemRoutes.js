const express = require('express');
const router = express.Router();
const WorkItem = require('../models/WorkItem');
const SystemConfig = require('../models/SystemConfig');

// Helper: normalize owners input (array or comma-separated string) into string array
function normalizeOwners(rawOwners, fallbackAssignees = {}) {
  if (Array.isArray(rawOwners)) {
    return rawOwners.map((o) => String(o || '').trim()).filter(Boolean);
  }
  if (typeof rawOwners === 'string' && rawOwners.trim() !== '') {
    return rawOwners
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
  }
  const legacy = [fallbackAssignees.dev, fallbackAssignees.qa, fallbackAssignees.ba]
    .map((o) => String(o || '').trim())
    .filter(Boolean);
  return Array.from(new Set(legacy));
}

// Helper: auto-register new releases, sprints, teams, categories, states, or priorities into dynamic SystemConfig
async function syncDynamicMetadata(items) {
  try {
    const config = await SystemConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) return;

    let modified = false;
    const existingTeams = new Set((config.teams || []).map((t) => t.name.toLowerCase()));
    const existingReleases = new Set((config.releases || []).map((r) => r.toLowerCase()));
    const existingSprints = new Set((config.sprints || []).map((s) => s.toLowerCase()));
    const existingStates = new Set((config.states || []).map((s) => s.name.toLowerCase()));
    const existingPriorities = new Set((config.priorities || []).map((p) => p.name.toLowerCase()));
    const existingCategories = new Set((config.categories || []).map((c) => c.name.toLowerCase()));

    for (const item of items) {
      if (item.team && item.team.trim() && !existingTeams.has(item.team.trim().toLowerCase())) {
        config.teams.push({
          name: item.team.trim(),
          code: item.team.trim().substring(0, 4).toUpperCase(),
          lead: 'Tech Lead',
          color: '#3b82f6',
          members: []
        });
        existingTeams.add(item.team.trim().toLowerCase());
        modified = true;
      }
      if (item.category && item.category.trim() && !existingCategories.has(item.category.trim().toLowerCase())) {
        config.categories = config.categories || [];
        config.categories.push({ name: item.category.trim(), color: '#6366f1' });
        existingCategories.add(item.category.trim().toLowerCase());
        modified = true;
      }
      if (item.release && item.release.trim() && !existingReleases.has(item.release.trim().toLowerCase())) {
        config.releases.push(item.release.trim());
        existingReleases.add(item.release.trim().toLowerCase());
        modified = true;
      }
      if (item.sprint && item.sprint.trim() && !existingSprints.has(item.sprint.trim().toLowerCase())) {
        config.sprints.push(item.sprint.trim());
        existingSprints.add(item.sprint.trim().toLowerCase());
        modified = true;
      }
      if (item.state && item.state.trim() && !existingStates.has(item.state.trim().toLowerCase())) {
        const lower = item.state.trim().toLowerCase();
        let category = 'active';
        let color = '#2563eb';
        if (lower.includes('done') || lower.includes('closed') || lower.includes('complete') || lower.includes('resolved')) {
          category = 'done';
          color = '#16a34a';
        } else if (lower.includes('qa') || lower.includes('test') || lower.includes('uat')) {
          category = 'qa';
          color = '#d97706';
        } else if (lower.includes('block') || lower.includes('hold')) {
          category = 'blocked';
          color = '#dc2626';
        } else if (lower.includes('new') || lower.includes('open') || lower.includes('todo') || lower.includes('backlog')) {
          category = 'todo';
          color = '#64748b';
        }
        config.states.push({ name: item.state.trim(), category, color });
        existingStates.add(lower);
        modified = true;
      }
      if (item.priority && item.priority.trim() && !existingPriorities.has(item.priority.trim().toLowerCase())) {
        config.priorities.push({ name: item.priority.trim(), level: 3, color: '#3b82f6' });
        existingPriorities.add(item.priority.trim().toLowerCase());
        modified = true;
      }
    }

    if (modified) {
      await config.save();
    }
  } catch (err) {
    console.error('Metadata auto-sync warning:', err.message);
  }
}

// GET all work items
router.get('/', async (req, res) => {
  try {
    const { team, release, sprint, state, priority, workType, category, search, isBlocked } = req.query;
    const filter = {};

    if (team && team !== 'ALL') filter.team = team;
    if (release && release !== 'ALL') filter.release = release;
    if (sprint && sprint !== 'ALL') filter.sprint = sprint;
    if (state && state !== 'ALL') filter.state = state;
    if (priority && priority !== 'ALL') filter.priority = priority;
    if (workType && workType !== 'ALL') filter.workType = workType;
    if (category && category !== 'ALL') filter.category = category;
    if (isBlocked === 'true') filter.isBlocked = true;

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { externalId: regex },
        { title: regex },
        { dailyNotes: regex },
        { leadComments: regex },
        { techStack: regex },
        { notes: regex },
        { category: regex },
        { owners: regex }
      ];
    }

    const items = await WorkItem.find(filter).sort({ updatedAt: -1 });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch work items', error: error.message });
  }
});

// POST create a single work item
router.post('/', async (req, res) => {
  try {
    const payload = { ...req.body };
    if (!payload.externalId) {
      const prefix = payload.workType && payload.workType.toLowerCase().includes('adhoc') ? 'ADHOC' : 'ST';
      payload.externalId = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    payload.owners = normalizeOwners(payload.owners, payload.assignees);
    if (!payload.category) payload.category = 'Dev';

    if (payload.dailyNotes) {
      payload.historyLogs = [
        { date: new Date().toISOString().split('T')[0], note: payload.dailyNotes }
      ];
    }
    const created = await WorkItem.create(payload);
    await syncDynamicMetadata([created]);
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ message: 'Failed to create work item', error: error.message });
  }
});

// PUT update a work item
router.put('/:id', async (req, res) => {
  try {
    const existing = await WorkItem.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Work item not found' });
    }

    const updateData = { ...req.body };
    if (updateData.owners !== undefined) {
      updateData.owners = normalizeOwners(updateData.owners);
    }

    // Append to history log if dailyNotes changed
    if (
      typeof updateData.dailyNotes === 'string' &&
      updateData.dailyNotes.trim() !== '' &&
      updateData.dailyNotes.trim() !== (existing.dailyNotes || '').trim()
    ) {
      const today = new Date().toISOString().split('T')[0];
      const historyLogs = Array.isArray(existing.historyLogs) ? [...existing.historyLogs] : [];
      historyLogs.unshift({
        date: today,
        note: updateData.dailyNotes.trim()
      });
      updateData.historyLogs = historyLogs.slice(0, 20);
    }

    const updated = await WorkItem.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    );
    await syncDynamicMetadata([updated]);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: 'Failed to update work item', error: error.message });
  }
});

// DELETE a single work item
router.delete('/:id', async (req, res) => {
  try {
    await WorkItem.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete work item', error: error.message });
  }
});

// POST bulk delete work items
router.post('/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No IDs provided' });
    }
    await WorkItem.deleteMany({ _id: { $in: ids } });
    res.json({ message: `Deleted ${ids.length} items`, deletedCount: ids.length });
  } catch (error) {
    res.status(500).json({ message: 'Bulk delete failed', error: error.message });
  }
});

// POST bulk update work items (Move to Sprint, Release, State, Category, or Team)
router.post('/bulk-update', async (req, res) => {
  try {
    const { ids, updates } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No item IDs provided for bulk update' });
    }
    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ message: 'No updates provided' });
    }

    const allowedFields = ['sprint', 'release', 'state', 'category', 'priority', 'team'];
    const cleanUpdates = {};
    for (const key of allowedFields) {
      if (updates[key] !== undefined && String(updates[key]).trim() !== '') {
        cleanUpdates[key] = String(updates[key]).trim();
      }
    }

    if (Object.keys(cleanUpdates).length === 0) {
      return res.status(400).json({ message: 'Select at least one field (Sprint, Release, State, or Category) to update' });
    }

    const result = await WorkItem.updateMany(
      { _id: { $in: ids } },
      { $set: cleanUpdates }
    );
    await syncDynamicMetadata([cleanUpdates]);

    const updatedItems = await WorkItem.find({ _id: { $in: ids } });
    res.json({
      message: `Updated ${result.modifiedCount || ids.length} items`,
      modifiedCount: result.modifiedCount,
      updatedItems
    });
  } catch (error) {
    res.status(500).json({ message: 'Bulk update failed', error: error.message });
  }
});

// POST bulk import / upsert from CSV
router.post('/bulk-import', async (req, res) => {
  try {
    const { items, mode = 'upsert' } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'No items provided for import' });
    }

    let insertedCount = 0;
    let updatedCount = 0;
    const processedItems = [];

    for (const raw of items) {
      const externalId = String(raw.externalId || raw.id || '').trim();
      const title = String(raw.title || '').trim();
      if (!externalId && !title) continue;

      const finalId = externalId || `IMP-${Math.floor(10000 + Math.random() * 90000)}`;
      const existing = await WorkItem.findOne({
        externalId: { $regex: new RegExp(`^${finalId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      });

      const parsedOwners = normalizeOwners(raw.owners, { dev: raw.dev, qa: raw.qa, ba: raw.ba });

      if (existing && mode === 'upsert') {
        if (title) existing.title = title;
        if (raw.release !== undefined && String(raw.release).trim() !== '') existing.release = String(raw.release).trim();
        if (raw.sprint !== undefined && String(raw.sprint).trim() !== '') existing.sprint = String(raw.sprint).trim();
        if (raw.state !== undefined && String(raw.state).trim() !== '') existing.state = String(raw.state).trim();
        if (raw.priority !== undefined && String(raw.priority).trim() !== '') existing.priority = String(raw.priority).trim();
        if (raw.team !== undefined && String(raw.team).trim() !== '') existing.team = String(raw.team).trim();
        if (raw.workType !== undefined && String(raw.workType).trim() !== '') existing.workType = String(raw.workType).trim();
        if (raw.category !== undefined && String(raw.category).trim() !== '') existing.category = String(raw.category).trim();
        if (parsedOwners.length > 0) existing.owners = parsedOwners;
        if (raw.dailyNotes !== undefined && String(raw.dailyNotes).trim() !== '') {
          existing.dailyNotes = String(raw.dailyNotes).trim();
        }
        if (raw.leadComments !== undefined && String(raw.leadComments).trim() !== '') {
          existing.leadComments = String(raw.leadComments).trim();
        }
        if (raw.techStack !== undefined && String(raw.techStack).trim() !== '') {
          existing.techStack = String(raw.techStack).trim();
        }
        if (raw.notes !== undefined && String(raw.notes).trim() !== '') {
          existing.notes = String(raw.notes).trim();
        }
        if (raw.eta !== undefined && String(raw.eta).trim() !== '') existing.eta = String(raw.eta).trim();

        const saved = await existing.save();
        processedItems.push(saved);
        updatedCount++;
      } else {
        const newItem = await WorkItem.create({
          externalId: finalId,
          title: title || 'Untitled Imported Item',
          release: String(raw.release || '').trim(),
          sprint: String(raw.sprint || '').trim(),
          state: String(raw.state || 'New').trim(),
          priority: String(raw.priority || 'Medium').trim(),
          team: String(raw.team || 'Unassigned').trim(),
          workType: String(raw.workType || 'Sprint Story').trim(),
          category: String(raw.category || 'Dev').trim(),
          owners: parsedOwners,
          dailyNotes: String(raw.dailyNotes || '').trim(),
          leadComments: String(raw.leadComments || '').trim(),
          techStack: String(raw.techStack || '').trim(),
          notes: String(raw.notes || '').trim(),
          eta: String(raw.eta || '').trim(),
          storyPoints: Number(raw.storyPoints) || 0,
          isBlocked: Boolean(raw.isBlocked)
        });
        processedItems.push(newItem);
        insertedCount++;
      }
    }

    await syncDynamicMetadata(processedItems);

    res.json({
      message: `Import complete: ${insertedCount} added, ${updatedCount} updated.`,
      insertedCount,
      updatedCount,
      totalProcessed: processedItems.length
    });
  } catch (error) {
    res.status(500).json({ message: 'Bulk import failed', error: error.message });
  }
});

module.exports = router;
