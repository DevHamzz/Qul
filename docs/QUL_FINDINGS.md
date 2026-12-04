# What the QUL repository and site actually contain (checked 2026-12-03)

Sources: a shallow clone of github.com/TarteelAI/quranic-universal-library (commit dbe74da), its bundled docs under `app/views/docs/markdown/`, and qul.tarteel.ai pages read through the web-fetch tool.

## The repository
- It is the **Rails admin/CMS software only**. It contains **no Qur'an datasets**. Data is downloaded from https://qul.tarteel.ai/resources as JSON or SQLite.
- Software licence: MIT (Tarteel, Inc). Its own FAQ says to check dataset-specific licensing before production use.
- No public API yet (`api.md`: "Coming soon").
- Per-resource licensing is modelled in its database: `licences` (allowed / prohibited / conditions / attribution / credits) and `resource_permissions` (`permission_to_host`, `permission_to_share`). Each resource page has a Licence tab.

## Data formats (from the repo docs)
- Script: `verse_key` ("surah:ayah"), `text`, `script_type`, `font_family`, and for word-by-word packages `words[].position`, `words[].text`, `words[].location` ("s:a:w"). Several scripts (QPC Hafs, QPC V1/V2/V4 glyphs, Imlaei, Indopak, Warsh, Digital Khatt, ...) are marked "only displays correctly with the font it was made for". Use the package's `font_family`.
- Recitation: `audio_url`, `timestamp_from`, `timestamp_to`, `segments`. **The docs say audio_url points at Tarteel's CDN and must not be hotlinked: download the files and self-host them.**
- Joins: `surah_id` + `ayah_number` (+ `word_position`).

## Tajweed
- QUL offers tajweed as **font-dependent text** (e.g. "QPC Hafs Tajweed", resources 58 and 87; "V4 Glyphs (With Tajweed)", 47) and old tajweed images (50). The pages I could read do not explain the encoding; it needs the matching QPC font.
- So the `<tajweed class=...>` markup parser in `src/logic/tajweed.ts` fits the **Quran Foundation API** text, not QUL. Using QUL tajweed means loading the QPC fonts in the app instead.
- **Licence check result:** the Licence tab for resource 87 says only: "We don't have copyright information for this resource." Under QUL's own guidance and ours, that resource is **blocked from offline packaging** until Tarteel confirms permission (open a licence/permission issue on their repo).

## Why I couldn't fetch the data
- The shell here cannot reach qul.tarteel.ai or audio-cdn.tarteel.ai (connection refused by the sandbox allowlist). GitHub works, which is why the repo itself was readable.
- The web-fetch tool can read QUL pages but returns a summary, not files. I won't pass Qur'an text through a summariser, so downloads must happen on your machine.

## Consequences for QUL
1. Download the JSON/SQLite packages yourself, then map them with `tools/ingest` (a QUL mapper is the next job).
2. For each chosen resource, read its Licence tab and record it in `sources.json`; "no copyright information" means `offlineOk: false`.
3. Self-host any audio before it goes into the app.
4. Pick tajweed by source: Quran Foundation API markup (parser exists) or QUL font-based (needs fonts + licence clearance).

## Decision: tajweed source
Quran Foundation markup is the chosen source. QUL tajweed (font-dependent, resource 87) stays blocked until its licence is clarified.
