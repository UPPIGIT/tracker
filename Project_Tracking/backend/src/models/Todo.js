const mongoose = require('mongoose');

const todoSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  details: { type: String, default: '' },
  status: { type: String, default: 'Pending', index: true }, // Pending, In Progress, Done
  priority: { type: String, default: 'Medium', index: true },
  category: { type: String, default: 'Follow-up', index: true },
  dueDate: { type: String, default: '', index: true }, // YYYY-MM-DD
  team: { type: String, default: '' },
  linkedRef: { type: String, default: '' }, // e.g., ST-1042, CHG0094120
  isPinned: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Todo', todoSchema);
