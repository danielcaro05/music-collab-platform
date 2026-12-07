import { isPlatformBrowser, CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ActiveTab,
  CollaboratorEntry,
  FeedbackBanner,
  MusicRepository,
  PluginEntry,
  ProjectFileEntry,
  PublishedTrack,
  RepoSubTab,
} from './gitmusic.models';
import { GitMusicStore } from './gitmusic.store';

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit, OnDestroy {
  readonly store = inject(GitMusicStore);
  private readonly platformId = inject(PLATFORM_ID);
  readonly busy = signal(false);
  registerMode = false;
  registerUsername = '';
  uploadFiles: File[] = [];
  editingPluginId = '';
  branchSourceCommitId = '';
  pullCommitId = '';
  mergePreviewText = '';
  private mergePreviewKey = '';
  comparisonRows: Array<{ name: string; status: string; detail: string }> = [];

  async perform(action: () => Promise<FeedbackBanner | void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const result = await action();
      this.syncRepoSelections(this.store.getSelectedRepository());
      if (result) this.banner = result;
    } catch (error) {
      this.banner = {
        type: 'error',
        message: error instanceof Error ? error.message : 'Request failed.',
      };
      this.loginModalError = this.banner.message;
      if (!this.store.api.token && this.user.authenticated)
        await this.store.initialize().catch(() => {});
    } finally {
      this.busy.set(false);
    }
  }
  onFilesSelected(event: Event): void {
    this.uploadFiles = Array.from((event.target as HTMLInputElement).files || []);
  }
  get canEdit(): boolean {
    return (
      this.user.authenticated &&
      this.selectedRepo.collaborators.some((c) => c.id === this.user.id && c.role !== 'Viewer')
    );
  }
  get isOwner(): boolean {
    return (
      this.user.authenticated &&
      this.selectedRepo.collaborators.some((c) => c.id === this.user.id && c.role === 'Owner')
    );
  }
  get publishAudioFiles() {
    return (
      this.selectedRepo.commits
        .find((c) => c.id === this.publishCommitId)
        ?.fileSnapshot.filter((f) => /\.(wav|mp3|flac|ogg|aiff|m4a)$/i.test(f.name)) || []
    );
  }
  editPlugin(plugin: PluginEntry): void {
    this.editingPluginId = plugin.id;
    this.pluginName = plugin.name;
    this.pluginVersion = plugin.version;
    this.pluginManufacturer = plugin.manufacturer;
    this.pluginType = plugin.pluginType;
  }
  changeCollaboratorRole(id: string, role: string): void {
    void this.perform(() => this.store.changeRole(this.selectedRepo.id, id, role));
  }
  previewMerge(): void {
    void this.perform(async () => {
      const data = await this.store.mergePreview(
        this.selectedRepo.id,
        this.mergeSourceBranch,
        this.mergeTargetBranch,
      );
      this.mergePreviewKey = [
        this.selectedRepo.id,
        this.mergeSourceBranch,
        this.mergeTargetBranch,
      ].join('|');
      this.mergePreviewText = data.incomingChanges.length
        ? data.incomingChanges.map((f) => f.location).join(', ')
        : 'No incoming file changes.';
      return {
        type: 'info',
        message:
          'Preview ready. Source files replace destination files at the same path. Confirm to create a merge commit.',
      };
    });
  }
  compareCommits(): void {
    void this.perform(async () => {
      const { diff } = await this.store.compare(
        this.selectedRepo.id,
        this.compareCommitAId,
        this.compareCommitBId,
      );
      this.comparisonRows = [
        ...diff.added.map((f) => ({ name: f.location, status: 'Added', detail: f.checksum })),
        ...diff.removed.map((f) => ({ name: f.location, status: 'Removed', detail: f.checksum })),
        ...diff.modified.map((f) => ({
          name: f.after.location,
          status: 'Modified',
          detail: f.before.checksum + ' → ' + f.after.checksum,
        })),
      ];
      return {
        type: 'info',
        message: this.comparisonRows.length
          ? 'Comparison loaded from the API.'
          : 'These saved versions have identical files.',
      };
    });
  }

  activeTab: ActiveTab = 'explore';
  repoSubTab: RepoSubTab = 'files';
  banner: FeedbackBanner | null = null;

  // Backend health status (Express at http://127.0.0.1:8000/api/health)
  readonly apiBaseUrl = this.store.api.baseUrl;
  private readonly healthChanged = signal(0);
  backendStatus: 'checking' | 'online' | 'offline' = 'checking';
  backendMessage = 'Checking Express health...';

  // Explore state
  searchQuery = '';
  selectedGenre = 'All';
  playingTrackId: string | null = null;
  playProgressSec = 0;
  commentDrafts: Record<string, string> = {};
  private playTimer: ReturnType<typeof setInterval> | null = null;

  // New repository form
  newRepoName = '';
  newRepoDaw = 'Ableton Live 12 (.als)';
  newRepoBpm = 128;
  newRepoKey = 'A Minor';
  newRepoVisibility: 'public' | 'private' = 'public';
  newRepoDescription = '';

  // File upload / push / pull state
  uploadCategory: ProjectFileEntry['category'] = 'Stem';
  commitMessage = '';

  // Commit compare & restore state
  compareCommitAId = '';
  compareCommitBId = '';
  restoreCommitId = '';

  // Branch & merge state
  newBranchName = '';
  mergeSourceBranch = '';
  mergeTargetBranch = 'main';

  // Plugin state
  pluginName = '';
  pluginVersion = '';
  pluginManufacturer = '';
  pluginType: PluginEntry['pluginType'] = 'Synth / Instrument';

  // Collaborator state
  collaboratorUsername = '';
  collaboratorRole: CollaboratorEntry['role'] = 'Editor';

  // Publish state
  publishCommitId = '';
  publishTitle = '';
  publishGenre = 'Synthwave';
  publishAudioFile = '';
  publishDescription = '';

  // Profile & auth state
  profileUsername = '';
  profileEmail = '';
  profileBio = '';
  loginEmail = '';
  loginPassword = '';
  loginUsername = '';
  loginModalError = '';

  get isLoginModalOpen(): boolean {
    return !this.user.authenticated;
  }

  toggleRegistration(): void {
    this.registerMode = !this.registerMode;
    this.loginModalError = '';
  }

  submitStartupLogin(): void {
    void this.perform(async () => {
      const result = await this.store.authenticate(
        this.loginUsername.trim(),
        this.loginPassword,
        this.registerMode ? this.registerUsername.trim() : undefined,
      );
      this.loginModalError = '';
      this.loginPassword = '';
      this.syncProfileForm();
      this.syncRepoSelections(this.store.getSelectedRepository());
      return result;
    });
  }

  get user() {
    this.healthChanged();
    return this.store.state.user;
  }

  get repositories(): MusicRepository[] {
    return this.store.state.repositories;
  }

  get selectedRepo(): MusicRepository {
    return this.store.getSelectedRepository();
  }

  get publishedTracks(): PublishedTrack[] {
    return this.store.state.publishedTracks;
  }

  get genres(): string[] {
    const set = new Set(this.publishedTracks.map((t) => t.genre));
    return ['All', ...Array.from(set)];
  }

  get filteredTracks(): PublishedTrack[] {
    const q = this.searchQuery.trim().toLowerCase();
    return this.publishedTracks.filter((track) => {
      const matchesGenre = this.selectedGenre === 'All' || track.genre === this.selectedGenre;
      const matchesQuery =
        !q ||
        track.title.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q) ||
        track.repoName.toLowerCase().includes(q) ||
        track.musicalKey.toLowerCase().includes(q);
      return matchesGenre && matchesQuery;
    });
  }

  get stagedFileCount(): number {
    return this.selectedRepo.files.filter((f) => f.staged).length;
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.perform(async () => {
      await this.store.initialize();
      this.syncProfileForm();
      this.syncRepoSelections(this.store.getSelectedRepository());
    });
    void this.checkBackendHealth();
  }

  private audio: HTMLAudioElement | null = null;

  ngOnDestroy(): void {
    this.stopPlaybackTimer();
    this.audio?.pause();
    this.audio = null;
  }

  setTab(tab: ActiveTab): void {
    this.activeTab = tab;
    if (tab === 'profile') {
      this.syncProfileForm();
    } else if (tab === 'repositories') {
      this.syncRepoSelections(this.store.getSelectedRepository());
    }
  }

  setRepoSubTab(subTab: RepoSubTab): void {
    this.repoSubTab = subTab;
    this.syncRepoSelections(this.store.getSelectedRepository());
  }

  onSelectRepository(repoId: string): void {
    void this.perform(async () => {
      await this.store.selectRepository(repoId);
      this.comparisonRows = [];
      this.mergePreviewText = '';
      this.mergePreviewKey = '';
      this.publishTitle = '';
      this.publishAudioFile = '';
      this.syncRepoSelections(this.selectedRepo);
    });
  }

  private syncRepoSelections(repo: MusicRepository): void {
    if (!repo.commits.some((c) => c.id === this.compareCommitAId)) {
      this.compareCommitAId = repo.commits[0]?.id ?? '';
    }
    if (!repo.commits.some((c) => c.id === this.compareCommitBId)) {
      this.compareCommitBId = repo.commits[repo.commits.length - 1]?.id ?? '';
    }
    if (!repo.commits.some((c) => c.id === this.restoreCommitId)) {
      this.restoreCommitId = repo.commits[0]?.id ?? '';
    }
    if (!repo.commits.some((c) => c.id === this.publishCommitId)) {
      this.publishCommitId = repo.commits[repo.commits.length - 1]?.id ?? '';
    }
    if (!repo.branches.some((b) => b.name === this.mergeSourceBranch)) {
      const alt = repo.branches.find((b) => b.name !== repo.activeBranch);
      this.mergeSourceBranch = alt?.name ?? repo.branches[0]?.name ?? 'main';
    }
    if (!repo.branches.some((b) => b.name === this.mergeTargetBranch)) {
      this.mergeTargetBranch = repo.activeBranch || 'main';
    }
    if (!this.publishTitle.trim()) {
      this.publishTitle = `${repo.name} — Session Mix`;
    }
    if (!this.publishAudioFiles.some((f) => f.id === this.publishAudioFile))
      this.publishAudioFile = this.publishAudioFiles[0]?.id || '';
  }

  private syncProfileForm(): void {
    this.profileUsername = this.user.username;
    this.profileEmail = this.user.email;
    this.profileBio = this.user.bio;
    this.loginEmail = this.user.email;
  }

  async checkBackendHealth(): Promise<void> {
    this.backendStatus = 'checking';
    this.backendMessage = 'Checking Express health...';
    try {
      const res = await fetch(`${this.apiBaseUrl}/api/health`);
      if (!res.ok) {
        this.backendStatus = 'offline';
        this.backendMessage = `API responded with HTTP ${res.status}`;
        return;
      }
      const data = (await res.json()) as { status?: string };
      this.backendStatus = 'online';
      this.backendMessage = `Express online (${data.status ?? 'ok'}) at ${this.apiBaseUrl}`;
    } catch {
      this.backendStatus = 'offline';
      this.backendMessage = `Express unreachable at ${this.apiBaseUrl} (start the Express backend on port 8000)`;
    } finally {
      this.healthChanged.update((n) => n + 1);
    }
  }

  togglePlay(track: PublishedTrack): void {
    if (this.playingTrackId === track.id) {
      this.audio?.pause();
      this.playingTrackId = null;
      this.stopPlaybackTimer();
      return;
    }

    this.stopPlaybackTimer();
    this.audio?.pause();

    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      this.audio = new Audio(track.audioUrl);
      this.audio.addEventListener('loadedmetadata', () => {
        if (this.audio && Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
          track.durationSec = Math.round(this.audio.duration);
          this.healthChanged.update((n) => n + 1);
        }
      });
      this.audio.addEventListener('ended', () => {
        this.playingTrackId = null;
        this.playProgressSec = 0;
        this.stopPlaybackTimer();
        this.healthChanged.update((n) => n + 1);
      });
      void this.audio.play().catch(() => {
        this.playingTrackId = null;
        this.stopPlaybackTimer();
        this.healthChanged.update((n) => n + 1);
        this.banner = {
          type: 'error',
          message: `Could not play ${track.audioFileName}. Check that the uploaded audio is available and supported by your browser.`,
        };
      });
    }

    this.playingTrackId = track.id;
    this.playProgressSec = 0;
    this.playTimer = setInterval(() => {
      if (this.audio && !this.audio.paused) {
        this.playProgressSec = Math.floor(this.audio.currentTime);
        this.healthChanged.update((n) => n + 1);
      }
    }, 500);
  }

  private stopPlaybackTimer(): void {
    if (this.playTimer) {
      clearInterval(this.playTimer);
      this.playTimer = null;
    }
  }

  formatTime(sec: number): string {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  }

  toggleLike(trackId: string): void {
    void this.perform(() => this.store.toggleLike(trackId));
  }

  submitComment(trackId: string): void {
    void this.perform(async () => {
      const result = await this.store.addComment(trackId, this.commentDrafts[trackId] || '');
      this.commentDrafts[trackId] = '';
      return result;
    });
  }

  createRepository(): void {
    void this.perform(async () => {
      const result = await this.store.createRepository({
        name: this.newRepoName,
        dawFormat: this.newRepoDaw,
        bpm: this.newRepoBpm,
        musicalKey: this.newRepoKey,
        visibility: this.newRepoVisibility,
        description: this.newRepoDescription,
      });
      this.newRepoName = '';
      this.newRepoDescription = '';
      this.publishTitle = '';
      this.syncRepoSelections(this.selectedRepo);
      return result;
    });
  }

  pushFiles(): void {
    void this.perform(async () => {
      const result = await this.store.addOrPushFiles(
        this.selectedRepo.id,
        this.uploadFiles,
        this.uploadCategory,
      );
      this.uploadFiles = [];
      return result;
    });
  }

  pullFileManifest(file?: ProjectFileEntry): void {
    void this.perform(() =>
      this.store.download(
        this.selectedRepo.id,
        file ? undefined : this.pullCommitId || undefined,
        file,
      ),
    );
  }

  toggleStage(fileId: string): void {
    this.store.toggleStageFile(this.selectedRepo.id, fileId);
  }

  commitStagedChanges(): void {
    void this.perform(async () => {
      const result = await this.store.createCommit(this.selectedRepo.id, this.commitMessage);
      this.commitMessage = '';
      return result;
    });
  }

  restoreSelectedCommit(): void {
    void this.perform(() =>
      this.store.restoreCommitAsNewCommit(this.selectedRepo.id, this.restoreCommitId),
    );
  }

  createNewBranch(): void {
    void this.perform(async () => {
      const result = await this.store.createBranch(
        this.selectedRepo.id,
        this.newBranchName,
        this.branchSourceCommitId || undefined,
      );
      this.newBranchName = '';
      return result;
    });
  }

  switchToBranch(branchName: string): void {
    void this.perform(() => this.store.switchBranch(this.selectedRepo.id, branchName));
  }

  executeMerge(): void {
    void this.perform(async () => {
      if (
        this.mergePreviewKey !==
        [this.selectedRepo.id, this.mergeSourceBranch, this.mergeTargetBranch].join('|')
      )
        throw new Error('Preview the selected branches before confirming.');
      const result = await this.store.mergeBranch(
        this.selectedRepo.id,
        this.mergeSourceBranch,
        this.mergeTargetBranch,
      );
      this.mergePreviewKey = '';
      this.mergePreviewText = '';
      return result;
    });
  }

  addPluginEntry(): void {
    void this.perform(async () => {
      const result = await this.store.addPlugin(
        this.selectedRepo.id,
        this.pluginName,
        this.pluginVersion,
        this.pluginManufacturer,
        this.pluginType,
        this.editingPluginId || undefined,
      );
      this.editingPluginId = '';
      this.pluginName = '';
      this.pluginVersion = '';
      this.pluginManufacturer = '';
      return result;
    });
  }

  deletePluginEntry(pluginId: string): void {
    void this.perform(() => this.store.removePlugin(this.selectedRepo.id, pluginId));
  }

  addCollaboratorEntry(): void {
    void this.perform(() =>
      this.store.addCollaborator(
        this.selectedRepo.id,
        this.collaboratorUsername,
        this.collaboratorRole,
      ),
    );
  }

  publishSelectedVersion(): void {
    void this.perform(async () => {
      const result = await this.store.publishVersion(
        this.selectedRepo.id,
        this.publishCommitId,
        this.publishTitle,
        this.publishGenre,
        this.publishAudioFile,
        this.publishDescription,
      );
      this.activeTab = 'explore';
      return result;
    });
  }

  saveProfile(): void {
    void this.perform(() =>
      this.store.updateUserProfile(this.profileUsername, this.profileEmail, this.profileBio),
    );
  }

  toggleAuth(): void {
    void this.perform(async () => {
      const result = this.user.authenticated
        ? await this.store.logout()
        : await this.store.authenticate(this.loginEmail, this.loginPassword);
      this.loginPassword = '';
      this.syncProfileForm();
      return result;
    });
    this.audio?.pause();
    this.playingTrackId = null;
  }

  resetWorkspace(): void {
    void this.perform(async () => {
      await this.store.refresh();
      return { type: 'info', message: 'Workspace refreshed from the server.' };
    });
  }
}
