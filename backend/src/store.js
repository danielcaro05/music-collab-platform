import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(process.env.GITMUSIC_DATA_DIR || path.join(__dirname, '../data'));
export const UPLOADS_DIR = path.resolve(process.env.GITMUSIC_UPLOADS_DIR || path.join(__dirname, '../uploads'));
const DB_PATH = path.join(DATA_DIR, 'gitmusic-db.json');

export const ALLOWED_EXTENSIONS = new Set([
  '.flp', '.als', '.ptx', '.logicx', '.rpp', '.dawproject',
  '.wav', '.mp3', '.flac', '.ogg', '.aiff', '.m4a',
  '.mid', '.midi', '.zip', '.json', '.txt'
]);

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, originalHash] = stored.split(':');
  if (!salt || !originalHash) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

function createSeedData() {
  return { users: [], sessions: {}, repositories: [], publishedTracks: [] };
}

export class DataStore {
  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    if (!fs.existsSync(DB_PATH)) {
      this.data = createSeedData();
      this.save();
    } else {
      this.data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    }
  }

  save() {
    fs.writeFileSync(DB_PATH + '.tmp', JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(DB_PATH + '.tmp', DB_PATH);
  }
}