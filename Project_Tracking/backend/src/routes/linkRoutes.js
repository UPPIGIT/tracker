const express = require('express');
const router = express.Router();
const ImportantLink = require('../models/ImportantLink');
const SystemConfig = require('../models/SystemConfig');

async function syncLinkCategory(category) {
  if (!category || !category.trim()) return;
  try {
    const config = await SystemConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) return;
    const existing = new Set((config.linkCategories || []).map((c) => c.toLowerCase()));
    if (!existing.has(category.trim().toLowerCase())) {
      config.linkCategories = [...(config.linkCategories || []), category.trim()];
      await config.save();
    }
  } catch (err) {
    console.error('Link category sync warning:', err.message);
  }
}

function normalizeUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

// GET all important links
router.get('/', async (req, res) => {
  try {
    const { category, environment, team, search } = req.query;
    const filter = {};
    if (category && category !== 'ALL') filter.category = category;
    if (environment && environment !== 'ALL') filter.environment = environment;
    if (team && team !== 'ALL') filter.team = team;

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: regex },
        { url: regex },
        { description: regex },
        { category: regex },
        { tags: regex },
        { team: regex }
      ];
    }

    const links = await ImportantLink.find(filter).sort({ isPinned: -1, createdAt: -1 });
    res.json(links);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch links', error: error.message });
  }
});

// POST create link
router.post('/', async (req, res) => {
  try {
    const payload = { ...req.body };
    payload.url = normalizeUrl(payload.url);
    if (typeof payload.tags === 'string') {
      payload.tags = payload.tags.split(',').map((t) => t.trim()).filter(Boolean);
    }
    const created = await ImportantLink.create(payload);
    await syncLinkCategory(created.category);
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ message: 'Failed to create link', error: error.message });
  }
});

// PUT update link
router.put('/:id', async (req, res) => {
  try {
    const payload = { ...req.body };
    if (payload.url !== undefined) payload.url = normalizeUrl(payload.url);
    if (typeof payload.tags === 'string') {
      payload.tags = payload.tags.split(',').map((t) => t.trim()).filter(Boolean);
    }
    const updated = await ImportantLink.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Link not found' });
    await syncLinkCategory(updated.category);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: 'Failed to update link', error: error.message });
  }
});

// DELETE link
router.delete('/:id', async (req, res) => {
  try {
    await ImportantLink.findByIdAndDelete(req.params.id);
    res.json({ message: 'Link deleted', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete link', error: error.message });
  }
});

// POST bulk import links from CSV/JSON
router.post('/bulk-import', async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'No links provided' });
    }
    let inserted = 0;
    let updated = 0;

    for (const raw of items) {
      const title = String(raw.title || '').trim();
      const url = normalizeUrl(raw.url);
      if (!title || !url) continue;

      const tags = Array.isArray(raw.tags)
        ? raw.tags
        : String(raw.tags || '').split(',').map((t) => t.trim()).filter(Boolean);

      const existing = await ImportantLink.findOne({ url });
      if (existing) {
        existing.title = title;
        existing.description = raw.description || existing.description;
        existing.category = raw.category || existing.category;
        existing.environment = raw.environment || existing.environment;
        existing.team = raw.team || existing.team;
        if (tags.length) existing.tags = tags;
        await existing.save();
        await syncLinkCategory(existing.category);
        updated++;
      } else {
        const created = await ImportantLink.create({
          title,
          url,
          description: String(raw.description || '').trim(),
          category: String(raw.category || 'Tools').trim(),
          environment: String(raw.environment || 'General').trim(),
          team: String(raw.team || 'All Teams').trim(),
          tags,
          isPinned: String(raw.isPinned || '').toLowerCase() === 'true' || raw.isPinned === true
        });
        await syncLinkCategory(created.category);
        inserted++;
      }
    }

    res.json({ message: `Imported links: ${inserted} added, ${updated} updated`, inserted, updated });
  } catch (error) {
    res.status(500).json({ message: 'Bulk link import failed', error: error.message });
  }
});

module.exports = router;
