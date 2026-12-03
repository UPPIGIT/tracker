const express = require('express');
const router = express.Router();
const SystemConfig = require('../models/SystemConfig');
const {
  getDefaultConfigData,
  getDefaultCategories,
  getDefaultContacts,
  getDefaultTodoCategories,
  getDefaultNoteFolders,
  getDefaultLinkCategories
} = require('../config/seedData');

// GET dynamic configuration
router.get('/', async (req, res) => {
  try {
    let config = await SystemConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = await SystemConfig.create(getDefaultConfigData());
    } else {
      let modified = false;
      if (!config.categories || config.categories.length === 0) {
        config.categories = getDefaultCategories();
        modified = true;
      }
      if (!config.contacts || config.contacts.length === 0) {
        config.contacts = getDefaultContacts();
        modified = true;
      }
      if (!config.todoCategories || config.todoCategories.length === 0) {
        config.todoCategories = getDefaultTodoCategories();
        modified = true;
      }
      if (!config.noteFolders || config.noteFolders.length === 0) {
        config.noteFolders = getDefaultNoteFolders();
        modified = true;
      }
      if (!config.linkCategories || config.linkCategories.length === 0) {
        config.linkCategories = getDefaultLinkCategories();
        modified = true;
      }
      // Ensure existing team members have default emails if empty
      const defaultTeams = getDefaultConfigData().teams;
      (config.teams || []).forEach((team) => {
        const matchDefaultTeam = defaultTeams.find((dt) => dt.name === team.name);
        (team.members || []).forEach((member) => {
          if (!member.email) {
            const matchDefaultMember = matchDefaultTeam?.members?.find((dm) => dm.name === member.name);
            member.email =
              matchDefaultMember?.email ||
              `${member.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@org.local`;
            modified = true;
          }
        });
      });
      if (modified) await config.save();
    }
    res.json(config);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load configuration', error: error.message });
  }
});

// PUT update full or partial dynamic configuration
router.put('/', async (req, res) => {
  try {
    const updateData = { ...req.body };
    delete updateData._id;
    delete updateData.configKey;

    const config = await SystemConfig.findOneAndUpdate(
      { configKey: 'GLOBAL_CONFIG' },
      { $set: updateData },
      { new: true, upsert: true }
    );
    res.json(config);
  } catch (error) {
    res.status(500).json({ message: 'Failed to update configuration', error: error.message });
  }
});

// POST reset configuration to sensible defaults
router.post('/reset-defaults', async (req, res) => {
  try {
    const defaultData = getDefaultConfigData();
    const config = await SystemConfig.findOneAndUpdate(
      { configKey: 'GLOBAL_CONFIG' },
      { $set: defaultData },
      { new: true, upsert: true }
    );
    res.json(config);
  } catch (error) {
    res.status(500).json({ message: 'Failed to reset configuration', error: error.message });
  }
});

module.exports = router;
