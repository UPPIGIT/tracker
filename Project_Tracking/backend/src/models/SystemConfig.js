const mongoose = require('mongoose');

const systemConfigSchema = new mongoose.Schema({
  configKey: { type: String, default: 'GLOBAL_CONFIG', unique: true },
  organizationName: { type: String, default: 'Engineering Command Center' },
  teams: [
    {
      name: { type: String, required: true },
      code: { type: String },
      lead: { type: String },
      color: { type: String, default: '#3b82f6' },
      members: [
        {
          name: { type: String, required: true },
          role: { type: String, required: true }, // e.g., Dev, QA, BA, Others, Lead
          email: { type: String, default: '' }
        }
      ],
      emailRecipients: {
        to: { type: String, default: '' },
        cc: { type: String, default: '' }
      },
      techStack: { type: [String], default: [] },
      projectNotes: { type: String, default: '' }
    }
  ],
  contacts: [
    {
      name: { type: String, required: true },
      email: { type: String, required: true },
      role: { type: String, default: 'Stakeholder' }, // e.g., Manager, PMO, Product, Director
      defaultType: { type: String, default: 'CC' } // To | CC | None
    }
  ],
  roles: {
    type: [String],
    default: ['Dev', 'QA', 'BA', 'Others', 'Tech Lead']
  },
  categories: [
    {
      name: { type: String, required: true },
      color: { type: String, default: '#2563eb' }
    }
  ],
  workTypes: [
    {
      name: { type: String, required: true },
      color: { type: String, default: '#6366f1' }
    }
  ],
  states: [
    {
      name: { type: String, required: true },
      category: { type: String, default: 'active' }, // todo, active, qa, blocked, done
      color: { type: String, default: '#3b82f6' }
    }
  ],
  priorities: [
    {
      name: { type: String, required: true },
      level: { type: Number, default: 2 },
      color: { type: String, default: '#f59e0b' }
    }
  ],
  releases: {
    type: [String],
    default: ['R2026.11', 'R2026.12', 'Q1-2027']
  },
  sprints: {
    type: [String],
    default: ['Sprint 41', 'Sprint 42', 'Sprint 43', 'Backlog']
  },
  deploymentEnvironments: [
    {
      name: { type: String, required: true },
      color: { type: String, default: '#10b981' }
    }
  ],
  deploymentStatuses: [
    {
      name: { type: String, required: true },
      color: { type: String, default: '#3b82f6' }
    }
  ],
  deploymentChecklistItems: [
    {
      key: { type: String, required: true },
      label: { type: String, required: true }
    }
  ],
  todoCategories: {
    type: [String],
    default: ['Follow-up', 'Code Review', '1:1 / People', 'Release / Prod', 'Admin', 'Personal']
  },
  noteFolders: {
    type: [String],
    default: ['General', 'Standup Minutes', '1:1 Notes', 'Architecture', 'Release Notes', 'Retrospective']
  },
  linkCategories: {
    type: [String],
    default: ['Jira & Boards', 'CI/CD & Repos', 'Monitoring & Logs', 'Docs & Runbooks', 'Environments', 'Tools']
  },
  csvMappingPresets: [
    {
      name: { type: String, default: 'Default Sprint CSV' },
      mapping: {
        externalId: { type: String, default: 'id' },
        release: { type: String, default: 'release' },
        sprint: { type: String, default: 'sprint' },
        state: { type: String, default: 'state' },
        priority: { type: String, default: 'priority' },
        team: { type: String, default: 'team' },
        title: { type: String, default: 'title' },
        category: { type: String, default: 'category' },
        owners: { type: String, default: 'owners' },
        workType: { type: String, default: 'type' },
        dailyNotes: { type: String, default: 'notes' }
      }
    }
  ],
  emailConfig: {
    smtpHost: { type: String, default: 'smtp.gmail.com' },
    smtpPort: { type: Number, default: 587 },
    smtpSecure: { type: Boolean, default: false },
    smtpUser: { type: String, default: '' },
    smtpPass: { type: String, default: '' },
    fromName: { type: String, default: 'Tech Lead Status Hub' },
    fromEmail: { type: String, default: '' },
    defaultTo: { type: String, default: '' },
    defaultCc: { type: String, default: '' },
    subjectTemplate: { type: String, default: '[Daily Status] {{team}} - {{date}} ({{sprint}})' },
    headerTitle: { type: String, default: 'Daily Engineering & Deployment Status Report' },
    headerAccentColor: { type: String, default: '#1e40af' },
    introNote: { type: String, default: 'Hi Team,\nPlease find below the daily engineering work status, key highlights, ad-hoc requests, and upcoming production deployment schedule.' },
    footerSignature: { type: String, default: 'Best Regards,\nTech Lead' }
  }
}, { timestamps: true });

module.exports = mongoose.model('SystemConfig', systemConfigSchema);
