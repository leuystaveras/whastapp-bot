import cosineSimilarity from 'cosine-similarity';
import { loadSamples, saveSample, updateMetrics } from './dataStore.mjs';
import { logger } from './logger.mjs';

const inviteRegex = /(chat\.whatsapp\.com|whatsapp\.com\/invite|wa\.me\/join|t\.me\/|discord\.gg\/)/i;
const spamKeywords = /(bitcoin|investment|profit|double your money|get rich quick|forex)/i;
const harassmentKeywords = /(idiot|stupid|kill yourself|hate you|trash|loser)/i;

function embed(text) {
  // Sencillo embedding basado en frecuencia de caracteres.
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const counts = {};
  for (const token of tokens) {
    counts[token] = (counts[token] || 0) + 1;
  }
  return counts;
}

function vectorize(counts, vocabulary) {
  return vocabulary.map((word) => counts[word] || 0);
}

function similarity(text, samples) {
  if (!samples?.length) return 0;
  const allVocabulary = new Set();
  const targetEmbedding = embed(text);
  samples.forEach((sample) => {
    Object.keys(embed(sample.text)).forEach((token) => allVocabulary.add(token));
  });
  Object.keys(targetEmbedding).forEach((token) => allVocabulary.add(token));
  const vocab = Array.from(allVocabulary);
  const targetVector = vectorize(targetEmbedding, vocab);
  const similarities = samples.map((sample) => {
    const sampleVector = vectorize(embed(sample.text), vocab);
    return cosineSimilarity(targetVector, sampleVector);
  });
  return Math.max(...similarities);
}

export function classifyText(text) {
  const samples = loadSamples();
  const base = {
    label: 'allowed',
    confidence: 0.1,
    toxic_score: 0,
    harassment_score: 0,
    sexual_score: 0,
    spam_score: 0,
    embedding_score: 0,
    action: 'allow',
    reason: 'no_rules_triggered'
  };

  if (inviteRegex.test(text)) {
    return {
      ...base,
      label: 'mass_invite',
      confidence: 0.98,
      spam_score: 0.95,
      action: 'kick',
      reason: 'invite_link_detected'
    };
  }

  if (spamKeywords.test(text)) {
    return {
      ...base,
      label: 'spam_financial',
      confidence: 0.92,
      spam_score: 0.93,
      action: 'kick',
      reason: 'spam_keywords'
    };
  }

  if (harassmentKeywords.test(text)) {
    return {
      ...base,
      label: 'harassment',
      confidence: 0.85,
      harassment_score: 0.86,
      action: 'delete_only',
      reason: 'harassment_keywords'
    };
  }

  const spamSimilarity = similarity(text, samples.spam_financial || []);
  if (spamSimilarity >= 0.85) {
    return {
      ...base,
      label: 'spam_financial',
      confidence: spamSimilarity,
      spam_score: spamSimilarity,
      embedding_score: spamSimilarity,
      action: spamSimilarity > 0.92 ? 'kick' : 'delete_only',
      reason: 'embedding_match'
    };
  }

  const harassmentSimilarity = similarity(text, samples.harassment || []);
  if (harassmentSimilarity >= 0.75) {
    return {
      ...base,
      label: 'harassment',
      confidence: harassmentSimilarity,
      harassment_score: harassmentSimilarity,
      embedding_score: harassmentSimilarity,
      action: harassmentSimilarity > 0.9 ? 'kick' : 'delete_only',
      reason: 'harassment_embedding'
    };
  }

  return base;
}

export function trackEvent(label) {
  if (label.includes('spam')) {
    updateMetrics((metrics) => ({
      ...metrics,
      spam_seen_today: (metrics.spam_seen_today || 0) + 1
    }));
  }
  if (label === 'harassment') {
    updateMetrics((metrics) => ({
      ...metrics,
      harassment_seen_today: (metrics.harassment_seen_today || 0) + 1
    }));
  }
}

export function teachSample(text, label) {
  saveSample(label, text);
  logger.info({ label }, 'New sample stored');
}
