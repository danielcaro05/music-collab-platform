# Backend

Node.js and Express API for GitMusic. Use Node.js 22.22.3+ (22.x) or 24.15.0+ (24.x), matching the Angular requirements.

Follow [the setup instructions](../How%20to%20run%20gitmusic.md). The backend uses port 8000 and allows Angular at http://localhost:4200 by default.

The API includes accounts, repositories, collaborators, uploads, commits, branches and music publishing. It currently uses local JSON data and local uploaded files. Supabase database integration and frontend API integration are still incomplete.

Keep `.env`, `data/`, `uploads/` and `node_modules/` out of GitHub.
