# Release signing (Android)

Nothing secret is in this project. You create and hold the keys.

1. **Play App Signing (recommended).** In Play Console, create the app and enrol in Play App Signing. Google holds the app-signing key; you only keep an *upload key*.
2. **Upload key.** Either let EAS create and store it (`eas credentials -p android`, "set up a new keystore"), or make your own with `scripts/make-upload-keystore.sh` on your own computer and upload it via the same command. Back up the `.jks` and both passwords offline (password manager plus a second copy). `.gitignore` already excludes `*.jks`, `*.keystore` and `secrets/`.
3. **Build:** `eas build -p android --profile production` produces an `.aab`. `autoIncrement` in `eas.json` bumps the version code remotely. Edit the placeholder `EXPO_PUBLIC_API_URL` values in `eas.json` first (https only).
4. **Submit:** create a Play service-account key (Play Console, Setup, API access), save it as `secrets/play-service-account.json`, then `eas submit -p android --profile production`. The first release must be uploaded by hand in Play Console.
5. **If an upload key is lost,** Play Console lets you request an upload-key reset; this is why Play App Signing matters.
6. Use a development build (`eas build --profile development`) for day-to-day testing: this app uses native modules (track player, Sentry) and will not run in Expo Go.
