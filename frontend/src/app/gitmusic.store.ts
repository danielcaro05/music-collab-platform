import { Injectable } from '@angular/core';
import {
  BranchEntry,
  CollaboratorEntry,
  CommitEntry,
  FeedbackBanner,
  MusicRepository,
  PluginEntry,
  ProjectFileEntry,
  PublishedTrack,
  UserProfile,
} from './gitmusic.models';

const STORAGE_KEY = 'gitmusic_ui_state_v1';
const TOKEN_KEY = 'gitmusic_auth_token';
const API_BASE = 'http://127.0.0.1:8000/api';

interface PersistedState {
  user: UserProfile;
  repositories: MusicRepository[];
  publishedTracks: PublishedTrack[];
  selectedRepoId: string;
}

@Injectable({ providedIn: 'root' })
export class GitMusicStore {
  private readonly defaultUser: UserProfile = {
    id: 'usr-101',
    username: 'beatmaker01',
    email: 'beat01@example.com',
    bio: 'Producer & mix engineer building synthwave, lo-fi, and stem collaborations.',
    joinedDate: '2026-10-12',
    authenticated: false,
  };

  private readonly defaultRepos: MusicRepository[] = [
    {
      id: 'repo-midnight',
      name: 'midnight-echoes',
      dawFormat: 'Ableton Live 12 (.als)',
      bpm: 124,
      musicalKey: 'F Minor',
      visibility: 'public',
      description: 'Late-night analog synth arp, punchy kick/snare stems, and vocal hook take.',
      owner: 'beatmaker01',
      createdAt: '2026-11-02',
      activeBranch: 'main',
      files: [
        {
          id: 'f-1',
          name: 'midnight-echoes-v2.als',
          category: 'DAW Project',
          relativePath: 'project/midnight-echoes-v2.als',
          sizeLabel: '14.8 MB',
          version: 2,
          uploadedAt: '2026-11-18 19:20',
          staged: false,
        },
        {
          id: 'f-2',
          name: 'analog-arp-bus.wav',
          category: 'Stem',
          relativePath: 'stems/analog-arp-bus.wav',
          sizeLabel: '42.1 MB',
          version: 2,
          uploadedAt: '2026-11-18 19:22',
          staged: false,
        },
        {
          id: 'f-3',
          name: 'sub-kick-808.wav',
          category: 'Sample',
          relativePath: 'samples/sub-kick-808.wav',
          sizeLabel: '3.4 MB',
          version: 1,
          uploadedAt: '2026-11-15 14:05',
          staged: false,
        },
        {
          id: 'f-4',
          name: 'rough-mix-v2.mp3',
          category: 'Render',
          relativePath: 'renders/rough-mix-v2.mp3',
          sizeLabel: '8.9 MB',
          version: 2,
          uploadedAt: '2026-11-18 19:30',
          staged: false,
        },
      ],
      plugins: [
        {
          id: 'pl-1',
          name: 'Serum',
          version: '1.363',
          manufacturer: 'Xfer Records',
          pluginType: 'Synth / Instrument',
        },
        {
          id: 'pl-2',
          name: 'Pro-Q 3',
          version: '3.24',
          manufacturer: 'FabFilter',
          pluginType: 'EQ / Filter',
        },
        {
          id: 'pl-3',
          name: 'Valhalla VintageVerb',
          version: '4.0.1',
          manufacturer: 'Valhalla DSP',
          pluginType: 'Reverb / Delay',
        },
      ],
      collaborators: [
        { id: 'col-1', username: 'beatmaker01', role: 'Owner', addedAt: '2026-11-02' },
        { id: 'col-2', username: 'engineer_sam', role: 'Editor', addedAt: '2026-11-06' },
        { id: 'col-3', username: 'vox_claire', role: 'Viewer', addedAt: '2026-11-12' },
      ],
      commits: [
        {
          id: 'cmt-101',
          shortHash: 'a4f91c2',
          branchName: 'main',
          message: 'Initial project scaffold, 808 sample, and BPM/key setup',
          author: 'beatmaker01',
          createdAt: '2026-11-15 14:10',
          parentIds: [],
          fileSnapshot: [
            { name: 'sub-kick-808.wav', category: 'Sample', sizeLabel: '3.4 MB', version: 1 },
          ],
        },
        {
          id: 'cmt-102',
          shortHash: '8e2b7d0',
          branchName: 'main',
          message: 'Add analog arp stem, v2 project file, and rough mix bounce',
          author: 'beatmaker01',
          createdAt: '2026-11-18 19:32',
          parentIds: ['cmt-101'],
          fileSnapshot: [
            { name: 'midnight-echoes-v2.als', category: 'DAW Project', sizeLabel: '14.8 MB', version: 2 },
            { name: 'analog-arp-bus.wav', category: 'Stem', sizeLabel: '42.1 MB', version: 2 },
            { name: 'sub-kick-808.wav', category: 'Sample', sizeLabel: '3.4 MB', version: 1 },
            { name: 'rough-mix-v2.mp3', category: 'Render', sizeLabel: '8.9 MB', version: 2 },
          ],
        },
      ],
      branches: [
        {
          name: 'main',
          headCommitId: 'cmt-102',
          createdFrom: 'init',
          creator: 'beatmaker01',
          createdAt: '2026-11-02',
        },
        {
          name: 'alt-chorus-mix',
          headCommitId: 'cmt-102',
          createdFrom: '8e2b7d0',
          creator: 'engineer_sam',
          createdAt: '2026-11-19',
        },
      ],
    },
    {
      id: 'repo-lofi',
      name: 'rainy-tape-sessions',
      dawFormat: 'FL Studio 21 (.flp)',
      bpm: 86,
      musicalKey: 'C Major',
      visibility: 'private',
      description: 'Warm electric piano chords, vinyl crackle layer, and dusty boom-bap drums.',
      owner: 'beatmaker01',
      createdAt: '2026-11-10',
      activeBranch: 'main',
      files: [
        {
          id: 'f-201',
          name: 'rainy-tape-v1.flp',
          category: 'DAW Project',
          relativePath: 'project/rainy-tape-v1.flp',
          sizeLabel: '9.2 MB',
          version: 1,
          uploadedAt: '2026-11-10 16:00',
          staged: false,
        },
        {
          id: 'f-202',
          name: 'rhodes-chords.wav',
          category: 'Stem',
          relativePath: 'stems/rhodes-chords.wav',
          sizeLabel: '24.6 MB',
          version: 1,
          uploadedAt: '2026-11-10 16:04',
          staged: false,
        },
      ],
      plugins: [
        {
          id: 'pl-201',
          name: 'RC-20 Retro Color',
          version: '1.3.3',
          manufacturer: 'XLN Audio',
          pluginType: 'EQ / Filter',
        },
      ],
      collaborators: [
        { id: 'col-201', username: 'beatmaker01', role: 'Owner', addedAt: '2026-11-10' },
      ],
      commits: [
        {
          id: 'cmt-201',
          shortHash: '3c10d8a',
          branchName: 'main',
          message: 'Initial FLP and Rhodes chord stem',
          author: 'beatmaker01',
          createdAt: '2026-11-10 16:05',
          parentIds: [],
          fileSnapshot: [
            { name: 'rainy-tape-v1.flp', category: 'DAW Project', sizeLabel: '9.2 MB', version: 1 },
            { name: 'rhodes-chords.wav', category: 'Stem', sizeLabel: '24.6 MB', version: 1 },
          ],
        },
      ],
      branches: [
        {
          name: 'main',
          headCommitId: 'cmt-201',
          createdFrom: 'init',
          creator: 'beatmaker01',
          createdAt: '2026-11-10',
        },
      ],
    },
  ];

  private readonly defaultTracks: PublishedTrack[] = [
    {
      id: 'trk-1',
      title: 'The Victors',
      artist: 'University of Michigan',
      genre: 'Fight Song',
      bpm: 124,
      musicalKey: 'F Minor',
      repoName: 'The-Victors',
      sourceCommitHash: '8e2b7d0',
      audioFileName: 'Victors.mp3',
      audioUrl: '/audio/Victors.mp3',
      durationSec: 164,
      description: 'Created to show pride in your school..',
      publishedAt: '2026-11-19',
      likes: 18,
      likedByMe: false,
      comments: [
        {
          id: 'c-1',
          author: 'goblue_sam',
          text: 'Very Inspirational!',
          createdAt: '2026-11-19 20:15',
        },
      ],
    },
    {
      id: 'trk-2',
      title: 'Forest Sounds',
      artist: 'synth_maker',
      genre: 'Ambience',
      bpm: 118,
      musicalKey: 'D Minor',
      repoName: 'Forest-Sounds',
      sourceCommitHash: '5b71e09',
      audioFileName: 'forest.mp3',
      audioUrl: '/audio/forest.mp3',
      durationSec: 192,
      description: 'Layered poly-synth sequence with gated snare and tape saturation.',
      publishedAt: '2026-11-21',
      likes: 27,
      likedByMe: true,
      comments: [
        {
          id: 'c-2',
          author: 'beatmaker01',
          text: 'Love the transition at 1:12 when the high arp opens up.',
          createdAt: '2026-11-22 11:04',
        },
      ],
    },
  ];

  state: PersistedState;

  private token: string | null =
  typeof window !== 'undefined' && window.localStorage
    ? window.localStorage.getItem(TOKEN_KEY)
    : null;

  private setToken(token: string | null): void {
    this.token = token;
    if (typeof window !== 'undefined' && window.localStorage) {
      if (token) {
        window.localStorage.setItem(TOKEN_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_KEY);
      }
    }
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers ?? {});
    if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
    }
    return data as T;
  }

  private formatBytes(bytes: number | undefined): string {
    const num = Number(bytes ?? 0);
    if (!Number.isFinite(num) || num <= 0) return '0.0 MB';
    if (num >= 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
    if (num >= 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${num} B`;
  }

  private inferCategory(fileTypeOrName: string): ProjectFileEntry['category'] {
    const upper = String(fileTypeOrName || '').toUpperCase();
    if (['FLP', 'ALS', 'PTX', 'LOGICX', 'RPP', 'DAWPROJECT'].includes(upper) || upper.endsWith('.ALS') || upper.endsWith('.FLP')) {
      return 'DAW Project';
    }
    if (upper.includes('SAMPLE') || upper.endsWith('.MID') || upper.endsWith('.MIDI')) {
      return 'Sample';
    }
    if (upper.includes('MASTER') || upper.includes('MIX') || upper.includes('RENDER')) {
      return 'Render';
    }
    return 'Stem';
  }

  private mapBackendUser(u: {
    id: string;
    username: string;
    email: string;
    dateJoined?: string;
    profileDescription?: string;
  }): UserProfile {
    return {
      id: u.id,
      username: u.username,
      email: u.email,
      bio: u.profileDescription ?? '',
      joinedDate: (u.dateJoined ?? new Date().toISOString()).slice(0, 10),
      authenticated: true,
    };
  }

  private mapBackendRepo(r: {
    id: string;
    name: string;
    description?: string;
    ownerId: string;
    creationDate?: string;
    visibility?: 'public' | 'private';
    activeBranch?: string;
    stagedFiles?: Array<{
      id: string;
      name: string;
      type?: string;
      size?: number;
      location?: string;
      uploadDate?: string;
    }>;
    collaborators?: Array<{
      userId: string;
      username?: string;
      role?: string;
      dateAdded?: string;
    }>;
    plugins?: Array<{
      id: string;
      name: string;
      version?: string;
      manufacturer?: string;
      type?: string;
    }>;
    branches?: Array<{
      id?: string;
      name: string;
      creatorId?: string;
      creationDate?: string;
      latestCommitId?: string;
    }>;
    commits?: Array<{
      id: string;
      branch?: string;
      message: string;
      authorId?: string;
      authorName?: string;
      date?: string;
      previousCommitId?: string | null;
      secondParentCommitId?: string | null;
      projectState?: Array<{
        id?: string;
        name: string;
        type?: string;
        size?: number;
        location?: string;
      }>;
    }>;
  }): MusicRepository {
    const roleMap: Record<string, CollaboratorEntry['role']> = {
      owner: 'Owner',
      editor: 'Editor',
      viewer: 'Viewer',
    };

    const pluginTypeMap: Record<string, PluginEntry['pluginType']> = {
      'Synth / Instrument': 'Synth / Instrument',
      'Instrument': 'Synth / Instrument',
      'Compressor / Dynamics': 'Compressor / Dynamics',
      'EQ / Filter': 'EQ / Filter',
      'Reverb / Delay': 'Reverb / Delay',
    };

    const commits: CommitEntry[] = (r.commits ?? []).map((c) => {
      const parents = [c.previousCommitId, c.secondParentCommitId].filter(
        (p): p is string => Boolean(p),
      );
      return {
        id: c.id,
        shortHash: c.id.replace(/^cmt-/, '').slice(0, 7),
        branchName: c.branch ?? r.activeBranch ?? 'main',
        message: c.message,
        author: c.authorName ?? c.authorId ?? 'collaborator',
        createdAt: (c.date ?? '').replace('T', ' ').slice(0, 16),
        parentIds: parents,
        fileSnapshot: (c.projectState ?? []).map((f) => ({
          name: f.name,
          category: this.inferCategory(f.type || f.name),
          sizeLabel: this.formatBytes(f.size),
          version: 1,
        })),
      };
    });

    const files: ProjectFileEntry[] = (r.stagedFiles ?? []).map((f, idx) => ({
      id: f.id || `file-${idx}`,
      name: f.name,
      category: this.inferCategory(f.type || f.name),
      relativePath: f.location || `project/${f.name}`,
      sizeLabel: this.formatBytes(f.size),
      version: 1,
      uploadedAt: (f.uploadDate ?? '').replace('T', ' ').slice(0, 16),
      staged: true,
    }));

    const branches: BranchEntry[] = (r.branches ?? []).map((b) => ({
      name: b.name,
      headCommitId: b.latestCommitId ?? commits[0]?.id ?? '',
      createdFrom: 'main',
      creator: b.creatorId ?? r.ownerId,
      createdAt: (b.creationDate ?? '').slice(0, 10),
    }));

    const collaborators: CollaboratorEntry[] = (r.collaborators ?? []).map((col, idx) => ({
      id: `col-${idx}-${col.userId}`,
      username: col.username || col.userId,
      role: roleMap[(col.role ?? '').toLowerCase()] ?? 'Editor',
      addedAt: (col.dateAdded ?? '').slice(0, 10),
    }));

    const plugins: PluginEntry[] = (r.plugins ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      version: p.version ?? '',
      manufacturer: p.manufacturer ?? '',
      pluginType: pluginTypeMap[p.type ?? ''] ?? 'EQ / Filter',
    }));

    return {
      id: r.id,
      name: r.name,
      dawFormat: 'DAW Project',
      bpm: 120,
      musicalKey: 'C Minor',
      visibility: r.visibility === 'private' ? 'private' : 'public',
      description: r.description ?? '',
      owner: r.ownerId,
      createdAt: (r.creationDate ?? '').slice(0, 10),
      activeBranch: r.activeBranch || 'main',
      files,
      plugins,
      collaborators,
      commits,
      branches,
    };
  }

  private mapBackendTrack(t: {
    id: string;
    title: string;
    artistId?: string;
    artistName?: string;
    description?: string;
    genre?: string;
    bpm?: number;
    repositoryName?: string;
    audioUrl?: string;
    sourceCommitId?: string;
    publicationDate?: string;
    likes?: string[];
    comments?: Array<{
      id: string;
      username?: string;
      userId?: string;
      text: string;
      date?: string;
    }>;
  }): PublishedTrack {
    const likesArr = Array.isArray(t.likes) ? t.likes : [];
    const currentUserId = this.state?.user?.id;
    return {
      id: t.id,
      title: t.title,
      artist: t.artistName ?? t.artistId ?? 'artist',
      genre: t.genre ?? 'Electronic',
      bpm: Number(t.bpm ?? 120),
      musicalKey: 'C Minor',
      repoName: t.repositoryName ?? '',
      sourceCommitHash: (t.sourceCommitId ?? '').replace(/^cmt-/, '').slice(0, 7),
      audioFileName: `${t.id}.wav`,
      audioUrl: t.audioUrl ?? `/api/tracks/${t.id}/stream`,
      durationSec: 4,
      description: t.description ?? '',
      publishedAt: (t.publicationDate ?? '').slice(0, 10),
      likes: likesArr.length,
      likedByMe: Boolean(currentUserId && likesArr.includes(currentUserId)),
      comments: (t.comments ?? []).map((c) => ({
        id: c.id,
        author: c.username ?? c.userId ?? 'listener',
        text: c.text,
        createdAt: (c.date ?? '').replace('T', ' ').slice(0, 16),
      })),
    };
  }

  async refreshRepositories(): Promise<void> {
    const data = await this.request<{ repositories?: unknown[] }>('/repositories');
    if (Array.isArray(data.repositories)) {
      this.state.repositories = data.repositories.map((r) =>
        this.mapBackendRepo(r as Parameters<GitMusicStore['mapBackendRepo']>[0]),
      );
      if (
        this.state.repositories.length > 0 &&
        !this.state.repositories.some((r) => r.id === this.state.selectedRepoId)
      ) {
        this.state.selectedRepoId = this.state.repositories[0].id;
      }
      this.saveState();
    }
  }

  async refreshTracks(): Promise<void> {
    const data = await this.request<{ tracks?: unknown[] }>('/tracks');
    if (Array.isArray(data.tracks)) {
      this.state.publishedTracks = data.tracks.map((t) =>
        this.mapBackendTrack(t as Parameters<GitMusicStore['mapBackendTrack']>[0]),
      );
      this.saveState();
    }
  }

  async restoreSessionAndLoad(): Promise<void> {
    try {
      await Promise.all([this.refreshTracks(), this.refreshRepositories()]);
    } catch {
      // Keep cached/fallback data if backend is not running yet
    }

    if (!this.token) {
      this.state.user.authenticated = false;
      this.saveState();
      return;
    }

    try {
      const me = await this.request<{ user: Parameters<GitMusicStore['mapBackendUser']>[0] }>(
        '/users/me',
      );
      this.state.user = this.mapBackendUser(me.user);
      this.saveState();
      await this.refreshRepositories();
    } catch {
      this.setToken(null);
      this.state.user.authenticated = false;
      this.saveState();
    }
  }

  async login(email: string, password: string): Promise<FeedbackBanner> {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      return { type: 'error', message: 'Enter your email and password.' };
    }
    try {
      const data = await this.request<{
        token: string;
        user: Parameters<GitMusicStore['mapBackendUser']>[0];
        message?: string;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      this.setToken(data.token);
      this.state.user = this.mapBackendUser(data.user);
      this.saveState();
      await Promise.all([this.refreshRepositories(), this.refreshTracks()]);
      return {
        type: 'success',
        message: data.message || `Signed in as @${this.state.user.username}.`,
      };
    } catch (err) {
      return {
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to sign in.',
      };
    }
  }

  async register(
    username: string,
    email: string,
    password: string,
    profileDescription = '',
  ): Promise<FeedbackBanner> {
    const cleanUser = username.trim();
    const cleanEmail = email.trim();
    if (!cleanUser || !cleanEmail || password.length < 6) {
      return {
        type: 'error',
        message: 'Username, email, and a password (6+ chars) are required.',
      };
    }
    try {
      const data = await this.request<{
        token: string;
        user: Parameters<GitMusicStore['mapBackendUser']>[0];
        message?: string;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: cleanUser,
          email: cleanEmail,
          password,
          profileDescription: profileDescription.trim(),
        }),
      });

      this.setToken(data.token);
      this.state.user = this.mapBackendUser(data.user);
      this.saveState();
      await Promise.all([this.refreshRepositories(), this.refreshTracks()]);
      return {
        type: 'success',
        message: data.message || `Account created for @${this.state.user.username}.`,
      };
    } catch (err) {
      return {
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to register account.',
      };
    }
  }

  logout(): void {
    this.setToken(null);
    this.state.user.authenticated = false;
    this.saveState();
  }

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): PersistedState {
    const fallback: PersistedState = {
      user: { ...this.defaultUser },
      repositories: structuredClone(this.defaultRepos),
      publishedTracks: structuredClone(this.defaultTracks),
      selectedRepoId: this.defaultRepos[0].id,
    };

    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return fallback;
      }
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        user: { ...this.defaultUser, ...(parsed.user ?? {}) },
        repositories:
          Array.isArray(parsed.repositories) && parsed.repositories.length > 0
            ? parsed.repositories
            : structuredClone(this.defaultRepos),
        publishedTracks:
          Array.isArray(parsed.publishedTracks) && parsed.publishedTracks.length > 0
            ? parsed.publishedTracks
            : structuredClone(this.defaultTracks),
        selectedRepoId: parsed.selectedRepoId || this.defaultRepos[0].id,
      };
    } catch {
      return fallback;
    }
  }

  private saveState(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        // Ignore storage quota errors in restricted browser modes.
      }
    }
  }

  resetDemoState(): FeedbackBanner {
    this.state = {
      user: { ...this.defaultUser },
      repositories: structuredClone(this.defaultRepos),
      publishedTracks: structuredClone(this.defaultTracks),
      selectedRepoId: this.defaultRepos[0].id,
    };
    this.saveState();
    return { type: 'info', message: 'Demo workspace reset to initial sample repositories and tracks.' };
  }

  selectRepository(repoId: string): void {
    this.state.selectedRepoId = repoId;
    this.saveState();
  }

  getSelectedRepository(): MusicRepository {
    return (
      this.state.repositories.find((r) => r.id === this.state.selectedRepoId) ??
      this.state.repositories[0]
    );
  }

  updateUserProfile(username: string, email: string, bio: string): FeedbackBanner {
    const cleanUser = username.trim();
    const cleanEmail = email.trim();
    if (!cleanUser || !cleanEmail || !cleanEmail.includes('@')) {
      return {
        type: 'error',
        message: 'Enter a valid username and email address before saving profile changes.',
      };
    }
    this.state.user = {
      ...this.state.user,
      username: cleanUser,
      email: cleanEmail,
      bio: bio.trim(),
      authenticated: true,
    };
    this.saveState();
    return { type: 'success', message: `Profile updated for @${cleanUser}.` };
  }

  toggleSignIn(emailInput: string, passwordInput: string): FeedbackBanner {
    if (this.state.user.authenticated) {
      this.state.user.authenticated = false;
      this.saveState();
      return { type: 'info', message: 'Signed out of local session.' };
    }
    if (!emailInput.trim() || passwordInput.length < 6) {
      return {
        type: 'error',
        message: 'Enter an email address and a password (at least 6 characters).',
      };
    }
    this.state.user.email = emailInput.trim();
    this.state.user.authenticated = true;
    this.saveState();
    return { type: 'success', message: `Signed in as ${this.state.user.email}.` };
  }

  loginWithDemoCredentials(usernameOrEmail: string, passwordInput: string): FeedbackBanner {
  const identity = usernameOrEmail.trim();
  const password = passwordInput;

  if (!identity) {
    return { type: 'error', message: 'Please enter a username.' };
  }
  if (!password) {
    return { type: 'error', message: 'Please enter a password.' };
  }

  const isDemoMatch =
    (identity === 'username' || identity.toLowerCase() === this.state.user.email.toLowerCase()) &&
    password === 'password';

  if (!isDemoMatch) {
    return {
      type: 'error',
      message: 'Invalid credentials. Use username "username" and password "password".',
    };
  }

  this.state.user.authenticated = true;
  return {
    type: 'success',
    message: `Signed in as @${this.state.user.username}.`,
  };
}

  createRepository(input: {
    name: string;
    dawFormat: string;
    bpm: number;
    musicalKey: string;
    visibility: 'public' | 'private';
    description: string;
  }): FeedbackBanner {
    const slug = input.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!slug) {
      return { type: 'error', message: 'Repository name is required.' };
    }
    if (this.state.repositories.some((r) => r.name === slug)) {
      return { type: 'error', message: `Repository "${slug}" already exists.` };
    }

    const author = this.state.user.username || 'beatmaker01';
    const initialCommitId = `cmt-${Date.now()}`;
    const shortHash = Math.random().toString(16).slice(2, 9);
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');

    const newRepo: MusicRepository = {
      id: `repo-${Date.now()}`,
      name: slug,
      dawFormat: input.dawFormat.trim() || 'Ableton Live (.als)',
      bpm: Number.isFinite(input.bpm) && input.bpm > 0 ? Math.round(input.bpm) : 120,
      musicalKey: input.musicalKey.trim() || 'C Minor',
      visibility: input.visibility,
      description: input.description.trim() || 'New collaborative music project repository.',
      owner: author,
      createdAt: now.slice(0, 10),
      activeBranch: 'main',
      files: [],
      plugins: [],
      collaborators: [{ id: `col-${Date.now()}`, username: author, role: 'Owner', addedAt: now.slice(0, 10) }],
      commits: [
        {
          id: initialCommitId,
          shortHash,
          branchName: 'main',
          message: 'Initialize repository',
          author,
          createdAt: now,
          parentIds: [],
          fileSnapshot: [],
        },
      ],
      branches: [
        {
          name: 'main',
          headCommitId: initialCommitId,
          createdFrom: 'init',
          creator: author,
          createdAt: now.slice(0, 10),
        },
      ],
    };

    this.state.repositories = [newRepo, ...this.state.repositories];
    this.state.selectedRepoId = newRepo.id;
    this.saveState();
    return { type: 'success', message: `Created repository "${slug}" on branch main.` };
  }

  addOrPushFiles(
    repoId: string,
    fileName: string,
    category: ProjectFileEntry['category'],
    sizeMb: number,
    stageImmediately: boolean,
  ): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    if (!repo) {
      return { type: 'error', message: 'Selected repository was not found.' };
    }

    const cleanName = fileName.trim();
    const blockedExtensions = ['.exe', '.bat', '.cmd', '.sh', '.ps1', '.msi'];
    const lower = cleanName.toLowerCase();

    if (!cleanName || !cleanName.includes('.')) {
      return { type: 'error', message: 'Enter a valid file name with an extension (e.g., bass-stem.wav or beat.flp).' };
    }
    if (blockedExtensions.some((ext) => lower.endsWith(ext))) {
      return {
        type: 'error',
        message: `Rejected "${cleanName}": executable/script formats are not allowed for music repositories.`,
      };
    }
    if (!Number.isFinite(sizeMb) || sizeMb <= 0) {
      return { type: 'error', message: 'File size must be greater than 0 MB (0-byte files are rejected).' };
    }

    const existing = repo.files.find((f) => f.name.toLowerCase() === lower);
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const sizeLabel = `${sizeMb.toFixed(1)} MB`;
    const folder =
      category === 'DAW Project'
        ? 'project'
        : category === 'Stem'
          ? 'stems'
          : category === 'Sample'
            ? 'samples'
            : 'renders';

    if (existing) {
      existing.version += 1;
      existing.category = category;
      existing.sizeLabel = sizeLabel;
      existing.uploadedAt = now;
      existing.staged = stageImmediately;
    } else {
      const entry: ProjectFileEntry = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        category,
        relativePath: `${folder}/${cleanName}`,
        sizeLabel,
        version: 1,
        uploadedAt: now,
        staged: stageImmediately,
      };
      repo.files.push(entry);
    }

    this.saveState();
    return {
      type: 'success',
      message: `Uploaded/pushed "${cleanName}" (${sizeLabel}) to "${repo.name}". Staging is separate—create a commit when ready to record a snapshot.`,
    };
  }

  toggleStageFile(repoId: string, fileId: string): void {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    const file = repo?.files.find((f) => f.id === fileId);
    if (file) {
      file.staged = !file.staged;
      this.saveState();
    }
  }

  createCommit(repoId: string, message: string): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    if (!repo) {
      return { type: 'error', message: 'Repository not found.' };
    }
    const cleanMsg = message.trim();
    if (!cleanMsg) {
      return { type: 'error', message: 'Enter a commit message describing what changed.' };
    }

    const activeBranchObj = repo.branches.find((b) => b.name === repo.activeBranch) ?? repo.branches[0];
    const author = this.state.user.username || 'beatmaker01';
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const newCommitId = `cmt-${Date.now()}`;
    const shortHash = Math.random().toString(16).slice(2, 9);

    const commit: CommitEntry = {
      id: newCommitId,
      shortHash,
      branchName: activeBranchObj.name,
      message: cleanMsg,
      author,
      createdAt: now,
      parentIds: activeBranchObj.headCommitId ? [activeBranchObj.headCommitId] : [],
      fileSnapshot: repo.files.map((f) => ({
        name: f.name,
        category: f.category,
        sizeLabel: f.sizeLabel,
        version: f.version,
      })),
    };

    repo.commits.push(commit);
    activeBranchObj.headCommitId = newCommitId;
    repo.files.forEach((f) => {
      f.staged = false;
    });

    this.saveState();
    return {
      type: 'success',
      message: `Committed [${shortHash}] "${cleanMsg}" on branch "${activeBranchObj.name}".`,
    };
  }

  restoreCommitAsNewCommit(repoId: string, commitId: string): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    const targetCommit = repo?.commits.find((c) => c.id === commitId);
    if (!repo || !targetCommit) {
      return { type: 'error', message: 'Target commit not found.' };
    }

    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    repo.files = targetCommit.fileSnapshot.map((snap, idx) => ({
      id: `restored-${Date.now()}-${idx}`,
      name: snap.name,
      category: (snap.category as ProjectFileEntry['category']) || 'Stem',
      relativePath: `restored/${snap.name}`,
      sizeLabel: snap.sizeLabel,
      version: snap.version,
      uploadedAt: now,
      staged: false,
    }));

    const activeBranchObj = repo.branches.find((b) => b.name === repo.activeBranch) ?? repo.branches[0];
    const author = this.state.user.username || 'beatmaker01';
    const newCommitId = `cmt-${Date.now()}`;
    const shortHash = Math.random().toString(16).slice(2, 9);

    const restoreCommit: CommitEntry = {
      id: newCommitId,
      shortHash,
      branchName: activeBranchObj.name,
      message: `Restore project state from commit ${targetCommit.shortHash} ("${targetCommit.message}")`,
      author,
      createdAt: now,
      parentIds: activeBranchObj.headCommitId ? [activeBranchObj.headCommitId] : [],
      fileSnapshot: repo.files.map((f) => ({
        name: f.name,
        category: f.category,
        sizeLabel: f.sizeLabel,
        version: f.version,
      })),
    };

    repo.commits.push(restoreCommit);
    activeBranchObj.headCommitId = newCommitId;
    this.saveState();

    return {
      type: 'success',
      message: `Restored state from ${targetCommit.shortHash} as new commit [${shortHash}] on "${activeBranchObj.name}".`,
    };
  }

  createBranch(repoId: string, branchName: string): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    if (!repo) {
      return { type: 'error', message: 'Repository not found.' };
    }
    const cleanName = branchName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9/_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!cleanName) {
      return { type: 'error', message: 'Enter a valid branch name (for example, alt-chorus-mix).' };
    }
    if (repo.branches.some((b) => b.name === cleanName)) {
      return { type: 'error', message: `Branch "${cleanName}" already exists.` };
    }

    const currentBranch = repo.branches.find((b) => b.name === repo.activeBranch) ?? repo.branches[0];
    const headCommit = repo.commits.find((c) => c.id === currentBranch.headCommitId);
    const newBranch: BranchEntry = {
      name: cleanName,
      headCommitId: currentBranch.headCommitId,
      createdFrom: headCommit?.shortHash ?? currentBranch.name,
      creator: this.state.user.username || 'beatmaker01',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    repo.branches.push(newBranch);
    repo.activeBranch = cleanName;
    this.saveState();
    return {
      type: 'success',
      message: `Created and switched to branch "${cleanName}" from ${newBranch.createdFrom}.`,
    };
  }

  switchBranch(repoId: string, branchName: string): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    const branch = repo?.branches.find((b) => b.name === branchName);
    if (!repo || !branch) {
      return { type: 'error', message: 'Branch not found.' };
    }
    repo.activeBranch = branch.name;
    this.saveState();
    return { type: 'info', message: `Switched active branch to "${branch.name}".` };
  }

  mergeBranch(repoId: string, sourceBranchName: string, targetBranchName: string): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    if (!repo) {
      return { type: 'error', message: 'Repository not found.' };
    }
    if (!sourceBranchName || !targetBranchName || sourceBranchName === targetBranchName) {
      return {
        type: 'error',
        message: 'Select two different branches (a source branch and a destination branch) to merge.',
      };
    }

    const sourceBranch = repo.branches.find((b) => b.name === sourceBranchName);
    const targetBranch = repo.branches.find((b) => b.name === targetBranchName);
    if (!sourceBranch || !targetBranch) {
      return { type: 'error', message: 'Source or destination branch does not exist.' };
    }

    const sourceCommit = repo.commits.find((c) => c.id === sourceBranch.headCommitId);
    const targetCommit = repo.commits.find((c) => c.id === targetBranch.headCommitId);

    if (!sourceCommit || !targetCommit) {
      return { type: 'error', message: 'Could not resolve branch head commits.' };
    }

    // Merge file snapshots keeping higher version numbers per file name.
    const mergedMap = new Map<string, { name: string; category: string; sizeLabel: string; version: number }>();
    for (const item of targetCommit.fileSnapshot) {
      mergedMap.set(item.name, { ...item });
    }
    for (const item of sourceCommit.fileSnapshot) {
      const existing = mergedMap.get(item.name);
      if (!existing || item.version >= existing.version) {
        mergedMap.set(item.name, { ...item });
      }
    }

    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const mergeCommitId = `cmt-${Date.now()}`;
    const shortHash = Math.random().toString(16).slice(2, 9);
    const mergeCommit: CommitEntry = {
      id: mergeCommitId,
      shortHash,
      branchName: targetBranch.name,
      message: `Merge branch "${sourceBranch.name}" into "${targetBranch.name}"`,
      author: this.state.user.username || 'beatmaker01',
      createdAt: now,
      parentIds: [targetCommit.id, sourceCommit.id],
      fileSnapshot: Array.from(mergedMap.values()),
    };

    repo.commits.push(mergeCommit);
    targetBranch.headCommitId = mergeCommitId;
    if (repo.activeBranch === targetBranch.name) {
      repo.files = mergeCommit.fileSnapshot.map((snap, idx) => ({
        id: `merged-${Date.now()}-${idx}`,
        name: snap.name,
        category: (snap.category as ProjectFileEntry['category']) || 'Stem',
        relativePath: `merged/${snap.name}`,
        sizeLabel: snap.sizeLabel,
        version: snap.version,
        uploadedAt: now,
        staged: false,
      }));
    }

    this.saveState();
    return {
      type: 'success',
      message: `Merged "${sourceBranch.name}" into "${targetBranch.name}" as commit [${shortHash}].`,
    };
  }

  addPlugin(
    repoId: string,
    name: string,
    version: string,
    manufacturer: string,
    pluginType: PluginEntry['pluginType'],
  ): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    if (!repo) {
      return { type: 'error', message: 'Repository not found.' };
    }
    if (!name.trim() || !manufacturer.trim()) {
      return { type: 'error', message: 'Plugin name and manufacturer are required.' };
    }

    const entry: PluginEntry = {
      id: `pl-${Date.now()}`,
      name: name.trim(),
      version: version.trim() || '1.0',
      manufacturer: manufacturer.trim(),
      pluginType,
    };
    repo.plugins.push(entry);
    this.saveState();
    return { type: 'success', message: `Added plugin "${entry.name}" (${entry.manufacturer}) to "${repo.name}".` };
  }

  removePlugin(repoId: string, pluginId: string): void {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    if (!repo) {
      return;
    }
    repo.plugins = repo.plugins.filter((p) => p.id !== pluginId);
    this.saveState();
  }

  addCollaborator(
    repoId: string,
    username: string,
    role: CollaboratorEntry['role'],
  ): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    if (!repo) {
      return { type: 'error', message: 'Repository not found.' };
    }
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser) {
      return { type: 'error', message: 'Enter a collaborator username.' };
    }
    if (repo.collaborators.some((c) => c.username.toLowerCase() === cleanUser)) {
      return { type: 'error', message: `@${cleanUser} is already a collaborator on "${repo.name}".` };
    }

    repo.collaborators.push({
      id: `col-${Date.now()}`,
      username: cleanUser,
      role,
      addedAt: new Date().toISOString().slice(0, 10),
    });
    this.saveState();
    return { type: 'success', message: `Added @${cleanUser} as ${role} on "${repo.name}".` };
  }

  publishVersion(
    repoId: string,
    commitId: string,
    title: string,
    genre: string,
    audioFileName: string,
    description: string,
  ): FeedbackBanner {
    const repo = this.state.repositories.find((r) => r.id === repoId);
    const commit = repo?.commits.find((c) => c.id === commitId) ?? repo?.commits[repo.commits.length - 1];
    if (!repo || !commit) {
      return { type: 'error', message: 'Select a valid repository and commit version to publish.' };
    }
    if (!title.trim()) {
      return { type: 'error', message: 'Track title is required before publishing.' };
    }

    const cleanAudioName = audioFileName.trim() || `${repo.name}-${commit.shortHash}.mp3`;

    const track: PublishedTrack = {
      id: `trk-${Date.now()}`,
      title: title.trim(),
      artist: this.state.user.username || 'beatmaker01',
      genre: genre.trim() || 'Electronic',
      bpm: repo.bpm,
      musicalKey: repo.musicalKey,
      repoName: repo.name,
      sourceCommitHash: commit.shortHash,
      audioFileName: cleanAudioName,
      audioUrl: `/audio/${cleanAudioName.replace(/^\/+/, '')}`,
      durationSec: 154,
      description: description.trim() || `Published from commit ${commit.shortHash} in ${repo.name}.`,
      publishedAt: new Date().toISOString().slice(0, 10),
      likes: 1,
      likedByMe: true,
      comments: [],
    };

    this.state.publishedTracks = [track, ...this.state.publishedTracks];
    this.saveState();
    return {
      type: 'success',
      message: `Published "${track.title}" (commit ${commit.shortHash}) to the Explore feed.`,
    };
  }

  toggleLike(trackId: string): void {
    const track = this.state.publishedTracks.find((t) => t.id === trackId);
    if (!track) {
      return;
    }
    track.likedByMe = !track.likedByMe;
    track.likes += track.likedByMe ? 1 : -1;
    this.saveState();
  }

  addComment(trackId: string, text: string): FeedbackBanner {
    const track = this.state.publishedTracks.find((t) => t.id === trackId);
    if (!track) {
      return { type: 'error', message: 'Track not found.' };
    }
    const clean = text.trim();
    if (!clean) {
      return { type: 'error', message: 'Write a comment before posting.' };
    }

    track.comments.push({
      id: `cmt-${Date.now()}`,
      author: this.state.user.username || 'beatmaker01',
      text: clean,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    });
    this.saveState();
    return { type: 'success', message: 'Comment posted.' };
  }
}