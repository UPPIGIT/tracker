const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  content: { type: String, default: '' },
  folder: { type: String, default: 'General', index: true },
  team: { type: String, default: '' },
  tags: { type: [String], default: [] },
  color: { type: String, default: 'white' }, // white, blue, amber, emerald, purple, rose
  isPinned: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Note', noteSchema);
