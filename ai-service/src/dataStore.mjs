import fs from 'fs';
import path from 'path';
import { logger } from './logger.mjs';

const dataDir = process.env.DATA_DIR || path.resolve(process.cwd(), '../storage/ai');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const samplesFile = path.join(dataDir, 'samples.json');
const metricsFile = path.join(dataDir, 'metrics.json');
const feedbackFile = path.join(dataDir, 'feedback.json');

function ensureFile(file, defaultValue) {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(defaultValue, null, 2));
  }
}

ensureFile(samplesFile, { spam_financial: [], harassment: [], allowed: [] });
ensureFile(metricsFile, {
  samples_tracked: 0,
  spam_seen_today: 0,
  harassment_seen_today: 0,
  false_positive_reports: 0,
  false_negative_reports: 0,
  precision_estimate: 0.9,
  recall_estimate: 0.9
});
ensureFile(feedbackFile, []);

export function loadSamples() {
  return JSON.parse(fs.readFileSync(samplesFile));
}

export function saveSample(label, text) {
  const samples = loadSamples();
  if (!samples[label]) samples[label] = [];
  samples[label].push({ text, addedAt: new Date().toISOString() });
  fs.writeFileSync(samplesFile, JSON.stringify(samples, null, 2));
  updateMetrics((metrics) => ({
    ...metrics,
    samples_tracked: (metrics.samples_tracked || 0) + 1
  }));
}

export function updateMetrics(updater) {
  const metrics = JSON.parse(fs.readFileSync(metricsFile));
  const updated = updater(metrics);
  fs.writeFileSync(metricsFile, JSON.stringify(updated, null, 2));
  return updated;
}

export function getMetrics() {
  return JSON.parse(fs.readFileSync(metricsFile));
}

export function recordFeedback(entry) {
  const feedback = JSON.parse(fs.readFileSync(feedbackFile));
  feedback.push({ ...entry, timestamp: new Date().toISOString() });
  fs.writeFileSync(feedbackFile, JSON.stringify(feedback, null, 2));
  if (entry.verdict === 'false_positive') {
    updateMetrics((metrics) => ({
      ...metrics,
      false_positive_reports: (metrics.false_positive_reports || 0) + 1,
      precision_estimate: Math.max(0, metrics.precision_estimate - 0.01)
    }));
  }
  if (entry.verdict === 'false_negative') {
    updateMetrics((metrics) => ({
      ...metrics,
      false_negative_reports: (metrics.false_negative_reports || 0) + 1,
      recall_estimate: Math.max(0, metrics.recall_estimate - 0.01)
    }));
  }
}
