CREATE TABLE IF NOT EXISTS pilot (
  slot INTEGER PRIMARY KEY CHECK (slot=1),
  token_hash TEXT NOT NULL, subscription TEXT NOT NULL,
  time TEXT NOT NULL, zone TEXT NOT NULL, last_day TEXT, last_test INTEGER
);
