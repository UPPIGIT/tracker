require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { seedIfEmpty } = require('./config/seedData');

const configRoutes = require('./routes/configRoutes');
const workItemRoutes = require('./routes/workItemRoutes');
const deploymentRoutes = require('./routes/deploymentRoutes');
const emailRoutes = require('./routes/emailRoutes');
const todoRoutes = require('./routes/todoRoutes');
const noteRoutes = require('./routes/noteRoutes');
const linkRoutes = require('./routes/linkRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tech_lead_hub';

app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    mongoUri: MONGO_URI,
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/config', configRoutes);
app.use('/api/work-items', workItemRoutes);
app.use('/api/deployments', deploymentRoutes);
app.use('/api/email', emailRoutes);
app.use('/api/todos', todoRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/links', linkRoutes);

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(`✅ Connected to local MongoDB: ${MONGO_URI}`);
    await seedIfEmpty();
  } catch (err) {
    console.error(`❌ MongoDB connection error (${MONGO_URI}):`, err.message);
  }

  app.listen(PORT, () => {
    console.log(`🚀 Tech Lead Hub Backend running at http://localhost:${PORT}`);
  });
}

startServer();
