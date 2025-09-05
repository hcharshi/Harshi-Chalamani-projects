const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

router.get('/status', (req, res) => {
  const status = {
    status: 'operational',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: process.env.NODE_ENV || 'development'
  };
  
  logger.monitor('system_status_check', status);
  res.json(status);
});

router.get('/logs/:type', (req, res) => {
  const { type } = req.params;
  const { lines = 50 } = req.query;
  
  const allowedTypes = ['app', 'error', 'api', 'monitor'];
  if (!allowedTypes.includes(type)) {
    return res.status(400).json({ error: 'Invalid log type' });
  }

  try {
    const logPath = path.join(__dirname, '../logs', `${type}.log`);
    if (!fs.existsSync(logPath)) {
      return res.json({ logs: [] });
    }

    const logContent = fs.readFileSync(logPath, 'utf8');
    const logLines = logContent.trim().split('\n').filter(line => line);
    const recentLogs = logLines.slice(-parseInt(lines)).reverse();
    
    const parsedLogs = recentLogs.map(line => {
      try {
        return JSON.parse(line);
      } catch (e) {
        return { raw: line };
      }
    });

    res.json({ logs: parsedLogs, total: logLines.length });
  } catch (error) {
    logger.error('Error reading logs', error);
    res.status(500).json({ error: 'Failed to read logs' });
  }
});

router.get('/metrics', (req, res) => {
  const metrics = {
    timestamp: new Date().toISOString(),
    uptime: {
      seconds: process.uptime(),
      formatted: formatUptime(process.uptime())
    },
    memory: {
      rss: formatBytes(process.memoryUsage().rss),
      heapTotal: formatBytes(process.memoryUsage().heapTotal),
      heapUsed: formatBytes(process.memoryUsage().heapUsed),
      external: formatBytes(process.memoryUsage().external)
    },
    cpu: process.cpuUsage(),
    requests: {
      total: global.requestCount || 0,
      errors: global.errorCount || 0
    }
  };

  logger.monitor('metrics_accessed', metrics);
  res.json(metrics);
});

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}

function formatBytes(bytes) {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 Bytes';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

module.exports = router;