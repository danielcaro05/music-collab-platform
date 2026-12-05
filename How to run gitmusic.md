How to run gitmusic



In the first power shell

1. Copy path of music-collab-platform-feature-python-backend
2. cd <that path>
3. cd backend
4. python -m venv .venv
5. .\\.venv\\Scripts\\Activate.ps1
6. Copy-Item .env.example .env
7. python -m pip install -r requirements.txt
8. python -m uvicorn app.main:app --reload --env-file .env
9. (Can test with http://127.0.0.1:8000/api/health)



Open a second powershell after that one has succeeded

1. Copy path of music-collab-platform-feature-python-backend
2. cd <that path>
3. cd frontend
4. npm.cmd ci (Or npm ci) - Might have to npm install
5. npx ng serve --open (Or npm.cmd start)
6. Runs at the link: http://localhost:4200/

When the website opens: To get the updated version RESET DEMO DATA
