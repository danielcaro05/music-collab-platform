# Connecting GitMusic

Use branch `integration/frontend-api` until its pull request is approved and merged. Angular runs at http://localhost:4200 and Express at http://localhost:8000. See the root setup instructions to start both.

## Frontend

The API is in backend/src/app.js. Angular now uses gitmusic.api.ts for HTTP transport and gitmusic.store.ts to map API fields into the existing UI models. app.ts coordinates forms, busy/error banners and the audio player. The existing design and CSS are retained. Demo repositories, fake login and fake downloads are removed; a fresh server starts empty. Existing data files are not deleted or overwritten during setup.

Send JSON with Content-Type: application/json. Register or log in first, then use the returned token in the Authorization header: Bearer <token>. Use the returned user and repository IDs, not the demo IDs. Show the error message returned by the backend if a request fails.

Example login:
```js
const response = await fetch('http://localhost:8000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});
const data = await response.json();
// On success, data.token and data.user are returned.
```

### API requests

All paths below start with /api. Routes with :id use the repository ID unless listed under Tracks. Protected requests require a token.

| Method and path | Request fields | Response fields |
| --- | --- | --- |
| GET /health | None | status, authMode |
| POST /auth/register | username, email, password, optional profileDescription | token, user, message |
| POST /auth/login | email, password | token, user, message |
| POST /auth/logout | None | message; revokes the local token |
| GET /users/me | None | user |
| PATCH /users/me | username, profileDescription | user, message |
| GET /users | None | users |
| GET /repositories | None | repositories |
| POST /repositories | name, description, visibility, optional dawFormat, bpm, musicalKey | repository, message |
| GET /repositories/:id | None | repository, role |
| POST /repositories/:id/collaborators | identifier (username or email), role (editor/viewer) | collaborators, message |
| PATCH /repositories/:id/collaborators/:userId | role (editor/viewer); owner only | collaborators, message |
| POST /repositories/:id/plugins | name, version, manufacturer, type | plugins, message |
| PUT /repositories/:id/plugins/:pluginId | Fields to update | plugins, message |
| DELETE /repositories/:id/plugins/:pluginId | None; owner/editor only | plugins, message |
| POST /repositories/:id/push | multipart files, optional folder and category | stagedFiles, message |
| POST /repositories/:id/commits | message, optional active branchName and fileIds | commit, repository, message |
| POST /repositories/:id/restore/:commitId | None | repository, message |
| GET /repositories/:id/compare?base=ID&head=ID | Two commit IDs | baseCommit, headCommit, diff |
| POST /repositories/:id/branches | name, optional sourceCommitId | repository, message |
| POST /repositories/:id/checkout | branchName | repository, message |
| POST /repositories/:id/merge | sourceBranchName, destinationBranchName, preview | Preview: incomingChanges; confirmation: repository, message |
| GET /repositories/:id/pull?commitId=ID | Optional commit ID | Existing JSON manifest (compatible) |
| GET /repositories/:id/pull?commitId=ID&format=zip | Optional commit ID; defaults to active branch head | ZIP with actual bytes and manifest |
| GET /repositories/:id/pull?fileId=ID&commitId=ID | File ID in selected snapshot; optional commit ID | Individual file bytes |
| POST /repositories/:id/publish | title, description, genre, bpm, sourceCommitId, optional audioFileId | track, message |

Commit history, branches, plugins and collaborators are included in the repository response. Use that response to refresh the UI after changes.

### Tracks

| Method and path | Request fields | Response fields |
| --- | --- | --- |
| GET /tracks | None | tracks |
| GET /tracks/:id/stream | None | Audio response |
| POST /tracks/:id/like | None | liked, likesCount, track |
| POST /tracks/:id/comments | text | comment, track, message |

The track audioUrl is relative to the API server. Add http://localhost:8000 before using it in the audio player.

### Uploading

Use a file input and FormData, appending each actual File under the name files. Do not set Content-Type yourself for multipart uploads. Send the Authorization header. The server stages the files; a separate commit request saves a version. The browser requests `format=zip` for saved-project downloads and `fileId` for individual bytes. `workingTree=true` selects current uploaded files for individual downloads. Omit both parameters to retain the original JSON manifest response. An invalid explicit commit ID now returns 404 instead of silently falling back. Missing historical bytes return 404 instead of a fabricated download.

`stagedFiles` is the backend's existing complete working file list, including unchanged files. The UI marks entries changed from the active head as staged. Its checkboxes select `fileIds` for the next commit; omitted paths keep their previous committed versions. Unselected uploaded changes remain in the working list for later commits. The checkboxes are transient UI selection; a browser reload recalculates them from file checksums. Omitting `fileIds` retains the older full-snapshot commit behavior. Invalid/empty explicit selections return 400. Commits must target the checked-out branch.

Uploads now include category and version metadata without changing older fields. Authorization runs before Multer writes bytes. Invalid batches are removed together, and upload/JSON errors return a JSON `error`. Folder paths are normalized to relative safe segments. Branch creation, checkout and merging return 409 while uncommitted uploaded changes exist, preventing accidental loss. Restore explicitly replaces the working state as requested by the user.

Publishing still returns the same track shape, with additive audioFileName and musicalKey fields. A specified sourceCommitId must exist; the optional audioFileId selects an audio file in that snapshot. Missing uploaded audio now returns 400. Streaming sends actual saved audio with its MIME type and supports Express file range handling; missing bytes return 404. Synthesized demo playback was removed. Registration validates an email and nonblank username; profile edits update collaborator display names. Logout invalidates persisted local sessions. These changes do not introduce Supabase database access.

## Database

The Express backend uses backend/src/store.js. Its current data object has users, sessions, repositories and publishedTracks. Repositories contain collaborators, plugins, branches, stagedFiles and commits (each commit has projectState). Uploaded bytes live in backend/uploads. These are local, not shared between computers.

The database teammate needs to provide the Supabase schema/migrations, the database access functions or agreed table/column mapping, and the setup steps. Coordinate user IDs, repository IDs, relationships, commit snapshots, file storage paths and permissions before replacing local storage. Keep the API response shape stable so frontend work can continue independently.

SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are used for optional Supabase Auth. DATABASE_URL is currently unused. Setting these variables alone does not migrate project data to PostgreSQL. The current auth implementation also has a local fallback; agree on a single authentication source and user ID mapping before switching to Supabase. Never commit private keys or share them in the group chat.

## Integration checks

Run `npm ci` in backend and start the API with `npm run dev`. From backend, run `node tests/api-check.js` against a disposable local server with no Supabase credentials. The script creates test users, a private repository, uploads and commits; do not run it against shared or real data.

The older script still checks its original manifest contract. New `npm test` in backend creates isolated temporary directories, launches a real API process, checks operations and restarts that process before checking persisted sessions, profiles, repository versions, downloaded bytes, audio and social data. It does not import `.env` or write development records. Frontend tests run with `npm test -- --watch=false` and production bundles with `npm run build`.

### Results observed on December 7, 2026

- Node v24.18.0; npm 12.0.2. `npm ci` completed for both applications. Backend dependencies were then updated and the lockfile regenerated (Multer 2 and yazl ZIP writer).
- Existing `node tests/api-check.js`: passed all original account, permission, upload, history, manifest, restore, branch and merge checks against the local development server.
- Backend `npm test`: 9 reported tests passed, 0 failed (one parent test and 8 sequential workflow subtests). Includes private access, viewer write denial, editor access, owner role changes, plugin CRUD, upload cleanup, partial commits, invalid selections, prevention of discarding pending uploads, old-version ZIP extraction, exact individual-file bytes, restore, two-parent merge, real audio streaming, likes/comments, process restart and logout revocation.
- Frontend: 3 test files, 7 tests passed, 0 failed. Includes the original Track test, 4 transport tests and 2 store tests covering server IDs, checksum staging, authentication, multipart upload boundaries, server/network errors, binary responses and failed mutations.
- `npm run build`: passed, browser and SSR bundles; initial browser bundle 341.52 kB. Express syntax checks and startup passed. Express has no separate build task.
- Browser testing in Chromium: registration; empty workspace; repository creation; auth after browser refresh; real WAV upload; separate commit; explicit source/audio publication; playback Play/Pause with no console errors; like and comment; ZIP download; plugin add/edit; branch creation; preview/confirm merge; API comparison; restore; profile update; logout; wrong-password error and successful subsequent login. The downloaded ZIP was opened independently and its WAV matched the original byte-for-byte, SHA-256 `3efcae84508fce7c87b5366774aa9cc25b54281a4b5f9301761c270c90b12562`.
- Dependency install audit: final backend and frontend installs reported 0 vulnerabilities. Browser permission combinations were not exhaustively tested; backend tests verify the permission matrix. Supabase and other browser engines were not tested.

## How to explain this during the presentation

1. A form calls an App method. The App sets a loading flag and asks GitMusicStore to perform the operation.
2. GitMusicStore chooses the endpoint and maps the JSON response into the existing frontend fields. For example profileDescription becomes bio and projectState becomes fileSnapshot. The UI does not know how records are stored.
3. GitMusicApi sends an HTTP request to Express on port 8000. Most requests contain JSON. Uploads contain FormData with actual File bytes; the browser supplies the multipart boundary. Requests carry `Authorization: Bearer <token>` after login.
4. Express identifies the user from the token. Its routes check repository ownership or editor/viewer membership before changing data. Hiding a button alone is not security; the server also rejects unauthorized requests.
5. DataStore saves records in a local JSON file using a temporary file and rename. Multer stores each upload under a unique server filename. Commit snapshots retain references to those immutable uploads, so a later upload cannot replace the bytes of an older version.
6. After a successful write the store reloads API records and Angular signals update the view. Failures show the server's error and preserve form input. localStorage stores only the session token and selected repository ID; the server remains the source of project data.
7. Pull requests return a Blob. The browser saves either the ZIP or an individual file. Playback uses the public stream URL for the selected published version. Likes/comments are authenticated writes and persist on the server.
8. When Supabase is ready, replace backend persistence and file access behind these endpoints. Keep the response fields stable so the Angular UI continues to work.

## Database teammate handoff

The database teammate must provide the following before the local store can be replaced:

| Deliverable | Records/behavior to preserve |
| --- | --- |
| Versioned SQL migrations and setup instructions | Users/profiles, repositories (including DAW/BPM/key), collaborators and roles, plugins, branches, commits, immutable file versions and commit-file relationships, publications, likes and comments |
| Relationships and constraints | Owner/user IDs; unique membership and likes; parent plus optional second-parent commit; branch head; publication source commit and audio file; valid repository membership |
| Agreed Auth mapping | Choose Supabase Auth as the single authority; map auth user IDs to profiles and existing local IDs if migrating; handle confirmation, access-token expiry/refresh and logout. Do not copy local password hashes into application profile tables |
| Storage bucket and access functions | Upload actual bytes to private versioned object paths; preserve checksums, byte sizes, relative project paths, file category/version and MIME type; fetch historical versions; authorize downloads; provide published audio streaming/range support or signed URLs behind stable endpoints |
| Permission rules | Owner manages collaborators; owners/editors mutate; viewers inspect/download; nonmembers cannot access private repositories; public tracks can play while likes/comments require authentication. Enforce in backend and Supabase RLS/storage policies |
| Transaction and migration strategy | Atomically update commit snapshots/branch heads, persist social actions, avoid concurrent overwrite, and migrate local JSON plus uploaded bytes together if existing data must survive |
| Verification | Run the same API contract/permission/download tests against a disposable Supabase setup; provide environment-variable names and setup steps without committing secret values |

The current DataStore exposes a synchronous in-memory object plus save(). A database adapter will need asynchronous queries/transactions in Express; setting DATABASE_URL alone will not work. Keep that refactor in the backend and preserve existing response envelopes (`repository`, `user`, `track`, `message`, `error`). The integration branch deliberately does not create tables, buckets, RLS policies or database credentials.

## Remaining limits

- Local JSON/files belong to one machine and support one Express writer process. There is no shared hosting, database transaction layer or real-time synchronization yet.
- activeBranch and working files are shared per repository, not per collaborator. Users should coordinate branch changes. Merge previews are not locked against another user's later changes; merging is a source-wins file union, not a three-way conflict resolver or audio mixer.
- Commit snapshots version files. Plugins and repository metadata remain current repository information, not historical snapshots. ZIP manifests include current plugin information.
- Old demo metadata already present on a user's disk may lack real file bytes; those entries correctly return an error for download/playback. Fresh installations contain no demo data.
- Email is read-only in the profile UI because PATCH /users/me currently supports username and description only. Roles can be added and changed; collaborator removal is not implemented.
- Downloads are explicit browser downloads, not automatic folder synchronization. Playback depends on browser codec support; GitMusic does not render native DAW files. The upload allowlist/100 MB limit are existing local defaults pending a team decision.
- Local session tokens persist until sign-out and are intended for this local project demonstration. The existing optional Supabase Auth fallback is unchanged and unverified; use unset Supabase variables until the database/Auth handoff is agreed.
- Browser checkbox selection resets after refresh; uploaded bytes and committed data persist. Browser E2E was performed interactively, not installed as a CI browser suite.
