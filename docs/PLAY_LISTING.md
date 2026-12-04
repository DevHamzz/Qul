# Google Play listing: drafts

Check every field against the live Play Console forms at submission time. Nothing here guarantees approval.

## Text (character limits checked)
- **App name (30 max, 29 used):** `QUL: Quran Reading & Learning`
- **Short description (80 max, 80 used):** `Read, listen, learn and memorise the Qur'an, at your own pace, with no pressure.`
- **Category:** Books & Reference (alternative: Education)
- **Contact email, website, privacy policy URL:** yours; the policy is served at `<API>/privacy` once `PRIVACY_*` env vars are set.

### Full description (edit to match exactly what your build and content contain)
QUL is a calm Qur'an companion for reading, listening and learning.

READ
• Surah reader with adjustable text size and light, sepia and dark themes
• Translations, word-by-word meanings and tajweed colouring (where the installed content includes them)
• Bookmarks with collections and notes, and a daily verse
• Browse by Juz or page; a line-by-line Mushaf page view (when built into the content)

LISTEN
• Recitation playback with verse-by-verse and word highlighting, speed control, repeat and a sleep timer
• Lock-screen and notification controls

LEARN
• Vocabulary practice, fill-in-the-blank tests and a memorisation helper you control (the app never claims you have memorised something)
• Tafsir from named sources, shown as published
• Private reflections

HABIT, GENTLY
• A daily goal you set, optional reminders, and progress that never scolds you for missing a day
• Optional private challenges

OPTIONAL ACCOUNT
• Sync your bookmarks, notes and progress between devices
• Optional friends: share only weekly totals, only with people you accept

Qur'anic text, translations and audio come from licensed sources named inside the app. QUL is not a source of religious rulings.

(Delete any line above whose feature or content is not in the release you are submitting.)

## Release notes (first release)
`First release: reading, listening, learning and memorisation tools, optional account and sync.`

## Data safety form: suggested answers (verify against the form)
| Data | Collected? | Shared? | Purpose | Optional? |
|---|---|---|---|---|
| Email address | Yes, only if you create an account | No | Account management | Yes |
| Name (display name) | Yes, only if friends is turned on | With accepted friends | App functionality | Yes |
| App activity (reading/listening history, bookmarks, notes, progress) | Yes, only if signed in | Weekly totals to accepted friends only if the user opts in | App functionality | Yes |
| Crash logs / diagnostics | Yes, only if the user opts in | With error-reporting provider (service provider) | Analytics (crash fixing) | Yes |
| IP address / device info | Processed by the server for delivery and abuse limits | No | Security | n/a |
- Data encrypted in transit: **Yes (HTTPS)**.
- Users can request deletion: **Yes**, in-app and at `<API>/account-deletion`.
- No advertising, no data sold, no location, no contacts, no photos.

## Content rating (IARC questionnaire)
Religious reference app. Answer **No** to violence, sexual content, profanity, controlled substances, gambling, user-to-user chat or location sharing. The friends feature shares only totals and has no free text beyond a display name; answer the "users interact / share information" questions accordingly and confirm on the form.

## Target audience
Suggested: 13 and over (not designed for children; no Families-policy obligations). If you target children, additional rules apply.

## Graphics (in `assets/`)
- `icon-512.png` (512x512), `feature-graphic-1024x500.png`, plus in-app `icon.png`, `adaptive-icon.png`, `splash.png`. These are original artwork made for this project; replace them with your own branding if you prefer.
- **Screenshots are not included on purpose.** Play requires screenshots of the real app, and I cannot run it. After your first dev build, capture at least 2 phone screenshots from this list: Home, Reader (with translation), Listen, Learn, Memorise, Progress, Browse. Use real content you are licensed to display.

## Before you press "submit"
- [ ] Privacy policy URL loads and shows your real details
- [ ] Web deletion URL loads and works end to end on a test account
- [ ] Declarations match the build: permissions, data safety, content rating
- [ ] Open or closed testing requirements for new personal developer accounts (Google changes these; check current rules)
- [ ] Targeted API level meets Google's current requirement
