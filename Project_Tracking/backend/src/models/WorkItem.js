const mongoose = require('mongoose');

const workItemSchema = new mongoose.Schema({
  externalId: { type: String, required: true, trim: true, index: true },
  title: { type: String, required: true, trim: true },
  workType: { type: String, default: 'Sprint Story' }, // Sprint Story, Ad-hoc Request, Defect, etc.
  category: { type: String, default: 'Dev', index: true }, // Dev, QA, BA, Others (dynamic)
  owners: { type: [String], default: [] }, // Single or multiple Owner(s)
  team: { type: String, default: 'Unassigned', index: true },
  release: { type: String, default: '', index: true },
  sprint: { type: String, default: '', index: true },
  state: { type: String, default: 'New', index: true },
  priority: { type: String, default: 'Medium', index: true },
  assignees: {
    dev: { type: String, default: '' },
    qa: { type: String, default: '' },
    ba: { type: String, default: '' }
  },
  storyPoints: { type: Number, default: 0 },
  eta: { type: String, default: '' },
  isBlocked: { type: Boolean, default: false },
  blockerReason: { type: String, default: '' },
  dailyNotes: { type: String, default: '' },
  leadComments: { type: String, default: '' },
  techStack: { type: String, default: '' },
  notes: { type: String, default: '' },
  historyLogs: [
    {
      date: { type: String },
      note: { type: String },
      updatedBy: { type: String, default: 'Tech Lead' }
    }
  ],
  tags: { type: [String], default: [] },
  customFields: { type: Map, of: String, default: {} }
}, { timestamps: true });

module.exports = mongoose.model('WorkItem', workItemSchema);
