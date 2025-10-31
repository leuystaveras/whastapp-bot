import fs from 'fs';
import path from 'path';

const baseDir = process.env.ADMIN_STORAGE_DIR || path.resolve(process.cwd(), '../../storage');
const adminFile = path.join(baseDir, 'admin-users.json');
const configFile = path.join(baseDir, 'config.json');

function readJson(file) {
  if (!fs.existsSync(file)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

export function getAdmins() {
  return readJson(adminFile) || [];
}

export function saveAdmins(admins) {
  writeJson(adminFile, admins);
}

export function getConfig() {
  return readJson(configFile) || {};
}

export function saveConfig(config) {
  writeJson(configFile, config);
}
