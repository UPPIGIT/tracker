const mongoose = require('mongoose');

const importantLinkSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  url: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  category: { type: String, default: 'Tools', index: true },
  environment: { type: String, default: 'General', index: true },
  team: { type: String, default: 'All Teams' },
  tags: { type: [String], default: [] },
  isPinned: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('ImportantLink', importantLinkSchema);
