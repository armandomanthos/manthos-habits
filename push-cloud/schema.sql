CREATE TABLE IF NOT EXISTS reminder (
  token_id TEXT PRIMARY KEY, endpoint_id TEXT NOT NULL UNIQUE,
  payload TEXT NOT NULL, hhmm TEXT NOT NULL, zone TEXT NOT NULL,
  due INTEGER NOT NULL, expires INTEGER NOT NULL,
  test_after INTEGER NOT NULL DEFAULT 0, queued_until INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS reminder_due ON reminder(due);
CREATE INDEX IF NOT EXISTS reminder_expiry ON reminder(expires);
