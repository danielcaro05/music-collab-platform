import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { GitMusicApi } from './gitmusic.api';
import { GitMusicStore } from './gitmusic.store';

describe('API-backed workspace', () => {
  const user = { id: 'server-user', username: 'Producer', email: 'producer@example.com', profileDescription: 'Bio', dateJoined: '2026-12-01' };
  const original = { id: 'old-file', name: 'mix.wav', location: 'renders/mix.wav', size: 1024, uploadDate: '2026-12-01', checksum: 'old', type: 'WAV' };
  const changed = { ...original, id: 'new-file', checksum: 'new', version: 2 };
  const repository = {
    id: 'server-repo', name: 'Session', description: '', visibility: 'private', ownerId: user.id, creationDate: '2026-12-01', activeBranch: 'main', stagedFiles: [changed],
    collaborators: [{ userId: user.id, username: user.username, role: 'owner', dateAdded: '2026-12-01' }], plugins: [],
    commits: [{ id: 'server-commit', branch: 'main', message: 'Mix', authorName: user.username, date: '2026-12-01', previousCommitId: null, secondParentCommitId: null, projectState: [original] }],
    branches: [{ name: 'main', latestCommitId: 'server-commit', creatorId: user.id, creationDate: '2026-12-01' }],
  };
  const track = { id: 'server-track', title: 'Mix', artistName: user.username, genre: 'Electronic', bpm: 120, repositoryName: repository.name, sourceCommitId: 'server-commit', audioUrl: '/api/tracks/server-track/stream', description: '', publicationDate: '2026-12-01', likes: [user.id], comments: [] };
  function setup() {
    localStorage.clear();
    const request = vi.fn(async (path: string) => {
      if (path === '/users/me') return { user };
      if (path === '/repositories') return { repositories: [repository] };
      if (path === '/tracks') return { tracks: [track] };
      return { repository, message: 'Saved' };
    });
    TestBed.configureTestingModule({ providers: [{ provide: GitMusicApi, useValue: { baseUrl: 'http://localhost:8000', token: 'local-session', request } }] });
    return { store: TestBed.inject(GitMusicStore), request };
  }

  it('starts empty and loads real IDs, file changes, authenticated likes and stream URLs', async () => {
    const { store } = setup();
    expect(store.state.repositories).toEqual([]);
    expect(store.state.user.authenticated).toBe(false);
    await store.initialize();
    expect(store.state.user.id).toBe(user.id);
    expect(store.getSelectedRepository().id).toBe(repository.id);
    expect(store.getSelectedRepository().files[0].staged).toBe(true);
    expect(store.getSelectedRepository().commits[0].fileSnapshot[0].id).toBe(original.id);
    expect(store.state.publishedTracks[0].likedByMe).toBe(true);
    expect(store.state.publishedTracks[0].audioUrl).toBe('http://localhost:8000/api/tracks/server-track/stream');
  });

  it('submits selected server file IDs and does not invent success on errors', async () => {
    const { store, request } = setup(); await store.initialize();
    await store.createCommit(repository.id, 'Save actual mix');
    expect(request).toHaveBeenCalledWith('/repositories/server-repo/commits', 'POST', { message: 'Save actual mix', fileIds: ['new-file'] });
    request.mockRejectedValueOnce(new Error('Permission denied'));
    await expect(store.addComment(track.id, 'Feedback')).rejects.toThrow('Permission denied');
    expect(store.state.publishedTracks[0].comments).toEqual([]);
    store.toggleStageFile(repository.id, changed.id);
    expect(() => store.createCommit(repository.id, 'Unstaged')).toThrow('Stage at least one');
  });
});
