# Deploying the backend

1. `cd backend && cp .env.example .env` and fill it in: a long random `JWT_ACCESS_SECRET`, `SMTP_URL` + `MAIL_FROM`, and the three `PRIVACY_*` values. Never commit `.env`.
2. Migrations: with no `prisma/migrations` folder, `start.sh` runs `prisma db push` on boot (fine for a first deploy; it refuses destructive changes). Before real users arrive, run `npx prisma migrate dev --name init` once on a computer and commit `prisma/migrations`; from then on the container applies migrations with `migrate deploy`.
3. Local stack: `POSTGRES_PASSWORD=... docker compose up --build`. For production use a managed Postgres, set `DATABASE_URL`, and run the container behind HTTPS (Play and the app require https).
4. Check: `GET /privacy` shows your policy, `GET /account-deletion` shows the form. Register a test account in the app, sync, delete it from both the app and the web form.
5. Put the public URL in `eas.json` (`EXPO_PUBLIC_API_URL`) before building.
6. Production hygiene: daily database backups, HTTPS only, restrict CORS if you add a web client, keep dependencies updated, monitor logs for repeated 401/429s.

Nothing here has been run; the Dockerfile and compose file are untested.


## One-click path (Render)
`render.yaml` at the repo root defines the database and API. Push this project to a GitHub repo you own, then Render: New, Blueprint, pick the repo. Enter `SMTP_URL`, `MAIL_FROM` and the three `PRIVACY_*` values when asked (the app deploys without them, but password-reset emails and `/privacy` will not work until they are set). `JWT_ACCESS_SECRET` is generated for you.
