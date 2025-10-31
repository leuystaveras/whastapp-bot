import pino from 'pino';
import fs from 'fs';
import path from 'path';

const logDirectory = path.resolve(process.cwd(), '../logs');
if (!fs.existsSync(logDirectory)) {
  fs.mkdirSync(logDirectory, { recursive: true });
}

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV === 'production' ? undefined : {
    target: 'pino-pretty',
    options: {
      colorize: true
    }
  }
});

export function appendModerationLog(entry) {
  const filePath = path.resolve(process.cwd(), '../logs/moderation.jsonl');
  const line = JSON.stringify(entry);
  fs.appendFileSync(filePath, `${line}\n`, 'utf8');
}

export function appendAuditLog(entry) {
  const filePath = path.resolve(process.cwd(), '../logs/audit.jsonl');
  const line = JSON.stringify(entry);
  fs.appendFileSync(filePath, `${line}\n`, 'utf8');
}
