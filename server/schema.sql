-- Address Printer sync service. Addresses are kept here, apart from GazSafe.
-- Invite keys stay in the gazsafe-beta database (bound as KEYS), so they are made on the same Invite Keys page.
CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, pass_hash TEXT NOT NULL, created TEXT, invite TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS devices(token_hash TEXT PRIMARY KEY, account INTEGER NOT NULL, label TEXT, created TEXT, last_seen TEXT, version TEXT);
CREATE INDEX IF NOT EXISTS devices_account ON devices(account);
CREATE TABLE IF NOT EXISTS records(seq INTEGER PRIMARY KEY AUTOINCREMENT, account INTEGER NOT NULL, type TEXT NOT NULL, uid TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, data TEXT, device TEXT, at TEXT, UNIQUE(account,type,uid));
CREATE INDEX IF NOT EXISTS records_pull ON records(account,seq);
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT, account INTEGER, type TEXT, uid TEXT, data TEXT, saved TEXT);
CREATE INDEX IF NOT EXISTS history_rec ON history(account,type,uid);
CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, account INTEGER, kind TEXT, message TEXT, detail TEXT, version TEXT, platform TEXT);
CREATE TABLE IF NOT EXISTS tries(k TEXT PRIMARY KEY, n INTEGER, since INTEGER);
