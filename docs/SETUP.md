# QUL setup: from zero to a running app with real Qur'an content

The sandbox that built this project had no network access, so **nothing below has been run against the live API or on a device.** Do these steps on your machine.

## 1. Get Content API access
Create a **Backend/server app** in the Quran Foundation Developer Console (Client Credentials grant). New apps start in **pre-live**, which only contains surahs 1–2. Full content needs production approval. Keep the secret on your computer/server only. Read their terms on storing and redistributing content offline before you host a bundle. I could not find them stated on the pages I read.

## 2. Import and validate
```bash
cd tools/ingest
export QF_CLIENT_ID=... QF_CLIENT_SECRET=... QF_AUTH_URL=<token host from the console> QF_ENV=prelive
TRANSLATION_IDS=<translation resource ids> node --experimental-strip-types fetch-qf.ts
RECITERS="<chapter reciter id>:<Name>" SURAHS=1-2 AUDIO_SOURCE_ID=3 node --experimental-strip-types fetch-audio.ts
```
Then **look at `out/tajweed-sample.txt`**. `src/logic/tajweed.ts` assumes `<tajweed class=ghunnah>…</tajweed>`. If the real markup differs, fix the regex there; until then unknown markup shows as plain text, no letters are lost.

## 3. Record licences, build the bundle
Create `sources.json` (one entry per source: Arabic script, each translation, each reciter) with the licence text copied from the source's own page. `offlineOk: false` keeps that source out of the bundle entirely.
```bash
node --experimental-strip-types build-db.ts out sources.json   # validates, then writes out/qul-content.db
md5sum out/qul-content.db
```
Host `qul-content.db` over HTTPS. In the app's `.env`: `EXPO_PUBLIC_CONTENT_URL=...` and `EXPO_PUBLIC_CONTENT_MD5=<md5>`.

## 4. Run
```bash
npm install && npx expo install --fix && npm run typecheck && npx expo start
```
Backend: `cd backend && cp .env.example .env && npm install && npx prisma migrate dev && npm run start:dev`

## 5. Tests that run without dependencies (Node 22+)
```bash
node --experimental-strip-types tools/ingest/validate.test.ts
node --experimental-strip-types tools/ingest/build-db.test.ts
node --experimental-strip-types src/logic/logic.test.ts
node --experimental-strip-types src/logic/contentLogic.test.ts
```

## Using QUL downloads instead
See `docs/QUL_FINDINGS.md`. QUL ships datasets as JSON/SQLite from qul.tarteel.ai/resources; a mapper from those files into `tools/ingest` is not written yet. Self-host audio, and treat any resource whose Licence tab has no copyright info as blocked.

## Known gaps
- Tafsir is not imported (no source with a confirmed licence yet); the Learn tab says so.
- Audio: streaming only, no downloads, no lock-screen controls, no Android background service (needs react-native-track-player in a dev build).
- Mushaf page view, Juz navigation, sync endpoints, password recovery, login/register screens, in-app account deletion UI, revision reminders and crash reporting are not built.
- Arabic fonts: plain Uthmani text uses the device's Arabic font. Glyph-based scripts (QPC) would need their fonts and licences.
- Backend and app were not type-checked or run (no installs possible here).

## Option B: build the bundle from QUL downloads

1. On qul.tarteel.ai/resources download the ayah script, optionally a word script, word meanings, and the translations you want (JSON).
2. Open each resource's **Licence** tab. Copy the text into `tools/ingest/sources.template.json` (copy it to `sources.json`). Set `offlineOk: true` only if the licence allows offline redistribution inside an app. "No copyright information" means keep it `false`.
3. Run:
   `node --experimental-strip-types tools/ingest/map-qul.ts --script script.json [--words words.json] --translation 2=tr.json --out out`
4. Run `build-db.ts out sources.json`, host the bundle, and set `EXPO_PUBLIC_CONTENT_URL` and `EXPO_PUBLIC_CONTENT_MD5`.

The mapper copies Arabic text exactly as received, drops translation footnotes, and fails the build if any ayah is missing or word positions have gaps. It does not map recitations (segment time unit unconfirmed) or tajweed.

## Tajweed decision
Tajweed colouring uses the Quran Foundation `text_uthmani_tajweed` markup (parser in `src/logic/tajweed.ts`). The markup format and the offline-storage terms are still unconfirmed against a real response. QUL's tajweed is font-based, and its licence tab had no copyright information, so it is not used.

## Option B, corrected: real QUL export formats
Read from QUL's own exporter code (not guessed). Translations and tafsir arrive as `.db.bz2` (run `bunzip2`), table `verses`; word files as table `words` (rows with `char_type` other than `word`, e.g. the verse-end marker, are skipped). Audio arrives as `audio_files.json` + `segments.json`, in milliseconds. `map-qul.ts` flags:
`--translation id=file.db`, `--tafsir id=file.db`, `--words words.db`, `--recitation reciterId,sourceId,Name,audio_files.json,segments.json`.
Then `build-db.ts out sources.json` (it picks up tafsir.json, reciters.json, audio-files.json, audio-verses.json).

## Tajweed check
After running `fetch-qf.ts`: `node --experimental-strip-types tools/ingest/check-tajweed.ts out/ayahs.json`. It fails if stripping the markup does not return the plain Arabic, and lists any class names missing from `RULE_COLORS`. Run this before trusting tajweed colouring.

## Backend: sync, web deletion
- `POST /sync/push`, `GET /sync/pull?since=` (bookmarks and collections, last-write-wins, scoped to the signed-in user; ids owned by another user are rejected).
- `GET/POST /account-deletion`: public web deletion page. Put its URL in the Play Console Data safety form (the app shows it via `EXPO_PUBLIC_API_URL`). Run `prisma migrate dev` after pulling this version (new columns on Bookmark and BookmarkCollection). Set `EXPO_PUBLIC_API_URL` (https) for the app.
- Not synced: reading history, notes, vocabulary, memorisation, listening.

## Added in v6 (all UNTESTED on a device)
- **Lock-screen controls / Android background audio:** `react-native-track-player` replaces expo-av. It is a native module: build a development build (`npx expo prebuild` then `npx expo run:android`, or EAS). It will not run in Expo Go. Entry file is now `index.js` (registers the playback service). Check first on a real phone: play/pause, previous/next verse, seek from the notification, and playback after the screen locks.
- **Mushaf page view:** `map-qul.ts --mushaf <sourceId>=layout.db --words words.db` resolves QUL's layout `pages` table against the script's own words (word-id numbering is auto-detected and the build fails if neither numbering fits). The view is line-faithful but uses the device font, not the mushaf's own font, so glyphs differ from print. Real QPC fonts need a licence answer from QUL; none is bundled. The basmallah line shows U+FDFD, as in QUL's own sample code.
- **Password recovery:** `POST /auth/forgot-password`, `POST /auth/reset-password` (8-character code, 30 minutes, 5 tries, 3 requests/hour, signs out all devices). Needs SMTP: set `SMTP_URL` and `MAIL_FROM` on the server, or no email is sent. Run `prisma migrate dev` (new PasswordReset table).
- **Crash reporting:** Sentry, opt-in in Profile, only active when `EXPO_PUBLIC_SENTRY_DSN` is set. No user id, breadcrumbs or tracing. If you ship a DSN, declare crash logs/diagnostics in the Play Data safety form.
- **Challenges:** private, local, no rankings or penalties (4 presets: reading minutes, verses, listening minutes).

## Still unverified / not built
- Tajweed class names (run `check-tajweed.ts`), the Quran Foundation audio route and offline terms.
- Nothing has been type-checked or run on a device (no network for installs here). Run `npm install && npx tsc --noEmit` first, in both the app and `backend/`.
- Mushaf-exact glyphs (needs fonts + licence).

## Added in v7 (UNTESTED on a device or database)
- **Full sync:** bookmarks, collections, notes, vocabulary, memorisation (edits: last-write-wins per row) plus reading and listening sessions (append-only; local `synced` flag). Pushes go in batches of 500 per list. Run `prisma migrate dev`: several tables gained columns (createdAt / clientUpdatedAt / box).
- **Friends and weekly board (opt-in):** `GET/PUT /friends/profile`, `POST /friends/request`, `GET /friends`, accept/decline/cancel/remove, `GET /friends/board/week`. Rules built in: nothing is visible until you save a display name (emails are refused) and choose to share; connections are mutual (the other person must accept; a request to someone who already asked you connects you); codes can be rotated; requests are rate-limited; the board shows only weekly minutes and verses from synced history, window capped at 30 days; friends who hide their totals are left off and only counted; ranks can be hidden in the app. There are no notifications, streaks or "you were passed" messages.
- **Play Data safety:** if you ship accounts and friends, declare email, display name, and app activity (reading/listening history, shared with friends only if the user opts in), and that users can delete it (in-app and the web page).
- Not synced: reader preferences, reminders, last-read position, active challenge (these stay per device).

## Added in v8: Play materials, privacy, signing, tests
- `docs/PLAY_LISTING.md` (listing text, Data safety table, rating notes, screenshot plan), `docs/SIGNING.md`, `docs/DEPLOY.md`, `eas.json`, `scripts/make-upload-keystore.sh`, icon/feature graphic in `assets/`, public `/privacy` page, in-app links.
- Backend now has the `tsconfig.json`, `nest-cli.json`, Dockerfile and compose file it was missing.
- Tests: `npm test` in the app runs 13 logic test files plus component tests (jest-expo, not yet run). In `backend/`, `npm test` runs jest specs for sync, friends and password reset against an in-memory fake database (`test/fake-prisma.ts`).
- Licence guard: `build-db.ts` refuses a source marked `offlineOk` when its licence/attribution is blank, still template text, or says QUL has no copyright information.
- Tajweed parser now accepts both class-name families found in public data (long names and short legacy ones) and the `<span>` form; which one the API returns is still unconfirmed.

### What was actually run (and what was not)
Run: all 13 logic test files; strict `tsc` over `src/logic`, `tools/ingest` and the pure backend files (no errors); the three backend specs (16 tests) compiled with `tsc` and executed against stand-ins for Nest/Prisma/argon2, all passing.
Not run: the Expo app, any screen, `react-native-track-player`, jest-expo tests, real Prisma/Postgres, the Docker build, the real jest runner, a real type-check of the app and backend (their dependencies are not installed here).
