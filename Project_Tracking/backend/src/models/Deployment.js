const mongoose = require('mongoose');

const deploymentSchema = new mongoose.Schema({
  deploymentId: { type: String, required: true, trim: true, index: true },
  releaseVersion: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  team: { type: String, required: true, index: true },
  environment: { type: String, default: 'PROD', index: true },
  status: { type: String, default: 'Planned', index: true },
  scheduledDate: { type: String, required: true, index: true }, // YYYY-MM-DD
  deploymentWindow: { type: String, default: '22:00 - 00:00 IST' },
  servicesImpacted: { type: [String], default: [] },
  linkedItemIds: { type: [String], default: [] }, // References externalIds of stories
  owners: {
    devLead: { type: String, default: '' },
    qaLead: { type: String, default: '' },
    baOwner: { type: String, default: '' },
    releaseManager: { type: String, default: '' }
  },
  // Dynamic subset of master checklist keys required for THIS specific CHG / deployment.
  // If empty/undefined, falls back to all master checklist items.
  requiredChecklistKeys: { type: [String], default: [] },
  checklist: {
    type: Map,
    of: Boolean,
    default: {
      codeFreeze: false,
      qaSignOff: false,
      baSignOff: false,
      cabApproved: false,
      rollbackPlan: false,
      monitoringReady: false
    }
  },
  changeTicketId: { type: String, default: '' }, // e.g., CHG0049210
  releaseNotes: { type: String, default: '' },
  risksAndDependencies: { type: String, default: '' },
  rollbackPlanDetails: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Deployment', deploymentSchema);
