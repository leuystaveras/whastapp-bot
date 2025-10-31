import { configStore } from './config.mjs';
import { logger } from './logger.mjs';
import { sendTeachSample } from './moderation.mjs';

function ensureAdmin(message, client) {
  const admins = configStore.get('admins') || [];
  const sender = message.author?.split('@')[0] || message.from.split('@')[0];
  const normalized = `+${sender.replace(/[^\d]/g, '')}`;
  const isAdmin = admins.some((admin) => admin.phone === normalized);
  return { isAdmin, normalized };
}

export async function handleAdminCommand(client, message) {
  const body = message.body.trim();
  const [command, ...args] = body.split(/\s+/);
  const { isAdmin, normalized } = ensureAdmin(message, client);

  if (!isAdmin) {
    await client.sendMessage(normalized + '@c.us', '🚫 Only admins can use this command.');
    return;
  }

  switch (command.toLowerCase()) {
    case '/status':
      await client.sendMessage(message.from, '🟢 Bot Online. Everything is working fine ✅');
      break;
    case '/rules':
      await client.sendMessage(message.from, configStore.get('groupRules'));
      break;
    case '/ban':
      await handleBan(client, message, args);
      break;
    case '/whitelist':
      await handleWhitelist(client, message, args, normalized);
      break;
    case '/regex':
      await handleRegex(client, message, args, normalized);
      break;
    case '/teach':
      await handleTeach(client, message, args);
      break;
    case '/help':
      await client.sendMessage(
        message.from,
        'Commands: /status /rules /ban <number> /whitelist add|remove <number> /regex add|remove|list <pattern> /teach <text>'
      );
      break;
    default:
      await client.sendMessage(message.from, 'Unknown command. Use /help.');
  }
}

async function handleBan(client, message, args) {
  const target = args[0];
  if (!target) {
    await client.sendMessage(message.from, 'Please provide a number to ban.');
    return;
  }
  const normalized = `+${target.replace(/[^\d]/g, '')}`;
  try {
    await client.removeParticipant(message.from, normalized + '@c.us');
    await client.sendMessage(message.from, `👢 ${normalized} removed by admin command.`);
  } catch (error) {
    logger.error({ error }, 'Admin ban failed');
    const sender = message.author?.split('@')[0] || message.from.split('@')[0];
    await client.sendMessage(`+${sender.replace(/[^\d]/g, '')}@c.us`, 'Ban failed. Please check bot permissions.');
  }
}

async function handleWhitelist(client, message, args, actor) {
  const action = args[0];
  const number = args[1];
  if (!action) {
    await client.sendMessage(message.from, 'Usage: /whitelist add|remove <number>');
    return;
  }
  if (action === 'add' && number) {
    const updated = configStore.addWhitelist(number, actor);
    await client.sendMessage(message.from, `Whitelist updated. ${updated.length} numbers whitelisted.`);
  } else if (action === 'remove' && number) {
    const updated = configStore.removeWhitelist(number, actor);
    await client.sendMessage(message.from, `Whitelist updated. ${updated.length} numbers whitelisted.`);
  } else {
    await client.sendMessage(message.from, 'Usage: /whitelist add|remove <number>');
  }
}

async function handleRegex(client, message, args, actor) {
  const action = args[0];
  if (action === 'list') {
    const page = parseInt(args[1] || '1', 10);
    const pageSize = 5;
    const rules = configStore.get('regexRules') || [];
    const start = (page - 1) * pageSize;
    const pageRules = rules.slice(start, start + pageSize);
    const response = pageRules
      .map((rule, index) => `${start + index + 1}. ${rule.pattern} (${rule.enabled ? 'on' : 'off'})`)
      .join('\n');
    await client.sendMessage(message.from, response || 'No regex rules defined.');
    return;
  }

  const pattern = args.slice(1).join(' ');
  if (!pattern) {
    await client.sendMessage(message.from, 'Usage: /regex add|remove <pattern>');
    return;
  }

  if (action === 'add') {
    configStore.addRegex(pattern, 'Added via WhatsApp', actor);
    await client.sendMessage(message.from, `Regex rule added: ${pattern}`);
  } else if (action === 'remove') {
    configStore.removeRegex(pattern, actor);
    await client.sendMessage(message.from, `Regex rule removed: ${pattern}`);
  } else {
    await client.sendMessage(message.from, 'Usage: /regex add|remove <pattern>');
  }
}

async function handleTeach(client, message, args) {
  const text = args.join(' ');
  if (!text) {
    await client.sendMessage(message.from, 'Please provide text to teach.');
    return;
  }
  await sendTeachSample(text);
  await client.sendMessage(message.from, 'Thanks! Sample sent to AI for training.');
}
