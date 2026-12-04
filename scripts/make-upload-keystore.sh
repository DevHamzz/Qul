#!/usr/bin/env bash
# Creates YOUR Android upload key. Run it on your own computer, never in a shared or temporary environment.
# Back up the .jks AND its passwords offline (password manager + a second copy). Never commit them.
set -euo pipefail
OUT="${1:-secrets/qul-upload.jks}"
mkdir -p "$(dirname "$OUT")"
keytool -genkeypair -v -storetype PKCS12 -keystore "$OUT" -alias qul-upload \
  -keyalg RSA -keysize 2048 -validity 10000
echo "Created $OUT. Next: eas credentials -p android  (choose 'Keystore: Set up a new keystore' -> upload this file),"
echo "or let EAS generate and hold the key for you. Enrol the app in Play App Signing when you create the app in Play Console."
