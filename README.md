# MoodFeed

*MoodFeed* is a small FastAPI backend demonstrating posts and emoji reactions stored in Postgres.

Stack: Python, FastAPI, SQLAlchemy, PostgreSQL

Quick start

1. Install Postgres and create DB:

```bash
brew install postgresql@16
brew services start postgresql@16
createdb moodfeed
psql moodfeed  # verify
```

2. Create a venv and install dependencies:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt  # or pip install fastapi uvicorn sqlalchemy psycopg2-binary python-dotenv pydantic
```

3. Configure DB URL in `backend/.env`:

```
DATABASE_URL=postgresql://localhost/moodfeed
```

4. Configure sessions:

Add a stable signing secret to `backend/.env`; without it, sessions are invalidated
when the backend restarts.

Generate a value with `python3 -c "import secrets; print(secrets.token_urlsafe(48))"`
and set `MOODFEED_SESSION_SECRET` to the output.

In production, also set `MOODFEED_COOKIE_SECURE=true` and serve the frontend and API
over HTTPS. Set `MOODFEED_FRONTEND_ORIGINS` to the frontend's exact HTTPS origin,
and set `VITE_API_BASE_URL` in the frontend build environment to the API's HTTPS URL.

5. Create/update tables:

The backend creates new tables and applies the small additive schema updates when it
starts. Existing unassigned check-ins are not attached to any new account.

6. Run server:

```bash
cd backend
/path/to/.venv/bin/python -m uvicorn main:app --reload --port 8001
# Open http://127.0.0.1:8001/docs
```

7. Run the frontend in a second terminal:

```bash
cd frontend
npm install  # only needed the first time
npm run dev
# Open http://localhost:5173; camera permission is requested when you open Mood check-in
```

Keep the backend running on port `8001`; the frontend sends webcam captures to `http://127.0.0.1:8001/detect`.

8. Publish

Use VS Code Source Control → Publish to GitHub (OAuth flow) to create the remote without a personal token.

## Free portfolio demo

The repository includes a Render Blueprint for the frontend, API, and PostgreSQL database. To create a live demo:

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint**, connect this repository, and apply the `render.yaml` configuration.
3. Use the generated `moodfeed-frontend` URL in your portfolio.

Render's free API service can sleep when idle, its free PostgreSQL database expires after 30 days, and uploaded avatars are not persistent. The free API's 512 MB of memory may also be insufficient for the TensorFlow expression detector. This is suitable for a temporary draft, not a production launch.

## Frontend

MoodFeed supports account registration and sign-in, a responsive For you/Following
feed, thread creation and deletion, replies, likes, bookmarks, profile editing,
follows, search, and account notifications. Social data is stored in PostgreSQL.
Passwords are stored as salted PBKDF2 hashes; browser sessions use HttpOnly cookies.

Open **Expression check-in** to request camera access, capture an expression, and
optionally save the expression label, confidence, and a private note. The image is
sent to the local detector and is not stored. Check-ins are private to the account;
a user may explicitly attach an expression label (not their note) to a reply.
**Expression history** shows personal monthly counts and an annual recap. These
summarize the detector's expression estimates, not the user's actual feelings.