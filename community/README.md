# FreeLand Community

The community page lives directly in this folder; there is no `frontend/` subfolder.

- `index.html`, `css/`, and `js/` — browser chat frontend.
- `backend/server.py` — local chat API plus static-site server.
- `backend/server.env.example` — local server setting template.
- `backend/data/` — SQLite database created at runtime and excluded from source control.
- `howserver.md` — local setup, chat API, account/profile image, and database guide.

The local prototype includes topic rooms and one level of subrooms, room search, persisted chat messages, account sessions, and profile image uploads. Keep it on localhost until production security and moderation features are added.
