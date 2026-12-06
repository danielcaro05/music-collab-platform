# Connecting GitMusic

Use the current main branch. Angular runs at http://localhost:4200 and Express at http://localhost:8000. See the root setup instructions to start both.

## Frontend

The existing API is in backend/src/app.js. The frontend currently checks /api/health but its other operations use local demo state.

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
| GET /users/me | None | user |
| PATCH /users/me | username, profileDescription | user, message |
| GET /users | None | users |
| GET /repositories | None | repositories |
| POST /repositories | name, description, visibility | repository, message |
| GET /repositories/:id | None | repository, role |
| POST /repositories/:id/collaborators | identifier (username or email), role (editor/viewer) | collaborators, message |
| POST /repositories/:id/plugins | name, version, manufacturer, type | plugins, message |
| PUT /repositories/:id/plugins/:pluginId | Fields to update | plugins, message |
| POST /repositories/:id/push | multipart files, optional folder | stagedFiles, message |
| POST /repositories/:id/commits | message, optional branchName | commit, repository, message |
| POST /repositories/:id/restore/:commitId | None | repository, message |
| GET /repositories/:id/compare?base=ID&head=ID | Two commit IDs | baseCommit, headCommit, diff |
| POST /repositories/:id/branches | name, optional sourceCommitId | repository, message |
| POST /repositories/:id/checkout | branchName | repository, message |
| POST /repositories/:id/merge | sourceBranchName, destinationBranchName, preview | Preview: incomingChanges; confirmation: repository, message |
| GET /repositories/:id/pull?commitId=ID | Optional commit ID | JSON manifest only for now |
| POST /repositories/:id/publish | title, description, genre, bpm, sourceCommitId | track, message |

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

Use a file input and FormData, appending each actual File under the name files. Do not set Content-Type yourself for multipart uploads. Send the Authorization header. The server stages the files; a separate commit request saves a version. Pull currently returns metadata instead of file bytes.

## Database

The Express backend uses backend/src/store.js. Its current data object has users, sessions, repositories and publishedTracks. Repositories contain collaborators, plugins, branches, stagedFiles and commits (each commit has projectState). Uploaded bytes live in backend/uploads. These are local, not shared between computers.

The database teammate needs to provide the Supabase schema/migrations, the database access functions or agreed table/column mapping, and the setup steps. Coordinate user IDs, repository IDs, relationships, commit snapshots, file storage paths and permissions before replacing local storage. Keep the API response shape stable so frontend work can continue independently.

SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are used for optional Supabase Auth. DATABASE_URL is currently unused. Setting these variables alone does not migrate project data to PostgreSQL. The current auth implementation also has a local fallback; agree on a single authentication source and user ID mapping before switching to Supabase. Never commit private keys or share them in the group chat.

## Integration checks

Run `npm ci` in backend and start the API with `npm run dev`. From backend, run `node tests/api-check.js` against a disposable local server with no Supabase credentials. The script creates test users, a private repository, uploads and commits; do not run it against shared or real data.

The script checks the backend API contract, not the Angular UI or Supabase. The pull check only verifies the current manifest. Actual downloads and browser integration still need work.
