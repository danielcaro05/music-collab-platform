import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
export const UPLOADS_DIR = path.resolve(__dirname, '../uploads');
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
  const demoUserId = 'usr-demo-001';
  const collabUserId = 'usr-demo-002';
  const repoId = 'repo-midnight-synth';
  const commit1Id = 'cmt-a1b2c3d';
  const commit2Id = 'cmt-e4f5g6h';

  return {
    users: [
      {
        id: demoUserId,
        username: 'gabeheem',
        email: 'gabe@gitmusic.dev',
        passwordHash: hashPassword('GitMusic2026!'),
        dateJoined: '2026-10-01T12:00:00.000Z',
        profileDescription: 'Electronic producer & audio engineer. Building synthwave and UK garage stems.'
      },
      {
        id: collabUserId,
        username: 'nova_beats',
        email: 'nova@gitmusic.dev',
        passwordHash: hashPassword('GitMusic2026!'),
        dateJoined: '2026-10-05T14:30:00.000Z',
        profileDescription: 'Sound designer, vocal engineer, and Serum preset creator.'
      }
    ],
    sessions: {},
    repositories: [
      {
        id: repoId,
        name: 'midnight-horizon-ep',
        description: '124 BPM melodic synthwave project with analog bass stems, Serum leads, and master bus chain.',
        ownerId: demoUserId,
        creationDate: '2026-11-01T10:00:00.000Z',
        visibility: 'public',
        activeBranch: 'main',
        stagedFiles: [
          {
            id: 'file-001',
            name: 'Midnight_Horizon.flp',
            type: 'FLP',
            size: 2458624,
            location: 'project/Midnight_Horizon.flp',
            uploadDate: '2026-11-15T18:20:00.000Z',
            checksum: 'sha256-flp-v2'
          },
          {
            id: 'file-002',
            name: 'Sub_Bass_Stem.wav',
            type: 'WAV',
            size: 14820352,
            location: 'stems/Sub_Bass_Stem.wav',
            uploadDate: '2026-11-15T18:21:00.000Z',
            checksum: 'sha256-bass-v2'
          },
          {
            id: 'file-003',
            name: 'Midnight_Horizon_Master.wav',
            type: 'WAV',
            size: 32112640,
            location: 'renders/Midnight_Horizon_Master.wav',
            uploadDate: '2026-11-15T18:22:00.000Z',
            checksum: 'sha256-master-v2'
          }
        ],
        collaborators: [
          { userId: demoUserId, username: 'gabeheem', role: 'owner', dateAdded: '2026-11-01T10:00:00.000Z' },
          { userId: collabUserId, username: 'nova_beats', role: 'editor', dateAdded: '2026-11-03T09:15:00.000Z' }
        ],
        plugins: [
          { id: 'plg-01', name: 'Serum', version: '1.368', manufacturer: 'Xfer Records', type: 'Instrument' },
          { id: 'plg-02', name: 'Pro-Q 3', version: '3.24', manufacturer: 'FabFilter', type: 'Audio Effect' },
          { id: 'plg-03', name: 'Valhalla VintageVerb', version: '4.0.5', manufacturer: 'Valhalla DSP', type: 'Audio Effect' }
        ],
        branches: [
          {
            id: 'br-main',
            name: 'main',
            creatorId: demoUserId,
            creationDate: '2026-11-01T10:00:00.000Z',
            latestCommitId: commit2Id
          },
          {
            id: 'br-club-remix',
            name: 'remix/club-edit',
            creatorId: collabUserId,
            creationDate: '2026-11-14T16:00:00.000Z',
            latestCommitId: commit1Id
          }
        ],
        commits: [
          {
            id: commit1Id,
            branch: 'main',
            message: 'Initial arrangement, drum bus, and Juno pad stems',
            authorId: demoUserId,
            authorName: 'gabeheem',
            date: '2026-11-10T15:00:00.000Z',
            previousCommitId: null,
            secondParentCommitId: null,
            projectState: [
              {
                id: 'file-001',
                name: 'Midnight_Horizon.flp',
                type: 'FLP',
                size: 2104320,
                location: 'project/Midnight_Horizon.flp',
                uploadDate: '2026-11-10T15:00:00.000Z',
                checksum: 'sha256-flp-v1'
              },
              {
                id: 'file-002',
                name: 'Sub_Bass_Stem.wav',
                type: 'WAV',
                size: 14820352,
                location: 'stems/Sub_Bass_Stem.wav',
                uploadDate: '2026-11-10T15:00:00.000Z',
                checksum: 'sha256-bass-v1'
              }
            ]
          },
          {
            id: commit2Id,
            branch: 'main',
            message: 'Tightened sub bass sidechain and bounced v2 master render',
            authorId: collabUserId,
            authorName: 'nova_beats',
            date: '2026-11-15T18:25:00.000Z',
            previousCommitId: commit1Id,
            secondParentCommitId: null,
            projectState: [
              {
                id: 'file-001',
                name: 'Midnight_Horizon.flp',
                type: 'FLP',
                size: 2458624,
                location: 'project/Midnight_Horizon.flp',
                uploadDate: '2026-11-15T18:20:00.000Z',
                checksum: 'sha256-flp-v2'
              },
              {
                id: 'file-002',
                name: 'Sub_Bass_Stem.wav',
                type: 'WAV',
                size: 14820352,
                location: 'stems/Sub_Bass_Stem.wav',
                uploadDate: '2026-11-15T18:21:00.000Z',
                checksum: 'sha256-bass-v2'
              },
              {
                id: 'file-003',
                name: 'Midnight_Horizon_Master.wav',
                type: 'WAV',
                size: 32112640,
                location: 'renders/Midnight_Horizon_Master.wav',
                uploadDate: '2026-11-15T18:22:00.000Z',
                checksum: 'sha256-master-v2'
              }
            ]
          }
        ]
      }
    ],
    publishedTracks: [
      {
        id: 'trk-001',
        repositoryId: repoId,
        repositoryName: 'midnight-horizon-ep',
        title: 'Midnight Horizon (v2 Master)',
        artistId: demoUserId,
        artistName: 'gabeheem',
        description: 'Analog synthwave bounce from commit cmt-e4f5g6h. Built with Serum & Valhalla VintageVerb.',
        genre: 'Synthwave',
        bpm: 124,
        audioUrl: '/api/tracks/trk-001/stream',
        sourceCommitId: commit2Id,
        publicationDate: '2026-11-16T09:00:00.000Z',
        likes: [collabUserId],
        comments: [
          {
            id: 'com-001',
            userId: collabUserId,
            username: 'nova_beats',
            text: 'That sidechain pump on the sub bass sits super clean in the mix!',
            date: '2026-11-16T09:30:00.000Z'
          }
        ]
      }
    ]
  };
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
    fs.writeFileSync(DB_PATH, JSON.stringify(this.data, null, 2), 'utf-8');
  }
}