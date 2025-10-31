import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { classifyText, trackEvent, teachSample } from './classifier.mjs';
import { getMetrics, recordFeedback } from './dataStore.mjs';
import { logger } from './logger.mjs';

const app = express();
app.use(express.json({ limit: '1mb' }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000
});
app.use(limiter);

function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '') || req.headers['x-api-token'];
  if (!token || token !== process.env.AI_SERVICE_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  return next();
}

app.post('/classify', authenticate, (req, res) => {
  const { text = '' } = req.body;
  const decision = classifyText(text);
  trackEvent(decision.label);
  res.json(decision);
});

app.post('/teach', authenticate, (req, res) => {
  const { text, label } = req.body;
  if (!text || !label) {
    return res.status(400).json({ error: 'text and label required' });
  }
  teachSample(text, label);
  res.json({ stored: true });
});

app.get('/metrics', authenticate, (req, res) => {
  res.json(getMetrics());
});

app.post('/review/feedback', authenticate, (req, res) => {
  const { messageId, verdict } = req.body;
  if (!messageId || !verdict) {
    return res.status(400).json({ error: 'messageId and verdict required' });
  }
  recordFeedback({ messageId, verdict });
  res.json({ stored: true });
});

const port = process.env.AI_SERVICE_PORT || 4000;
app.listen(port, () => {
  logger.info({ port }, 'AI service listening');
});
