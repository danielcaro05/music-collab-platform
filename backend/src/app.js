import express from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { DataStore, UPLOADS_DIR, ALLOWED_EXTENSIONS, hashPassword, verifyPassword } from './store.js';
import { SupabaseStore } from './supabase-store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
  const useSupabaseDb = Boolean(supabaseUrl && serviceRoleKey);
  const dbStore = useSupabaseDb ? new SupabaseStore(supabaseUrl, serviceRoleKey) : null;
  const store = useSupabaseDb ? null : new DataStore();

  const upload = multer({
    storage: useSupabaseDb
      ? multer.memoryStorage()
      : multer.diskStorage({ destination: UPLOADS_DIR }),
    limits: { fileSize: 100 * 1024 * 1024 }
  });

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  async function authenticate(req, _res, next) {
    const authHeader = req.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      req.user = null;
      return next();
    }

    try {
      if (useSupabaseDb) {
        const sessionUser = await dbStore.getUserBySessionToken(token);
        if (sessionUser) {
          req.user = sessionUser;
          return next();
        }
      } else {
        const localUserId = store.data.sessions[token];
        if (localUserId) {
          req.user = store.data.users.find((u) => u.id === localUserId) ?? null;
          return next();
        }
      }

      if (supabase) {
        const { data, error } = await supabase.auth.getUser(token);
        if (!error && data?.user) {
          let user = useSupabaseDb
            ? await dbStore.findUserByEmail(data.user.email)
            : store.data.users.find((u) => u.email === data.user.email);

          if (!user) {
            const newUser = {
              id: data.user.id,
              username: data.user.user_metadata?.username || data.user.email.split('@')[0],
              email: data.user.email.toLowerCase(),
              passwordHash: '',
              dateJoined: new Date().toISOString(),
              profileDescription: ''
            };
            if (useSupabaseDb) {
              user = await dbStore.createUser(newUser);
            } else {
              store.data.users.push(newUser);
              store.save();
              user = newUser;
            }
          }
          req.user = user;
          return next();
        }
      }

      req.user = null;
    } catch {
      req.user = null;
    }
    next();
  }

  function requireAuth(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    next();
  }

  function getRepoRole(repo, userId) {
    if (!userId) return null;
    if (repo.ownerId === userId) return 'owner';
    const collab = repo.collaborators.find((c) => c.userId === userId);
    return collab ? collab.role : null;
  }

  function sanitizeUser(u) {
    return {
      id: u.id,
      username: u.username,
      email: u.email,
      dateJoined: u.dateJoined,
      profileDescription: u.profileDescription
    };
  }

  app.use(authenticate);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', authMode: supabase ? 'supabase' : 'local-persistent' });
  });

  // --- FR 1.1 - 1.3: Account & Profile Management ---
  app.post('/api/auth/register', async (req, res) => {
    const { username, email, password, profileDescription = '' } = req.body ?? {};
    if (!username || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Username, valid email, and password (min 6 chars) are required.' });
    }

    try {
      const exists = useSupabaseDb
        ? await dbStore.usernameOrEmailExists(username, email)
        : store.data.users.some(
            (u) =>
              u.email.toLowerCase() === email.toLowerCase() ||
              u.username.toLowerCase() === username.toLowerCase()
          );
      if (exists) {
        return res.status(409).json({ error: 'An account with that username or email already exists.' });
      }

      if (supabase) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username } }
        });
        if (error) return res.status(400).json({ error: error.message });
      }

      const newUser = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        username: username.trim(),
        email: email.trim().toLowerCase(),
        passwordHash: hashPassword(password),
        dateJoined: new Date().toISOString(),
        profileDescription: profileDescription.trim()
      };
      const token = crypto.randomBytes(24).toString('hex');

      if (useSupabaseDb) {
        await dbStore.createUser(newUser);
        await dbStore.createSession(token, newUser.id);
      } else {
        store.data.users.push(newUser);
        store.data.sessions[token] = newUser.id;
        store.save();
      }

      res.status(201).json({
        message: 'Account created successfully.',
        token,
        user: sanitizeUser(newUser)
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to register account.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    try {
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (!error && data?.session) {
          let user = useSupabaseDb
            ? await dbStore.findUserByEmail(email)
            : store.data.users.find((u) => u.email === email.toLowerCase());

          if (!user) {
            const newUser = {
              id: data.user.id,
              username: data.user.user_metadata?.username || email.split('@')[0],
              email: email.toLowerCase(),
              passwordHash: '',
              dateJoined: new Date().toISOString(),
              profileDescription: ''
            };
            if (useSupabaseDb) {
              user = await dbStore.createUser(newUser);
            } else {
              store.data.users.push(newUser);
              store.save();
              user = newUser;
            }
          }
          return res.json({
            message: 'Signed in via Supabase Auth.',
            token: data.session.access_token,
            user: sanitizeUser(user)
          });
        }
      }

      const user = useSupabaseDb
        ? await dbStore.findUserByEmail(email)
        : store.data.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());

      if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = crypto.randomBytes(24).toString('hex');
      if (useSupabaseDb) {
        await dbStore.createSession(token, user.id);
      } else {
        store.data.sessions[token] = user.id;
        store.save();
      }

      res.json({ message: 'Signed in successfully.', token, user: sanitizeUser(user) });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to sign in.' });
    }
  });

  app.get('/api/users/me', requireAuth, (req, res) => {
    res.json({ user: sanitizeUser(req.user) });
  });

  app.patch('/api/users/me', requireAuth, async (req, res) => {
    const { username, profileDescription } = req.body ?? {};
    try {
      let nextUsername = req.user.username;
      let nextBio = req.user.profileDescription;

      if (username && username.trim()) {
        const taken = useSupabaseDb
          ? await dbStore.usernameTakenByOther(username.trim(), req.user.id)
          : store.data.users.some(
              (u) => u.id !== req.user.id && u.username.toLowerCase() === username.trim().toLowerCase()
            );
        if (taken) return res.status(409).json({ error: 'Username is already taken.' });
        nextUsername = username.trim();
      }

      if (typeof profileDescription === 'string') {
        nextBio = profileDescription.trim();
      }

      if (useSupabaseDb) {
        const updated = await dbStore.updateUser(req.user.id, {
          username: nextUsername,
          profileDescription: nextBio
        });
        req.user = updated;
      } else {
        req.user.username = nextUsername;
        req.user.profileDescription = nextBio;
        store.save();
      }

      res.json({ message: 'Profile updated.', user: sanitizeUser(req.user) });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to update profile.' });
    }
  });

  app.get('/api/users', requireAuth, async (_req, res) => {
    try {
      const users = useSupabaseDb ? await dbStore.listUsers() : store.data.users;
      res.json({ users: users.map(sanitizeUser) });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to fetch users.' });
    }
  });

  // --- FR 2.1 - 2.4: Repositories, Collaborators, Files & Plugins ---
  app.get('/api/repositories', async (req, res) => {
    try {
      if (useSupabaseDb) {
        const visible = await dbStore.listRepositoriesForUser(req.user?.id);
        return res.json({ repositories: visible });
      }
      const visible = store.data.repositories.filter((repo) => {
        if (repo.visibility === 'public') return true;
        return req.user && Boolean(getRepoRole(repo, req.user.id));
      });
      res.json({ repositories: visible });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to load repositories.' });
    }
  });

  app.post('/api/repositories', requireAuth, async (req, res) => {
    const { name, description = '', visibility = 'public' } = req.body ?? {};
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Repository name is required.' });
    }
    const repoId = `repo-${crypto.randomUUID().slice(0, 8)}`;
    const initialCommitId = `cmt-${crypto.randomUUID().slice(0, 7)}`;
    const branchId = `br-${crypto.randomUUID().slice(0, 6)}`;
    const now = new Date().toISOString();
    const slug = name.trim().toLowerCase().replace(/\s+/g, '-');
    const vis = visibility === 'private' ? 'private' : 'public';

    try {
      if (useSupabaseDb) {
        const created = await dbStore.createRepository({
          repoId,
          name: slug,
          description: description.trim(),
          ownerId: req.user.id,
          ownerUsername: req.user.username,
          now,
          branchId,
          initialCommitId,
          visibility: vis
        });
        return res.status(201).json({ message: 'Repository created.', repository: created });
      }

      const newRepo = {
        id: repoId,
        name: slug,
        description: description.trim(),
        ownerId: req.user.id,
        creationDate: now,
        visibility: vis,
        activeBranch: 'main',
        stagedFiles: [],
        collaborators: [
          { userId: req.user.id, username: req.user.username, role: 'owner', dateAdded: now }
        ],
        plugins: [],
        branches: [
          { id: branchId, name: 'main', creatorId: req.user.id, creationDate: now, latestCommitId: initialCommitId }
        ],
        commits: [
          {
            id: initialCommitId,
            branch: 'main',
            message: 'Initialize repository',
            authorId: req.user.id,
            authorName: req.user.username,
            date: now,
            previousCommitId: null,
            secondParentCommitId: null,
            projectState: []
          }
        ]
      };

      store.data.repositories.unshift(newRepo);
      store.save();
      res.status(201).json({ message: 'Repository created.', repository: newRepo });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to create repository.' });
    }
  });

  app.get('/api/repositories/:id', async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = req.user ? getRepoRole(repo, req.user.id) : null;
      if (repo.visibility === 'private' && !role) {
        return res.status(403).json({ error: 'Access denied to private repository.' });
      }
      res.json({ repository: repo, role });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to fetch repository.' });
    }
  });

  // FR 2.2: Add Collaborator (Owner only)
  app.post('/api/repositories/:id/collaborators', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      if (repo.ownerId !== req.user.id) {
        return res.status(403).json({ error: 'Only the repository owner can add collaborators.' });
      }

      const { identifier, role = 'editor' } = req.body ?? {};
      const target = useSupabaseDb
        ? await dbStore.findUserByUsernameOrEmail(identifier)
        : store.data.users.find(
            (u) =>
              u.username.toLowerCase() === String(identifier).toLowerCase() ||
              u.email.toLowerCase() === String(identifier).toLowerCase()
          );
      if (!target) {
        return res.status(404).json({ error: 'Registered user not found.' });
      }
      if (repo.collaborators.some((c) => c.userId === target.id)) {
        return res.status(409).json({ error: 'User is already a collaborator on this repository.' });
      }

      const nextRole = role === 'viewer' ? 'viewer' : 'editor';
      const dateAdded = new Date().toISOString();

      if (useSupabaseDb) {
        const collaborators = await dbStore.addCollaborator(repo.id, {
          id: `col-${crypto.randomUUID().slice(0, 8)}`,
          userId: target.id,
          role: nextRole,
          dateAdded
        });
        return res.status(201).json({ message: `Added ${target.username} as ${nextRole}.`, collaborators });
      }

      repo.collaborators.push({
        userId: target.id,
        username: target.username,
        role: nextRole,
        dateAdded
      });
      store.save();
      res.status(201).json({ message: `Added ${target.username} as ${nextRole}.`, collaborators: repo.collaborators });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to add collaborator.' });
    }
  });

  // FR 2.4: Add / Update Plugin Information
  app.post('/api/repositories/:id/plugins', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'Editor or owner permissions required to modify plugins.' });
      }

      const { name, version = '', manufacturer = '', type = 'Audio Effect' } = req.body ?? {};
      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Plugin name is required.' });
      }

      const plugin = {
        id: `plg-${crypto.randomUUID().slice(0, 6)}`,
        name: name.trim(),
        version: version.trim(),
        manufacturer: manufacturer.trim(),
        type
      };

      if (useSupabaseDb) {
        const plugins = await dbStore.addPlugin(repo.id, plugin);
        return res.status(201).json({ message: 'Plugin added.', plugins });
      }

      repo.plugins.push(plugin);
      store.save();
      res.status(201).json({ message: 'Plugin added.', plugins: repo.plugins });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to add plugin.' });
    }
  });

  app.put('/api/repositories/:id/plugins/:pluginId', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'Editor or owner permissions required.' });
      }

      const plugin = repo.plugins.find((p) => p.id === req.params.pluginId);
      if (!plugin) return res.status(404).json({ error: 'Plugin not found.' });

      const { name, version, manufacturer, type } = req.body ?? {};
      if (useSupabaseDb) {
        const plugins = await dbStore.updatePlugin(repo.id, req.params.pluginId, {
          name: name ? name.trim() : undefined,
          version: typeof version === 'string' ? version.trim() : undefined,
          manufacturer: typeof manufacturer === 'string' ? manufacturer.trim() : undefined,
          type: type || undefined
        });
        return res.json({ message: 'Plugin updated.', plugins });
      }

      if (name) plugin.name = name.trim();
      if (typeof version === 'string') plugin.version = version.trim();
      if (typeof manufacturer === 'string') plugin.manufacturer = manufacturer.trim();
      if (type) plugin.type = type;
      store.save();
      res.json({ message: 'Plugin updated.', plugins: repo.plugins });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to update plugin.' });
    }
  });

  // --- FR 2.3 & FR 4.1: Push / Upload Project Files (Does NOT silently create a commit) ---
  app.post('/api/repositories/:id/push', requireAuth, upload.array('files', 20), async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'You do not have permission to push files to this repository.' });
      }

      const uploaded = req.files ?? [];
      const relativeFolder = (req.body?.folder || 'project').replace(/[^a-zA-Z0-9_/-]/g, '');

      if (uploaded.length === 0) {
        return res.status(400).json({ error: 'Select at least one supported audio or DAW project file to push.' });
      }

      for (const file of uploaded) {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(ext)) {
          if (!useSupabaseDb && file.path && fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
          return res.status(400).json({
            error: `Unsupported file format "${ext}". Supported formats: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}`
          });
        }
      }

      const now = new Date().toISOString();
      for (const file of uploaded) {
        const ext = path.extname(file.originalname).toLowerCase().replace('.', '').toUpperCase();
        const fileBuffer = useSupabaseDb ? file.buffer : fs.readFileSync(file.path);
        const checksum = crypto.createHash('sha256').update(fileBuffer).digest('hex').slice(0, 16);
        const relLocation = `${relativeFolder}/${file.originalname}`;

        let storagePath = null;
        if (useSupabaseDb) {
          storagePath = `${repo.id}/${relativeFolder}/${Date.now()}-${file.originalname}`;
          await dbStore.uploadToBucket(storagePath, fileBuffer, file.mimetype);
        }

        const entry = {
          id: `file-${crypto.randomUUID().slice(0, 8)}`,
          name: file.originalname,
          type: ext,
          size: file.size,
          location: relLocation,
          storageFilename: useSupabaseDb ? null : file.filename,
          storagePath,
          uploadDate: now,
          checksum
        };

        if (useSupabaseDb) {
          await dbStore.upsertStagedFile(repo.id, entry);
        } else {
          const existingIdx = repo.stagedFiles.findIndex((f) => f.location === relLocation);
          if (existingIdx >= 0) {
            repo.stagedFiles[existingIdx] = entry;
          } else {
            repo.stagedFiles.push(entry);
          }
        }
      }

      if (useSupabaseDb) {
        const updatedRepo = await dbStore.getRepositoryById(repo.id);
        return res.json({
          message: `Push succeeded: ${uploaded.length} file(s) staged on branch "${repo.activeBranch}". Create a commit to record a permanent version.`,
          stagedFiles: updatedRepo.stagedFiles
        });
      }

      store.save();
      res.json({
        message: `Push succeeded: ${uploaded.length} file(s) staged on branch "${repo.activeBranch}". Create a commit to record a permanent version.`,
        stagedFiles: repo.stagedFiles
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to push files.' });
    }
  });

  // --- FR 3.1 - 3.8: Commits, Restore, Compare, Branches & Merge ---
  app.post('/api/repositories/:id/commits', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'Editor or owner permissions required to commit.' });
      }

      const { message, branchName } = req.body ?? {};
      if (!message || !message.trim()) {
        return res.status(400).json({ error: 'Commit message is required.' });
      }

      const targetBranchName = branchName || repo.activeBranch || 'main';
      const branch = repo.branches.find((b) => b.name === targetBranchName);
      if (!branch) return res.status(404).json({ error: 'Target branch not found.' });

      const newCommit = {
        id: `cmt-${crypto.randomUUID().slice(0, 7)}`,
        branch: branch.name,
        message: message.trim(),
        authorId: req.user.id,
        authorName: req.user.username,
        date: new Date().toISOString(),
        previousCommitId: branch.latestCommitId,
        secondParentCommitId: null,
        projectState: JSON.parse(JSON.stringify(repo.stagedFiles))
      };

      if (useSupabaseDb) {
        const updatedRepo = await dbStore.createCommitFromStaged(
          repo.id,
          branch.name,
          newCommit,
          newCommit.projectState
        );
        return res.status(201).json({
          message: `Committed changes (${newCommit.id}) to ${branch.name}.`,
          commit: newCommit,
          repository: updatedRepo
        });
      }

      repo.commits.unshift(newCommit);
      branch.latestCommitId = newCommit.id;
      store.save();

      res.status(201).json({
        message: `Committed changes (${newCommit.id}) to ${branch.name}.`,
        commit: newCommit,
        repository: repo
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to create commit.' });
    }
  });

  // FR 3.4: Restore Previous Commit (records a new restoration commit preserving history)
  app.post('/api/repositories/:id/restore/:commitId', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'Editor or owner permissions required to restore commits.' });
      }

      const targetCommit = repo.commits.find((c) => c.id === req.params.commitId);
      if (!targetCommit) return res.status(404).json({ error: 'Commit not found.' });

      const branch = repo.branches.find((b) => b.name === repo.activeBranch) ?? repo.branches[0];
      const restoredFiles = JSON.parse(JSON.stringify(targetCommit.projectState));
      const restoreCommit = {
        id: `cmt-${crypto.randomUUID().slice(0, 7)}`,
        branch: branch.name,
        message: `Restore project state from ${targetCommit.id} ("${targetCommit.message}")`,
        authorId: req.user.id,
        authorName: req.user.username,
        date: new Date().toISOString(),
        previousCommitId: branch.latestCommitId,
        secondParentCommitId: null,
        projectState: restoredFiles
      };

      if (useSupabaseDb) {
        await dbStore.replaceStagedWithSnapshot(repo.id, restoredFiles);
        const updatedRepo = await dbStore.createCommitFromStaged(repo.id, branch.name, restoreCommit, restoredFiles);
        return res.json({
          message: `Restored repository to commit ${targetCommit.id}.`,
          repository: updatedRepo
        });
      }

      repo.stagedFiles = restoredFiles;
      repo.commits.unshift(restoreCommit);
      branch.latestCommitId = restoreCommit.id;
      store.save();

      res.json({
        message: `Restored repository to commit ${targetCommit.id}.`,
        repository: repo
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to restore commit.' });
    }
  });

  // FR 3.5: Compare Two Commits
  app.get('/api/repositories/:id/compare', async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = req.user ? getRepoRole(repo, req.user.id) : null;
      if (repo.visibility === 'private' && !role) {
        return res.status(403).json({ error: 'Access denied to private repository.' });
      }
      const { base, head } = req.query;
      const baseCommit = repo.commits.find((c) => c.id === base);
      const headCommit = repo.commits.find((c) => c.id === head);
      if (!baseCommit || !headCommit) {
        return res.status(400).json({ error: 'Both base and head commit IDs are required.' });
      }

      const baseMap = new Map(baseCommit.projectState.map((f) => [f.location, f]));
      const headMap = new Map(headCommit.projectState.map((f) => [f.location, f]));

      const added = [];
      const removed = [];
      const modified = [];

      for (const [loc, file] of headMap.entries()) {
        if (!baseMap.has(loc)) {
          added.push(file);
        } else if (baseMap.get(loc).checksum !== file.checksum || baseMap.get(loc).size !== file.size) {
          modified.push({ before: baseMap.get(loc), after: file });
        }
      }
      for (const [loc, file] of baseMap.entries()) {
        if (!headMap.has(loc)) {
          removed.push(file);
        }
      }

      res.json({ baseCommit, headCommit, diff: { added, removed, modified } });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to compare commits.' });
    }
  });

  // FR 3.6 & 3.7: Create & Switch Branch
  app.post('/api/repositories/:id/branches', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'Editor or owner permissions required to create branches.' });
      }

      const { name, sourceCommitId } = req.body ?? {};
      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Branch name is required.' });
      }
      const cleanName = name.trim().replace(/\s+/g, '-');
      if (repo.branches.some((b) => b.name === cleanName)) {
        return res.status(409).json({ error: 'Branch already exists.' });
      }

      const currentBranch = repo.branches.find((b) => b.name === repo.activeBranch);
      const startCommitId = sourceCommitId || currentBranch?.latestCommitId || repo.commits[0]?.id || null;
      const startCommit = repo.commits.find((c) => c.id === startCommitId);
      if (!startCommit) {
        return res.status(404).json({ error: 'Source commit not found.' });
      }

      const now = new Date().toISOString();
      const snapshot = JSON.parse(JSON.stringify(startCommit.projectState));

      if (useSupabaseDb) {
        const updatedRepo = await dbStore.createBranch(
          repo.id,
          {
            id: `br-${crypto.randomUUID().slice(0, 6)}`,
            name: cleanName,
            creatorId: req.user.id,
            creationDate: now,
            latestCommitId: startCommitId
          },
          snapshot
        );
        return res.status(201).json({ message: `Branch "${cleanName}" created and checked out.`, repository: updatedRepo });
      }

      const newBranch = {
        id: `br-${crypto.randomUUID().slice(0, 6)}`,
        name: cleanName,
        creatorId: req.user.id,
        creationDate: now,
        latestCommitId: startCommitId
      };
      repo.branches.push(newBranch);
      repo.activeBranch = cleanName;
      repo.stagedFiles = snapshot;
      store.save();

      res.status(201).json({ message: `Branch "${cleanName}" created and checked out.`, repository: repo });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to create branch.' });
    }
  });

  app.post('/api/repositories/:id/checkout', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'Editor or owner permissions required to switch branches.' });
      }
      const { branchName } = req.body ?? {};
      const branch = repo.branches.find((b) => b.name === branchName);
      if (!branch) return res.status(404).json({ error: 'Branch not found.' });

      const headCommit = repo.commits.find((c) => c.id === branch.latestCommitId);
      const snapshot = headCommit ? JSON.parse(JSON.stringify(headCommit.projectState)) : [];

      if (useSupabaseDb) {
        const updatedRepo = await dbStore.checkoutBranch(repo.id, branch.name, snapshot);
        return res.json({ message: `Switched to branch "${branch.name}".`, repository: updatedRepo });
      }

      repo.activeBranch = branch.name;
      repo.stagedFiles = snapshot;
      store.save();
      res.json({ message: `Switched to branch "${branch.name}".`, repository: repo });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to switch branch.' });
    }
  });

  // FR 3.8: Preview & Execute Branch Merge
  app.post('/api/repositories/:id/merge', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'Editor or owner permissions required to merge branches.' });
      }

      const { sourceBranchName, destinationBranchName, preview = false } = req.body ?? {};
      const sourceBranch = repo.branches.find((b) => b.name === sourceBranchName);
      const destBranch = repo.branches.find((b) => b.name === destinationBranchName);
      if (!sourceBranch || !destBranch || sourceBranch.name === destBranch.name) {
        return res.status(400).json({ error: 'Select two distinct valid branches to merge.' });
      }

      const sourceCommit = repo.commits.find((c) => c.id === sourceBranch.latestCommitId);
      const destCommit = repo.commits.find((c) => c.id === destBranch.latestCommitId);

      const mergedMap = new Map((destCommit?.projectState ?? []).map((f) => [f.location, f]));
      const incomingChanges = [];
      for (const file of sourceCommit?.projectState ?? []) {
        const existing = mergedMap.get(file.location);
        if (!existing || existing.checksum !== file.checksum) {
          incomingChanges.push(file);
        }
        mergedMap.set(file.location, file);
      }

      if (preview) {
        return res.json({
          preview: true,
          sourceBranch: sourceBranch.name,
          destinationBranch: destBranch.name,
          incomingChanges
        });
      }

      const mergedFiles = Array.from(mergedMap.values());
      const mergeCommit = {
        id: `cmt-${crypto.randomUUID().slice(0, 7)}`,
        branch: destBranch.name,
        message: `Merge branch '${sourceBranch.name}' into '${destBranch.name}'`,
        authorId: req.user.id,
        authorName: req.user.username,
        date: new Date().toISOString(),
        previousCommitId: destBranch.latestCommitId,
        secondParentCommitId: sourceBranch.latestCommitId,
        projectState: mergedFiles
      };

      if (useSupabaseDb) {
        await dbStore.replaceStagedWithSnapshot(repo.id, mergedFiles);
        await dbStore.checkoutBranch(repo.id, destBranch.name, mergedFiles);
        const updatedRepo = await dbStore.createCommitFromStaged(repo.id, destBranch.name, mergeCommit, mergedFiles);
        return res.json({
          message: `Merged "${sourceBranch.name}" into "${destBranch.name}" (${mergeCommit.id}).`,
          repository: updatedRepo
        });
      }

      repo.commits.unshift(mergeCommit);
      destBranch.latestCommitId = mergeCommit.id;
      repo.activeBranch = destBranch.name;
      repo.stagedFiles = JSON.parse(JSON.stringify(mergedFiles));
      store.save();

      res.json({
        message: `Merged "${sourceBranch.name}" into "${destBranch.name}" (${mergeCommit.id}).`,
        repository: repo
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to merge branches.' });
    }
  });

  // FR 4.2: Pull Project (Download manifest & files bundle)
  app.get('/api/repositories/:id/pull', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (repo.visibility === 'private' && !role) {
        return res.status(403).json({ error: 'Access denied to pull private repository.' });
      }

      const commitId = req.query.commitId;
      const commit = commitId
        ? repo.commits.find((c) => c.id === commitId)
        : repo.commits.find((c) => c.branch === repo.activeBranch) ?? repo.commits[0];

      const files = commit ? commit.projectState : repo.stagedFiles;
      const bundle = {
        repository: repo.name,
        branch: repo.activeBranch,
        commitId: commit?.id ?? 'working-tree',
        pulledAt: new Date().toISOString(),
        plugins: repo.plugins,
        files
      };

      res.setHeader('Content-Disposition', `attachment; filename="${repo.name}-${bundle.commitId}-bundle.json"`);
      res.json(bundle);
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to pull repository.' });
    }
  });

  // --- FR 5.1 - 6.2: Publishing, Discovery, Playback, Likes & Comments ---
  app.get('/api/tracks', async (_req, res) => {
    try {
      const tracks = useSupabaseDb ? await dbStore.listTracks() : store.data.publishedTracks;
      res.json({ tracks });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to load tracks.' });
    }
  });

  app.post('/api/repositories/:id/publish', requireAuth, async (req, res) => {
    try {
      const repo = useSupabaseDb
        ? await dbStore.getRepositoryById(req.params.id)
        : store.data.repositories.find((r) => r.id === req.params.id);
      if (!repo) return res.status(404).json({ error: 'Repository not found.' });
      const role = getRepoRole(repo, req.user.id);
      if (!role || role === 'viewer') {
        return res.status(403).json({ error: 'Only repository owners or editors can publish tracks.' });
      }

      const { title, description = '', genre = 'Electronic', bpm = 120, sourceCommitId } = req.body ?? {};
      if (!title || !title.trim()) {
        return res.status(400).json({ error: 'Track title is required.' });
      }
      const commit = repo.commits.find((c) => c.id === sourceCommitId) ?? repo.commits[0];
      if (!commit) {
        return res.status(400).json({ error: 'Select a valid commit version to publish.' });
      }

      const audioFile = commit.projectState.find((f) => ['WAV', 'MP3', 'FLAC', 'OGG', 'AIFF'].includes(f.type));
      const trackId = `trk-${crypto.randomUUID().slice(0, 6)}`;
      const track = {
        id: trackId,
        repositoryId: repo.id,
        repositoryName: repo.name,
        title: title.trim(),
        artistId: req.user.id,
        artistName: req.user.username,
        description: description.trim() || repo.description,
        genre: genre.trim(),
        bpm: Number(bpm) || 120,
        audioUrl: `/api/tracks/${trackId}/stream`,
        storageFilename: audioFile?.storageFilename ?? null,
        storagePath: audioFile?.storagePath ?? null,
        sourceCommitId: commit.id,
        publicationDate: new Date().toISOString(),
        likes: [],
        comments: []
      };

      if (useSupabaseDb) {
        const savedTrack = await dbStore.publishTrack(track);
        return res.status(201).json({ message: `Published "${track.title}" to Explore.`, track: savedTrack });
      }

      store.data.publishedTracks.unshift(track);
      store.save();
      res.status(201).json({ message: `Published "${track.title}" to Explore.`, track });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to publish track.' });
    }
  });

  // Stream audio from Supabase Storage, local disk, or synthesize a clean 4-second ambient chord WAV preview
  app.get('/api/tracks/:id/stream', async (req, res) => {
    try {
      const track = useSupabaseDb
        ? await dbStore.getTrackById(req.params.id)
        : store.data.publishedTracks.find((t) => t.id === req.params.id);
      if (!track) return res.status(404).json({ error: 'Track not found.' });

      if (useSupabaseDb && track.storagePath) {
        try {
          const fileBuffer = await dbStore.downloadFromBucket(track.storagePath);
          return res.send(fileBuffer);
        } catch {
          // Fall through to synthesized preview if object is missing
        }
      }

      if (track.storageFilename) {
        const filePath = path.join(UPLOADS_DIR, track.storageFilename);
        if (fs.existsSync(filePath)) {
          return res.sendFile(filePath);
        }
      }

      // Generate valid 16-bit PCM WAV preview so browser <audio> plays real sound out-of-the-box
      const sampleRate = 22050;
      const durationSec = 4;
      const numSamples = sampleRate * durationSec;
      const dataSize = numSamples * 2;
      const buffer = Buffer.alloc(44 + dataSize);

      buffer.write('RIFF', 0);
      buffer.writeUInt32LE(36 + dataSize, 4);
      buffer.write('WAVE', 8);
      buffer.write('fmt ', 12);
      buffer.writeUInt32LE(16, 16);
      buffer.writeUInt16LE(1, 20);
      buffer.writeUInt16LE(1, 22);
      buffer.writeUInt32LE(sampleRate, 24);
      buffer.writeUInt32LE(sampleRate * 2, 28);
      buffer.writeUInt16LE(2, 32);
      buffer.writeUInt16LE(16, 34);
      buffer.write('data', 36);
      buffer.writeUInt32LE(dataSize, 40);

      const freqs = track.id === 'trk-001' ? [220, 261.63, 329.63, 392.0] : [196, 246.94, 293.66, 369.99];
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        const env = Math.min(1, t * 8) * Math.exp(-0.55 * t);
        let sample = 0;
        for (const f of freqs) {
          sample += Math.sin(2 * Math.PI * f * t);
        }
        const val = Math.max(-1, Math.min(1, (sample / freqs.length) * env * 0.45));
        buffer.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
      }

      res.setHeader('Content-Type', 'audio/wav');
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to stream track.' });
    }
  });

  // FR 6.1: Like / Unlike Track
  app.post('/api/tracks/:id/like', requireAuth, async (req, res) => {
    try {
      const track = useSupabaseDb
        ? await dbStore.getTrackById(req.params.id)
        : store.data.publishedTracks.find((t) => t.id === req.params.id);
      if (!track) return res.status(404).json({ error: 'Track not found.' });

      if (useSupabaseDb) {
        const result = await dbStore.toggleTrackLike(track.id, req.user.id);
        return res.json(result);
      }

      const idx = track.likes.indexOf(req.user.id);
      if (idx >= 0) {
        track.likes.splice(idx, 1);
      } else {
        track.likes.push(req.user.id);
      }
      store.save();
      res.json({ liked: idx < 0, likesCount: track.likes.length, track });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to toggle like.' });
    }
  });

  // FR 6.2: Comment on Track
  app.post('/api/tracks/:id/comments', requireAuth, async (req, res) => {
    try {
      const track = useSupabaseDb
        ? await dbStore.getTrackById(req.params.id)
        : store.data.publishedTracks.find((t) => t.id === req.params.id);
      if (!track) return res.status(404).json({ error: 'Track not found.' });

      const { text } = req.body ?? {};
      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'Comment text cannot be empty.' });
      }

      const comment = {
        id: `com-${crypto.randomUUID().slice(0, 6)}`,
        userId: req.user.id,
        username: req.user.username,
        text: text.trim(),
        date: new Date().toISOString()
      };

      if (useSupabaseDb) {
        const result = await dbStore.addTrackComment(track.id, comment);
        return res.status(201).json({ message: 'Comment posted.', ...result });
      }

      track.comments.push(comment);
      store.save();
      res.status(201).json({ message: 'Comment posted.', comment, track });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Failed to post comment.' });
    }
  });

  return app;
}