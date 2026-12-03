const express = require('express');
const router = express.Router();
const Deployment = require('../models/Deployment');

// GET all deployments with optional filter
router.get('/', async (req, res) => {
  try {
    const { team, environment, status, search } = req.query;
    const filter = {};
    if (team && team !== 'ALL') filter.team = team;
    if (environment && environment !== 'ALL') filter.environment = environment;
    if (status && status !== 'ALL') filter.status = status;

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { deploymentId: regex },
        { releaseVersion: regex },
        { title: regex },
        { changeTicketId: regex },
        { servicesImpacted: regex },
        { linkedItemIds: regex },
        { releaseNotes: regex }
      ];
    }

    const deployments = await Deployment.find(filter).sort({ scheduledDate: 1 });
    res.json(deployments);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch deployments', error: error.message });
  }
});

// POST create deployment
router.post('/', async (req, res) => {
  try {
    const payload = { ...req.body };
    if (!payload.deploymentId) {
      payload.deploymentId = `DEP-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    const created = await Deployment.create(payload);
    res.status(201).json(created);
  } catch (error) {
    res.status(400).json({ message: 'Failed to create deployment', error: error.message });
  }
});

// PUT update deployment
router.put('/:id', async (req, res) => {
  try {
    const updated = await Deployment.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Deployment not found' });
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: 'Failed to update deployment', error: error.message });
  }
});

// DELETE deployment
router.delete('/:id', async (req, res) => {
  try {
    await Deployment.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deployment deleted', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete deployment', error: error.message });
  }
});

// POST bulk import deployments from CSV/JSON
router.post('/bulk-import', async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'No deployment items provided' });
    }

    let inserted = 0;
    let updated = 0;

    for (const raw of items) {
      const depId = String(raw.deploymentId || raw.id || '').trim() || `DEP-${Math.floor(1000 + Math.random() * 9000)}`;
      const existing = await Deployment.findOne({ deploymentId: depId });

      const services = Array.isArray(raw.servicesImpacted)
        ? raw.servicesImpacted
        : String(raw.servicesImpacted || '').split(',').map(s => s.trim()).filter(Boolean);

      const linkedIds = Array.isArray(raw.linkedItemIds)
        ? raw.linkedItemIds
        : String(raw.linkedItemIds || '').split(',').map(s => s.trim()).filter(Boolean);

      if (existing) {
        existing.releaseVersion = raw.releaseVersion || existing.releaseVersion;
        existing.title = raw.title || existing.title;
        existing.team = raw.team || existing.team;
        existing.environment = raw.environment || existing.environment;
        existing.status = raw.status || existing.status;
        existing.scheduledDate = raw.scheduledDate || existing.scheduledDate;
        existing.deploymentWindow = raw.deploymentWindow || existing.deploymentWindow;
        if (services.length) existing.servicesImpacted = services;
        if (linkedIds.length) existing.linkedItemIds = linkedIds;
        existing.changeTicketId = raw.changeTicketId || existing.changeTicketId;
        existing.releaseNotes = raw.releaseNotes || existing.releaseNotes;
        existing.risksAndDependencies = raw.risksAndDependencies || existing.risksAndDependencies;
        existing.owners = {
          devLead: raw.devLead || existing.owners?.devLead || '',
          qaLead: raw.qaLead || existing.owners?.qaLead || '',
          baOwner: raw.baOwner || existing.owners?.baOwner || '',
          releaseManager: raw.releaseManager || existing.owners?.releaseManager || 'Tech Lead'
        };
        await existing.save();
        updated++;
      } else {
        await Deployment.create({
          deploymentId: depId,
          releaseVersion: raw.releaseVersion || 'R1.0',
          title: raw.title || 'Scheduled Deployment',
          team: raw.team || 'Core Platform',
          environment: raw.environment || 'PROD',
          status: raw.status || 'Planned',
          scheduledDate: raw.scheduledDate || new Date().toISOString().split('T')[0],
          deploymentWindow: raw.deploymentWindow || '22:00 - 00:00',
          servicesImpacted: services,
          linkedItemIds: linkedIds,
          owners: {
            devLead: raw.devLead || '',
            qaLead: raw.qaLead || '',
            baOwner: raw.baOwner || '',
            releaseManager: raw.releaseManager || 'Tech Lead'
          },
          changeTicketId: raw.changeTicketId || '',
          releaseNotes: raw.releaseNotes || '',
          risksAndDependencies: raw.risksAndDependencies || ''
        });
        inserted++;
      }
    }

    res.json({ message: `Imported deployments: ${inserted} added, ${updated} updated`, inserted, updated });
  } catch (error) {
    res.status(500).json({ message: 'Bulk deployment import failed', error: error.message });
  }
});

module.exports = router;
