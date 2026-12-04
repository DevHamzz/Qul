/** Schema of the read-only content DB shipped to the app (separate from the user-data DB). */
export const CONTENT_SCHEMA_VERSION = 3;

export const CONTENT_SCHEMA = `
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE sources (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, licence TEXT NOT NULL,
  attribution TEXT NOT NULL, origin_url TEXT NOT NULL, version TEXT NOT NULL, offline_ok INTEGER NOT NULL
);
CREATE TABLE surahs (
  id INTEGER PRIMARY KEY, name_arabic TEXT, name_simple TEXT, revelation TEXT, ayah_count INTEGER NOT NULL
);
CREATE TABLE ayahs (
  surah_id INTEGER NOT NULL, ayah_number INTEGER NOT NULL, juz INTEGER, page INTEGER,
  text TEXT NOT NULL, tajweed TEXT,
  PRIMARY KEY (surah_id, ayah_number)
) WITHOUT ROWID;
CREATE TABLE words (
  surah_id INTEGER NOT NULL, ayah_number INTEGER NOT NULL, position INTEGER NOT NULL,
  text TEXT NOT NULL, transliteration TEXT, meaning TEXT,
  PRIMARY KEY (surah_id, ayah_number, position)
) WITHOUT ROWID;
CREATE TABLE translations (
  source_id INTEGER NOT NULL, surah_id INTEGER NOT NULL, ayah_number INTEGER NOT NULL, text TEXT NOT NULL,
  PRIMARY KEY (source_id, surah_id, ayah_number)
) WITHOUT ROWID;
CREATE TABLE tafsir (
  source_id INTEGER NOT NULL, surah_id INTEGER NOT NULL, from_ayah INTEGER NOT NULL, to_ayah INTEGER NOT NULL, text TEXT NOT NULL,
  PRIMARY KEY (source_id, surah_id, from_ayah)
) WITHOUT ROWID;
CREATE TABLE mushaf_lines (
  page INTEGER NOT NULL, line INTEGER NOT NULL, line_type TEXT NOT NULL, centered INTEGER NOT NULL,
  surah_id INTEGER, first_ayah TEXT, text TEXT NOT NULL,
  PRIMARY KEY (page, line)
) WITHOUT ROWID;
CREATE TABLE reciters (id INTEGER PRIMARY KEY, name TEXT NOT NULL, source_id INTEGER NOT NULL);
CREATE TABLE audio_files (
  reciter_id INTEGER NOT NULL, surah_id INTEGER NOT NULL, url TEXT NOT NULL, duration_ms INTEGER,
  PRIMARY KEY (reciter_id, surah_id)
) WITHOUT ROWID;
CREATE TABLE audio_verses (
  reciter_id INTEGER NOT NULL, surah_id INTEGER NOT NULL, ayah_number INTEGER NOT NULL,
  start_ms INTEGER NOT NULL, end_ms INTEGER NOT NULL, segments TEXT,
  PRIMARY KEY (reciter_id, surah_id, ayah_number)
) WITHOUT ROWID;
CREATE INDEX idx_ayahs_juz ON ayahs (juz);
CREATE INDEX idx_ayahs_page ON ayahs (page);
`;
