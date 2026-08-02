const Database = require('better-sqlite3');

const db = new Database('./database.sqlite');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id INTEGER UNIQUE,
    first_name TEXT,
    username TEXT,

    access_code TEXT UNIQUE,
    access_granted INTEGER DEFAULT 0,
    access_used INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 0,

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    report_date TEXT,

    journal TEXT,
    wake_time TEXT,
    pages INTEGER,
    phone_hours REAL,
    steps INTEGER,
    tomorrow_tasks TEXT,

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY(user_id) REFERENCES users(id)
  )
`);

module.exports = db;
