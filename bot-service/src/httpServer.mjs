import express from 'express';
import fs from 'fs';
import path from 'path';
import { configStore } from './config.mjs';
import { logger } from './logger.mjs';
import { appendModerationLog } from './logger.mjs';

function authenticate(req, res, next) {
  const token = req.headers['x-api-token'] || req.headers.authorization?.replace('Bearer ', '');
  if (!token || token !== process.env.BOT_SERVICE_API_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  return next();
}

export function createHttpServer({ client }) {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    logger.info({ path: req.path, method: req.method }, 'Incoming HTTP request');
    next();
  });

  app.get('/health', authenticate, (req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.get('/config', authenticate, (req, res) => {
    res.json(configStore.get());
  });

  app.post('/config', authenticate, (req, res) => {
    const updated = configStore.update(req.body, req.headers['x-actor'] || 'api');
    res.json(updated);
  });

  app.post('/whitelist', authenticate, (req, res) => {
    const { number } = req.body;
    const updated = configStore.addWhitelist(number, req.headers['x-actor'] || 'api');
    res.json({ whitelist: updated });
  });

  app.delete('/whitelist/:number', authenticate, (req, res) => {
    const updated = configStore.removeWhitelist(req.params.number, req.headers['x-actor'] || 'api');
    res.json({ whitelist: updated });
  });

  app.post('/regex', authenticate, (req, res) => {
    const { pattern, description } = req.body;
    const updated = configStore.addRegex(pattern, description, req.headers['x-actor'] || 'api');
    res.json({ regexRules: updated });
  });

  app.delete('/regex', authenticate, (req, res) => {
    const { pattern } = req.body;
    const updated = configStore.removeRegex(pattern, req.headers['x-actor'] || 'api');
    res.json({ regexRules: updated });
  });

  app.get('/logs', authenticate, (req, res) => {
    const logPath = path.resolve(process.cwd(), '../logs/moderation.jsonl');
    if (!fs.existsSync(logPath)) {
      return res.json({ logs: [] });
    }
    const lines = fs.readFileSync(logPath, 'utf8').trim().split('\n');
    const logs = lines.filter(Boolean).map((line) => JSON.parse(line)).slice(-200);
    res.json({ logs });
  });

  app.post('/reload', authenticate, (req, res) => {
    configStore.emit('reload', configStore.get());
    res.json({ reloaded: true });
  });

  app.post('/logs', authenticate, (req, res) => {
    appendModerationLog(req.body);
    res.json({ stored: true });
  });

  return app;
}
