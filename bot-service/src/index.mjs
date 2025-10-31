import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { Client, LocalAuth } from 'whatsapp-web.js';
import { logger } from './logger.mjs';
import { handleAdminCommand } from './commands.mjs';
import { moderateMessage } from './moderation.mjs';
import { createHttpServer } from './httpServer.mjs';

const sessionPath = process.env.WHATSAPP_SESSION_PATH || path.resolve(process.cwd(), '../storage/session');
if (!fs.existsSync(sessionPath)) {
  fs.mkdirSync(sessionPath, { recursive: true });
}

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: sessionPath }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

client.on('qr', (qr) => {
  logger.info({ qr }, 'QR code generated');
});

client.on('ready', () => {
  logger.info('WhatsApp client ready');
});

client.on('message_create', async (message) => {
  try {
    if (!message.from.includes('@g.us')) return;
    if (message.body.startsWith('/')) {
      await handleAdminCommand(client, message);
      return;
    }

    const result = await moderateMessage({ message, client });
    await applyModerationResult(client, message, result);
  } catch (error) {
    logger.error({ error }, 'Failed to process message');
  }
});

async function applyModerationResult(client, message, result) {
  const chat = await message.getChat();
  const senderId = message.author || message.from;
  switch (result.action) {
    case 'deleted+kick':
      await chat.deleteMessage(message.id);
      await chat.removeParticipants([senderId]);
      await client.sendMessage(chat.id._serialized, '👢 User removed for policy violation.');
      break;
    case 'deleted_only':
      await chat.deleteMessage(message.id);
      await client.sendMessage(chat.id._serialized, '🧹 Message removed for violating group policy.');
      break;
    case 'flagged_for_review':
      await client.sendMessage(chat.id._serialized, '⚠️ Message flagged for moderator review.');
      break;
    default:
      break;
  }
}

const httpApp = createHttpServer({ client });
const port = process.env.BOT_SERVICE_PORT || 3001;
httpApp.listen(port, () => {
  logger.info({ port }, 'Bot service HTTP API running');
});

client.initialize();
