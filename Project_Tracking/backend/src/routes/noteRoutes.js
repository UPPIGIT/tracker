const express = require('express');
const router = express.Router();
const Note = require('../models/Note');
const SystemConfig = require('../models/SystemConfig');

async function syncNoteFolder(folder) {
  if (!folder || !folder.trim()) return;
  try {
    const config = await SystemConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) return;
    const existing = new Set((config.noteFolders || []).map((f) => f.toLowerCase()));
    if (!existing.has(folder.trim().toLowerCase())) {
      config.noteFolders = [...(config.noteFolders || []), folder.trim()];
      await config.save();
    }
  } catch (err) {
    console.error('Note folder sync warning:', err.message);
  }
}

// GET all notes
router.get('/', async (req, res) => {
  try {
    const { folder, team, search } = req.query;
    const filter = {};
    if (folder && folder !== 'ALL') filter.folder = folder;
    if (team && team !== 'ALL') filter.team = team;

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: regex },
        { content: regex },
        { folder: regex },
        { tags: regex },
        { team: regex }
      ];
    }

    const notes = await Note.find(filter).sort({ isPinned: -1, updatedAt: -1 });
    res.json(notes);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch notes', error: error.message });
  }
});

// POST create note
router.post('/', async (req, res) => {
  try {
    const payload = { ...req.body };
    if (typeof payload.tags === 'string') {
      payload.tags = payload.tags.split(',').map((t) => t.trim()).filter(Boolean);
    }
    const created = await Note.create(payload);
    await syncNoteFolder(created.folder);
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ message: 'Failed to create note', error: error.message });
  }
});

// PUT update note
router.put('/:id', async (req, res) => {
  try {
    const payload = { ...req.body };
    if (typeof payload.tags === 'string') {
      payload.tags = payload.tags.split(',').map((t) => t.trim()).filter(Boolean);
    }
    const updated = await Note.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Note not found' });
    await syncNoteFolder(updated.folder);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: 'Failed to update note', error: error.message });
  }
});

// DELETE note
router.delete('/:id', async (req, res) => {
  try {
    await Note.findByIdAndDelete(req.params.id);
    res.json({ message: 'Note deleted', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete note', error: error.message });
  }
});

// POST bulk import notes (JSON restore)
router.post('/bulk-import', async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'No notes provided' });
    }
    let inserted = 0;
    for (const raw of items) {
      if (!raw.title) continue;
      const tags = Array.isArray(raw.tags)
        ? raw.tags
        : String(raw.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
      const created = await Note.create({
        title: String(raw.title).trim(),
        content: String(raw.content || ''),
        folder: String(raw.folder || 'General').trim(),
        team: String(raw.team || '').trim(),
        tags,
        color: raw.color || 'white',
        isPinned: Boolean(raw.isPinned)
      });
      await syncNoteFolder(created.folder);
      inserted++;
    }
    res.json({ message: `Imported ${inserted} notes`, inserted });
  } catch (error) {
    res.status(500).json({ message: 'Failed to import notes', error: error.message });
  }
});

module.exports = router;
