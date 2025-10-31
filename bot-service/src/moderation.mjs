import axios from 'axios';
import { configStore } from './config.mjs';
import { appendModerationLog, logger } from './logger.mjs';

const inviteLinkPatterns = [
  /chat\.whatsapp\.com/i,
  /whatsapp\.com\/invite/i,
  /wa\.me\/join/i,
  /t\.me\//i,
  /discord\.gg\//i
];

function isWhitelisted(number) {
  const { whitelist = [] } = configStore.get();
  return whitelist.includes(number);
}

function matchesHardRules(message) {
  const config = configStore.get();
  const { regexRules = [], inviteLinkBlocking = true } = config;
  if (inviteLinkBlocking && inviteLinkPatterns.some((pattern) => pattern.test(message.text))) {
    return { hit: true, trigger: 'invite_link', action: 'deleted+kick' };
  }

  for (const rule of regexRules.filter((r) => r.enabled !== false)) {
    try {
      const regex = new RegExp(rule.pattern);
      if (regex.test(message.text)) {
        return { hit: true, trigger: `regex:${rule.pattern}`, action: 'deleted+kick' };
      }
    } catch (error) {
      logger.error({ error }, 'Invalid regex rule');
    }
  }
  return { hit: false };
}

async function classifyWithAI(message) {
  const config = configStore.get();
  const url = process.env.AI_SERVICE_URL || 'http://localhost:4000';
  const token = process.env.AI_SERVICE_TOKEN || '';
  try {
    const response = await axios.post(
      `${url}/classify`,
      { text: message.text, messageId: message.id.id, groupId: message.from },
      { headers: { Authorization: `Bearer ${token}` }, timeout: 4000 }
    );
    return response.data;
  } catch (error) {
    logger.error({ error: error.message }, 'AI classification failed');
    return {
      label: 'allowed',
      confidence: 0,
      action: 'allow',
      reason: 'ai_unreachable'
    };
  }
}

function logModeration(event) {
  appendModerationLog({
    timestamp: new Date().toISOString(),
    ...event
  });
}

export async function moderateMessage({ message, client }) {
  const senderNumber = message.author?.split('@')[0] || message.from.split('@')[0];
  const normalizedNumber = `+${senderNumber.replace(/[^\d]/g, '')}`;

  if (isWhitelisted(normalizedNumber)) {
    logModeration({
      groupId: message.from,
      userId: normalizedNumber,
      action_taken: 'ignored_whitelisted',
      trigger_type: 'whitelist',
      text: message.body
    });
    return { action: 'allow', reason: 'whitelisted' };
  }

  const hardRuleResult = matchesHardRules({ text: message.body });
  if (hardRuleResult.hit) {
    logModeration({
      groupId: message.from,
      userId: normalizedNumber,
      action_taken: hardRuleResult.action,
      trigger_type: hardRuleResult.trigger,
      text: message.body
    });
    return { action: hardRuleResult.action, reason: hardRuleResult.trigger };
  }

  const aiResult = await classifyWithAI({
    text: message.body,
    id: message.id,
    from: message.from
  });

  const config = configStore.get();
  const action = evaluateAIResponse(aiResult, config);

  logModeration({
    groupId: message.from,
    userId: normalizedNumber,
    action_taken: action,
    trigger_type: `ai_${aiResult.label}`,
    text: message.body,
    ai_decision: aiResult
  });

  return { action, aiResult };
}

function evaluateAIResponse(aiResult, config) {
  if (aiResult.action === 'kick') {
    return config.messageDeleteOnly ? 'deleted_only' : 'deleted+kick';
  }
  if (aiResult.action === 'delete_only') {
    return 'deleted_only';
  }
  if (aiResult.action === 'flag_for_review' || aiResult.label === 'suspicious_mid_confidence') {
    return 'flagged_for_review';
  }
  if (aiResult.label === 'harassment' && aiResult.harassment_score >= config.harassmentThreshold) {
    return config.autoKickForHarassment ? 'deleted+kick' : 'deleted_only';
  }
  if (aiResult.label?.includes('spam') && aiResult.spam_score >= config.spamThreshold) {
    return config.autoKickForSpam ? 'deleted+kick' : 'deleted_only';
  }
  return 'allowed';
}

export async function sendTeachSample(text) {
  const url = process.env.AI_SERVICE_URL || 'http://localhost:4000';
  const token = process.env.AI_SERVICE_TOKEN || '';
  try {
    await axios.post(
      `${url}/teach`,
      { text, label: 'spam_financial' },
      { headers: { Authorization: `Bearer ${token}` }, timeout: 4000 }
    );
  } catch (error) {
    logger.error({ error: error.message }, 'Teach sample failed');
  }
}
