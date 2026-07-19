const mongoose = require('mongoose');
const logger = require('../utils/logger');

// Load and register all models to prevent "Schema hasn't been registered" errors
require('../models/Ward');
require('../models/User');
require('../models/Complaint');
require('../models/Worker');
require('../models/Hotspot');
require('../models/Gamification');
require('../models/Training');
require('../models/Notification');


async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/swachhanet';

  mongoose.connection.on('connected',    () => logger.info('MongoDB connected'));
  mongoose.connection.on('error',        (err) => logger.error('MongoDB error:', err));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));

  await mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });
}

module.exports = { connectDB, mongoose };
