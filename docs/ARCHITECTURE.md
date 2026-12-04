# QUL — Architecture & Phase Plan

## 0. Scope decisions (read first)

1. **Reference apps are functional references only.** Your spec says not to copy logos, branding, assets or distinctive layouts. "Exactly the same as Quranly" therefore means *the same feature set and user journeys*, rendered in an original Neubrutalism identity. Copying their screens one-to-one would also risk a Google Play impersonation/IP rejection.
2. **QUL (Tarteel) is a download library, not an API.** Its own docs say resources are meant to be downloaded and packaged with your project; there is no API. Our pipeline downloads JSON/SQLite exports, validates them, and ships them in our own content store.
3. **Licences are per dataset.** The repository software is MIT, but each Arabic script, translation, tafsir, recitation and font carries its own terms. Nothing ships until it passes the licence audit in §5.
4. **No fake Qur'anic content.** Until a dataset is imported and validated, screens show an honest "content not yet imported" state.

## 1. Feature map from the references

| Source | Feature | QUL equivalent | Phase |
|---|---|---|---|
| Quranly | Daily reading goal | Goal setup in onboarding, home goal card | 1–2 |
| Quranly | Reading screen tracking time and verses | Reader session tracker (time, verses) | 2 |
| Quranly | Daily streak + weekly tracker on home | Streak + 7-day strip, no guilt copy on missed days | 2/6 |
| Quranly | Reading levels (2 min to 1 hr+) | Session targets: 2 / 5 / 15 / 30 / 60 min | 6 |
| Quranly | Reminders | Local notifications, user-controlled | 6 |
| Quranly | Friends/family weekly leaderboard | **Opt-in only**, invite-based, private (spec forbids manipulative mechanics) | 6+ |
| Quranly | "Hasanat" counter | **Not included**: a per-letter reward count is a theological claim we would need scholarly sourcing for | — |
| Quranify | 100+ reciters, no ads | Reciter catalogue from QUL recitations (licence-audited) | 3 |
| Quranify | Read-along, word-by-word highlight | Segmented audio from QUL | 3 |
| Quranify | Translation + tafsir one tap away | Sheet on the player and reader | 3/5 |
| Quranify | Background sounds | Optional, original or openly licensed sounds only | 3+ |
| Quranify | Collections (focus, sleep…) | User and curated collections | 3/5 |
| Quranify | Insights (goal, streak, week view) | Progress dashboard | 6 |
| Quranify | Sleep mode / timer | Sleep timer | 3 |
| Both | Memorisation, vocabulary | Spec modules E and F | 4 |

## 2. Navigation (Expo Router)

```
app/
  _layout.tsx            root stack + providers
  index.tsx              redirect: onboarding or tabs
  onboarding/index.tsx   welcome → goal → translation → reciter → reminders
  (auth)/                login, register, recover (Phase 1b)
  (tabs)/                Home · Read · Listen · Learn · Profile
  memorise/ tafsir/ tadabbur/ bookmarks/ progress/   pushed from tabs
```

## 3. Client architecture

- **State**: TanStack Query for server data, Zustand for local app state (goal, prefs, session).
- **Local store**: SQLite holds the imported Qur'an content DB (read-only, versioned) and a separate user-data DB (bookmarks, notes, progress, sync queue). Content and personal data never share a table.
- **Layers**: `ui/` (components) → `features/*` (hooks, screens' logic) → `data/` (repositories over SQLite / API). UI never talks to SQLite or fetch directly.
- **Audio**: a single playback service outside the React tree so playback survives navigation; lock-screen and background controls via the chosen audio library.
- **Sync**: user-data tables carry `updated_at`, `deleted_at`, `client_id`. Conflicts: last-writer-wins per row, except progress counters which merge by max/sum of session logs, so no saved progress is lost.

## 4. Backend (NestJS + PostgreSQL)

Modules: `auth`, `users`, `content` (read-only Qur'an data + versions), `bookmarks`, `notes`, `progress`, `sync`, `memorisation`, `vocabulary`, `notifications`.
Controls: JWT access + rotating refresh tokens, argon2 password hashing, class-validator DTOs, throttler rate limiting, per-user ownership guards on every private entity, account deletion endpoint that hard-deletes personal data.

Entities follow your list (Users … UserPreferences). Key constraints:
- `ayahs`: unique (surah_id, ayah_number); `quran_words`: unique (ayah_id, position)
- `audio_segments`: unique (audio_file_id, ayah_id, word_position)
- every private table: `user_id` FK with ON DELETE CASCADE + index on (user_id, updated_at)
- `content_sources`: name, licence, url, version, imported_at, checksum, attribution text. Every translation/tafsir row points to one.

## 5. QUL ingestion & validation pipeline

Separate package `tools/ingest` (Node/TypeScript), never part of the app bundle.

1. **Select** datasets from https://qul.tarteel.ai/resources (script, word-by-word, translation, tafsir, recitation + segments, mushaf layout, surah info, morphology).
2. **Licence audit**: record per resource its licence/terms, redistribution and offline permission, required attribution, in `content_sources`. A resource without a clear permission is flagged `blocked` and excluded from the build.
3. **Download** JSON/SQLite exports, store checksum + version.
4. **Normalise** into our schema. Never edit Arabic text; store as received.
5. **Validate** (build fails on any error):
   - 114 surahs, 6,236 ayahs, per-surah counts match the reference metadata
   - ordering contiguous, no gaps/duplicates
   - Arabic text byte-identical to source after normalisation round-trip; word concatenation equals the ayah text
   - word alignment: every ayah has ≥1 word, positions contiguous
   - every translation/tafsir entry maps to an existing ayah; coverage report per source
   - audio: URL resolvable, segment timestamps monotonic and within file duration
6. **Publish** a versioned content bundle (SQLite) to cloud storage; app downloads it, verifies checksum, swaps atomically.

## 6. Design system (Neubrutalism)

Tokens: Deep Emerald `#164B3C`, Warm Ivory `#FFF7E8`, Turquoise `#69D5C5`, Soft Yellow `#F6D66B`, Lavender `#C8B8F0`, Dark Ink `#171717`, White `#FFFFFF`. 3px ink borders, 4px hard offset shadow, one corner radius (10), bold headings. The Arabic reading surface is a calm ivory/white panel with only a thin border and no shadow or colour blocking inside it.

## 7. Google Play checklist

Target the API level Google requires at submission time (verify in Play Console before release), AAB via EAS Build, Play App Signing, privacy policy URL, Data Safety form, in-app account deletion plus a web deletion-request page, content rating questionnaire, target audience declaration, notification permission (Android 13+) requested in context, minimal permissions, icon, feature graphic, screenshots, store listing, crash reporting, accessibility pass, performance profiling. Approval is up to Google's review.

## 8. Phases

| Phase | What | Why | Screens | APIs | Entities | Depends on | Done when |
|---|---|---|---|---|---|---|---|
| 1 | Foundation, design system, onboarding, auth | everything builds on it | Onboarding, auth, tab shell | `/auth/*` | Users, UserProfiles, UserPreferences | none | App runs, tabs navigate, onboarding saves goal, auth round-trips |
| 2 | Qur'an foundation | core value | Home, surah list, reader, bookmarks | `/content/*`, `/bookmarks` | Surahs, Ayahs, Bookmarks, ReadingSessions, ReadingProgress | ingestion pipeline, licence audit | Validated text offline, last-read persists |
| 3 | Audio | listening | Listen, player, reciters | `/content/reciters` | Reciters, AudioFiles, AudioSegments, ListeningSessions | recitation licences | Background playback survives navigation |
| 4 | Learn + memorise | structured study | Learn, exercises, Memorise | `/vocabulary`, `/memorisation` | QuranWords, VocabularyItems/Progress, MemorisationPlans/Progress | word data | Plans and revision work offline |
| 5 | Tafsir + reflection | understanding | Tafsir, Tadabbur | `/tafsir`, `/notes` | TafsirSources/Entries, PersonalNotes, Reflections | tafsir licences | Every entry shows source attribution |
| 6 | Progress, goals, reminders, sync | habit | Progress, Settings | `/sync`, `/progress` | ReadingGoals, Notifications | 2–5 | Streaks, reminders, conflict-safe sync |
| 7 | QA + release | ship | all | — | — | all | Critical journeys tested, Play materials ready |
