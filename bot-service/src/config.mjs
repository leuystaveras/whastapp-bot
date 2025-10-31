import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';
import { appendAuditLog, logger } from './logger.mjs';

const CONFIG_PATH = process.env.CONFIG_PATH || path.resolve(process.cwd(), '../storage/config.json');

class ConfigStore extends EventEmitter {
  constructor() {
    super();
    this.data = this.load();
    this.watch();
  }

  load() {
    try {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      return JSON.parse(raw);
    } catch (error) {
      logger.error({ error }, 'Failed to load config, falling back to defaults');
      return {
        autoKickForSpam: true,
        autoKickForHarassment: false,
        harassmentThreshold: 0.7,
        spamThreshold: 0.8,
        inviteLinkBlocking: true,
        messageDeleteOnly: false,
        groupRules: 'Group rules not configured yet.',
        regexRules: [],
        whitelist: [],
        admins: []
      };
    }
  }

  watch() {
    fs.watchFile(CONFIG_PATH, { interval: 2000 }, () => {
      logger.info('Config file change detected, reloading');
      this.data = this.load();
      this.emit('reload', this.data);
    });
  }

  get(key) {
    if (!key) return this.data;
    return this.data[key];
  }

  update(partial, actor = 'system') {
    this.data = { ...this.data, ...partial };
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(this.data, null, 2));
    appendAuditLog({
      timestamp: new Date().toISOString(),
      actor,
      change: partial
    });
    this.emit('reload', this.data);
    return this.data;
  }

  addWhitelist(number, actor) {
    const sanitized = this.sanitizePhone(number);
    if (!this.data.whitelist.includes(sanitized)) {
      const updated = [...this.data.whitelist, sanitized];
      this.update({ whitelist: updated }, actor);
    }
    return this.data.whitelist;
  }

  removeWhitelist(number, actor) {
    const sanitized = this.sanitizePhone(number);
    const updated = this.data.whitelist.filter((n) => n !== sanitized);
    this.update({ whitelist: updated }, actor);
    return updated;
  }

  addRegex(pattern, description = '', actor) {
    const updated = [...this.data.regexRules, { pattern, description, enabled: true }];
    this.update({ regexRules: updated }, actor);
    return updated;
  }

  removeRegex(pattern, actor) {
    const updated = this.data.regexRules.filter((rule) => rule.pattern !== pattern);
    this.update({ regexRules: updated }, actor);
    return updated;
  }

  sanitizePhone(number) {
    return number.replace(/[^\d+]/g, '');
  }
}

export const configStore = new ConfigStore();
export const config = configStore.get();
