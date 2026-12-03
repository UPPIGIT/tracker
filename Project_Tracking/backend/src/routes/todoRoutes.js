const express = require('express');
const router = express.Router();
const Todo = require('../models/Todo');
const SystemConfig = require('../models/SystemConfig');

async function syncTodoCategory(category) {
  if (!category || !category.trim()) return;
  try {
    const config = await SystemConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) return;
    const existing = new Set((config.todoCategories || []).map((c) => c.toLowerCase()));
    if (!existing.has(category.trim().toLowerCase())) {
      config.todoCategories = [...(config.todoCategories || []), category.trim()];
      await config.save();
    }
  } catch (err) {
    console.error('Todo category sync warning:', err.message);
  }
}

// GET all todos
router.get('/', async (req, res) => {
  try {
    const { status, category, priority, team, search } = req.query;
    const filter = {};
    if (status && status !== 'ALL') filter.status = status;
    if (category && category !== 'ALL') filter.category = category;
    if (priority && priority !== 'ALL') filter.priority = priority;
    if (team && team !== 'ALL') filter.team = team;

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: regex },
        { details: regex },
        { category: regex },
        { linkedRef: regex },
        { team: regex }
      ];
    }

    const todos = await Todo.find(filter).sort({ isPinned: -1, dueDate: 1, createdAt: -1 });
    res.json(todos);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch to-dos', error: error.message });
  }
});

// POST create todo
router.post('/', async (req, res) => {
  try {
    const created = await Todo.create(req.body);
    await syncTodoCategory(created.category);
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ message: 'Failed to create to-do', error: error.message });
  }
});

// PUT update todo
router.put('/:id', async (req, res) => {
  try {
    const updated = await Todo.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'To-do not found' });
    await syncTodoCategory(updated.category);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: 'Failed to update to-do', error: error.message });
  }
});

// DELETE single todo
router.delete('/:id', async (req, res) => {
  try {
    await Todo.findByIdAndDelete(req.params.id);
    res.json({ message: 'To-do deleted', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete to-do', error: error.message });
  }
});

// POST bulk delete completed or selected todos
router.post('/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No IDs provided' });
    }
    await Todo.deleteMany({ _id: { $in: ids } });
    res.json({ message: `Deleted ${ids.length} to-dos`, deletedCount: ids.length });
  } catch (error) {
    res.status(500).json({ message: 'Bulk delete failed', error: error.message });
  }
});

module.exports = router;
