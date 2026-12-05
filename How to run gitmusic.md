# Run GitMusic

Use Node.js 22.22.3 or newer within the 22.x line, or Node.js 24.15.0 or newer within the 24.x line. Both the frontend and backend use Node.js.

From the project folder, open two terminals.

## Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

Only copy the example if you do not already have a `.env`. Set `FRONTEND_URL=http://localhost:4200` in your existing `.env` if needed. On Mac or Linux use `cp` instead of `Copy-Item`.

Check http://localhost:8000/api/health. The backend lockfile still needs to be regenerated and committed after `npm install`. Use `npm ci` after the updated lockfile is committed.

## Frontend

```powershell
cd frontend
npm ci
npm start
```

Open http://localhost:4200. The health check should connect to Express. Most frontend features still use demo data in browser localStorage and need API integration.
