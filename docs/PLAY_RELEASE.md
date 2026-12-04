# Google Play release checklist (QUL)

Approval is decided by Google's review; nothing here guarantees it. Verify every requirement against Play Console at submission time.

## Build & signing
- [ ] Confirm the target API level Google requires for new apps/updates at submission, set via Expo `expo-build-properties` (`targetSdkVersion`)
- [ ] Build an Android App Bundle with EAS (`eas build -p android --profile production`)
- [ ] Enrol in Play App Signing; keep the upload key backed up offline
- [ ] Bump `android.versionCode` for every upload; `version` for user-facing releases

## Policy items
- [x] **Privacy policy** page built (`/privacy`, needs `PRIVACY_*` env values) and linked in Profile; you must still review it and paste the URL into the listing
- [ ] **Data Safety form**: declare email (account), reading/listening/memorisation progress and notes (app functionality, synced to our server only if the user signs in), crash diagnostics. State encryption in transit and deletion availability
- [ ] **Account deletion**: in-app (`DELETE /auth/account`, password re-check) AND a public web page where a user can request deletion; both must be reachable from the listing
- [ ] **Content rating** questionnaire; **target audience** declaration (not designed for children under 13 unless that route is intentionally taken, which adds Families policy duties)
- [ ] **Permissions**: only `POST_NOTIFICATIONS` (Android 13+), requested in context after opt-in. Add `FOREGROUND_SERVICE_MEDIA_PLAYBACK` only when background audio ships (Phase 3), with a justification in the declaration
- [ ] **Content & IP**: ship only datasets whose licences were audited and recorded as `approved` + `offlineOk` in `ContentSource`; show attribution in-app; no copied branding, assets or screens from other apps

## Store assets
- [x] 512×512 icon and 1024×500 feature graphic made (`assets/`).
- [ ] ≥2 phone screenshots (use real in-app screens, no mock Qur'an text), tablet screenshots if tablets are declared
- [ ] Short (80) and full (4000) description that only claims features that exist in the build

## Quality gates before release
- [ ] Crash reporting wired (e.g. Sentry) with no personal data in events
- [ ] TalkBack pass: labels, 48dp targets, contrast, RTL Arabic
- [ ] Offline pass: airplane mode through all shipped journeys
- [ ] Audio: background, lock-screen, navigation away and back, call interruption
- [ ] `npm run typecheck`, unit tests, ingest validator, backend e2e
- [ ] Internal testing track → closed testing (note Google's testing requirements for new personal developer accounts) → production
