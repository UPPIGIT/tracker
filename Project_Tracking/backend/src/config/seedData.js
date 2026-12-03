const SystemConfig = require('../models/SystemConfig');
const WorkItem = require('../models/WorkItem');
const Deployment = require('../models/Deployment');
const Todo = require('../models/Todo');
const Note = require('../models/Note');
const ImportantLink = require('../models/ImportantLink');

const getDefaultTodoCategories = () => [
  'Follow-up',
  'Code Review',
  '1:1 / People',
  'Release / Prod',
  'Admin',
  'Personal'
];

const getDefaultNoteFolders = () => [
  'General',
  'Standup Minutes',
  '1:1 Notes',
  'Architecture',
  'Release Notes',
  'Retrospective'
];

const getDefaultLinkCategories = () => [
  'Jira & Boards',
  'CI/CD & Repos',
  'Monitoring & Logs',
  'Docs & Runbooks',
  'Environments',
  'Tools'
];

const getDefaultCategories = () => [
  { name: 'Dev', color: '#2563eb' },
  { name: 'QA', color: '#7c3aed' },
  { name: 'BA', color: '#059669' },
  { name: 'Others', color: '#d97706' }
];

const getDefaultContacts = () => [
  { name: 'Engineering Director', email: 'director.eng@org.local', role: 'Leadership', defaultType: 'CC' },
  { name: 'Release & PMO Desk', email: 'pmo-release@org.local', role: 'PMO', defaultType: 'CC' },
  { name: 'Product Management', email: 'product-owners@org.local', role: 'Product', defaultType: 'To' }
];

const getDefaultConfigData = () => ({
  configKey: 'GLOBAL_CONFIG',
  organizationName: 'Engineering Command Center',
  roles: ['Dev', 'QA', 'BA', 'Others', 'Tech Lead'],
  categories: getDefaultCategories(),
  contacts: getDefaultContacts(),
  teams: [
    {
      name: 'Core Platform',
      code: 'CORE',
      lead: 'Tech Lead',
      color: '#2563eb',
      members: [
        { name: 'Arjun Mehta', role: 'Dev', email: 'arjun.mehta@org.local' },
        { name: 'Sneha Rao', role: 'Dev', email: 'sneha.rao@org.local' },
        { name: 'Priya Nair', role: 'QA', email: 'priya.nair@org.local' },
        { name: 'Rohan Gupta', role: 'BA', email: 'rohan.gupta@org.local' }
      ],
      emailRecipients: {
        to: 'arjun.mehta@org.local, sneha.rao@org.local, priya.nair@org.local, rohan.gupta@org.local',
        cc: 'director.eng@org.local, pmo-release@org.local'
      },
      techStack: ['Node.js', 'Java 17', 'Spring Boot', 'Redis', 'MongoDB', 'Kubernetes'],
      projectNotes: 'Core platform services & shared auth/caching layer. Prod deploy window: Tue/Thu 22:00 IST.'
    },
    {
      name: 'Payments & Checkout',
      code: 'PAY',
      lead: 'Tech Lead',
      color: '#7c3aed',
      members: [
        { name: 'Vikram Singh', role: 'Dev', email: 'vikram.singh@org.local' },
        { name: 'Ananya Das', role: 'Dev', email: 'ananya.das@org.local' },
        { name: 'Karthik S', role: 'QA', email: 'karthik.s@org.local' },
        { name: 'Meera Joshi', role: 'BA', email: 'meera.joshi@org.local' }
      ],
      emailRecipients: {
        to: 'vikram.singh@org.local, ananya.das@org.local, karthik.s@org.local, meera.joshi@org.local',
        cc: 'director.eng@org.local, pmo-release@org.local'
      },
      techStack: ['Java 17', 'Spring Boot', 'Kafka', 'PostgreSQL', 'AWS ECS'],
      projectNotes: 'PCI-DSS scoped payment gateway & settlement webhooks. Requires Security Sign-Off before Prod CHG.'
    },
    {
      name: 'Customer Portal',
      code: 'PORTAL',
      lead: 'Tech Lead',
      color: '#059669',
      members: [
        { name: 'Rahul Verma', role: 'Dev', email: 'rahul.verma@org.local' },
        { name: 'Divya K', role: 'QA', email: 'divya.k@org.local' },
        { name: 'Suresh Iyer', role: 'BA', email: 'suresh.iyer@org.local' }
      ],
      emailRecipients: {
        to: 'rahul.verma@org.local, divya.k@org.local, suresh.iyer@org.local',
        cc: 'director.eng@org.local, pmo-release@org.local'
      },
      techStack: ['React 18', 'TypeScript', 'Tailwind CSS', 'Node.js', 'GraphQL'],
      projectNotes: 'Customer-facing web portal & statement exports. Coordinate API schema changes with Core Platform.'
    }
  ],
  workTypes: [
    { name: 'Sprint Story', color: '#2563eb' },
    { name: 'Ad-hoc Request', color: '#d97706' },
    { name: 'Production Bug', color: '#dc2626' },
    { name: 'Tech Debt / Task', color: '#4f46e5' }
  ],
  states: [
    { name: 'New', category: 'todo', color: '#64748b' },
    { name: 'BA Analysis', category: 'todo', color: '#8b5cf6' },
    { name: 'In Dev', category: 'active', color: '#2563eb' },
    { name: 'Code Review', category: 'active', color: '#0284c7' },
    { name: 'Ready for QA', category: 'qa', color: '#d97706' },
    { name: 'In QA', category: 'qa', color: '#ea580c' },
    { name: 'UAT / BA Sign-off', category: 'qa', color: '#7c3aed' },
    { name: 'Ready for Prod', category: 'done', color: '#0d9488' },
    { name: 'Blocked', category: 'blocked', color: '#dc2626' },
    { name: 'Done', category: 'done', color: '#16a34a' }
  ],
  priorities: [
    { name: 'Critical', level: 1, color: '#dc2626' },
    { name: 'High', level: 2, color: '#ea580c' },
    { name: 'Medium', level: 3, color: '#2563eb' },
    { name: 'Low', level: 4, color: '#64748b' }
  ],
  releases: ['R2026.11', 'R2026.12', 'R2027.01'],
  sprints: ['Sprint 41', 'Sprint 42', 'Sprint 43', 'Ad-hoc'],
  deploymentEnvironments: [
    { name: 'PROD', color: '#dc2626' },
    { name: 'PRE-PROD / STAGE', color: '#d97706' },
    { name: 'UAT', color: '#7c3aed' },
    { name: 'QA', color: '#2563eb' }
  ],
  deploymentStatuses: [
    { name: 'Planned', color: '#64748b' },
    { name: 'Ready / Approved', color: '#2563eb' },
    { name: 'In Progress', color: '#d97706' },
    { name: 'Completed', color: '#16a34a' },
    { name: 'Delayed / Hold', color: '#ea580c' },
    { name: 'Rolled Back', color: '#dc2626' }
  ],
  deploymentChecklistItems: [
    { key: 'codeFreeze', label: 'Code Freeze & PR Merged' },
    { key: 'qaSignOff', label: 'QA Sign-off Completed' },
    { key: 'baSignOff', label: 'BA / Product Sign-off' },
    { key: 'cabApproved', label: 'CAB / Change Ticket Approved' },
    { key: 'rollbackPlan', label: 'Rollback Plan Verified' },
    { key: 'monitoringReady', label: 'Runbook & Alerts Ready' }
  ],
  todoCategories: getDefaultTodoCategories(),
  noteFolders: getDefaultNoteFolders(),
  linkCategories: getDefaultLinkCategories(),
  csvMappingPresets: [
    {
      name: 'Standard Sprint CSV',
      mapping: {
        externalId: 'id',
        release: 'release',
        sprint: 'sprint',
        state: 'state',
        priority: 'priority',
        team: 'team',
        title: 'title',
        category: 'category',
        owners: 'owners',
        workType: 'type',
        dailyNotes: 'notes'
      }
    }
  ],
  emailConfig: {
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPass: '',
    fromName: 'Engineering Tech Lead',
    fromEmail: 'techlead@org.local',
    defaultTo: 'product-owners@org.local',
    defaultCc: 'director.eng@org.local, pmo-release@org.local',
    subjectTemplate: '[Daily Status] {{team}} | {{sprint}} | {{date}}',
    headerTitle: 'Daily Engineering & Prod Deployment Status',
    headerAccentColor: '#1e3a8a',
    introNote: 'Hi Everyone,\n\nPlease find below the daily status update across our engineering teams, including sprint progress, ad-hoc requests, key blockers, and upcoming production deployments.',
    footerSignature: 'Thanks & Regards,\nTech Lead — Engineering Delivery'
  }
});

const getInitialWorkItems = () => [
  {
    externalId: 'ST-1041',
    title: 'Implement OAuth2 Token Refresh & Session Hardening',
    workType: 'Sprint Story',
    category: 'QA',
    owners: ['Priya Nair', 'Arjun Mehta'],
    team: 'Core Platform',
    release: 'R2026.11',
    sprint: 'Sprint 42',
    state: 'In QA',
    priority: 'High',
    storyPoints: 5,
    eta: '2026-11-19',
    isBlocked: false,
    blockerReason: '',
    dailyNotes: 'Dev completed. QA testing edge cases for multi-tab token refresh; 80% test cases passed.'
  },
  {
    externalId: 'ST-1042',
    title: 'Bulk Settlement Webhook Retry Queue Optimization',
    workType: 'Sprint Story',
    category: 'Dev',
    owners: ['Vikram Singh'],
    team: 'Payments & Checkout',
    release: 'R2026.11',
    sprint: 'Sprint 42',
    state: 'In Dev',
    priority: 'Critical',
    storyPoints: 8,
    eta: '2026-11-20',
    isBlocked: true,
    blockerReason: 'Waiting on Sandbox Gateway credentials from partner bank API team (Ticket #INF-882).',
    dailyNotes: 'Dead-letter queue logic implemented locally. Blocked on sandbox credentials for integration test.'
  },
  {
    externalId: 'ADHOC-209',
    title: 'Urgent Merchant Reconciliation Report Export for Finance Audit',
    workType: 'Ad-hoc Request',
    category: 'BA',
    owners: ['Meera Joshi', 'Ananya Das'],
    team: 'Payments & Checkout',
    release: 'R2026.11',
    sprint: 'Sprint 42',
    state: 'UAT / BA Sign-off',
    priority: 'High',
    storyPoints: 3,
    eta: '2026-11-18',
    isBlocked: false,
    blockerReason: '',
    dailyNotes: 'Ad-hoc query script verified on staging replica. BA reviewing sample output with Finance.'
  },
  {
    externalId: 'ST-1045',
    title: 'Customer Self-Service Invoice PDF Branding & Tax Breakdown',
    workType: 'Sprint Story',
    category: 'Dev',
    owners: ['Rahul Verma', 'Divya K'],
    team: 'Customer Portal',
    release: 'R2026.11',
    sprint: 'Sprint 42',
    state: 'Done',
    priority: 'Medium',
    storyPoints: 5,
    eta: '2026-11-17',
    isBlocked: false,
    blockerReason: '',
    dailyNotes: 'QA and BA sign-off completed. Merged to release branch R2026.11.'
  },
  {
    externalId: 'ADHOC-212',
    title: 'Rate Limiter Configuration Tune-up for Partner API Burst Traffic',
    workType: 'Ad-hoc Request',
    category: 'Others',
    owners: ['Sneha Rao'],
    team: 'Core Platform',
    release: 'R2026.11',
    sprint: 'Sprint 42',
    state: 'Ready for QA',
    priority: 'High',
    storyPoints: 2,
    eta: '2026-11-18',
    isBlocked: false,
    blockerReason: '',
    dailyNotes: 'Config externalized to Redis. Ready for QA load verification.'
  },
  {
    externalId: 'ST-1050',
    title: 'Unified Audit Trail Dashboard for Admin Portal',
    workType: 'Sprint Story',
    category: 'BA',
    owners: ['Suresh Iyer'],
    team: 'Customer Portal',
    release: 'R2026.12',
    sprint: 'Sprint 42',
    state: 'BA Analysis',
    priority: 'Medium',
    storyPoints: 5,
    eta: '2026-11-24',
    isBlocked: false,
    blockerReason: '',
    dailyNotes: 'BA finalizing acceptance criteria for export filters with compliance team.'
  }
];

const getInitialDeployments = () => [
  {
    deploymentId: 'DEP-2026-11A',
    releaseVersion: 'R2026.11.2',
    title: 'Core Auth Token Refresh & Partner Rate Limiter Hotfix',
    team: 'Core Platform',
    environment: 'PROD',
    status: 'Ready / Approved',
    scheduledDate: '2026-11-19',
    deploymentWindow: '22:00 - 23:30 IST',
    servicesImpacted: ['auth-service', 'api-gateway', 'redis-cluster'],
    linkedItemIds: ['ST-1041', 'ADHOC-212'],
    owners: {
      devLead: 'Arjun Mehta',
      qaLead: 'Priya Nair',
      baOwner: 'Rohan Gupta',
      releaseManager: 'Tech Lead'
    },
    checklist: {
      codeFreeze: true,
      qaSignOff: true,
      baSignOff: true,
      cabApproved: true,
      rollbackPlan: true,
      monitoringReady: true
    },
    changeTicketId: 'CHG0094120',
    releaseNotes: 'Deploys OAuth2 refresh hardening and partner rate limiter dynamic tuning. Zero downtime rolling update.',
    risksAndDependencies: 'Requires Redis config key migration 5 mins prior to pod rollout.',
    rollbackPlanDetails: 'Revert Helm chart to revision #48 and restore previous Redis rate-limit config map.'
  },
  {
    deploymentId: 'DEP-2026-11B',
    releaseVersion: 'R2026.11.3',
    title: 'Payments Settlement Retry Queue & Finance Audit Export',
    team: 'Payments & Checkout',
    environment: 'PROD',
    status: 'Planned',
    scheduledDate: '2026-11-22',
    deploymentWindow: '01:00 - 03:00 IST',
    servicesImpacted: ['payment-webhook-worker', 'settlement-engine', 'reporting-api'],
    linkedItemIds: ['ST-1042', 'ADHOC-209'],
    owners: {
      devLead: 'Vikram Singh',
      qaLead: 'Karthik S',
      baOwner: 'Meera Joshi',
      releaseManager: 'Tech Lead'
    },
    checklist: {
      codeFreeze: false,
      qaSignOff: false,
      baSignOff: true,
      cabApproved: false,
      rollbackPlan: true,
      monitoringReady: false
    },
    changeTicketId: 'CHG0094185',
    releaseNotes: 'Introduces exponential backoff retry queue for bulk settlements and merchant audit CSV export.',
    risksAndDependencies: 'Dependent on ST-1042 sandbox verification completion by Nov 20.',
    rollbackPlanDetails: 'Disable feature flag FF_RETRY_QUEUE_V2 and redeploy tag v2.14.0.'
  },
  {
    deploymentId: 'DEP-2026-11C',
    releaseVersion: 'R2026.11.1-PORTAL',
    title: 'Customer Portal Invoice PDF Branding Rollout',
    team: 'Customer Portal',
    environment: 'PRE-PROD / STAGE',
    status: 'Completed',
    scheduledDate: '2026-11-17',
    deploymentWindow: '14:00 - 15:00 IST',
    servicesImpacted: ['portal-ui', 'pdf-generator-service'],
    linkedItemIds: ['ST-1045'],
    owners: {
      devLead: 'Rahul Verma',
      qaLead: 'Divya K',
      baOwner: 'Suresh Iyer',
      releaseManager: 'Tech Lead'
    },
    checklist: {
      codeFreeze: true,
      qaSignOff: true,
      baSignOff: true,
      cabApproved: true,
      rollbackPlan: true,
      monitoringReady: true
    },
    changeTicketId: 'CHG0093990',
    releaseNotes: 'Updated GST/Tax breakdown table and new logo header on customer invoices.',
    risksAndDependencies: 'None.',
    rollbackPlanDetails: 'Switch container image back to v1.8.4.'
  }
];

const getInitialTodos = () => {
  const today = new Date().toISOString().split('T')[0];
  return [
    {
      title: 'Follow up with Infra team on Sandbox Bank API credentials (#INF-882)',
      details: 'Blocking ST-1042 settlement retry queue integration testing.',
      status: 'Pending',
      priority: 'Critical',
      category: 'Follow-up',
      dueDate: today,
      team: 'Payments & Checkout',
      linkedRef: 'ST-1042',
      isPinned: true
    },
    {
      title: 'Review Redis Redlock PR & load-test metrics before PROD freeze',
      details: 'Verify connection pool limits and failover timeout settings.',
      status: 'In Progress',
      priority: 'High',
      category: 'Code Review',
      dueDate: today,
      team: 'Core Platform',
      linkedRef: 'ST-1041',
      isPinned: true
    },
    {
      title: 'Verify CAB approval & rollback steps for R2026.11.2',
      details: 'Confirm Dev, QA, and BA POCs are available during deployment window.',
      status: 'Pending',
      priority: 'High',
      category: 'Release / Prod',
      dueDate: today,
      team: 'Core Platform',
      linkedRef: 'CHG0094120',
      isPinned: false
    }
  ];
};

const getInitialNotes = () => [
  {
    title: 'Sprint 42 Standup Key Action Items',
    content: '- Core Platform: OAuth2 token refresh in QA, rate limiter ready for QA load test.\n- Payments: Escalate partner bank sandbox credentials by EOD.\n- Customer Portal: Invoice PDF branding signed off and ready for R2026.11.',
    folder: 'Standup Minutes',
    team: 'Core Platform',
    tags: ['sprint-42', 'standup', 'action-items'],
    color: 'blue',
    isPinned: true
  },
  {
    title: 'PROD Deployment Pre-Check Runbook Reminders',
    content: '1. Confirm Redis config keys are migrated 5 mins before pod rollout.\n2. Capture baseline Grafana P95 latency & error rate.\n3. Verify Helm revision number for 1-command rollback.\n4. Post go-live confirmation in #prod-releases channel.',
    folder: 'Release Notes',
    team: 'Payments & Checkout',
    tags: ['prod', 'runbook', 'checklist'],
    color: 'amber',
    isPinned: true
  }
];

const getInitialLinks = () => [
  {
    title: 'Sprint 42 Active Jira Board',
    url: 'https://jira.example.org/boards/sprint-42',
    description: 'Cross-team active sprint board for Dev, QA, and BA stories.',
    category: 'Jira & Boards',
    environment: 'General',
    team: 'All Teams',
    tags: ['jira', 'sprint', 'scrum'],
    isPinned: true
  },
  {
    title: 'PROD Grafana & APM Monitoring',
    url: 'https://grafana.example.org/d/prod-overview',
    description: 'Live production latency, error rate, Redis, and Kubernetes pod health.',
    category: 'Monitoring & Logs',
    environment: 'PROD',
    team: 'Core Platform',
    tags: ['grafana', 'prod', 'alerts'],
    isPinned: true
  },
  {
    title: 'CI/CD Release Pipeline (Jenkins / Actions)',
    url: 'https://ci.example.org/releases',
    description: 'Build, test, and deployment pipelines for all microservices.',
    category: 'CI/CD & Repos',
    environment: 'PRE-PROD / STAGE',
    team: 'All Teams',
    tags: ['cicd', 'deploy', 'builds'],
    isPinned: true
  },
  {
    title: 'Production Runbooks & CAB Wiki',
    url: 'https://wiki.example.org/engineering/prod-runbooks',
    description: 'Rollback procedures, CAB templates, and on-call escalation matrix.',
    category: 'Docs & Runbooks',
    environment: 'PROD',
    team: 'All Teams',
    tags: ['confluence', 'runbook', 'cab'],
    isPinned: false
  }
];

async function seedIfEmpty() {
  try {
    let config = await SystemConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = await SystemConfig.create(getDefaultConfigData());
      console.log('✅ Seeded default dynamic SystemConfig in MongoDB.');
    } else {
      let cfgChanged = false;
      if (!config.categories || config.categories.length === 0) {
        config.categories = getDefaultCategories();
        cfgChanged = true;
      }
      if (!config.contacts || config.contacts.length === 0) {
        config.contacts = getDefaultContacts();
        cfgChanged = true;
      }
      if (!config.todoCategories || config.todoCategories.length === 0) {
        config.todoCategories = getDefaultTodoCategories();
        cfgChanged = true;
      }
      if (!config.noteFolders || config.noteFolders.length === 0) {
        config.noteFolders = getDefaultNoteFolders();
        cfgChanged = true;
      }
      if (!config.linkCategories || config.linkCategories.length === 0) {
        config.linkCategories = getDefaultLinkCategories();
        cfgChanged = true;
      }
      if (cfgChanged) await config.save();
    }

    const workItemCount = await WorkItem.countDocuments();
    if (workItemCount === 0) {
      await WorkItem.insertMany(getInitialWorkItems());
      console.log('✅ Seeded sample Sprint Stories & Ad-hoc WorkItems in MongoDB.');
    } else {
      const existingItems = await WorkItem.find({});
      for (const item of existingItems) {
        let changed = false;
        if (!item.owners || item.owners.length === 0) {
          const migratedOwners = [
            item.assignees?.dev,
            item.assignees?.qa,
            item.assignees?.ba
          ].filter((x) => x && x.trim() !== '');
          if (migratedOwners.length > 0) {
            item.owners = Array.from(new Set(migratedOwners));
            changed = true;
          }
        }
        if (!item.category) {
          const st = String(item.state || '').toLowerCase();
          if (st.includes('qa')) item.category = 'QA';
          else if (st.includes('ba') || st.includes('uat')) item.category = 'BA';
          else item.category = 'Dev';
          changed = true;
        }
        if (changed) await item.save();
      }
    }

    const deploymentCount = await Deployment.countDocuments();
    if (deploymentCount === 0) {
      await Deployment.insertMany(getInitialDeployments());
      console.log('✅ Seeded sample Production Deployments in MongoDB.');
    }

    const todoCount = await Todo.countDocuments();
    if (todoCount === 0) {
      await Todo.insertMany(getInitialTodos());
      console.log('✅ Seeded sample Tech Lead To-Dos in MongoDB.');
    }

    const noteCount = await Note.countDocuments();
    if (noteCount === 0) {
      await Note.insertMany(getInitialNotes());
      console.log('✅ Seeded sample Tech Lead Notes in MongoDB.');
    }

    const linkCount = await ImportantLink.countDocuments();
    if (linkCount === 0) {
      await ImportantLink.insertMany(getInitialLinks());
      console.log('✅ Seeded sample Important URL Links in MongoDB.');
    }
  } catch (err) {
    console.error('⚠️ Seed error:', err.message);
  }
}

module.exports = {
  seedIfEmpty,
  getDefaultConfigData,
  getDefaultCategories,
  getDefaultContacts,
  getDefaultTodoCategories,
  getDefaultNoteFolders,
  getDefaultLinkCategories,
  getInitialWorkItems,
  getInitialDeployments
};
